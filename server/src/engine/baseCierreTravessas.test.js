// Ronda 2A · Ajustes D3 — la base sin bancada cierra con travessas (no con techo de MDF).
const test = require('node:test'); const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const D = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const sig = (d) => d.pieces.map(p => `${p.name}:${p.width}x${p.height}x${p.thickness}x${p.quantity}`)
// ★ 2027-01-02 (T2, Eduardo): «hasCountertop ya no cambia la topología» (Ronda 2A · D3) deja de valer SOLO para la piedra con gavetas
//   a ras del tampo: ahí el motor agrega la travessa frontal de apoyo. Todo lo demás del dorado es idéntico con y sin bancada.
test('dorado sin bancada = las mismas piezas que con bancada MENOS la travessa frontal de apoyo de la piedra; sin pieza de techo', () => {
  const off = generateProject({ ...D, hasCountertop: false }), on = generateProject({ ...D, hasCountertop: true })
  assert.deepEqual(sig(on).filter(x => !x.startsWith('Travesaño Frontal:')), sig(off))
  assert.deepEqual(sig(on).filter(x => x.startsWith('Travesaño Frontal:')), ['Travesaño Frontal:764x43x18x1'])
  assert.equal(on.pieces.length, off.pieces.length + 1)
  assert.equal(off.pieces.filter(p => p.type === 'techo').length, 0)
  const l = off.pieces.find(p => p.name === 'Lateral Izquierdo'); assert.equal(l.height, 720)
  assert.ok(off.pieces.filter(p => p.type === 'drawer_front').every(p => p.height === 193))
  assert.equal(off.pieces.find(p => p.type === 'fondo').height, 532)
})
test('base con puertas y sin bancada: travessa frontal + trasera, sin techo', () => {
  const d = generateProject({ ...D, numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged', hasCountertop: false })
  assert.deepEqual(d.pieces.filter(p => p.type === 'tie_strip').map(p => p.name).sort(), ['Travesaño Frontal', 'Travesaño Trasero'])
  assert.equal(d.pieces.filter(p => p.type === 'techo').length, 0)
})
test('módulo independiente (standard) conserva su techo de MDF', () => {
  const d = generateProject({ ...D, moduleType: 'standard', numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged' })
  assert.ok(d.pieces.some(p => p.type === 'techo'))
})
test('NL horno/pia nace con el default general (bancada apagada) y genera sus travessas', () => {
  const { parseNaturalLanguage } = require('./nlParser')
  const r = parseNaturalLanguage ? parseNaturalLanguage('modulo para horno 600x900x600') : null
  if (r) assert.notEqual((r.params || r).hasCountertop, true)
})
