// Tarea 6 · B (2026-12-27) — un solo total verdadero, desglose que cuadra, herrajes coherentes, mismo contador.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeDesignTotals, breakdownAddsUp } from './designTotals.js'
import { countPieces } from './pieceCount.js'
import { buildLayerTree } from '../engine/layerHierarchy.js'
import { createRequire } from 'node:module'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

const piece = (name, q) => ({ name, width: 500, height: 300, thickness: 18, quantity: q })
const STD = { id: 'M1', configuration: { moduleType: 'standard', materialId: 'mdf_18', width: 800, height: 720, depth: 580, thickness: 18, numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, hasCountertop: true }, pieces: [piece('Lateral', 2), piece('Techo', 1)] }
const BASE = { id: 'M2', configuration: { moduleType: 'base', materialId: 'mdf_18', width: 800, height: 720, depth: 580, thickness: 18, numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop: true }, pieces: [piece('Frente Gaveta', 1), piece('Lateral Cajón', 2), piece('Frente Gaveta', 1), piece('Lateral Cajón', 2)] }
const PELADO = { id: 'M3', configuration: { moduleType: 'standard', materialId: 'mdf_18', width: 800, height: 720, depth: 580, thickness: 18, numShelves: 0, numDrawers: 0, hasDoors: false, numDoors: 0, hasCountertop: true }, pieces: [] }

test('el total de un diseño de 2 módulos es un único valor determinista (guardar → reabrir = mismo total)', () => {
  const a = computeDesignTotals([STD, BASE])
  const reopened = computeDesignTotals(JSON.parse(JSON.stringify([STD, BASE])))
  assert.equal(a.total, reopened.total)
  assert.equal(a.total, a.quote.finalPrice)
  assert.equal(a.moduleCount, 2)
})

test('el desglose cuadra al centavo: componentes = costo base; costo base + margen = total', () => {
  for (const mods of [[STD], [BASE], [STD, BASE], [PELADO]]) {
    const { quote } = computeDesignTotals(mods)
    assert.ok(breakdownAddsUp(quote), JSON.stringify({ m: quote.materialTotal, h: quote.hardware.total, l: quote.labor, s: quote.subtotal, o: quote.overhead, c: quote.costBase, mg: quote.marginAmount, f: quote.finalPrice }))
  }
})

test('herrajes: sin puertas no hay bisagras; sin puertas ni gavetas no hay manijas', () => {
  const p = computeDesignTotals([PELADO]).quote.hardware
  assert.equal(p.hinges.qty, 0)
  assert.equal(p.handles.qty, 0)
  const b = computeDesignTotals([BASE]).quote.hardware
  assert.equal(b.hinges.qty, 0)        // gavetero sin puertas
  assert.ok(b.handles.qty > 0)         // con gavetas sí hay tiradores
})

// ★ Fase 3 · R3A — el candado 5-A fijaba el precio de la ENVOLVENTE ($190 / $180) con piezas de relleno.
//   Ahora el precio sale del despiece, así que el candado se rehace sobre el módulo REAL generado por el motor,
//   con los ajustes RATIFICADOS 2026-12-29 (fondos a «Fondo HDF», mano de obra 8,73 USD/m²): 18 mm → $209 · 15 mm → $198.
// ★ T4 2026-12-31 (PENDIENTE de re-ratificación de Eduardo): 'standard' con puertas ya no es 'legacy'; la profundidad
//   declarada 580 cierra con laterales de 562 + puerta de 18 (antes laterales de 580 + puerta = 598 reales). Baja el MDF → precios nuevos.
test('candado 5-A (T4 2026-12-31, re-ratificación PENDIENTE; antes $209/$198): módulo simple 800×720×580 generado → $206 en 18mm, $196 en 15mm (al dólar)', () => {
  const gen = (materialId, thickness) => [{ ...generateProject({ moduleType: 'standard', width: 800, height: 720, depth: 580, thickness, backThickness: 6, materialId, numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, hasCountertop: true }), id: 'M1' }]
  assert.equal(Math.round(computeDesignTotals(gen('mdf_18', 18)).total), 206)
  assert.equal(Math.round(computeDesignTotals(gen('mdf_15', 15)).total), 196)
})

test('árbol, Resumo y encabezado cuentan la misma lista de piezas', () => {
  const mods = [STD, BASE]
  const tree = buildLayerTree(mods)
  const totals = computeDesignTotals(mods)
  assert.equal(countPieces(mods), 9)
  assert.equal(tree.meta.pieceCount, countPieces(mods))
  assert.equal(totals.pieceCount, countPieces(mods))
  assert.equal(tree.meta.moduleCount, totals.moduleCount)
})
