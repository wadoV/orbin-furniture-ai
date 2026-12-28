// Ronda 2A · T6 (B8) — los herrajes del precio salen del diseño generado (BOM real del motor), no de un perfil fijo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { calculateQuote, HARDWARE_MATRIX } from '../engine/PricingEngine.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const quoteOf = (p) => calculateQuote([{ ...generateProject(p), id: 'M1' }])
const cost = (qty, k) => Math.round(qty * HARDWARE_MATRIX[k].unitCost * 100) / 100

test('dorado (3 gavetas, sin puertas): 3 pares de correderas, 0 bisagras, 3 manijas, 0 pinos', () => {
  const q = quoteOf({ ...DORADO, hasCountertop: true })
  assert.equal(q.hardware.source, 'design')
  assert.equal(q.hardware.drawerSlides.qty, 3); assert.equal(q.hardware.drawerSlides.cost, cost(3, 'drawer_slide'))
  assert.equal(q.hardware.hinges.qty, 0)
  assert.equal(q.hardware.handles.qty, 3); assert.equal(q.hardware.handles.cost, cost(3, 'handle'))
  assert.equal(q.hardware.shelfPins.qty, 0)
  assert.equal(q.hardware.total, 33.9)
})

test('2 puertas ≤ 900 mm + 1 repisa: 4 bisagras (2 por hoja), 2 manijas, 4 pinos, 0 correderas', () => {
  const q = quoteOf({ ...DORADO, numDrawers: 0, numShelves: 1, hasDoors: true, numDoors: 2, doorType: 'hinged', hasCountertop: false })
  assert.equal(q.hardware.hinges.qty, 4)
  assert.equal(q.hardware.handles.qty, 2)
  assert.equal(q.hardware.shelfPins.qty, 4)
  assert.equal(q.hardware.drawerSlides.qty, 0)
})

test('las bisagras salen del conteo REAL de hojas y de su alto: 2 hojas de >1600 mm → 8 bisagras', () => {
  const q = quoteOf({ moduleType: 'standard', width: 1000, height: 2200, depth: 580, thickness: 18, backThickness: 6, numShelves: 0, numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged' })
  assert.equal(q.hardware.hinges.qty, 8)
})

test('cambiar el número de puertas mueve las bisagras (3 hojas ≤ 900 → 6)', () => {
  const q = quoteOf({ ...DORADO, width: 1200, numDrawers: 0, numShelves: 0, hasDoors: true, numDoors: 3, doorType: 'hinged', hasCountertop: false })
  assert.equal(q.hardware.hinges.qty, 6)
})

test('puerta con cava 45°: no se cobra manija (el tirador es el corte)', () => {
  const q = quoteOf({ ...DORADO, numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged', puxadorCava45: true, hasCountertop: false })
  assert.equal(q.hardware.handles.qty, 0)
  assert.equal(q.hardware.hinges.qty, 4)
})

test('módulo sin BOM (proyecto viejo): sigue el perfil estimado y se declara «estimate»', () => {
  const q = calculateQuote([{ id: 'OLD', configuration: { moduleType: 'standard', materialId: 'mdf_18', width: 800, height: 720, depth: 580, hasDoors: true, numDoors: 2 } }])
  assert.equal(q.hardware.source, 'estimate')
})
