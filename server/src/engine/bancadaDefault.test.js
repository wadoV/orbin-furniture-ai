// Ronda 2A · T1 (A3) — el motor NO genera/cobra bancada por defecto: hasCountertop nace false en todos los tipos.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

for (const moduleType of ['standard', 'base', 'aereo', 'desk']) {
  test(`${moduleType}: sin la clave, configuration.hasCountertop = false`, () => {
    const r = generateProject({ moduleType, width: 800, height: moduleType === 'aereo' ? 700 : 720, depth: moduleType === 'aereo' ? 350 : 580, thickness: 18, backThickness: 6 })
    assert.equal(r.success, true)
    assert.equal(r.configuration.hasCountertop, false)
  })
}

test('base: el BOM no incluye «Bancada (externa)» por defecto y sí al activar el interruptor', () => {
  const p = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numDrawers: 3, hasDoors: false, numDoors: 0 }
  const off = generateProject(p), on = generateProject({ ...p, hasCountertop: true })
  const has = (r) => (r.hardware || []).some(h => h.type === 'Bancada (externa)')
  assert.equal(has(off), false)
  assert.equal(has(on), true)
})
