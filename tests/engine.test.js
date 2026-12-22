import test from 'node:test'
import assert from 'node:assert/strict'
import {
  simulate,
  defaults,
  timing,
  dimensions,
  clean,
  angle,
  radiusAt,
  lineWidth,
  options,
  hz,
  slots,
  splitHeight,
  contact,
} from '../public/engine.js'
import { clock, draw } from '../public/render.js'
import { createCanvas } from '@napi-rs/canvas'

test('Fixed seed reproduces all collisions, gate crossings and seek positions', () => {
  const a = simulate(defaults),
    b = simulate({ ...defaults, duration: 15, ball: '#000000' })
  assert.deepEqual(a.events, b.events)
  assert.deepEqual(a.sample(720.2), b.sample(720.2))
  assert.equal(a.finished, true)
  const passes = a.events.filter((e) => e.type === 'pass')
  assert.deepEqual(
    passes.map((e) => e.id),
    Array.from({ length: defaults.count }, (_, i) => i),
  )
  const [x, y] = a.sample(a.end)
  assert.ok(
    Math.hypot(x, y) - defaults.radius >= radiusAt(defaults, defaults.count - 1) + lineWidth(defaults) / 2,
  )
})
test('Manual timing reaches every ring by the requested frame, auto keeps real speed', () => {
  const s = simulate(defaults)
  for (const duration of [1, 17.5, 60, 100, 600]) {
    const tm = timing({ ...defaults, duration, hold: 2 }, s)
    assert.ok(Math.abs(tm.steps * duration - s.end) < 1e-6)
    assert.equal(tm.total, duration + 2)
  }
  const auto = timing({ ...defaults, auto: true }, s)
  assert.equal(auto.duration, s.end / hz)
  assert.equal(auto.rate, 1)
  assert.equal(clock(100), '01:40.00')
})
test('All active rings reverse continuously after each pass when enabled', () => {
  for (const reverse of [true, false]) {
    const p = { ...defaults, reverse }
    const s = simulate(p)
    assert.ok(s.finished)
    for (const e of s.events.filter((e) => e.type === 'pass').slice(0, -1)) {
      const phase = (i) => s.sample(e.step + i)[2]
      assert.equal(Math.sign((phase(1) - phase(0)) * (phase(0) - phase(-1))), reverse ? -1 : 1)
    }
  }
  const p = { ...defaults, direction: 'alternate', offset: 0 }
  assert.ok(angle(p, 1, 1) < angle(p, 0, 1))
})
test('Collision timer follows ring bounces through passes, seeks and the final hold', () => {
  const p = clean({ timerStyle: 'collisions', showTitle: false, duration: 12, hold: 2 })
  const sim = simulate(p)
  const { steps, total } = timing(p, sim)
  const ctx = createCanvas(180, 320).getContext('2d')
  let text
  ctx.fillText = (value) => {
    text = value
  }
  function at(t) {
    text = null
    draw(ctx, p, sim, t)
    return text
  }
  const hits = sim.events.filter((e) => e.type === 'bounce')
  const pass = sim.events.find((e) => e.type === 'pass')
  assert.equal(at(0), '0')
  assert.equal(at((hits[0].step + 0.5) / steps), '1')
  assert.equal(at((hits[1].step + 0.5) / steps), '2')
  assert.equal(at((pass.step - 0.5) / steps), at((pass.step + 0.5) / steps))
  assert.equal(at(total), String(hits.length))
  assert.equal(at((hits[0].step - 0.5) / steps), '0')
  p.timer = false
  assert.equal(at(total), null)
})
test('Threads are finite segments and the cutting disk has a radius', () => {
  const owner = { x: 0, y: 0 },
    pin = { x: 10, y: 0 }
  assert.deepEqual(contact(owner, pin, { x: 5, y: 1 }, 1), { x: 5, y: 0 })
  assert.equal(contact(owner, pin, { x: 5, y: 1.1 }, 1), undefined)
  assert.equal(contact(owner, pin, { x: 13, y: 0 }, 1), undefined)
})
test('Fight Circles records wall contacts, cuts and exactly one survivor', () => {
  for (let fighters = 2; fighters <= 8; fighters++) {
    const p = { ...defaults, mode: 'fight', fighters }
    const sim = simulate(p)
    assert.ok(sim.finished)
    assert.equal(sim.threads.filter((t) => !t.start).length, fighters * p.initialThreads)
    assert.equal(
      sim.threads.filter((t) => t.start).length,
      sim.events.filter((e) => e.type === 'bounce').length,
    )
    assert.equal(sim.events.filter((e) => e.type === 'out').length, fighters - 1)
    const frame = sim.sample(sim.end)
    assert.deepEqual(
      slots.slice(0, fighters).filter((_, id) => frame[4 * id + 3]),
      [sim.winner],
    )
    for (const t of sim.threads) {
      assert.ok(Math.abs(Math.hypot(t.x, t.y) - 430) < 1e-6)
      if (t.start) {
        const f = sim.sample(t.start)
        assert.ok(Math.abs(Math.hypot(f[4 * t.id] - t.x, f[4 * t.id + 1] - t.y) - p.fighterSize) < 0.001)
      }
      if (t.end === Infinity) continue
      assert.notEqual(t.cutter, t.id)
      const row = sim.sample(t.end)
      const pos = (i) => ({ x: row[i * 4], y: row[i * 4 + 1] })
      assert.ok(contact(pos(t.id), t, pos(t.cutter), p.fighterSize + p.threadWidth / 2 + 0.001))
    }
    for (const step of [sim.end, sim.end * 0.6, 0, sim.end * 0.31]) {
      const row = sim.sample(step)
      for (let i = 0; i < fighters; i++) {
        const live = sim.threads.filter((t) => t.id === i && t.start <= step && t.end > step)
        assert.equal(row[4 * i + 2], live.length)
      }
    }
  }
})
test('Video determines total duration even with a winner hold or automatic speed', () => {
  for (const mode of ['fight', 'escape']) {
    const p = { ...defaults, mode, clipLength: 5.4, hold: 2, auto: true }
    const sim = simulate(p),
      tm = timing(p, sim)
    assert.equal(tm.total, 5.4)
    assert.ok(tm.duration > 0 && tm.duration < tm.total)
    assert.ok(Math.abs(tm.steps * tm.duration - sim.end) < 1e-6)
    for (const aspect of options.aspect)
      for (const split of [20, 43, 50, 80]) {
        const [, h] = dimensions({ ...p, aspect })
        const top = splitHeight({ ...p, split }, h)
        assert.ok(Math.abs(top - (h * split) / 100) <= 1.001)
        assert.equal(top % 2, 0)
        assert.equal((h - top) % 2, 0)
      }
  }
})
test('Every aspect renders into even video dimensions with optional alpha', () => {
  for (const aspect of options.aspect) {
    const p = { ...defaults, aspect, size: 360 }
    const [w, h] = dimensions(p)
    assert.equal((w % 2) + (h % 2), 0)
    const c = createCanvas(w, h).getContext('2d')
    const sim = simulate(p)
    draw(c, p, sim, 1, {}, true)
    assert.equal(c.getImageData(0, 0, 1, 1).data[3], 0)
    draw(c, p, sim, 2)
    assert.equal(c.getImageData(0, 0, 1, 1).data[3], 255)
  }
})
test('Project imports cannot pass arbitrary options or image URLs to the encoder', () => {
  const p = clean({
    format: 'abc',
    image: 'file:///wrong.png',
    count: 500,
    holes: 0,
    duration: -1,
    ring: null,
    foo: 'bar',
  })
  assert.equal(p.format, 'mp4')
  assert.equal(p.image, '')
  assert.equal(p.count, 50)
  assert.equal(p.holes, 1)
  assert.equal(p.duration, 1)
  assert.equal(p.ring, 'solid')
  assert.ok(!('foo' in p))
})
