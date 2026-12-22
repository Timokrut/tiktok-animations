import { createServer } from 'node:http'
import { readFile, mkdtemp, rm, stat } from 'node:fs/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import { Worker } from 'node:worker_threads'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { clean, dimensions, clamp } from './public/engine.js'
import { fileURLToPath } from 'node:url'
import { join, extname } from 'node:path'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const assets = {
  '/': 'public/index.html',
  '/icons.js': 'node_modules/lucide/dist/umd/lucide.min.js',
  ...Object.fromEntries(
    ['latin', 'cyrillic'].map((s) => [
      '/' + s + '.woff2',
      'node_modules/@fontsource-variable/manrope/files/manrope-' + s + '-wght-normal.woff2',
    ]),
  ),
}
for (const file of ['app.js', 'style.css', 'engine.js', 'render.js', 'audio.js', 'export-settings.js'])
  assets['/' + file] = 'public/' + file
const mime = {
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.gif': 'image/gif',
  '.webm': 'video/webm',
  '.png': 'image/png',
}
const jobs = new Map()
let active = 0
// The first line is project JSON. Stream the original to a private temporary
// file so videos are neither base64 encoded nor retained in server memory.
async function projectRequest(req, folder) {
  const video = req.headers['content-type'] === 'application/octet-stream'
  if (!video && req.headers['content-type'] !== 'application/json') throw Error('Ожидается проект Orbit')
  const iter = req[Symbol.asyncIterator]()
  let length = 0,
    chunks = [],
    remainder
  for (;;) {
    const { value, done } = await iter.next()
    if (done) break
    const i = video ? value.indexOf(10) : -1
    const part = i < 0 ? value : value.subarray(0, i)
    length += part.length
    if (length > 10000000) throw Error('Слишком большой проект')
    chunks.push(part)
    if (i >= 0) {
      remainder = value.subarray(i + 1)
      break
    }
  }
  const body = JSON.parse(Buffer.concat(chunks).toString('utf8')),
    p = clean(body.p)
  if (Boolean(p.clipLength) !== video) throw Error('Добавьте исходное видео заново')
  const source = video ? join(folder, 'source') : null
  if (video) {
    if (!remainder) throw Error('Нет видео')
    async function* media() {
      let size = remainder.length
      yield remainder
      for await (const chunk of iter) {
        size += chunk.length
        if (size > 4 * 1024 ** 3) throw Error('Максимальный размер видео — 4 ГБ')
        yield chunk
      }
    }
    await pipeline(media(), createWriteStream(source))
  }
  return { p, source, time: clamp(Number(body.time) || 0, 0, 920) }
}
const server = createServer(async (req, res) => {
  const fail = (status, message) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(message)
  }
  const path = req.url.split('?')[0]
  const host = req.headers.host
  if (
    !['127.0.0.1:' + server.address().port, 'localhost:' + server.address().port].includes(host) ||
    (req.headers.origin && req.headers.origin !== 'http://' + host)
  )
    return fail(403, 'Локальный доступ')
  try {
    if (req.method === 'GET' && Object.hasOwn(assets, path)) {
      const f = assets[path],
        body = await readFile(f)
      res.writeHead(200, {
        'Content-Type': mime[extname(f)],
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-cache',
      })
      return res.end(body)
    }
    if (req.method === 'GET' && path.startsWith('/file/')) {
      const job = jobs.get(path.slice(6))
      if (!job?.ready) return fail(404, 'Файл недоступен')
      const { size } = await stat(job.file)
      res.writeHead(200, {
        'Content-Length': size,
        'Content-Type': mime[extname(job.file)],
        'Content-Disposition': 'attachment; filename="orbit' + extname(job.file) + '"',
      })
      await pipeline(createReadStream(job.file), res)
      return
    }
    if (req.method !== 'POST' || path !== '/export') return fail(404, 'Страница не найдена')
    if (active >= 2) return fail(429, 'Дождитесь завершения предыдущего экспорта')
    const folder = await mkdtemp(join(tmpdir(), 'orbit-render-')),
      id = randomUUID()
    let data
    active++
    try {
      data = await projectRequest(req, folder)
      if (res.destroyed) throw Error('Запрос отменён')
      if (data.p.format === 'gif' && (data.p.size > 720 || data.p.fps > 30))
        throw Error('Для GIF выберите до 720p и 30 кадров/с.')
    } catch (e) {
      active--
      await rm(folder, { recursive: true, force: true })
      throw e
    }
    const { p } = data
    const file = join(folder, 'orbit.' + p.format)
    const job = { folder, file, ready: false }
    jobs.set(id, job)
    const remove = () => {
      jobs.delete(id)
      rm(folder, { recursive: true, force: true }).catch(() => {})
    }
    const worker = new Worker(new URL('./export.js', import.meta.url), {
      workerData: { ...data, file },
    })
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' })
    const send = (msg) => res.write(JSON.stringify(msg) + '\n')
    send({ progress: 0 })
    worker.on('message', (msg) => {
      if (res.destroyed) return
      if (msg.done) {
        job.ready = true
        setTimeout(remove, 30 * 60 * 1000).unref()
        send({ url: '/file/' + id, bytes: msg.bytes })
      } else send(msg)
      if (msg.done || msg.error) res.end()
    })
    worker.on('error', (err) => {
      if (!res.destroyed) {
        send({ error: err.message })
        res.end()
      }
    })
    worker.on('exit', () => {
      active--
      if (data.source) rm(data.source, { force: true }).catch(() => {})
      rm(file + '.pcm', { force: true }).catch(() => {})
      if (!job.ready) remove()
      if (!res.writableEnded) res.end()
    })
    res.on('close', () => {
      if (!job.ready) {
        worker.postMessage('stop')
        setTimeout(() => worker.terminate(), 1500).unref()
      }
    })
  } catch (e) {
    if (!res.headersSent) fail(400, e.message)
    else res.destroy()
  }
})
server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
  console.log('Orbit Studio · http://127.0.0.1:' + server.address().port),
)
