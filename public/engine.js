export const TAU = Math.PI * 2
export const hz = 240
export const rad = Math.PI / 180
export const palettes = [
  ['Закат', '#ffbc51', '#ff4266', '#9f54ff', '#fff6dd', '#ff684a', '#07060d'],
  ['Неон', '#69edff', '#6970ff', '#ef49ff', '#ecfbff', '#45e5ff', '#050614'],
  ['Лагуна', '#a4fff1', '#00ddd9', '#1774ff', '#caffff', '#22c7ff', '#02101a'],
  ['Лайм', '#f1ff72', '#78f860', '#00b576', '#faffcb', '#bcff51', '#060d09'],
  ['Радуга', '#ff7361', '#ffdf40', '#8554ff', '#ffffff', '#f879ff', '#090714'],
  ['Моно', '#ffffff', '#c5c7d0', '#606372', '#ffffff', '#e3e5ff', '#050507'],
  ['Классика', '#ffffff', '#ffc3c3', '#be252b', '#98f4ff', '#4bdafa', '#000000'],
  ['Сакура', '#ffe6f6', '#ff8fcf', '#e74082', '#fff1fb', '#ff93da', '#160916'],
]
export const defaults = {
  mode: 'escape',
  seed: 140,
  preset: 0,
  auto: false,
  duration: 60,
  hold: 0,
  aspect: '9:16',
  size: 1080,
  fps: 30,
  format: 'mp4',
  quality: 'high',
  transparent: false,
  count: 20,
  inner: 116,
  width: 8,
  gap: 50,
  holes: 1,
  spin: 45,
  offset: 2.6,
  direction: 'cw',
  reverse: false,
  ring: 'solid',
  colorMode: 'gradient',
  from: palettes[0][1],
  mid: palettes[0][2],
  to: palettes[0][3],
  ball: palettes[0][4],
  trailColor: palettes[0][5],
  bg: palettes[0][6],
  radius: 14,
  speed: 405,
  gravity: 490,
  launch: 34,
  skin: 'gloss',
  image: '',
  tail: 29,
  glow: 55,
  particles: true,
  title: 'Успеет ли шарик\nза {time} секунд?',
  fightTitle: 'Кто победит?',
  textSize: 62,
  font: 'Arial',
  text: '#ffffff',
  accent: '#ffab63',
  timer: true,
  timerStyle: 'down',
  showTitle: true,
  timerSize: 62,
  position: 50,
  zoom: 100,
  sound: 'bell',
  volume: 35,
  fighters: 6,
  initialThreads: 14,
  threadWidth: 3,
  fanAngle: 32,
  arenaColor: '#f8f7ff',
  fighterSize: 28,
  showCounts: false,
  nameA: 'Фиалка',
  nameB: 'Бирюза',
  nameC: 'Искра',
  nameD: 'Волна',
  nameE: 'Мята',
  nameF: 'Янтарь',
  nameG: 'Роза',
  nameH: 'Лимон',
  colorA: '#b455ff',
  colorB: '#22eee2',
  colorC: '#ff5454',
  colorD: '#4ba6ff',
  colorE: '#42ff91',
  colorF: '#ff9d36',
  colorG: '#ff5aca',
  colorH: '#ffe85b',
  avatarA: '',
  avatarB: '',
  avatarC: '',
  avatarD: '',
  avatarE: '',
  avatarF: '',
  avatarG: '',
  avatarH: '',
  split: 50,
  fit: 'cover',
  focusX: 50,
  focusY: 50,
  sourceVolume: 100,
  clipLength: 0,
  fightSpeed: 410,
  arena: 'solid',
}
export const bounds = {
  seed: [1, 999999],
  duration: [1, 600],
  hold: [0, 10],
  count: [1, 50],
  inner: [90, 260],
  width: [1, 26],
  gap: [18, 160],
  holes: [1, 4],
  spin: [0, 250],
  offset: [-45, 45],
  radius: [5, 36],
  speed: [120, 1050],
  gravity: [0, 1550],
  launch: [-180, 180],
  tail: [0, 100],
  glow: [0, 100],
  textSize: [25, 110],
  timerSize: [24, 105],
  position: [15, 85],
  zoom: [35, 108],
  volume: [0, 100],
  fighters: [2, 8],
  initialThreads: [1, 32],
  threadWidth: [1, 10],
  fanAngle: [5, 75],
  fighterSize: [15, 54],
  split: [20, 80],
  focusX: [0, 100],
  focusY: [0, 100],
  sourceVolume: [0, 100],
  clipLength: [0, 600],
  fightSpeed: [150, 900],
}
export const options = {
  mode: ['escape', 'fight'],
  aspect: ['9:16', '1:1', '16:9', '4:5', '3:4', '2:1'],
  size: [360, 540, 720, 1080, 1440, 2160],
  fps: [24, 25, 30, 50, 60, 120],
  format: ['mp4', 'webm', 'mov', 'gif', 'png'],
  quality: ['standard', 'high', 'max'],
  direction: ['cw', 'ccw', 'alternate'],
  ring: ['solid', 'dash', 'dot', 'double'],
  colorMode: ['gradient', 'rainbow', 'flat', 'alternate'],
  skin: ['gloss', 'flat', 'smile', 'star', 'football', 'image'],
  font: ['Arial', 'Georgia', 'Verdana', 'Courier New'],
  timerStyle: ['down', 'up', 'count', 'collisions'],
  sound: ['bell', 'pop', 'piano', 'off'],
  fit: ['cover', 'contain'],
  arena: ['solid', 'dash', 'double'],
}
export const slots = 'ABCDEFGH'.split('')
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export function clean(input) {
  const p = { ...defaults }
  for (const k of Object.keys(defaults)) {
    const v = input?.[k]
    if (typeof v !== typeof p[k]) continue
    if (options[k]) {
      if (options[k].includes(v)) p[k] = v
    } else if (bounds[k]) {
      if (Number.isFinite(v)) p[k] = clamp(v, ...bounds[k])
    } else if (typeof v === 'string') {
      if (k === 'image' || k.startsWith('avatar')) {
        if (v.length < 1600000 && /^data:image\/png;base64,[\w+/=]+$/.test(v)) p[k] = v
      } else if (p[k].startsWith('#')) {
        if (/^#[0-9a-f]{6}$/i.test(v)) p[k] = v
      } else p[k] = v.slice(0, k.startsWith('name') ? 18 : 180)
    } else if (typeof v === 'boolean' || Number.isFinite(v)) p[k] = v
  }
  for (const k of ['count', 'holes', 'seed', 'fighters', 'initialThreads', 'split', 'tail'])
    p[k] = Math.round(p[k])
  if (input?.weaponA) {
    if (input.fightTitle === '{a}  VS  {b}') p.fightTitle = defaults.fightTitle
    p.fighterSize = defaults.fighterSize
  }
  if (p.clipLength < 0.2) p.clipLength = 0
  return p
}
export function splitHeight(p, h) {
  return p.clipLength ? 2 * Math.round((h * p.split) / 200) : 0
}
export function dimensions(p) {
  const [w, h] = p.aspect.split(':').map(Number)
  return [w, h].map((n) => Math.round((p.size * n) / Math.min(w, h) / 2) * 2)
}
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const spacing = (p) => (p.count === 1 ? 330 : (438 - p.inner) / (p.count - 1))
export const lineWidth = (p) => Math.min(p.width, spacing(p) * 0.8)
export const radiusAt = (p, i) => (p.count === 1 ? 430 : p.inner + spacing(p) * i)
export const gapAt = (p, i) =>
  Math.min(
    (TAU / p.holes) * 0.88,
    Math.max(p.gap * rad, 2 * Math.asin((p.radius + lineWidth(p) * 0.5 + 1) / radiusAt(p, i)) + 0.095),
  )
export const angle = (p, i, phase) =>
  -Math.PI / 2 +
  i * p.offset * rad +
  phase * (p.direction === 'ccw' || (p.direction === 'alternate' && i % 2) ? -1 : 1)
function escape(p, rand, record, emit) {
  let x = -32,
    y = -13,
    vx = p.speed * Math.cos(p.launch * rad),
    vy = p.speed * Math.sin(p.launch * rad)
  let phase = 0,
    dir = 1,
    index = 0,
    bounces = 0
  record(x, y, phase, index)
  for (let step = 1; step <= hz * 900; step++) {
    phase += (dir * p.spin * rad) / hz
    vy += p.gravity / hz
    x += vx / hz
    y += vy / hz
    const r = radiusAt(p, index) - p.radius - lineWidth(p) * 0.5
    const d = Math.hypot(x, y)
    if (d >= r) {
      const a = Math.atan2(y, x),
        u = (a - angle(p, index, phase)) * p.holes
      const delta = Math.abs(Math.atan2(Math.sin(u), Math.cos(u))) / p.holes
      const margin = Math.asin((p.radius + lineWidth(p) * 0.5) / radiusAt(p, index))
      if (delta <= gapAt(p, index) / 2 - margin) {
        emit(step, 'pass', index, x, y, angle(p, index, phase))
        if (p.reverse) dir *= -1
        index++
        bounces = 0
      } else {
        const nx = x / d,
          ny = y / d,
          dot = vx * nx + vy * ny
        x = nx * (r - 0.05)
        y = ny * (r - 0.05)
        // Preserve kinetic energy at impact with a small seeded variation in rebound angle.
        const v = clamp(Math.hypot(vx, vy), p.speed * 0.88, p.speed * 1.42)
        const incident = Math.atan2(vy - 2 * dot * ny, vx - 2 * dot * nx) - a - Math.PI
        let bend = Math.atan2(Math.sin(incident), Math.cos(incident)) + (rand() - 0.5) * 0.44
        if (++bounces % 7 === 0) bend = (rand() - 0.5) * 2
        const next = a + Math.PI + clamp(bend, -1.14, 1.14)
        vx = Math.cos(next) * v
        vy = Math.sin(next) * v
        emit(step, 'bounce', index, x, y)
      }
    }
    record(x, y, phase, index)
    if (index >= p.count) {
      // Finish only after the trailing edge has cleared the outer circle.
      const limit = radiusAt(p, p.count - 1) + p.radius + lineWidth(p) / 2
      const exitSpeed = Math.max(220, Math.hypot(vx, vy))
      const dx = x / d,
        dy = y / d
      while (Math.hypot(x, y) < limit) {
        x += (dx * exitSpeed) / hz
        y += (dy * exitSpeed) / hz
        record(x, y, phase, index)
      }
      return true
    }
  }
  return false
}

// A thread is a segment from a fixed wall contact to its moving owner.
// Test the nearest point on the segment, not the infinite supporting line.
export function contact(owner, anchor, other, radius) {
  const dx = anchor.x - owner.x,
    dy = anchor.y - owner.y
  const u = clamp(((other.x - owner.x) * dx + (other.y - owner.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  const x = owner.x + dx * u,
    y = owner.y + dy * u
  if ((x - other.x) ** 2 + (y - other.y) ** 2 <= radius * radius) return { x, y }
}
function fight(p, rand, record, emit, threads) {
  const r = p.fighterSize,
    wall = 430 - r
  function attach(f, a, step) {
    const thread = { id: f.id, x: 430 * Math.cos(a), y: 430 * Math.sin(a), start: step, end: Infinity }
    f.live.push(thread)
    threads.push(thread)
    if (step) emit(step, 'bounce', f.id, thread.x, thread.y)
  }
  const players = Array.from({ length: p.fighters }, (_, id) => {
    const a = (TAU * id) / p.fighters - Math.PI / 2
    const d = 235 + rand() * 120,
      theta = a + Math.PI + (rand() - 0.5) * 2.35
    const f = {
      id,
      x: d * Math.cos(a),
      y: d * Math.sin(a),
      vx: p.fightSpeed * Math.cos(theta),
      vy: p.fightSpeed * Math.sin(theta),
      live: [],
    }
    for (let j = 0; j < p.initialThreads; j++) {
      const u = p.initialThreads === 1 ? 0 : j / (p.initialThreads - 1) - 0.5
      attach(f, a + u * Math.min(p.fanAngle * rad, (TAU * 0.94) / p.fighters), 0)
    }
    return f
  })
  let survivors = p.fighters
  const save = () => record(...players.flatMap((f) => [f.x, f.y, f.live.length, Number(!!f.live.length)]))
  save()
  for (let step = 1; step <= hz * 900; step++) {
    const active = players.filter((f) => f.live.length)
    for (const f of active) {
      f.x += f.vx / hz
      f.y += f.vy / hz
    }
    // Equal-mass elastic contact, followed by wall reflection.
    for (let i = 0; i < active.length; i++)
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i],
          b = active[j],
          dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1
        if (d >= 2 * r) continue
        const nx = dx / d,
          ny = dy / d,
          u = (2 * r - d) / 2
        a.x -= nx * u
        a.y -= ny * u
        b.x += nx * u
        b.y += ny * u
        const impulse = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny)
        a.vx -= impulse * nx
        a.vy -= impulse * ny
        b.vx += impulse * nx
        b.vy += impulse * ny
      }
    for (const f of active) {
      const d = Math.hypot(f.x, f.y)
      if (d >= wall) {
        const nx = f.x / d,
          ny = f.y / d,
          v = f.vx * nx + f.vy * ny
        f.x = nx * wall
        f.y = ny * wall
        if (v > 0) {
          const angle = Math.atan2(ny, nx)
          const tilt = clamp(Math.atan2(f.vx * ny - f.vy * nx, v) + (rand() - 0.5) * 0.26, -1.18, 1.18)
          const next = angle + Math.PI + tilt
          f.vx = p.fightSpeed * Math.cos(next)
          f.vy = p.fightSpeed * Math.sin(next)
          attach(f, angle, step)
        }
      }
      const speed = Math.hypot(f.vx, f.vy) || 1
      const scale = clamp(speed, 0.72 * p.fightSpeed, 1.25 * p.fightSpeed) / speed
      f.vx *= scale
      f.vy *= scale
    }
    // At 240 Hz the maximum step is < 5 px, well below the smallest radius.
    for (const owner of active) {
      if (survivors === 1) break
      for (let j = owner.live.length - 1; j >= 0; j--) {
        const thread = owner.live[j]
        for (const other of active) {
          if (owner === other || !other.live.length) continue
          const cut = contact(owner, thread, other, r + p.threadWidth / 2)
          if (!cut) continue
          thread.end = step
          thread.cutter = other.id
          owner.live.splice(j, 1)
          emit(step, 'cut', owner.id, cut.x, cut.y, other.id)
          if (!owner.live.length) {
            survivors--
            emit(step, 'out', owner.id, owner.x, owner.y, other.id)
          }
          break
        }
      }
    }
    save()
    if (survivors === 1) return true
  }
  return false
}
export function simulate(p) {
  const duel = p.mode === 'fight',
    stride = duel ? p.fighters * 4 : 4,
    threads = [],
    events = []
  let data = new Float32Array(stride * hz * 16),
    n = 0
  const record = (...row) => {
    if (n + stride > data.length) {
      const next = new Float32Array(data.length * 2)
      next.set(data)
      data = next
    }
    data.set(row, n)
    n += stride
  }
  const emit = (step, type, id, x, y, value) => events.push({ step, type, id, x, y, value })
  const finished = (duel ? fight : escape)(p, random(p.seed), record, emit, threads)
  const end = n / stride - 1,
    natural = end / hz
  function sample(step) {
    step = clamp(step, 0, end)
    const i = Math.floor(step),
      k = i * stride,
      frac = step - i
    const result = []
    for (let j = 0; j < stride; j++)
      result.push(
        j % 4 === 3 || (duel && j % 4 === 2) || i === end
          ? data[k + j]
          : data[k + j] * (1 - frac) + data[k + j + stride] * frac,
      )
    return result
  }
  return {
    natural,
    end,
    events,
    bounces: duel ? [] : events.filter((event) => event.type === 'bounce'),
    finished,
    sample,
    threads,
    // A swipe can sever many neighboring threads. Give the cluster a single sound.
    sounds: duel
      ? events.filter(
          (e, i) =>
            e.type !== 'cut' ||
            i === 0 ||
            events[i - 1].type !== 'cut' ||
            events[i - 1].step < e.step - hz * 0.055,
        )
      : events,
    winner: duel && finished ? slots.find((_, i) => i < p.fighters && data[n - stride + 4 * i + 3]) : null,
  }
}
export function timing(p, sim) {
  if (p.clipLength) {
    const duration = p.clipLength - Math.min(p.hold, p.clipLength * 0.25)
    return { duration, total: p.clipLength, rate: sim.natural / duration, steps: sim.end / duration }
  }
  const duration = p.auto ? sim.natural : p.duration
  return { duration, total: duration + p.hold, rate: sim.natural / duration, steps: sim.end / duration }
}
export function eventIndex(events, step) {
  let lo = 0,
    hi = events.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (events[mid].step <= step) lo = mid + 1
    else hi = mid
  }
  return lo
}
