import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { clean, simulate, timing } from '../public/engine.js'

for (const mode of ['escape', 'fight']) {
  test(`README example ${mode} loads and reaches the advertised result`, async () => {
    const file = new URL(`../examples/${mode}.json`, import.meta.url)
    const project = JSON.parse(await readFile(file, 'utf8'))
    assert.equal(project.version, 2)
    assert.equal(project.video, null)

    const p = clean(project.p)
    assert.equal(p.mode, mode)
    for (const [key, value] of Object.entries(project.p)) {
      assert.equal(p[key], value, `import changed ${key}`)
    }
    const simulation = simulate(p)
    const { duration, total } = timing(p, simulation)
    assert.ok(simulation.finished)
    assert.equal(total, 8)

    if (mode === 'escape') {
      assert.equal(p.reverse, true)
      assert.equal(simulation.events.filter((e) => e.type === 'pass').length, 16)
    } else {
      assert.equal(p.fighters, 6)
      assert.equal(duration, 7)
      assert.equal(simulation.events.filter((e) => e.type === 'out').length, 5)
      assert.ok(simulation.winner)
    }
  })
}
