// Fase 3 · Ronda 3A — el precio sale del despiece: lo que se cotiza es lo que se corta.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { calculateQuote } from './PricingEngine.js'
import { summarizePieces, edgeLengthMm, pieceAreaM2 } from './pieceCosting.js'
import { computeDesignTotals, breakdownAddsUp } from '../lib/designTotals.js'
import { MATERIALS_DB, EDGE_BANDING_COSTS } from '../data/materials.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

const BASE = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 0, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const DORADO = { ...BASE, numDrawers: 3, drawerHeight: 180, hasCountertop: true }
const mod = (p, id = 'M1') => ({ ...generateProject(p), id })
const c = (n) => Math.round(n * 100) / 100
const PRICE = MATERIALS_DB.find(m => m.id === 'mdf_18').costPerM2

test('geometría del canto = la del motor (generateCutList): left/right → alto · top/bottom → ancho · front/back según orientación', () => {
  assert.equal(edgeLengthMm({ width: 580, height: 720, orientation: 'x', edgeBanding: { front: true } }), 720)   // lateral: canto frontal recorre el alto
  assert.equal(edgeLengthMm({ width: 764, height: 70, orientation: 'z', edgeBanding: { front: true } }), 764)    // travesaño: recorre el ancho
  assert.equal(edgeLengthMm({ width: 500, height: 192, orientation: 'x', edgeBanding: { top: true } }), 500)
  assert.equal(edgeLengthMm({ width: 100, height: 200, edgeBanding: { left: true, right: true } }), 400)
  assert.equal(edgeLengthMm({ width: 760, height: 193, edgeBanding: { all: true } }), 2 * 760 + 2 * 193)
  assert.equal(edgeLengthMm({ width: 738, height: 500, edgeBanding: { none: true } }), 0)
  assert.equal(edgeLengthMm({ width: 764, height: 532, edgeBanding: {} }), 0)   // fondo embutido: sin canto
})

test('dorado: cada línea de material y canto se deriva de las piezas (área bruta × precio · metros de canto × precio/m)', () => {
  const m = mod(DORADO)
  const q = calculateQuote([m])
  const s = summarizePieces(m.pieces)
  assert.equal(s.pieceCount, 25)
  const area = m.pieces.reduce((a, p) => a + p.width * p.height * p.quantity, 0) / 1e6
  assert.ok(Math.abs(s.areaM2 - area) < 1e-9)
  assert.equal(q.materials.length, 1)
  assert.equal(q.materials[0].cost, c(area * PRICE))
  assert.equal(q.materialTotal, c(area * PRICE))
  const meters = m.pieces.reduce((a, p) => a + edgeLengthMm(p) * p.quantity, 0) / 1000
  assert.equal(q.edgeBanding.meters, c(meters))
  assert.equal(q.edgeBanding.cost, c(meters * EDGE_BANDING_COSTS.thin))
  assert.equal(q.labor, c(area * 18))
  assert.equal(q.materialSource, 'pieces')
  assert.equal(q.complete, true)
})

test('total = suma de líneas, al centavo, en casos con y sin puertas, aéreo, closet y proyecto mixto', () => {
  const cases = [
    [mod(DORADO)], [mod({ ...DORADO, numDrawers: 0, hasDoors: true, numDoors: 2 })], [mod({ ...BASE, numShelves: 2 })],
    [mod({ moduleType: 'aereo', width: 800, height: 700, depth: 350, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 1, hasDoors: true, numDoors: 2 })],
    [mod({ moduleType: 'standard', width: 1200, height: 2200, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 4, hasDoors: true, numDoors: 2 })],
    [mod(DORADO, 'A'), mod({ ...BASE, numShelves: 1 }, 'B')],
  ]
  for (const mods of cases) {
    const { quote } = computeDesignTotals(mods)
    assert.ok(breakdownAddsUp(quote), JSON.stringify(quote))
    const lines = quote.materialTotal + quote.edgeBanding.cost + quote.hardware.total + quote.countertop.cost + quote.labor + quote.overhead + quote.marginAmount
    assert.equal(c(lines), quote.finalPrice)
    assert.equal(quote.modules.length, mods.length)
  }
})

test('el precio se mueve SI Y SOLO SI cambia el despiece real (área o canto), en la misma medida', () => {
  const variants = [DORADO, { ...DORADO, numDrawers: 0, hasDoors: true, numDoors: 2 }, { ...DORADO, numDrawers: 2 }, { ...DORADO, baseboard: false }, { ...DORADO, hasCountertop: false }, { ...DORADO, edgeBandingType: 'thick' }]
  const rows = variants.map(v => { const m = mod(v); const q = calculateQuote([m]); const s = summarizePieces(m.pieces); return { q, key: `${c(s.areaM2)}|${c(s.edgeMeters)}|${v.edgeBandingType || 'thin'}|${q.countertop.cost}|${q.hardware.total}` } })
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    assert.equal(rows[i].key === rows[j].key, rows[i].q.finalPrice === rows[j].q.finalPrice, `${i} vs ${j}`)
  }
  // 3 gavetas → 2 gavetas baja el área y por ende el precio
  assert.ok(rows[2].q.finalPrice < rows[0].q.finalPrice)
})

test('material desconocido o ausente en un diseño con despiece: NO se sustituye por MDF 18, se declara', () => {
  const m = mod(DORADO)
  const q = calculateQuote([{ ...m, configuration: { ...m.configuration, materialId: 'inexistente_99' } }])
  assert.equal(q.materialTotal, 0)
  assert.equal(q.complete, false)
  assert.equal(q.warnings[0].code, 'MATERIAL_UNPRICED')
  const q2 = calculateQuote([{ ...m, configuration: { ...m.configuration, materialId: undefined, material: undefined } }])
  assert.equal(q2.warnings[0].code, 'MATERIAL_UNPRICED')
})

test('módulo sin despiece (proyecto viejo): conserva la envolvente y lo declara (materialSource)', () => {
  const old = { id: 'OLD', configuration: { moduleType: 'standard', materialId: 'mdf_18', width: 800, height: 720, depth: 580, hasDoors: true, numDoors: 2 }, pieces: [] }
  const q = calculateQuote([old])
  assert.equal(q.materialSource, 'envelope')
  assert.equal(q.edgeBanding.cost, 0)
  const mixed = calculateQuote([old, mod(DORADO, 'N')])
  assert.equal(mixed.materialSource, 'mixed')
})

test('T2 · una sola fuente: CUSTOS pinta designTotals.quote y no calcula con un modelo propio', () => {
  const rp = fs.readFileSync(new URL('../components/ResultPanel.jsx', import.meta.url), 'utf8')
  const mat = fs.readFileSync(new URL('../data/materials.js', import.meta.url), 'utf8')
  assert.ok(!rp.includes('calculateCostEstimation'), 'ResultPanel no debe usar el modelo viejo')
  assert.ok(!mat.includes('calculateCostEstimation'), 'el modelo de líneas propio desapareció')
  assert.ok(rp.includes('CostBreakdownPanel quote={designTotals ? designTotals.quote : null}'))
  const pd = fs.readFileSync(new URL('../components/PricingDisplay.jsx', import.meta.url), 'utf8')
  assert.ok(pd.includes('quote.edgeBanding'), 'el encabezado desglosa el mismo objeto, con tapacanto')
})

test('T2 · encabezado (finalPrice), CUSTOS (designTotals.total) y BOM comparten el mismo objeto de cotización', async () => {
  const { bomData } = await import('./bomExport.js')
  const mods = [mod(DORADO, 'A'), mod({ ...BASE, numShelves: 1 }, 'B')]
  const t = computeDesignTotals(mods)
  assert.equal(t.total, t.quote.finalPrice)
  assert.equal(calculateQuote(mods).finalPrice, t.total)
  assert.equal(bomData(mods).total, t.quote.hardware.total)
})
