// Ronda 2B · T4 (D4) — el montaje del fondo elegido en el formulario manda sobre el automático y mueve el canto del fondo.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const B = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, hasCountertop: false }
const gen = (extra) => generateProject({ ...B, ...extra })
const fondo = (d) => d.pieces.find(p => p.type === 'fondo')
const row = (d) => d.cutList.find(r => String(r.id).startsWith('FUNDO'))

test('auto (o ausente) = comportamiento de siempre: dorado intacto, 25 piezas, fondo sin canto', () => {
  for (const d of [gen({}), gen({ backMount: 'auto' })]) {
    assert.equal(d.cutList.length, 25)
    assert.deepEqual(fondo(d).edgeBanding, {})
    assert.equal(d.configuration.backStyle, undefined)
  }
  assert.deepEqual(gen({ backMount: 'auto' }).cutList.map(r => [r.id, r.nominalWidth, r.nominalHeight]), gen({}).cutList.map(r => [r.id, r.nominalWidth, r.nominalHeight]))
})

test('sobrepuesto: el fondo lleva canto en los 4 lados y cambia su medida (W−2) en el despiece', () => {
  const a = gen({}), d = gen({ backMount: 'sobrepuesto' })
  assert.deepEqual(fondo(d).edgeBanding, { all: true })
  assert.notEqual(fondo(d).width, fondo(a).width)
  assert.equal(d.cutList.length, 25)
})

test('ranurado: sin canto y el fondo crece por la ranura', () => {
  const a = gen({}), d = gen({ backMount: 'ranurado' })
  assert.deepEqual(fondo(d).edgeBanding, {})
  assert.ok(fondo(d).width !== fondo(a).width || fondo(d).height !== fondo(a).height)
})

test('con tamponamiento: sobrepuesto + tamponado en ambos laterales ⇒ sin canto, y lo informa', () => {
  const d = gen({ backMount: 'tamponamiento' })
  assert.deepEqual(fondo(d).edgeBanding, {})
  assert.equal(d.configuration.tamponado, 'both')
  assert.ok(d.configuration.specAdjustments.some(a => a.code === 'BACK_MOUNT_TAMPONADO_ADDED'))
  assert.ok(d.cutList.length > 25)   // el tamponado suma piezas: solo ocurre si el usuario lo pide
})

test('con tamponamiento respeta un tamponado ya elegido (no lo pisa)', () => {
  const d = gen({ backMount: 'tamponamiento', tamponado: 'left' })
  assert.equal(d.configuration.tamponado, 'left')
  assert.ok(!d.configuration.specAdjustments.some(a => a.code === 'BACK_MOUNT_TAMPONADO_ADDED'))
})

test('el CSV/documentos leen el dato de la pieza: el renglón del cutList del fondo cambia con el montaje', () => {
  assert.notDeepEqual(row(gen({ backMount: 'sobrepuesto' })).edgeBanding, row(gen({})).edgeBanding)
})
