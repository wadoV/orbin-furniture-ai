// Ronda 2A · T3 (B5) — holgura de puerta configurable (doorGap), predeterminado 3 mm (antes 2,5 fijo).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { coerceEngineParams } = require('../ai/paramContract')
const P = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged', baseboard: true, baseboardHeight: 100, hasCountertop: false }
const leaf = (extra) => generateProject({ ...P, ...extra }).pieces.filter(p => p.name.startsWith('Puerta'))

test('predeterminado 3 mm: hoja = 800/2 − 3 = 397', () => {
  const d = generateProject(P)
  assert.equal(d.configuration.doorGap, 3)
  assert.deepEqual(leaf({}).map(p => p.width), [397, 397])
})
test('el valor anterior (2,5) sigue disponible: 397,5 → 398 mostrado', () => assert.deepEqual(leaf({ doorGap: 2.5 }).map(p => p.width), [398, 398]))
test('cambiar el ajuste mueve la medida: 5 → 395; 0 → 400', () => {
  assert.deepEqual(leaf({ doorGap: 5 }).map(p => p.width), [395, 395])
  assert.deepEqual(leaf({ doorGap: 0 }).map(p => p.width), [400, 400])
})
test('valor inválido cae al predeterminado', () => {
  for (const bad of [-1, 'abc', NaN]) assert.deepEqual(leaf({ doorGap: bad }).map(p => p.width), [397, 397])
})
test('puerta elevable usa el mismo ajuste', () => {
  const w = (g) => generateProject({ ...P, moduleType: 'aereo', height: 700, depth: 350, doorType: 'lift', numDoors: 1, numShelves: 0, baseboard: false, doorGap: g }).pieces.find(p => p.name.startsWith('Puerta elevable')).width
  assert.equal(w(3), 797); assert.equal(w(6), 794)
})
test('contrato IA: doorGap pasa, con rango 0–10', () => {
  assert.equal(coerceEngineParams({ ...P, doorGap: 4 }).params.doorGap, 4)
  assert.ok(coerceEngineParams({ ...P, doorGap: 50 }).params.doorGap <= 10)
})
