import {
  defaults,
  slots,
  splitHeight,
  clean,
  dimensions,
  simulate,
  timing,
  options,
  bounds,
  palettes,
  eventIndex,
  clamp,
} from './engine.js'
import { draw, rings, clock, battle } from './render.js'
import { tone, sampleRate } from './audio.js'
import { estimateBytes, exportSettings, fileSize } from './export-settings.js'
const $ = (s) => document.querySelector(s),
  all = (s) => document.querySelectorAll(s)
function icon(key) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    lucide[key]
      .map(
        ([tag, atts]) =>
          '<' +
          tag +
          ' ' +
          Object.entries(atts)
            .map(([k, v]) => k + '="' + v + '"')
            .join(' ') +
          '/>',
      )
      .join('') +
    '</svg>'
  )
}
all('[data-icon]').forEach((n) => (n.innerHTML = icon(n.dataset.icon)))
const escape = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const num = (n) => Number(n.toFixed(2)).toString().replace('.', ',')
const preview = $('#preview'),
  ctx = preview.getContext('2d'),
  modal = $('#modal')
let p = { ...defaults },
  name = 'Новый проект',
  tab = 0,
  sim,
  tm,
  t = 0,
  playing = false,
  last = 0,
  speed = 1,
  loop = false,
  muted = false,
  audio
let images = {},
  before = [],
  after = [],
  groupKey,
  groupTime,
  noticeTimer,
  saveTimer,
  db,
  uploadKey,
  controller
const physics = new Set([
  'seed',
  'mode',
  'count',
  'inner',
  'width',
  'gap',
  'holes',
  'spin',
  'offset',
  'direction',
  'reverse',
  'radius',
  'speed',
  'gravity',
  'launch',
  'fighters',
  'initialThreads',
  'fanAngle',
  'threadWidth',
  'fighterSize',
  'fightSpeed',
])
function notify(message) {
  $('#notice').textContent = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 3200)
}
const source = $('#source'),
  composition = $('#composition')
let clip = null,
  attached = null,
  storedClip = null,
  fighterIndex = 0
const snapshot = () => ({ p: { ...p }, name, clip })
function record(key) {
  const now = Date.now()
  if (!key || groupKey !== key || now - groupTime > 700) {
    before.push(snapshot())
    if (before.length > 70) before.shift()
  }
  groupKey = key
  groupTime = now
  after = []
}
function changed() {
  $('#undo').disabled = !before.length
  $('#redo').disabled = !after.length
  clearTimeout(saveTimer)
  $('#saved').textContent = 'Сохранение…'
  saveTimer = setTimeout(save, 300)
}
function save() {
  if (!db) {
    $('#saved').textContent = 'Без автосохранения'
    return
  }
  const tx = db.transaction('state', 'readwrite')
  const store = tx.objectStore('state')
  store.put({ p, name }, 'last')
  if (storedClip !== clip) {
    if (clip) store.put(clip, 'video')
    else store.delete('video')
    storedClip = clip
  }
  tx.oncomplete = () => ($('#saved').innerHTML = icon('CloudCheck') + 'Сохранено')
  tx.onabort = () => {
    storedClip = undefined
    $('#saved').textContent = 'Ошибка сохранения'
  }
}
async function load() {
  try {
    const state = await new Promise((resolve, reject) => {
      const req = indexedDB.open('orbit-studio', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('state')
      req.onerror = reject
      req.onsuccess = () => {
        db = req.result
        const store = db.transaction('state').objectStore('state')
        const input = store.get('video')
        input.onsuccess = () => {
          storedClip = clip = input.result || null
        }
        const result = store.get('last')
        result.onsuccess = () => resolve(result.result)
        result.onerror = reject
      }
    })
    if (state) {
      name = state.name
      p = clean(state.p)
      if (!clip) p.clipLength = 0
    }
  } catch {}
  refresh()
}
window.addEventListener('pagehide', save)
function reloadImages() {
  images = {}
  for (const k of ['image', 'avatarA', 'avatarB']) {
    if (!p[k]) continue
    const img = new Image(),
      data = p[k]
    img.onload = () => {
      if (data === p[k]) {
        images[k] = img
        paint()
      }
    }
    img.src = data
  }
}
function undo(redo = false) {
  const stack = redo ? after : before
  if (!stack.length) return
  ;(redo ? before : after).push(snapshot())
  const state = stack.pop()
  if (p.mode !== state.p.mode) tab = 0
  clip = state.clip
  p = state.p
  name = state.name
  groupKey = null
  refresh(true)
}
function refresh(keep = false) {
  pause()
  if (!keep) t = 0
  if (clip !== attached) {
    if (source.src) URL.revokeObjectURL(source.src)
    attached = clip
    source.hidden = $('#seam').hidden = !clip
    if (clip) source.src = URL.createObjectURL(clip)
    else {
      source.removeAttribute('src')
      source.load()
    }
    $('#addVideo span').textContent = clip ? 'Заменить видео' : 'Добавить видео'
  }
  syncSource()
  $('#name').value = name
  sizeName()
  reloadImages()
  library()
  props()
  recalculate()
  changed()
}
function sizeName() {
  ctx.font = '700 14px Manrope,Arial'
  $('#name').style.width = Math.ceil(ctx.measureText($('#name').value).width + 11) + 'px'
}
function calcDuration() {
  tm = timing(p, sim)
  t = Math.min(t, tm.total)
  $('#total').textContent = clock(tm.total)
  const input = $('#seconds')
  if (input) {
    if (document.activeElement !== input) input.value = +tm.duration.toFixed(2)
    input.style.width = Math.max(2.2, input.value.length + 0.2) + 'ch'
  }
  $('#timing').innerHTML = sim.finished
    ? icon('Timer') +
      'По физике ' +
      num(sim.natural) +
      ' с  ·  Темп ' +
      num(tm.rate) +
      '×' +
      (tm.total > tm.duration ? '  ·  Финал ' + num(tm.total - tm.duration) + ' с' : '')
    : 'Нет финиша за 15 минут. Измените физику.'
  $('#export').disabled = !sim.finished
  const n = $('#stage').clientWidth > 540 ? 6 : 4
  $('#ticks').innerHTML = Array.from(
    { length: n + 1 },
    (_, i) => '<span>' + clock((tm.total * i) / n).slice(0, tm.total < 6 ? 8 : 5) + '</span>',
  ).join('')
  $('#events').innerHTML = sim.events
    .filter((e) => e.type === 'pass' || e.type === 'out')
    .map((e) => '<b style="left:' + Math.min(99.9, (e.step / tm.steps / tm.total) * 100) + '%"></b>')
    .join('')
}
function recalculate() {
  sim = simulate(p)
  calcDuration()
  resize()
}
function resize() {
  const [w, h] = dimensions(p)
  $('#ratio').textContent = p.aspect
  $('#aspect').value = p.aspect
  $('#dimensions').textContent = w + ' × ' + h + '  ·  ' + p.fps + ' fps'
  const scale = 720 / p.size,
    top = splitHeight(p, h)
  const pw = Math.round(w * scale),
    ph = Math.round((h - top) * scale)
  if (preview.width !== pw || preview.height !== ph) {
    preview.width = pw
    preview.height = ph
  }
  composition.style.setProperty('--ratio', w / h)
  composition.style.setProperty('--split', (top / h) * 100 + '%')
  if (clip) {
    source.style.objectFit = p.fit
    source.style.objectPosition = p.fit === 'contain' ? 'center' : p.focusX + '% ' + p.focusY + '%'
  }
  paint()
}
function syncSource() {
  if (!clip) return
  source.volume = p.sourceVolume / 100
  source.muted = muted || p.sourceVolume === 0
  source.playbackRate = speed
  if (source.readyState && Math.abs(source.currentTime - t) > 0.001) source.currentTime = t
}
function playSource() {
  syncSource()
  source.play().catch((e) => {
    if (e.name !== 'AbortError') {
      pause()
      notify('Не удалось воспроизвести видео')
    }
  })
}
source.onloadedmetadata = syncSource
function paint() {
  if (!playing && clip) syncSource()
  draw(ctx, p, sim, t, images)
  $('#clock').textContent = clock(t)
  $('#seek').value = t / tm.total
  $('#progress').style.width = $('#head').style.left = (t / tm.total) * 100 + '%'
}
function pause() {
  playing = false
  source.pause()
  $('#play').innerHTML = icon('Play')
}
function togglePlay() {
  if (playing) {
    pause()
    return
  }
  if (t >= tm.total) t = 0
  if (!audio && window.AudioContext) audio = new AudioContext()
  audio?.resume()
  playing = true
  if (clip) playSource()
  last = performance.now()
  $('#play').innerHTML = icon('Pause')
}
function frame(now) {
  if (playing && sim) {
    const prev = t
    t = clip
      ? source.ended
        ? tm.total
        : Math.min(tm.total, source.currentTime)
      : clamp(t + (Math.max(0, now - last) / 1000) * speed, 0, tm.total)
    last = now
    if (audio && !muted && p.sound !== 'off' && p.volume) {
      const end = eventIndex(sim.sounds, t * tm.steps + 0.00001)
      for (let i = Math.max(end - 4, eventIndex(sim.sounds, prev * tm.steps + 0.00001)); i < end; i++) {
        const samples = tone(sim.sounds[i], p),
          buffer = audio.createBuffer(1, samples.length, sampleRate)
        buffer.copyToChannel(samples, 0)
        const source = audio.createBufferSource()
        source.buffer = buffer
        source.connect(audio.destination)
        source.start()
      }
    }
    paint()
    if (t >= tm.total) {
      if (loop) {
        t = 0
        if (clip) playSource()
      } else pause()
    }
  }
  requestAnimationFrame(frame)
}
function palette(i) {
  const [, from, mid, to, ball, trailColor, bg] = palettes[i]
  return {
    from,
    mid,
    to,
    ball,
    trailColor,
    bg,
    preset: i,
    accent: i === 0 ? '#ffab63' : from,
    colorMode: i === 4 ? 'rainbow' : 'gradient',
    ...Object.fromEntries(
      slots.map((k, j) => [
        'color' + k,
        i === 0
          ? defaults['color' + k]
          : i === 4
            ? defaults['color' + slots[(j + 2) % 8]]
            : [from, to, mid, trailColor, ball, from, mid, to][j],
      ]),
    ),
  }
}
const presetShapes = [
  [2.6, 1, 'solid', 20, 50],
  [13, 1, 'solid', 15, 66],
  [-4, 2, 'solid', 13, 50],
  [8, 3, 'solid', 12, 41],
  [-2.5, 1, 'solid', 18, 54],
  [0, 2, 'dash', 8, 55],
  [0, 1, 'solid', 22, 39],
  [-12, 1, 'double', 10, 72],
]
function applyPreset(i) {
  const [offset, holes, ring, count, gap] = presetShapes[i]
  Object.assign(p, palette(i), {
    offset,
    holes,
    ring,
    count,
    gap,
    width: i === 6 ? 6 : i === 0 ? 8 : 11,
    arena: i === 5 ? 'dash' : i === 7 ? 'double' : 'solid',
  })
}
function library() {
  $('#modes').innerHTML = ['Побег из колец', 'Fight Circles']
    .map(
      (label, i) =>
        '<button data-mode="' +
        (i ? 'fight' : 'escape') +
        '" class="mode ' +
        ((p.mode === 'fight') === !!i ? 'selected' : '') +
        '">' +
        icon(i ? 'Waypoints' : 'Orbit') +
        label +
        '</button>',
    )
    .join('')
  $('#presets').innerHTML = palettes
    .map(
      ([name], i) =>
        '<button class="preset ' +
        (p.preset === i ? 'selected' : '') +
        '" data-preset="' +
        i +
        '"><canvas width="320" height="240"></canvas>' +
        name +
        (p.preset === i ? '<i>' + icon('Check') + '</i>' : '') +
        '</button>',
    )
    .join('')
  all('.preset canvas').forEach((el, i) => {
    const c = el.getContext('2d'),
      [offset, holes, ring, count, gap] = presetShapes[i]
    const style = {
      ...defaults,
      ...palette(i),
      offset,
      holes,
      ring,
      count: Math.min(12, count),
      gap,
      width: 17,
      inner: 95,
    }
    c.fillStyle = style.bg
    c.fillRect(0, 0, 320, 240)
    c.translate(160, 120)
    c.scale(0.212, 0.212)
    if (p.mode === 'fight') {
      const corners = [-1.6, 0.5, 2.8],
        threads = [],
        f = []
      for (const [id, a] of corners.entries()) {
        f.push(Math.cos(a) * 225, Math.sin(a) * 225, 6, 1)
        for (let j = -3; j <= 3; j++)
          threads.push({
            id,
            x: 430 * Math.cos(a + j * 0.14),
            y: 430 * Math.sin(a + j * 0.14),
            start: 0,
            end: Infinity,
          })
      }
      battle(c, { ...style, fighters: 3, fighterSize: 52, threadWidth: 7 }, f, {}, false, { threads }, 0)
    } else {
      rings(c, style, 0, i === 6 ? 0 : -0.38)
      c.fillStyle = style.ball
      c.shadowColor = style.trailColor
      c.shadowBlur = 14
      c.beginPath()
      c.arc(0, 0, 32, 0, Math.PI * 2)
      c.fill()
    }
  })
}
const row = (label, html, cls = '') =>
  '<div class="row ' + cls + '"><span>' + label + '</span>' + html + '</div>'
const group = (title, html) =>
  '<div class="group">' + (title ? '<h3>' + title + '</h3>' : '') + html + '</div>'
function toggle(k, label = '') {
  return (
    '<label class="switch">' +
    label +
    '<input role="switch" type="checkbox" aria-label="' +
    (label || k) +
    '" data-k="' +
    k +
    '" ' +
    (p[k] ? 'checked' : '') +
    '></label>'
  )
}
function range(k, label, unit = '', step = 1) {
  const [min, max] = bounds[k],
    attr =
      ' min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" data-k="' +
      k +
      '" value="' +
      p[k] +
      '" aria-label="' +
      label +
      '"'
  return (
    '<div class="range"><div class="rowlabel"><span>' +
    label +
    '</span><label class="num"><input type="number"' +
    attr +
    '>' +
    unit +
    '</label></div><input type="range" class="slider" style="--amount:' +
    percent(k) +
    '%"' +
    attr +
    '></div>'
  )
}
function percent(k) {
  const [a, b] = bounds[k]
  return ((p[k] - a) / (b - a)) * 100
}
function select(k, labels = options[k], label = k) {
  return (
    '<label class="select"><select aria-label="' +
    label +
    '" data-k="' +
    k +
    '">' +
    options[k]
      .map((v, i) => {
        if (labels[i] == null) return ''
        return '<option value="' + v + '" ' + (v === p[k] ? 'selected' : '') + '>' + labels[i] + '</option>'
      })
      .join('') +
    '</select>' +
    icon('ChevronDown') +
    '</label>'
  )
}
function segment(k, labels) {
  return (
    '<div class="seg">' +
    options[k]
      .map(
        (v, i) =>
          '<button data-field="' +
          k +
          '" data-value="' +
          v +
          '" class="' +
          (p[k] === v ? 'active' : '') +
          '">' +
          labels[i] +
          '</button>',
      )
      .join('') +
    '</div>'
  )
}
function color(k, mini = false) {
  return (
    '<label class="color"><input aria-label="' +
    k +
    '" type="color" value="' +
    p[k] +
    '" data-k="' +
    k +
    '">' +
    (mini ? '' : '<span>' + p[k].toUpperCase() + '</span>') +
    '</label>'
  )
}
function upload(k) {
  return row(
    'Свой скин',
    '<button class="outline" data-upload="' +
      k +
      '">' +
      icon('ImagePlus') +
      (p[k] ? 'Заменить' : 'Загрузить') +
      '</button>' +
      (p[k] ? '<button data-clear="' + k + '" title="Убрать">' + icon('X') + '</button>' : ''),
  )
}
function gradient() {
  return p.colorMode === 'rainbow'
    ? 'linear-gradient(90deg,#ff4767,#ff0,#4f8,#3ef,#f4f)'
    : 'linear-gradient(90deg,' + p.from + ',' + p.mid + ',' + p.to + ')'
}
function randomizeGradient() {
  // Space the three stops along one arc of the color wheel.
  const hue = Math.random() * 360
  const spread = (35 + Math.random() * 60) * (Math.random() < 0.5 ? -1 : 1)
  const color = (angle, lightness) => {
    ctx.fillStyle = `hsl(${angle}, 95%, ${lightness}%)`
    return ctx.fillStyle
  }
  record()
  ctx.save()
  p.from = color(hue - spread, 74)
  p.mid = color(hue, 60)
  p.to = color(hue + spread, 54)
  ctx.restore()
  p.colorMode = 'gradient'
  p.preset = -1
  library()
  props()
  paint()
  changed()
  $('#randomGradient').focus({ preventScroll: true })
}
function ringProps() {
  return (
    group(
      '',
      row('Тип колец', select('ring', ['Сплошные', 'Штрихи', 'Точки', 'Двойные'])) +
        range('count', 'Количество') +
        range('width', 'Толщина', 'px') +
        range('gap', 'Ширина проёма', '°') +
        range('holes', 'Проёмов в кольце') +
        range('inner', 'Внутренний радиус', 'px'),
    ) +
    group(
      'Вращение',
      segment('direction', ['По часовой', 'Против', 'Чередовать']) +
        row('Реверс при проходе', toggle('reverse')) +
        range('spin', 'Скорость', '°/с') +
        range('offset', 'Сдвиг колец', '°', 0.1),
    ) +
    group(
      'Цвет колец',
      row('Заливка', select('colorMode', ['Градиент', 'Радуга', 'Один цвет', 'Через одно'])) +
        '<div class="swatches">' +
        (p.colorMode === 'rainbow'
          ? ''
          : color('from', true) +
            (p.colorMode === 'gradient' ? color('mid', true) : '') +
            (p.colorMode === 'flat' ? '' : color('to', true))) +
        (['gradient', 'rainbow'].includes(p.colorMode)
          ? '<div id="gradient" style="background:' + gradient() + '"></div>'
          : '') +
        '</div>' +
        '<button class="outline full" id="randomGradient">' +
        icon('Shuffle') +
        'Случайный градиент</button>',
    ) +
    '<p class="hint">Для плотных колец толщина и проём автоматически подстраиваются под шарик и расстояние между линиями.</p>'
  )
}
function seed() {
  return row(
    'Вариант траектории',
    '<label class="num"><input style="width:60px" type="number" min="1" max="999999" data-k="seed" value="' +
      p.seed +
      '"></label><button id="reroll" title="Другая траектория">' +
      icon('Shuffle') +
      '</button>',
  )
}
function ballProps() {
  return (
    group(
      '',
      row('Скин', select('skin', ['Глянцевый', 'Матовый', 'Смайлик', 'Звезда', 'Футбол', 'Картинка'])) +
        upload('image') +
        row('Цвет шарика', color('ball')) +
        range('radius', 'Радиус', 'px') +
        range('tail', 'Длина следа') +
        row('Цвет следа', color('trailColor')),
    ) +
    group(
      'Физика',
      range('speed', 'Начальная скорость', 'px/с') +
        range('gravity', 'Гравитация', 'px/с²') +
        range('launch', 'Угол старта', '°') +
        seed(),
    )
  )
}
function fighters() {
  fighterIndex = Math.min(fighterIndex, p.fighters - 1)
  const k = slots[fighterIndex]
  return (
    group(
      '',
      range('fighters', 'Шарики') +
        range('initialThreads', 'Стартовых нитей') +
        '<p class="hint">Удар о стенку добавляет нить. Другой шарик перерезает её при касании. Без нитей шарик выбывает.</p>',
    ) +
    group(
      'Шарики',
      '<div class="fighterList">' +
        slots
          .slice(0, p.fighters)
          .map(
            (key, i) =>
              '<button data-fighter="' +
              i +
              '" title="' +
              escape(p['name' + key]) +
              '" class="' +
              (i === fighterIndex ? 'active' : '') +
              '"><i style="background:' +
              p['color' + key] +
              '"></i>' +
              (i + 1) +
              '</button>',
          )
          .join('') +
        '</div>' +
        '<label>Имя шарика<input class="txt" data-k="name' +
        k +
        '" maxlength="18" value="' +
        escape(p['name' + k]) +
        '"></label>' +
        row('Цвет и нити', color('color' + k)) +
        upload('avatar' + k),
    ) +
    row('Показывать число нитей', toggle('showCounts'))
  )
}
function arena() {
  return group(
    '',
    row('Ограждение', select('arena', ['Сплошное', 'Штрихи', 'Двойное'])) +
      row('Цвет границы', color('arenaColor')) +
      range('fighterSize', 'Радиус шарика', 'px') +
      range('fightSpeed', 'Скорость', 'px/с') +
      range('threadWidth', 'Толщина нитей', 'px') +
      range('fanAngle', 'Размах веера', '°') +
      seed(),
  )
}
function scene() {
  const duel = p.mode === 'fight',
    k = duel ? 'fightTitle' : 'title'
  return (
    group(
      '',
      row('Фон', color('bg')) +
        range('zoom', 'Масштаб', '%') +
        range('position', 'По вертикали', '%') +
        range('glow', 'Свечение', '%') +
        row('Частицы', toggle('particles')),
    ) +
    group(
      'Текст',
      row('Заголовок', toggle('showTitle')) +
        '<textarea maxlength="180" rows="3" data-k="' +
        k +
        '">' +
        escape(p[k]) +
        '</textarea><p class="hint">{time} — длительность, ' +
        (duel ? '{a} и {b} — имена' : '{rings} — число колец') +
        '</p>' +
        row('Шрифт', select('font')) +
        row('Текст', color('text')) +
        row('Со второй строки', color('accent')) +
        range('textSize', 'Размер текста', 'px') +
        row('Таймер', toggle('timer')) +
        row(
          'Режим',
          select(
            'timerStyle',
            ['Обратный', 'Секундомер', duel ? 'Осталось' : 'Кольца', duel ? null : 'Столкновения'],
            'Режим таймера',
          ),
        ) +
        range('timerSize', 'Размер таймера', 'px'),
    ) +
    group(
      'Финал',
      range('hold', 'Пауза после финиша', 'с', 0.1) +
        (clip ? '<p class="hint">Пауза входит в длину видео и занимает до четверти ролика.</p>' : ''),
    )
  )
}
function sound() {
  return (
    group(
      '',
      (clip ? range('sourceVolume', 'Звук видео', '%') : '') +
        row('При ударе', select('sound', ['Колокольчик', 'Поп', 'Пианино', 'Без звука'])) +
        range('volume', 'Звук анимации', '%'),
    ) +
    '<p class="hint">Эти настройки действуют в ролике и при просмотре. Кнопка у плеера отключает звук только в редакторе.</p>'
  )
}
function videoProps() {
  return (
    '<div class="mediaName">' +
    icon('Film') +
    '<div><strong>' +
    escape(clip.name) +
    '</strong><small>' +
    clock(p.clipLength) +
    ' · По длине видео</small></div><button id="removeVideo" title="Убрать видео">' +
    icon('X') +
    '</button></div>' +
    range('split', 'Высота видео', '%') +
    segment('fit', ['Заполнить', 'Вписать']) +
    (p.fit === 'cover'
      ? '<details><summary>Положение видео</summary>' +
        range('focusX', 'По горизонтали', '%') +
        range('focusY', 'По вертикали', '%') +
        '</details>'
      : '') +
    '<div id="timing"></div>'
  )
}
function props() {
  const duel = p.mode === 'fight'
  $('#duration').innerHTML = clip
    ? videoProps()
    : row(
        'Длительность',
        '<button id="fitMedia" title="Взять длительность аудио или видео" aria-label="Взять длительность из файла">' +
          icon('FileClock') +
          '</button>' +
          toggle('auto', 'Авто'),
        'tight',
      ) +
      '<div class="durationBox"><button data-delta="-1" title="Минус секунда">' +
      icon('Minus') +
      '</button><div><input id="seconds" aria-label="Длительность в секундах" data-k="duration" type="number" min="1" max="600" step="0.1" value="' +
      p.duration +
      '" ' +
      (p.auto ? 'readonly' : '') +
      '> с</div><button data-delta="1" title="Плюс секунда">' +
      icon('Plus') +
      '</button></div><div id="timing" title="Авто использует время симуляции. Заданное время меняет темп всей сцены."></div>'
  $('#tabs').innerHTML = (duel ? ['Бойцы', 'Арена', 'Сцена', 'Звук'] : ['Кольца', 'Шарик', 'Сцена', 'Звук'])
    .map(
      (s, i) => '<button data-tab="' + i + '" class="' + (i === tab ? 'active' : '') + '">' + s + '</button>',
    )
    .join('')
  $('#props').innerHTML = [duel ? fighters : ringProps, duel ? arena : ballProps, scene, sound][tab]()
  if (sim) calcDuration()
}
function edit(k, v, source) {
  if (v === p[k]) return
  record(k)
  p[k] = v
  if (
    ['from', 'mid', 'to', 'colorMode', 'bg', 'ring', 'arena', ...slots.map((id) => 'color' + id)].includes(
      k,
    ) &&
    p.preset !== -1
  ) {
    p.preset = -1
    library()
  }
  if (k === 'auto' && !v) p.duration = clamp(+tm.duration.toFixed(2), 1, 600)
  if (['auto', 'colorMode', 'direction'].includes(k)) props()
  if (k === 'fit') props()
  if (k === 'sourceVolume') syncSource()
  if (k.startsWith('color') && k.length === 6) {
    const swatch = $('[data-fighter="' + slots.indexOf(k[5]) + '"] i')
    if (swatch) swatch.style.background = v
  }
  if (k === 'skin' && v === 'image' && !p.image) chooseImage('image')
  for (const el of all('[data-k="' + k + '"]')) {
    if (el !== source) el.value = v
    if (el.type === 'range') el.style.setProperty('--amount', percent(k) + '%')
    if (el.type === 'color' && el.nextElementSibling) el.nextElementSibling.textContent = v.toUpperCase()
  }
  if ($('#gradient')) $('#gradient').style.background = gradient()
  if (physics.has(k)) recalculate()
  else if (['duration', 'auto', 'hold'].includes(k)) {
    calcDuration()
    paint()
  } else if (['aspect', 'size', 'fps', 'split', 'fit', 'focusX', 'focusY'].includes(k)) resize()
  else paint()
  changed()
}
document.addEventListener('input', (e) => {
  const el = e.target,
    k = el.dataset.k
  if (!k) return
  let v = el.type === 'checkbox' ? el.checked : el.value
  if (typeof p[k] === 'number') {
    if (v === '' || !Number.isFinite(+v)) return
    v = +v
    if (bounds[k]) v = clamp(v, ...bounds[k])
    if (['count', 'holes', 'tail', 'seed', 'fighters', 'initialThreads', 'split'].includes(k))
      v = Math.round(v)
  }
  edit(k, v, el)
  if (modal.open && $('#startRender')) {
    if (k === 'format' && v === 'gif') {
      p.size = Math.min(720, p.size)
      p.fps = Math.min(30, p.fps)
      resize()
    }
    exportDialog()
  }
})
document.addEventListener('change', (e) => {
  if (e.target.dataset.k === 'fighters') props()
})
document.addEventListener('focusout', (e) => {
  const k = e.target.dataset.k
  if (k && e.target.type === 'number') e.target.value = +(k === 'duration' ? tm.duration : p[k]).toFixed(2)
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset
  if (d.fighter !== undefined) {
    fighterIndex = +d.fighter
    props()
  }
  if (b.id === 'removeVideo') {
    record()
    clip = null
    p.clipLength = 0
    refresh()
  }
  if (d.tab !== undefined) {
    tab = +d.tab
    props()
  }
  if (d.mode && d.mode !== p.mode) {
    record()
    p.mode = d.mode
    tab = 0
    p.hold = d.mode === 'fight' ? 2 : 0
    refresh()
    $('#inspector').scrollTop = 0
  }
  if (d.preset !== undefined) {
    record()
    applyPreset(+d.preset)
    refresh()
  }
  if (d.delta) {
    record('duration')
    p.duration = clamp(+(tm.duration + Number(d.delta)).toFixed(2), 1, 600)
    if (p.auto) {
      p.auto = false
      props()
    }
    calcDuration()
    paint()
    changed()
  }
  if (d.field) edit(d.field, d.value)
  if (d.upload) chooseImage(d.upload)
  if (d.clear) {
    record()
    p[d.clear] = ''
    if (d.clear === 'image') p.skin = 'gloss'
    refresh(true)
  }
  if (b.id === 'reroll') edit('seed', Math.floor(Math.random() * 999999) + 1)
  if (b.id === 'randomGradient') randomizeGradient()
  if (b.id === 'fitMedia') $('#durationFile').click()
  if (d.close !== undefined) modal.close()
})
$('#name').oninput = (e) => {
  record('name')
  name = e.target.value
  sizeName()
  changed()
}
$('#name').onchange = () => {
  name = name.trim() || 'Новый проект'
  $('#name').value = name
  sizeName()
  changed()
}
$('#rename').onclick = () => $('#name').select()
$('#undo').onclick = () => undo()
$('#redo').onclick = () => undo(true)
$('#random').onclick = () => {
  record()
  applyPreset((Math.max(0, p.preset) + 1 + Math.floor(Math.random() * 7)) % 8)
  p.seed = 1 + Math.floor(Math.random() * 999999)
  if (p.mode === 'fight') {
    p.fanAngle = 20 + Math.floor(Math.random() * 32)
    p.initialThreads = 8 + Math.floor(Math.random() * 15)
  } else {
    p.direction = options.direction[Math.floor(Math.random() * 3)]
    p.reverse = Math.random() > 0.5
  }
  refresh()
}
$('#aspect').innerHTML = options.aspect.map((s) => '<option>' + s + '</option>').join('')
$('#aspect').onchange = (e) => edit('aspect', e.target.value)
$('#seek').oninput = (e) => {
  t = tm.total * Number(e.target.value)
  syncSource()
  last = performance.now()
  paint()
}
$('#restart').onclick = () => {
  t = 0
  syncSource()
  last = performance.now()
  paint()
}
$('#play').onclick = preview.onclick = source.onclick = togglePlay
$('#loop').onclick = () => $('#loop').classList.toggle('active', (loop = !loop))
$('#mute').innerHTML = icon('Volume2')
$('#mute').onclick = () => {
  muted = !muted
  if (clip) source.muted = muted || p.sourceVolume === 0
  $('#mute').innerHTML = icon(muted ? 'VolumeX' : 'Volume2')
  $('#mute').classList.toggle('active', muted)
}
$('#speed').onchange = (e) => {
  speed = +e.target.value
  if (clip) source.playbackRate = speed
  $('#rate').textContent = speed + '×'
}
$('#expand').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await $('#stage').requestFullscreen()
}
document.onfullscreenchange = () =>
  ($('#expand').innerHTML = icon(document.fullscreenElement ? 'Minimize' : 'Maximize'))
window.addEventListener('resize', () => {
  if (sim) calcDuration()
})
document.addEventListener('keydown', (e) => {
  if (modal.open) return
  if (e.target.matches('input:not([type=range]),textarea,select')) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur()
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    togglePlay()
  }
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
    e.preventDefault()
    undo(e.shiftKey)
  }
  if ((e.metaKey || e.ctrlKey) && e.code === 'KeyS') {
    e.preventDefault()
    $('#save').click()
  }
  if (['ArrowLeft', 'ArrowRight'].includes(e.key) && !e.target.matches('input')) {
    e.preventDefault()
    pause()
    t = clamp(t + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / p.fps), 0, tm.total)
    paint()
  }
})
function download(url, ext) {
  const a = document.createElement('a')
  a.href = url
  a.download = (name || 'Orbit') + '.' + ext
  document.body.append(a)
  a.click()
  a.remove()
}
$('#save').onclick = () => {
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          { version: 2, p, name, video: clip ? { name: clip.name, size: clip.size } : null },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  )
  download(url, 'json')
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
$('#open').onclick = () => $('#projectFile').click()
$('#projectFile').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (file.size > 10000000) throw Error()
    const result = JSON.parse(await file.text())
    if (!result.p || !options.mode.includes(result.p.mode)) throw Error()
    record()
    p = clean(result.p)
    if (!result.video || clip?.name !== result.video.name || clip?.size !== result.video.size) {
      clip = null
      if (p.clipLength) {
        p.duration = Math.max(1, p.clipLength)
        p.auto = false
        p.clipLength = 0
      }
    }
    name = String(result.name || 'Проект').slice(0, 40)
    tab = 0
    refresh()
    notify(result.video && !clip ? 'Добавьте видео «' + result.video.name + '» заново' : 'Проект открыт')
  } catch {
    notify('Не удалось прочитать проект Orbit Studio')
  }
}
function chooseImage(key) {
  uploadKey = key
  $('#imageFile').click()
}
$('#imageFile').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw Error()
    const bitmap = await createImageBitmap(file),
      s = Math.min(bitmap.width, bitmap.height)
    const el = document.createElement('canvas')
    el.width = el.height = 384
    el.getContext('2d').drawImage(
      bitmap,
      (bitmap.width - s) / 2,
      (bitmap.height - s) / 2,
      s,
      s,
      0,
      0,
      384,
      384,
    )
    bitmap.close()
    record()
    p[uploadKey] = el.toDataURL()
    if (uploadKey === 'image') p.skin = 'image'
    refresh(true)
  } catch {
    notify('Выберите изображение PNG, JPG или WebP')
  }
}
function showDialog(title, content) {
  modal.innerHTML =
    '<div class="heading"><h2>' +
    title +
    '</h2><button data-close title="Закрыть">' +
    icon('X') +
    '</button></div>' +
    content
  if (!modal.open) modal.showModal()
}
$('#reset').onclick = () => {
  showDialog(
    'Сбросить настройки?',
    '<p>Вернутся исходные параметры и оформление сцены. Изменение можно отменить.</p><div class="actions"><button data-close>Отмена</button><button class="orange" id="confirm">Сбросить</button></div>',
  )
  $('#confirm').onclick = () => {
    record()
    p = { ...defaults, mode: p.mode, clipLength: p.clipLength, hold: p.mode === 'fight' ? 2 : 0 }
    refresh()
    modal.close()
  }
}
function exportDialog() {
  pause()
  const gif = p.format === 'gif',
    still = p.format === 'png'
  const { width, height, frames } = exportSettings(p, tm.total)
  const info =
    width +
    ' × ' +
    height +
    ' px · ' +
    (still ? 'Кадр ' + clock(t) : num(tm.total) + ' с · ' + frames.toLocaleString('ru-RU') + ' кадров')
  showDialog(
    'Экспорт',
    row(
      'Формат',
      select('format', ['MP4 · H.264', 'WebM · VP9', 'MOV · ProRes', 'GIF', 'PNG · текущий кадр']),
    ) +
      row('Пропорции', select('aspect')) +
      row(
        'Разрешение',
        select(
          'size',
          options.size.map((s) => s + 'p'),
        ),
      ) +
      (still
        ? ''
        : row(
            'Частота кадров',
            select(
              'fps',
              options.fps.map((s) => s + ' fps'),
            ),
          )) +
      (['mp4', 'webm'].includes(p.format)
        ? row('Качество', select('quality', ['Стандартное', 'Высокое', 'Максимальное']))
        : '') +
      (!clip && ['mov', 'png', 'webm'].includes(p.format)
        ? row('Прозрачный фон', toggle('transparent'))
        : '') +
      '<div class="export-summary"><div>Примерный размер <strong id="estimate">≈ ' +
      fileSize(estimateBytes(p, tm)) +
      '</strong></div>' +
      (clip ? 'Видео ' + p.split + '% + анимация ' + (100 - p.split) + '%<br>' : '') +
      info +
      '</div><div class="hint">' +
      (gif
        ? 'GIF без звука, до 720p и 30 fps.'
        : still
          ? 'Сохранится кадр из окна просмотра.'
          : (clip && p.sourceVolume
              ? 'С исходным звуком, если он есть.'
              : p.sound === 'off' || !p.volume
                ? 'Без звука.'
                : 'Со звуком.') +
            (p.format === 'mov'
              ? ' Файлы ProRes могут занимать несколько гигабайт.'
              : ' Рендер выполняется на этом компьютере.')) +
      '</div>' +
      '<div class="actions"><button data-close>Отмена</button><button class="orange" id="startRender">' +
      icon('Download') +
      'Экспортировать</button></div>',
  )
  if (gif)
    for (const el of modal.querySelectorAll('select[data-k=size] option,select[data-k=fps] option'))
      el.disabled = +el.value > (el.parentElement.dataset.k === 'size' ? 720 : 30)
  $('#startRender').onclick = renderFile
}
$('#export').onclick = exportDialog
modal.addEventListener('close', () => controller?.abort())
async function renderFile() {
  const task = new AbortController()
  controller = task
  showDialog(
    'Рендер ' + p.format.toUpperCase(),
    '<p id="percent">Подготовка…</p><progress value="0" max="100"></progress><div class="actions"><button data-close>Отменить</button></div>',
  )
  try {
    const res = await fetch('/export', {
      method: 'POST',
      headers: { 'Content-Type': clip ? 'application/octet-stream' : 'application/json' },
      signal: task.signal,
      body: clip ? new Blob([JSON.stringify({ p, time: t }), '\n', clip]) : JSON.stringify({ p, time: t }),
    })
    if (!res.ok) throw Error(await res.text())
    let partial = '',
      url,
      bytes
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      const lines = (partial + value).split('\n')
      partial = lines.pop()
      for (const line of lines) {
        const msg = JSON.parse(line)
        if (msg.error) throw Error(msg.error)
        if (msg.url) {
          url = msg.url
          bytes = msg.bytes
        }
        if (msg.progress !== undefined) {
          $('#percent').textContent = msg.progress + ' %'
          $('progress').value = msg.progress
        }
      }
    }
    if (!url) throw Error('Рендер прерван')
    showDialog(
      'Файл готов · ' + fileSize(bytes),
      '<p>Загрузка началась. Если браузер её заблокировал, нажмите «Скачать».</p><div class="actions"><button data-close>Закрыть</button><button class="orange" id="again">Скачать</button></div>',
    )
    $('#again').onclick = () => download(url, p.format)
    download(url, p.format)
  } catch (e) {
    if (!task.signal.aborted)
      showDialog(
        'Ошибка экспорта',
        '<p style="overflow-wrap:anywhere">' + escape(e.message) + '</p><button data-close>Закрыть</button>',
      )
  } finally {
    if (controller === task) controller = null
  }
}
await load()
document.fonts.ready.then(sizeName)
requestAnimationFrame(frame)
$('#durationFile').onchange = (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  const media = document.createElement('video'),
    url = URL.createObjectURL(file)
  media.preload = 'metadata'
  media.onloadedmetadata = () => {
    const seconds = media.duration
    URL.revokeObjectURL(url)
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > 600) {
      notify('Выберите запись длительностью от 1 секунды до 10 минут')
      return
    }
    record()
    p.auto = false
    p.hold = 0
    p.duration = +seconds.toFixed(3)
    refresh()
    notify('Длительность взята из файла. Звук и видео не добавлялись.')
  }
  media.onerror = () => {
    URL.revokeObjectURL(url)
    notify('Браузер не смог определить длительность файла')
  }
  media.src = url
}
$('#addVideo').onclick = () => $('#videoFile').click()
$('#videoFile').onchange = (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (file) installVideo(file)
}
let pendingVideo = 0
async function installVideo(file) {
  const request = ++pendingVideo
  pause()
  if (file.size > 4 * 1024 ** 3) return notify('Максимальный размер видео — 4 ГБ')
  const probe = document.createElement('video'),
    url = URL.createObjectURL(file)
  probe.muted = true
  probe.playsInline = true
  probe.preload = 'auto'
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(reject, 20000)
      probe.onloadeddata = () => {
        clearTimeout(timeout)
        resolve()
      }
      probe.onerror = () => {
        clearTimeout(timeout)
        reject()
      }
      probe.src = url
    })
    if (request !== pendingVideo) return
    if (!probe.videoWidth || !probe.videoHeight) throw Error()
    if (!Number.isFinite(probe.duration) || probe.duration < 0.2 || probe.duration > 600) {
      return notify('Нужно видео от 0,2 секунды до 10 минут')
    }
    record()
    clip = file
    p.clipLength = probe.duration
    refresh()
    $('#inspector').scrollTop = 0
    notify('Длительность подстроена под видео. Громкость меняется во вкладке «Звук».')
  } catch {
    notify('Браузер не смог открыть видео. Попробуйте MP4 с кодеком H.264.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
const workspace = $('#workspace')
workspace.ondragover = (e) => {
  e.preventDefault()
  workspace.classList.add('drag')
}
workspace.ondragleave = () => workspace.classList.remove('drag')
workspace.ondrop = (e) => {
  e.preventDefault()
  workspace.classList.remove('drag')
  if (e.dataTransfer.files[0]) installVideo(e.dataTransfer.files[0])
}
const seam = $('#seam')
seam.onpointerdown = (e) => {
  e.preventDefault()
  seam.setPointerCapture(e.pointerId)
}
seam.onpointermove = (e) => {
  if (!seam.hasPointerCapture(e.pointerId)) return
  const rect = composition.getBoundingClientRect()
  edit('split', clamp(Math.round(((e.clientY - rect.top) / rect.height) * 100), ...bounds.split))
}
