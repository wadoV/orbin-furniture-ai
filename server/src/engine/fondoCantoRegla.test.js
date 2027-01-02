// Ronda 2A · T2 (A4) — regla del dueño: el fondo lleva canto SOLO si va sobrepuesto en los laterales Y no hay tamponado.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const B = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, hasCountertop: true }
const fondo = (extra) => generateProject({ ...B, ...extra }).pieces.find(p => p.type === 'fondo')

test('embutido (sin backStyle) → sin canto (dorado)', () => assert.deepEqual(fondo({}).edgeBanding, {}))
test('screwed (embutido entre laterales) → sin canto', () => assert.deepEqual(fondo({ backStyle: 'screwed' }).edgeBanding, {}))
test('ranurado → sin canto', () => assert.deepEqual(fondo({ backStyle: 'grooved' }).edgeBanding, {}))
test('sobrepuesto (nailed) sin tamponado → canto en los 4 lados', () => assert.deepEqual(fondo({ backStyle: 'nailed' }).edgeBanding, { all: true }))
for (const tamponado of ['left', 'right', 'both']) {
  test(`sobrepuesto con tamponado ${tamponado} → sin canto`, () => assert.deepEqual(fondo({ backStyle: 'nailed', tamponado }).edgeBanding, {}))
}
// ★ 2027-01-02 (T2): CON bancada de piedra el dorado suma la travessa frontal de apoyo (26); SIN bancada conserva las 25.
test('el dorado SIN bancada conserva 25 piezas en el despiece; CON bancada de piedra, 26 (+ travessa frontal)', () => {
  assert.equal(generateProject({ ...B, hasCountertop: false }).cutList.length, 25)
  assert.equal(generateProject(B).cutList.length, 26)
})
