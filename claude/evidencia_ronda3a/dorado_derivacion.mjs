// Ronda 3A · T3 — derivación del dorado nuevo línea por línea desde las piezas (motor real + calculateQuote real).
// Uso (desde client/):  node ../claude/evidencia_ronda3a/dorado_derivacion.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { calculateQuote, HARDWARE_MATRIX, OVERHEAD_RATE, MARGIN_RATE, LABOR_PER_M2 } from '../../client/src/engine/PricingEngine.js'
import { edgeLengthMm, pieceAreaM2, isBackPanelPiece } from '../../client/src/engine/pieceCosting.js'
import { MATERIALS_DB, EDGE_BANDING_COSTS } from '../../client/src/data/materials.js'
const { generateProject } = createRequire(import.meta.url)('../../server/src/engine/closetEngine.js')
const D = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const r2 = n => Math.round(n * 100) / 100
const out = []
for (const hasCountertop of [true, false]) {
  const m = { ...generateProject({ ...D, hasCountertop }), id: 'M1' }
  const q = calculateQuote([m])
  const BACKP = HARDWARE_MATRIX.back_panel.unitCost, isBackPanelPieceName = p => isBackPanelPiece(p) ? 'Fondo HDF' : 'MDF 18mm'
  const price = MATERIALS_DB.find(x => x.id === 'mdf_18').costPerM2, edgeP = EDGE_BANDING_COSTS.thin
  let csv = 'id,nombre,tipo,orientacion,ancho_mm,alto_mm,cant,area_m2,canto,canto_m,material,costo_material,costo_canto\n'
  let A = 0, E = 0, AB = 0
  for (const p of m.pieces) {
    const a = pieceAreaM2(p), e = edgeLengthMm(p) * p.quantity / 1000
    A += a; E += e; if (isBackPanelPiece(p)) AB += a
    csv += [p.id, p.name, p.type, p.orientation, p.width, p.height, p.quantity, a.toFixed(4), JSON.stringify(p.edgeBanding).replace(/,/g, ';'), e.toFixed(3), isBackPanelPieceName(p), (a * (isBackPanelPiece(p) ? BACKP : price)).toFixed(4), (e * edgeP).toFixed(4)].join(',') + '\n'
  }
  const tag = hasCountertop ? 'con_bancada' : 'sin_bancada'
  writeFileSync(new URL(`./dorado_piezas_${tag}.csv`, import.meta.url), csv)
  const hw = q.hardware
  const lines = {
    materiales: { calculo: `${(A - AB).toFixed(4)} m² (MDF 18) × ${price} + ${AB.toFixed(4)} m² (fondos 6 mm, Fondo HDF) × ${BACKP}`, valor: q.materialTotal },
    tapacanto: { calculo: `${E.toFixed(3)} m × ${edgeP} $/m`, valor: q.edgeBanding.cost },
    herrajes: { calculo: `BOM: ${hw.drawerSlides.qty} pares × ${HARDWARE_MATRIX.drawer_slide.unitCost} + ${hw.handles.qty} manijas × ${HARDWARE_MATRIX.handle.unitCost} + ${hw.hinges.qty} bisagras + ${hw.shelfPins.qty} pinos`, valor: hw.total },
    bancada: { calculo: `${q.countertop.m2} m² × ${HARDWARE_MATRIX.countertop.unitCost} $/m²`, valor: q.countertop.cost },
    manoDeObra: { calculo: `${A.toFixed(4)} m² × ${LABOR_PER_M2} $/m²`, valor: q.labor },
    subtotal: { valor: q.subtotal }, overhead: { calculo: `12% × (mat + canto + herrajes + bancada + mano de obra)`, valor: q.overhead },
    costoBase: { valor: q.costBase }, margen: { calculo: `precio = costo base / (1 − ${MARGIN_RATE})`, valor: q.marginAmount }, PRECIO: { valor: q.finalPrice },
  }
  // recomputo EXACTO sin redondeos intermedios (para contrastar con el motor, que redondea cada componente una vez)
  const ctA = hasCountertop ? 0.8 * 0.58 : 0
  const exactSub = (A - AB) * price + AB * BACKP + E * edgeP + hw.total + ctA * HARDWARE_MATRIX.countertop.unitCost + A * LABOR_PER_M2
  const sens = { precio_exacto_sin_redondeos_intermedios: +(exactSub * (1 + OVERHEAD_RATE) / (1 - MARGIN_RATE)).toFixed(4), precio_motor: q.finalPrice }
  out.push({ caso: `dorado ${tag}`, piezas: m.pieces.reduce((a, p) => a + p.quantity, 0), areaM2: +A.toFixed(4), canteoMetros: +E.toFixed(3), lineas: lines, recomputo_exacto: sens, quote: { ...q, timestamp: 0 } })
}
writeFileSync(new URL('./dorado_derivacion.json', import.meta.url), JSON.stringify(out, null, 2))
for (const o of out) { console.log(`\n== ${o.caso}: ${o.piezas} piezas, ${o.areaM2} m², ${o.canteoMetros} m de canto`); for (const [k, v] of Object.entries(o.lineas)) console.log(`  ${k.padEnd(11)} ${String(v.valor.toFixed(2)).padStart(8)}  ${v.calculo || ''}`); console.log('  sens:', JSON.stringify(o.recomputo_exacto)) }
