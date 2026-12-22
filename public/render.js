import {
  TAU,
  rad,
  angle,
  radiusAt,
  gapAt,
  lineWidth,
  slots,
  clamp,
  random,
  timing,
  eventIndex,
} from './engine.js'
const pi = Math.PI
const plurals = new Intl.PluralRules('ru')
function mix(a, b, t) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export function ringColor(p, i) {
  const t = i / Math.max(1, p.count - 1)
  if (p.colorMode === 'rainbow') return 'hsl(' + Math.round(335 + t * 320) + ', 96%, 64%)'
  if (p.colorMode === 'flat') return p.from
  if (p.colorMode === 'alternate') return i % 2 ? p.to : p.from
  return t > 0.5 ? mix(p.mid, p.to, t * 2 - 1) : mix(p.from, p.mid, t * 2)
}
function disk(c, x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}
function halo(c, x, y, r, color, alpha) {
  if (!alpha) return
  c.save()
  c.globalAlpha *= alpha
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  disk(c, x, y, r, g)
  c.restore()
}
export function rings(c, p, start, phase) {
  c.lineCap = 'round'
  const w = lineWidth(p)
  for (let i = p.count - 1; i >= start; i--) {
    const r = radiusAt(p, i),
      gap = gapAt(p, i),
      a = angle(p, i, phase),
      color = ringColor(p, i)
    c.strokeStyle = color
    c.lineWidth = p.ring === 'double' ? w * 0.32 : w
    if (p.ring === 'dash') c.setLineDash([36, Math.max(w * 2, 14)])
    if (p.ring === 'dot') c.setLineDash([0.1, w * 1.85])
    c.beginPath()
    for (let h = 0; h < p.holes; h++) {
      const left = a + (TAU * h) / p.holes + gap / 2,
        right = a + (TAU * (h + 1)) / p.holes - gap / 2
      for (const rr of p.ring === 'double' ? [r - w * 0.34, r + w * 0.34] : [r]) {
        c.moveTo(rr * Math.cos(left), rr * Math.sin(left))
        c.arc(0, 0, rr, left, right)
      }
    }
    c.stroke()
  }
  c.setLineDash([])
}
function polygon(c, n, outer, inner, fill) {
  c.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = (i * pi) / n - pi / 2,
      r = i % 2 ? inner : outer
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  c.closePath()
  c.fillStyle = fill
  c.fill()
}
function ball(c, p, x, y, r, color, skin, img) {
  c.save()
  c.translate(x, y)
  halo(c, 0, 0, 4 * r, color, p.glow * 0.008)
  let fill = color
  if (skin === 'gloss') {
    fill = c.createRadialGradient(-r * 0.38, -r * 0.43, r * 0.08, 0, 0, r)
    fill.addColorStop(0, '#fff')
    fill.addColorStop(0.55, color)
    fill.addColorStop(1, mix(color, '#000000', 0.24))
  }
  disk(c, 0, 0, r, skin === 'football' ? '#ffffff' : fill)
  if (skin === 'image' && img) {
    c.clip()
    c.drawImage(img, -r, -r, r * 2, r * 2)
  } else if (skin === 'smile') {
    for (const s of [-1, 1]) disk(c, s * 0.34 * r, -r * 0.23, r * 0.12, '#16151d')
    c.lineWidth = 0.11 * r
    c.strokeStyle = '#16151d'
    c.beginPath()
    c.arc(0, 0, r * 0.55, 0.25, pi - 0.25)
    c.stroke()
  } else if (skin === 'football') {
    c.clip()
    for (let i = 0; i < 6; i++) {
      c.save()
      c.rotate((TAU * i) / 5)
      if (i) c.translate(0, -r)
      polygon(c, 5, r * 0.42, r * 0.34, '#0a0912')
      c.restore()
    }
  } else if (skin === 'star') polygon(c, 5, r * 0.83, r * 0.36, '#ff9824')
  c.restore()
}
function label(c, text, x, y, size, color, font = 'Arial', max = 920) {
  c.font = 'bold ' + size + 'px "' + font + '"'
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, x, y, max)
}
export function battle(c, p, f, images, ended, sim, step) {
  const r = p.fighterSize
  c.lineWidth = p.threadWidth
  c.lineCap = 'round'
  for (const thread of sim.threads) {
    if (step < thread.start || step >= thread.end) continue
    const i = thread.id * 4
    c.strokeStyle = p['color' + slots[thread.id]]
    c.beginPath()
    c.moveTo(thread.x, thread.y)
    c.lineTo(f[i], f[i + 1])
    c.stroke()
  }
  if (p.arena === 'dash') c.setLineDash([38, 21])
  c.strokeStyle = p.arenaColor
  c.lineWidth = p.arena === 'double' ? 3 : 5
  for (const radius of p.arena === 'double' ? [430, 445] : [430]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, TAU)
    c.stroke()
  }
  c.setLineDash([])
  for (let id = 0; id < p.fighters; id++) {
    const i = id * 4,
      k = slots[id],
      x = f[i],
      y = f[i + 1]
    if (!f[i + 3]) continue
    const color = p['color' + k],
      img = images['avatar' + k]
    ball(c, { ...p, glow: p.glow * 0.24 }, x, y, r, color, img ? 'image' : 'flat', img)
    c.lineWidth = Math.max(2, r * 0.09)
    c.strokeStyle = img ? color : '#ffffff'
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.stroke()
    if (p.showCounts) {
      if (img) disk(c, x, y, r, '#00000066')
      label(c, String(f[i + 2]), x, y + 1, r * 0.96, img ? 'white' : '#131019', 'Arial', r * 1.6)
    }
  }
  if (ended && sim.winner) {
    c.fillStyle = '#040409e6'
    c.fillRect(-405, -62, 810, 124)
    label(
      c,
      'Победа · ' + (p['name' + sim.winner] || sim.winner),
      0,
      0,
      66,
      p['color' + sim.winner],
      p.font,
      770,
    )
  }
}
export function clock(seconds) {
  const n = Math.max(0, Math.round(seconds * 100)),
    two = (n) => String(n).padStart(2, '0')
  return two(Math.floor(n / 6000)) + ':' + two(Math.floor(n / 100) % 60) + '.' + two(n % 100)
}
function sparks(c, p, sim, step, steps) {
  if (!p.particles) return
  const events = sim.events
  for (let i = eventIndex(events, step) - 1; i >= 0; i--) {
    const e = events[i],
      age = (step - e.step) / steps / 0.52
    if (age >= 1) break
    if (e.type === 'bounce') continue
    const rand = random(e.step + i),
      color = e.type === 'pass' ? ringColor(p, e.id) : p['color' + slots[e.id]]
    c.save()
    c.globalAlpha = (1 - age) ** 1.8
    const pass = e.type === 'pass'
    for (let j = 0; j < (pass ? 50 : e.type === 'cut' ? 4 : 25); j++) {
      const a = rand() * TAU
      if (pass && Math.cos((a - e.value) * p.holes) > Math.cos((gapAt(p, e.id) * p.holes) / 2)) continue
      const r = (pass ? radiusAt(p, e.id) : 24) + (rand() * 120 + 20) * age
      disk(
        c,
        (pass ? 0 : e.x) + Math.cos(a) * r,
        (pass ? 0 : e.y) + Math.sin(a) * r + age * age * 40,
        rand() * 4 + 1,
        color,
      )
    }
    c.restore()
  }
}
export function draw(c, p, sim, t, images = {}, alpha = false) {
  const { width: w, height: h } = c.canvas,
    unit = Math.min(w, h) / 1000,
    H = h / unit,
    W = w / unit
  const { duration, steps } = timing(p, sim),
    step = t >= duration ? sim.end + (t - duration) * steps : t * steps
  const duel = p.mode === 'fight',
    f = sim.sample(step),
    ended = t >= duration
  c.save()
  c.clearRect(0, 0, w, h)
  if (!alpha) {
    c.fillStyle = p.bg
    c.fillRect(0, 0, w, h)
  }
  c.scale(unit, unit)
  const portrait = H > 1250,
    wide = W > 1450
  const fit = portrait || wide || (!p.timer && !p.showTitle) ? 0.94 : Math.min(0.94, (H / 1000) * 0.73)
  const size = (fit * p.zoom) / 100
  const box = size * 460,
    cy = clamp((H * p.position) / 100, box, H - box)
  c.save()
  c.translate(W / 2, cy)
  c.scale(size, size)
  if (!duel) {
    if (p.glow > 0) {
      halo(c, 0, 0, 535, p.mid, p.glow * 0.0019)
      halo(c, 0, 0, 154, p.from, p.glow * 0.0016)
    }
    rings(c, p, f[3], f[2])
  }
  if (!duel && p.tail > 0) {
    for (let j = p.tail; j > 0; j--) {
      const u = j / p.tail,
        prev = sim.sample(step - j * 1.85)
      if (step - j * 1.85 < 0) continue
      c.globalAlpha = (1 - u) * 0.55
      disk(c, prev[0], prev[1], p.radius * (1 - u * 0.92), p.trailColor)
    }
    c.globalAlpha = 1
  }
  if (duel) battle(c, p, f, images, ended, sim, step)
  else {
    const away = ended ? Math.min(140, (t - duration) * 240) : 0
    const a = Math.atan2(f[1], f[0])
    ball(c, p, f[0] + away * Math.cos(a), f[1] + away * Math.sin(a), p.radius, p.ball, p.skin, images.image)
  }
  sparks(c, p, sim, step, steps)
  c.restore()
  const tx = wide ? (W / 2 - box) / 2 : W / 2,
    max = wide ? W / 2 - box - 36 : 934
  let raw = duel ? p.fightTitle : p.title
  const sec = +duration.toFixed(2)
  const plural = plurals.select(sec)
  raw = raw.replaceAll(
    '{time} секунд?',
    '{time} ' +
      (!Number.isInteger(sec)
        ? 'секунды'
        : plural === 'one'
          ? 'секунду'
          : plural === 'few'
            ? 'секунды'
            : 'секунд') +
      '?',
  )
  const title = raw
    .replaceAll('{time}', String(+duration.toFixed(2)).replace('.', ','))
    .replaceAll('{a}', () => p.nameA)
    .replaceAll('{b}', () => p.nameB)
    .replaceAll('{rings}', String(p.count))
  const lines = title.split('\n').slice(0, 4)
  const ts = Math.min(p.textSize, wide ? 61 : Math.max(18, (cy - box - 28) / (lines.length * 1.2)))
  const ty = wide ? H * 0.48 : Math.max(ts * lines.length * 0.6, (cy - box) * 0.58)
  if (p.showTitle)
    lines.forEach((line, i) =>
      label(
        c,
        line,
        tx,
        ty + (i - (lines.length - 1) / 2) * ts * 1.16,
        ts,
        i === 0 ? p.text : p.accent,
        p.font,
        max,
      ),
    )
  if (p.timer) {
    const y = wide ? H * 0.5 : Math.min(H - 52, cy + box + (H - cy - box) * 0.4)
    const x = wide ? W - tx : W / 2
    let text
    if (!duel && p.timerStyle === 'collisions') {
      text = String(eventIndex(sim.bounces, step))
    } else if (p.timerStyle === 'count') {
      text = duel ? f.filter((v, i) => i % 4 === 3 && v).length + ' / ' + p.fighters : f[3] + ' / ' + p.count
    } else {
      text = clock(p.timerStyle === 'up' ? Math.min(duration, t) : duration - t)
    }
    label(
      c,
      text,
      x,
      y,
      Math.min(p.timerSize, wide ? 100 : Math.max(24, (H - cy - box) * 0.75)),
      p.text,
      p.font,
      max,
    )
  }
  c.restore()
}
