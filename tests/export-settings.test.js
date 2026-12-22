import test from 'node:test'
import assert from 'node:assert/strict'
import { clean, defaults, simulate, timing } from '../public/engine.js'
import { estimateBytes, exportSettings, fileSize } from '../public/export-settings.js'

const tm = { duration: 8, total: 8 }
const estimate = (changes, time = tm) => estimateBytes({ ...defaults, ...changes }, time)

test('120 fps survives project import and covers every frame including the winner hold', () => {
  for (const format of ['mp4', 'webm', 'mov']) {
    const p = clean({ mode: 'fight', format, fps: 120, duration: 7, hold: 1 })
    assert.equal(p.fps, 120)
    const time = timing(p, simulate(p))
    assert.equal(exportSettings(p, time.total).frames, 960)
    assert.ok(estimateBytes(p, time) > estimateBytes({ ...p, fps: 60 }, time))
  }
  assert.equal(clean({ fps: 121 }).fps, defaults.fps)
})

test('Split-screen output uses recording length and an even split, without transparency', () => {
  const p = clean({ clipLength: 5.4, split: 41, transparent: true, format: 'mov', fps: 120 })
  const time = timing(p, simulate(p))
  const { top, frames, alpha } = exportSettings(p, time.total)
  assert.equal(frames, 648)
  assert.equal(top, 788)
  assert.equal(alpha, false)
  assert.ok(estimateBytes(p, time) > estimateBytes({ ...p, sourceVolume: 0, volume: 0 }, time))
})

test('Estimates reflect resolution, compression, sound, duration and alpha', () => {
  assert.ok(estimate({ size: 720 }) < estimate({ size: 1080 }))
  assert.ok(estimate({ quality: 'standard' }) < estimate({ quality: 'max' }))
  assert.ok(estimate({ sound: 'off' }) < estimate({}))
  assert.ok(estimate({}, { duration: 8, total: 10 }) > estimate({}))
  for (const format of ['mov', 'webm']) {
    assert.ok(estimate({ format, transparent: true }) > estimate({ format }))
  }
})

test('PNG is a single frame and GIF has no audio', () => {
  const png = { ...defaults, format: 'png', fps: 120 }
  assert.equal(exportSettings(png, 42).frames, 1)
  assert.equal(estimateBytes(png, tm), estimate({ format: 'png' }, { duration: 42, total: 42 }))
  assert.equal(estimate({ format: 'gif' }), estimate({ format: 'gif', sound: 'off' }))
})

test('Size labels use decimal units and Russian formatting', () => {
  assert.equal(fileSize(450), '450 Б')
  assert.equal(fileSize(450000), '450 КБ')
  assert.equal(fileSize(12500000), '12,5 МБ')
  assert.equal(fileSize(2000000000), '2 ГБ')
})
