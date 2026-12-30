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

test('con tamponamiento: gobierna SOLO el fondo (sobrepuesto) — NO agrega paneles de tamponamiento y lo informa', () => {
  const d = gen({ backMount: 'tamponamiento' })
  assert.equal(d.configuration.tamponado, 'none', 'ya no fuerza tamponado en ambos laterales')
  assert.equal(d.cutList.length, 25)
  assert.ok(!d.pieces.some(p => p.type === 'tamponado'))
  assert.equal(d.configuration.backStyle, 'nailed')
  // sin tamponado elegido, el canto del fondo queda a la vista → lleva tapacanto (regla de siempre)
  assert.deepEqual(fondo(d).edgeBanding, { all: true })
  assert.ok(d.configuration.specAdjustments.some(a => a.code === 'BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO'))
  assert.ok(!d.configuration.specAdjustments.some(a => a.code === 'BACK_MOUNT_TAMPONADO_ADDED'))
})

test('con tamponamiento respeta el tamponado que el usuario SÍ eligió: el canto del fondo queda cerrado y no hay aviso', () => {
  const d = gen({ backMount: 'tamponamiento', tamponado: 'left' })
  assert.equal(d.configuration.tamponado, 'left')
  assert.deepEqual(fondo(d).edgeBanding, {})
  assert.ok(!d.configuration.specAdjustments.some(a => a.code === 'BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO'))
})

test('las 4 opciones de montaje sobre el MISMO diseño: el conteo de piezas por tipo no cambia (sólo el fondo se redefine)', () => {
  const byType = (d) => d.pieces.reduce((m, p) => { m[p.type] = (m[p.type] || 0) + (p.quantity || 1); return m }, {})
  const base = byType(gen({}))
  for (const backMount of ['auto', 'sobrepuesto', 'ranurado', 'tamponamiento']) {
    const d = gen({ backMount })
    assert.deepEqual(byType(d), base, `backMount=${backMount} no debe cambiar el conteo de piezas`)
    assert.equal(d.cutList.length, 25, backMount)
    assert.ok(!d.pieces.some(p => p.type === 'tamponado'), `${backMount}: sin paneles de tamponamiento`)
  }
  // y la parte del despiece que NO es el fondo es idéntica entre auto, sobrepuesto y tamponamiento (ranurado cambia el despeje de correderas por su ranura)
  const rest = (d) => d.cutList.filter(r => !String(r.id).startsWith('FUNDO')).map(r => [r.id, r.nominalWidth, r.nominalHeight])
  assert.deepEqual(rest(gen({ backMount: 'sobrepuesto' })), rest(gen({})))
  assert.deepEqual(rest(gen({ backMount: 'tamponamiento' })), rest(gen({})))
})

test('el CSV/documentos leen el dato de la pieza: el renglón del cutList del fondo cambia con el montaje', () => {
  assert.notDeepEqual(row(gen({ backMount: 'sobrepuesto' })).edgeBanding, row(gen({})).edgeBanding)
})
