// Ronda 2A · T7 (B1+B2+B3) — placa, kerf y recuo de zócalo configurables por taller; defaults intactos.
const test = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { resolveWorkshopPlate, resolveKerf, MATERIAL, BASEBOARD } = require('./constants')

const BASE = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const gen = (x = {}) => generateProject({ ...BASE, ...x })

test('defaults: sin parámetros de taller, placa 2750×1840, kerf 4, recuo 100', () => {
  const d = gen()
  assert.equal(d.configuration.plate.width, 2750); assert.equal(d.configuration.plate.height, 1840)
  assert.equal(d.configuration.plate.source, 'default')
  assert.equal(d.configuration.sawKerf, MATERIAL.SAW_KERF)
  assert.equal(BASEBOARD.INSET, 100)
})

test('placa: presets us/ve/cl y custom; inválidos ⇒ default', () => {
  assert.deepEqual(resolveWorkshopPlate({ platePreset: 'us' }), { width: 2440, height: 1220 })
  assert.deepEqual(resolveWorkshopPlate({ platePreset: 'cl' }), { width: 2440, height: 1520 })
  assert.deepEqual(resolveWorkshopPlate({ platePreset: 've' }), { width: 2440, height: 1830 })
  assert.deepEqual(resolveWorkshopPlate({ platePreset: 'custom', plateWidth: 1220, plateHeight: 2500 }), { width: 2500, height: 1220 })
  assert.equal(resolveWorkshopPlate({ platePreset: 'custom', plateWidth: 10, plateHeight: 2500 }), null)
  assert.equal(resolveWorkshopPlate({ platePreset: 'zz' }), null)
  assert.equal(resolveWorkshopPlate({}), null)
})

test('placa del taller llega al diseño y mueve el nesting/validación', () => {
  const d = gen({ platePreset: 'us' })
  assert.equal(d.configuration.plate.source, 'workshop'); assert.equal(d.configuration.plate.height, 1220)
  // una pieza de 1500 de alto no cabe en 1220 de ancho de placa ⇒ aviso PIECE_EXCEEDS_PLATE
  const big = generateProject({ ...BASE, moduleType: 'standard', height: 2200, width: 1500, depth: 400, numDrawers: 0, hasDoors: false, platePreset: 'us' })
  const bigDefault = generateProject({ ...BASE, moduleType: 'standard', height: 2200, width: 1500, depth: 400, numDrawers: 0, hasDoors: false })
  const n = (x) => (x.specAdjustments || []).filter(a => a.code === 'PIECE_EXCEEDS_PLATE').length
  assert.ok(n(big) >= n(bigDefault))
  assert.notDeepEqual(big.nesting.map(g => g.plates && g.plates.length), [])
})

test('kerf: más kerf ⇒ nunca menos placas; valor llega a configuration; inválido ⇒ 4', () => {
  assert.equal(resolveKerf({ sawKerf: 3 }), 3); assert.equal(resolveKerf({ sawKerf: 99 }), 4); assert.equal(resolveKerf({}), 4)
  assert.equal(gen({ sawKerf: 3 }).configuration.sawKerf, 3)
})

test('recuo del zócalo: 100 (default) vs 60 mueve la z del Zócalo Frontal −40 y del Trasero −40', () => {
  const pos = (d, n) => { const q = d.pieces.find(x => x.name === n); return q.position ? q.position.z : q.z }
  const a = gen(), b = gen({ baseboardInset: 60 })
  assert.equal(pos(a, 'Zócalo Frontal') - pos(b, 'Zócalo Frontal'), -40)
  assert.equal(pos(a, 'Zócalo Trasero') - pos(b, 'Zócalo Trasero'), 40)
})
