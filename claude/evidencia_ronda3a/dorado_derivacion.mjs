// Ronda 3A · T3 — derivación del dorado nuevo línea por línea desde las piezas (motor real + calculateQuote real).
// Uso (desde client/):  node ../claude/evidencia_ronda3a/dorado_derivacion.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { calculateQuote, HARDWARE_MATRIX, OVERHEAD_RATE, MARGIN_RATE } from '../../client/src/engine/PricingEngine.js'
import { edgeLengthMm, pieceAreaM2 } from '../../client/src/engine/pieceCosting.js'
import { MATERIALS_DB, EDGE_BANDING_COSTS } from '../../client/src/data/materials.js'
const { generateProject } = createRequire(import.meta.url)('../../server/src/engine/closetEngine.js')
const D = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const r2 = n => Math.round(n * 100) / 100
const out = []
for (const hasCountertop of [true, false]) {
  const m = { ...generateProject({ ...D, hasCountertop }), id: 'M1' }
  const q = calculateQuote([m])
  const price = MATERIALS_DB.find(x => x.id === 'mdf_18').costPerM2, edgeP = EDGE_BANDING_COSTS.thin
  let csv = 'id,nombre,tipo,orientacion,ancho_mm,alto_mm,cant,area_m2,canto,canto_m,costo_material,costo_canto\n'
  let A = 0, E = 0
  for (const p of m.pieces) {
    const a = pieceAreaM2(p), e = edgeLengthMm(p) * p.quantity / 1000
    A += a; E += e
    csv += [p.id, p.name, p.type, p.orientation, p.width, p.height, p.quantity, a.toFixed(4), JSON.stringify(p.edgeBanding).replace(/,/g, ';'), e.toFixed(3), (a * price).toFixed(4), (e * edgeP).toFixed(4)].join(',') + '\n'
  }
  const tag = hasCountertop ? 'con_bancada' : 'sin_bancada'
  writeFileSync(new URL(`./dorado_piezas_${tag}.csv`, import.meta.url), csv)
  const hw = q.hardware
  const lines = {
    materiales: { calculo: `${A.toFixed(4)} m² × ${price} $/m²`, valor: q.materialTotal },
    tapacanto: { calculo: `${E.toFixed(3)} m × ${edgeP} $/m`, valor: q.edgeBanding.cost },
    herrajes: { calculo: `BOM: ${hw.drawerSlides.qty} pares × ${HARDWARE_MATRIX.drawer_slide.unitCost} + ${hw.handles.qty} manijas × ${HARDWARE_MATRIX.handle.unitCost} + ${hw.hinges.qty} bisagras + ${hw.shelfPins.qty} pinos`, valor: hw.total },
    bancada: { calculo: `${q.countertop.m2} m² × ${HARDWARE_MATRIX.countertop.unitCost} $/m²`, valor: q.countertop.cost },
    manoDeObra: { calculo: `${A.toFixed(4)} m² × 18 $/m²`, valor: q.labor },
    subtotal: { valor: q.subtotal }, overhead: { calculo: `12% × (mat + canto + herrajes + bancada + mano de obra)`, valor: q.overhead },
    costoBase: { valor: q.costBase }, margen: { calculo: `precio = costo base / (1 − ${MARGIN_RATE})`, valor: q.marginAmount }, PRECIO: { valor: q.finalPrice },
  }
  // sensibilidad (informativa, NO implementada): tasa de mano de obra y desperdicio
  const price2 = (labor, waste) => { const sub = q.materialTotal * (1 + waste) + q.edgeBanding.cost + hw.total + q.countertop.cost + A * labor; return r2(sub * (1 + OVERHEAD_RATE) / (1 - MARGIN_RATE)) }
  const sens = { regla_vigente_18usd_m2_sin_desperdicio: price2(18, 0), mano_obra_igual_al_dolar_anterior_8_73usd_m2: price2(42.11 / A, 0), desperdicio_15pct_sobre_material: price2(18, 0.15), desperdicio_25pct_sobre_material: price2(18, 0.25) }
  out.push({ caso: `dorado ${tag}`, piezas: m.pieces.reduce((a, p) => a + p.quantity, 0), areaM2: +A.toFixed(4), canteoMetros: +E.toFixed(3), lineas: lines, sensibilidad_informativa: sens, quote: { ...q, timestamp: 0 } })
}
writeFileSync(new URL('./dorado_derivacion.json', import.meta.url), JSON.stringify(out, null, 2))
for (const o of out) { console.log(`\n== ${o.caso}: ${o.piezas} piezas, ${o.areaM2} m², ${o.canteoMetros} m de canto`); for (const [k, v] of Object.entries(o.lineas)) console.log(`  ${k.padEnd(11)} ${String(v.valor.toFixed(2)).padStart(8)}  ${v.calculo || ''}`); console.log('  sens:', JSON.stringify(o.sensibilidad_informativa)) }
