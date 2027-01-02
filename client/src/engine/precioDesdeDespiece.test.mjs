// Fase 3 · Ronda 3A — el precio sale del despiece: lo que se cotiza es lo que se corta.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { calculateQuote, HARDWARE_MATRIX, LABOR_PER_M2, LABOR_PER_M2_ENVELOPE } from './PricingEngine.js'
import { summarizePieces, edgeLengthMm, pieceAreaM2, isBackPanelPiece } from './pieceCosting.js'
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

test('dorado: cada línea de material y canto se deriva de las piezas (cuerpo × MDF · fondos 6 mm × Fondo HDF · canto × precio/m)', () => {
  const m = mod(DORADO)
  const q = calculateQuote([m])
  const s = summarizePieces(m.pieces)
  assert.equal(s.pieceCount, 26)   // 2027-01-02 (T2): dorado CON bancada de piedra = 25 + travesaño frontal de apoyo
  const area = m.pieces.reduce((a, p) => a + p.width * p.height * p.quantity, 0) / 1e6
  const back = m.pieces.filter(isBackPanelPiece).reduce((a, p) => a + p.width * p.height * p.quantity, 0) / 1e6
  assert.ok(Math.abs(s.areaM2 - area) < 1e-9)
  assert.ok(Math.abs(back - 1.4189) < 1e-4, 'fondo del módulo + 3 fondos de gaveta encastrados (712×474) = 1,4189 m²')
  const body = q.materials.find(r => r.id === 'mdf_18'), fondo = q.materials.find(r => r.id === 'fondo_hdf')
  assert.equal(body.cost, c((area - back) * PRICE))
  assert.equal(fondo.cost, c(back * HARDWARE_MATRIX.back_panel.unitCost))
  assert.equal(fondo.costPerM2, 6)
  assert.equal(q.materialTotal, c(c((area - back) * PRICE) + c(back * 6)))
  const meters = m.pieces.reduce((a, p) => a + edgeLengthMm(p) * p.quantity, 0) / 1000
  assert.equal(q.edgeBanding.meters, c(meters))
  assert.equal(q.edgeBanding.cost, c(meters * EDGE_BANDING_COSTS.thin))
  assert.equal(LABOR_PER_M2, 8.73)
  assert.equal(q.labor, c(area * 8.73))
  assert.equal(q.materialSource, 'pieces')
  assert.equal(q.complete, true)
})

// T1 2026-12-31 (parametros-taller): la caja de gaveta pasa de pitch−5 a frente−40 (192 → 153 mm). Ratificado 2026-12-29 con cajas de 192:
//   materiales 58,72 · mano de obra 42,10 → 256,15 / 292,14. Nuevos (PENDIENTES de re-ratificación de Eduardo): materiales 54,50 · mano de obra 39,65 → 244,66 / 280,63.
// 2027-01-02 (fondo encastrado + apoyo de piedra) — PENDIENTE de re-ratificación de Eduardo. Antes → después:
//   sin bancada: materiales 54,50 → 53,93 · canto 13,94 = · mano de obra 39,65 → 38,82 · final 244,66 → 242,25 (solo T1: fondos 738×500 → 712×474).
//   con bancada: materiales 54,50 → 54,42 · canto 13,94 → 14,55 · mano de obra 39,65 → 39,11 · final 280,63 → 280,62 (T1 −0,57 de fondos; T2 +travesaño frontal 764×43).
test('dorado 2027-01-02 (re-ratificación pendiente): sin bancada 242,25 (solo T1) · con bancada de piedra 280,62 (T1 + travesaño frontal)', () => {
  const con = calculateQuote([mod(DORADO)]), sin = calculateQuote([mod({ ...DORADO, hasCountertop: false })])
  assert.equal(sin.materialTotal, 53.93); assert.equal(sin.edgeBanding.cost, 13.94); assert.equal(sin.hardware.total, 33.9); assert.equal(sin.labor, 38.82)
  assert.equal(con.materialTotal, 54.42); assert.equal(con.edgeBanding.cost, 14.55); assert.equal(con.hardware.total, 33.9); assert.equal(con.labor, 39.11)
  assert.equal(sin.finalPrice, 242.25)
  assert.equal(con.finalPrice, 280.62)
})

test('piezas de fondo: solo fondo/fondo de gaveta de ≤ 6 mm; un fondo estructural de 15 mm (aéreo) se cobra con el material del diseño', () => {
  const aereo = mod({ moduleType: 'aereo', width: 800, height: 700, depth: 350, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 1, hasDoors: true, numDoors: 2 })
  const f = aereo.pieces.find(p => p.type === 'fondo')
  assert.equal(f.thickness, 15)
  assert.equal(isBackPanelPiece(f), false)
  assert.equal(calculateQuote([aereo]).materials.some(r => r.id === 'fondo_hdf'), false)
  assert.equal(isBackPanelPiece({ type: 'fondo', thickness: 6 }), true)
  assert.equal(isBackPanelPiece({ type: 'drawer_bottom', thickness: 6 }), true)
  assert.equal(isBackPanelPiece({ type: 'lateral', thickness: 6 }), false)
})

test('si el material de fondo no tiene precio en el catálogo: MATERIAL_UNPRICED y cotización incompleta (sin fallback al MDF)', () => {
  const saved = HARDWARE_MATRIX.back_panel
  try {
    delete HARDWARE_MATRIX.back_panel
    const q = calculateQuote([mod(DORADO)])
    assert.equal(q.complete, false)
    assert.ok(q.warnings.some(w => w.code === 'MATERIAL_UNPRICED' && w.materialId === 'fondo'))
    assert.equal(q.materials.find(r => r.id === 'fondo_hdf').cost, 0)
    assert.equal(q.materialTotal, c((summarizePieces(mod(DORADO).pieces).bodyAreaM2) * PRICE))
  } finally { HARDWARE_MATRIX.back_panel = saved }
})

test('mano de obra: 8,73 USD/m² sobre el despiece; los módulos sin despiece conservan la tarifa de envolvente (18)', () => {
  assert.equal(LABOR_PER_M2_ENVELOPE, 18)
  const old = { id: 'OLD', configuration: { moduleType: 'standard', materialId: 'mdf_18', width: 800, height: 720, depth: 580, hasDoors: true, numDoors: 2 }, pieces: [] }
  const q = calculateQuote([old])
  assert.ok(Math.abs(q.labor - q.totalMaterialM2 * 18) < 0.2, `${q.labor} vs ${q.totalMaterialM2 * 18}`)   // totalMaterialM2 va redondeado a 2 decimales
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
  assert.equal(q.materials.find(r => r.id === 'inexistente_99').cost, 0)   // el cuerpo no se cobra como MDF 18 (los fondos de 6 mm sí llevan su precio de fondo)
  assert.equal(q.materialTotal, q.materials.find(r => r.id === 'fondo_hdf').cost)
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
