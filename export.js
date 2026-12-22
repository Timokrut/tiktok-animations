import { parentPort, workerData } from 'node:worker_threads'
import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { dimensions, simulate, timing, splitHeight, slots } from './public/engine.js'
import { draw } from './public/render.js'
import { tone, sampleRate } from './public/audio.js'
const { p, file, time, source } = workerData
const progress = (value) => parentPort.postMessage({ progress: value })
let ff
async function run() {
  const sim = simulate(p)
  if (!sim.finished) throw Error('Измените настройки физики. Симуляция не закончилась за 15 минут.')
  const [w, h] = dimensions(p),
    { total, steps } = timing(p, sim)
  const top = splitHeight(p, h),
    bottom = h - top
  const canvas = createCanvas(w, bottom),
    c = canvas.getContext('2d'),
    images = {}
  for (const k of ['image', ...slots.map((k) => 'avatar' + k)])
    if (p[k]) images[k] = await loadImage(Buffer.from(p[k].split(',')[1], 'base64'))
  const alpha = !source && p.transparent && ['png', 'mov', 'webm'].includes(p.format)
  if (!source && p.format === 'png') {
    draw(c, p, sim, Math.min(total, time), images, alpha)
    await writeFile(file, await canvas.encode('png'))
    return
  }
  const still = p.format === 'png',
    gif = p.format === 'gif'
  const fps = p.fps,
    frames = still ? 1 : Math.max(2, Math.round(total * fps))
  const length = frames / fps,
    filters = [],
    tracks = []
  let video = '[0:v]'
  const args = [
    '-nostdin',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    w + 'x' + bottom,
    '-r',
    String(fps),
    '-i',
    'pipe:0',
  ]
  if (source) {
    // Never allow a local source file to resolve remote playlists or protocols.
    const safeInput = [
      '-protocol_whitelist',
      'file',
      '-format_whitelist',
      'mov,matroska,webm,avi,flv,mpeg,mpegts,ogg',
    ]
    const { stdout } = await promisify(execFile)(
      'ffprobe',
      ['-v', 'error', ...safeInput, '-show_entries', 'stream=codec_type', '-of', 'json', source],
      { timeout: 20000 },
    )
    const { streams } = JSON.parse(stdout)
    if (!streams.some((x) => x.codec_type === 'video')) throw Error('Нет видеопотока')
    const seek = still ? Math.max(0, time - 1) : 0
    args.push(...safeInput, '-ss', String(seek), '-i', source)
    const fill = p.fit === 'cover'
    const scale =
      'scale=' +
      w +
      ':' +
      top +
      ':force_original_aspect_ratio=' +
      (fill ? 'increase' : 'decrease') +
      ':force_divisible_by=2:reset_sar=1'
    const layout = fill
      ? 'crop=' + w + ':' + top + ':(iw-ow)*' + p.focusX / 100 + ':(ih-oh)*' + p.focusY / 100
      : 'pad=' + w + ':' + top + ':(ow-iw)/2:(oh-ih)/2:black'
    const start = still ? 'trim=start=' + (time - seek) + ',setpts=PTS-STARTPTS,' : ''
    filters.push(
      '[1:v:0]setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=2,' +
        start +
        'fps=' +
        fps +
        ',' +
        scale +
        ',' +
        layout +
        ',setsar=1,format=rgba[top]',
      '[top][0:v]vstack=inputs=2:shortest=1[full]',
    )
    video = '[full]'
    if (!still && !gif && p.sourceVolume && streams.some((x) => x.codec_type === 'audio')) {
      filters.push(
        '[1:a:0]aresample=44100:async=1:first_pts=0,volume=' +
          p.sourceVolume / 100 +
          ',apad,atrim=duration=' +
          length +
          '[voice]',
      )
      tracks.push('[voice]')
    }
  }
  if (!still && !gif && p.sound !== 'off' && p.volume) {
    const sound = new Float32Array(Math.ceil(length * sampleRate))
    for (const e of sim.sounds) {
      const start = Math.round((e.step / steps) * sampleRate),
        data = tone(e, p)
      for (let i = 0; i < data.length && i + start < sound.length; i++) sound[i + start] += data[i]
    }
    await writeFile(file + '.pcm', Buffer.from(sound.buffer))
    args.push('-f', 'f32le', '-ar', String(sampleRate), '-ac', '1', '-i', file + '.pcm')
    filters.push('[' + (source ? 2 : 1) + ':a]anull[effects]')
    tracks.push('[effects]')
  }
  if (tracks.length === 2)
    filters.push(
      '[voice][effects]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.96:level=false:latency=1[mix]',
    )
  if (gif) {
    filters.push(
      video +
        'split[a][b];[a]palettegen=stats_mode=single[pal];[b][pal]paletteuse=new=1:dither=bayer[palette]',
    )
    video = '[palette]'
    args.push('-loop', '0')
  }
  if (filters.length) args.push('-filter_complex', filters.join(';'))
  args.push('-map', video === '[0:v]' ? '0:v:0' : video)
  if (tracks.length)
    args.push(
      '-map',
      tracks.length === 2 ? '[mix]' : tracks[0],
      '-c:a',
      p.format === 'mov' ? 'pcm_s16le' : p.format === 'webm' ? 'libopus' : 'aac',
    )
  if (still) args.push('-frames:v', '1', '-update', '1')
  else args.push('-t', String(length))
  const crf = { standard: 23, high: 18, max: 14 }[p.quality]
  if (p.format === 'mp4')
    args.push(
      '-c:v',
      'libx264',
      '-threads',
      '6',
      '-preset',
      'veryfast',
      '-crf',
      String(crf),
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    )
  if (p.format === 'webm')
    args.push(
      '-c:v',
      'libvpx-vp9',
      '-row-mt',
      '1',
      '-threads',
      '6',
      '-cpu-used',
      '5',
      '-crf',
      String(crf + 10),
      '-b:v',
      '0',
      '-pix_fmt',
      alpha ? 'yuva420p' : 'yuv420p',
    )
  if (p.format === 'mov')
    args.push(
      '-c:v',
      'prores_ks',
      '-threads',
      '4',
      '-profile:v',
      alpha ? '4' : '3',
      '-pix_fmt',
      alpha ? 'yuva444p10le' : 'yuv422p10le',
    )
  ff = spawn('ffmpeg', [...args, file], { stdio: ['pipe', 'ignore', 'pipe'] })
  let error = ''
  ff.stderr.on('data', (buf) => (error = (error + buf).slice(-1024)))
  ff.stdin.on('error', () => {})
  const done = new Promise((resolve) => {
    ff.on('error', (e) => {
      error = e.code === 'ENOENT' ? 'Установите FFmpeg и перезапустите приложение.' : e.message
      resolve(-1)
    })
    ff.on('close', (code) => resolve(code))
  })
  parentPort.on('message', () => ff.kill('SIGKILL'))
  let last = -1
  for (let i = 0; i < frames; i++) {
    // Sample both endpoints so the final encoded frame contains the result.
    const t = still ? Math.min(time, total) : (i * total) / (frames - 1)
    draw(c, p, sim, t, images, alpha)
    if (ff.stdin.destroyed) break
    const pixels = alpha ? Buffer.from(c.getImageData(0, 0, w, bottom).data.buffer) : canvas.data()
    if (!ff.stdin.write(pixels)) {
      try {
        await once(ff.stdin, 'drain')
      } catch {
        break
      }
    }
    const percent = Math.floor((i / frames) * 99)
    if (percent !== last) {
      progress(percent)
      last = percent
    }
  }
  ff.stdin.end()
  if ((await done) !== 0) throw Error(error || 'Ошибка FFmpeg')
}
try {
  await run()
  parentPort.postMessage({ done: true })
} catch (e) {
  ff?.kill()
  parentPort.postMessage({ error: e.message })
} finally {
  parentPort.close()
}
