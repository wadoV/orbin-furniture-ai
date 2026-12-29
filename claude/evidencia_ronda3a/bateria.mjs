// Ronda 3A · T3 — batería fija antes/después con el motor REAL (generateProject) y calculateQuote REAL.
//   ANTES = claude/evidencia_ronda3a/legacy/PricingEngine.legacy.js (copia exacta de main = 8ccbe6b)
//   DESPUÉS = client/src/engine/PricingEngine.js (rama fase3-ronda3a-precios)
// Uso (desde client/):  node ../claude/evidencia_ronda3a/bateria.mjs [--json]
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { calculateQuote as after } from '../../client/src/engine/PricingEngine.js'
import { calculateQuote as before } from './legacy/PricingEngine.legacy.js'
import { summarizePieces } from '../../client/src/engine/pieceCosting.js'
const { generateProject } = createRequire(import.meta.url)('../../server/src/engine/closetEngine.js')

const BASE = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 0, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const DORADO = { ...BASE, numDrawers: 3, drawerHeight: 180, hasCountertop: true }
const mod = (p, id) => ({ ...generateProject(p), id })

export const CASES = {
  '1 dorado (balcão 800×720×580, 3 gavetas, bancada)': () => [mod(DORADO, 'M1')],
  '1b dorado sin bancada': () => [mod({ ...DORADO, hasCountertop: false }, 'M1')],
  '2 dorado con 2 puertas (en vez de gavetas)': () => [mod({ ...DORADO, numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged' }, 'M1')],
  '3 repisas en módulo con vano (abierto, 2 repisas)': () => [mod({ ...BASE, numShelves: 2, hasCountertop: false }, 'M1')],
  '4 aéreo 800×700×350, 2 puertas, 1 repisa': () => [mod({ moduleType: 'aereo', width: 800, height: 700, depth: 350, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 1, hasDoors: true, numDoors: 2, doorType: 'hinged' }, 'M1')],
  '5 módulo de pileta (base 1000, 2 puertas, bancada; sin tipo propio en el motor)': () => [mod({ ...BASE, width: 1000, hasDoors: true, numDoors: 2, doorType: 'hinged', hasCountertop: true }, 'M1')],
  '6 módulo de horno (base 600, ovenPanel, puerta falsa)': () => [mod({ ...BASE, width: 600, hasDoors: true, numDoors: 1, doorType: 'hinged', ovenPanel: true, ovenNicheHeight: 600, hasCountertop: false }, 'M1')],
  '7 armario/closet 1200×2200×580, 2 puertas, 4 repisas': () => [mod({ moduleType: 'standard', width: 1200, height: 2200, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 4, hasDoors: true, numDoors: 2, doorType: 'hinged' }, 'M1')],
  '8 proyecto de 3 módulos mezclados (dorado + aéreo + armario)': () => [mod(DORADO, 'M1'),
    mod({ moduleType: 'aereo', width: 800, height: 700, depth: 350, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 1, hasDoors: true, numDoors: 2, doorType: 'hinged' }, 'M2'),
    mod({ moduleType: 'standard', width: 1200, height: 2200, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 4, hasDoors: true, numDoors: 2, doorType: 'hinged' }, 'M3')],
}

const LINES = [['materiales', q => q.materialTotal], ['tapacanto', q => (q.edgeBanding ? q.edgeBanding.cost : 0)], ['herrajes', q => q.hardware.total],
  ['bancada', q => (q.countertop ? q.countertop.cost : 0)], ['mano de obra', q => q.labor], ['subtotal', q => q.subtotal], ['overhead', q => q.overhead],
  ['costo base', q => q.costBase], ['margen', q => q.marginAmount], ['PRECIO', q => q.finalPrice]]

export function run() {
  const out = []
  for (const [name, build] of Object.entries(CASES)) {
    const mods = build()
    const b = before(mods), a = after(mods)
    const pieces = mods.flatMap(m => m.pieces)
    const s = summarizePieces(pieces)
    out.push({ name, pieceCount: s.pieceCount, areaM2: s.areaM2, edgeMeters: s.edgeMeters, envelopeM2: b.totalMaterialM2,
      lines: LINES.map(([l, f]) => ({ line: l, before: f(b), after: f(a), delta: Math.round((f(a) - f(b)) * 100) / 100 })), warnings: a.warnings, source: a.materialSource, afterQuote: a })
  }
  return out
}
if (process.argv[1] && process.argv[1].endsWith('bateria.mjs')) {
  const res = run()
  for (const r of res) {
    console.log(`\n## ${r.name} — ${r.pieceCount} piezas · área despiece ${r.areaM2.toFixed(3)} m² (envolvente ${r.envelopeM2} m²) · canto ${r.edgeMeters.toFixed(2)} m`)
    for (const l of r.lines) console.log(`  ${l.line.padEnd(13)} ${String(l.before.toFixed(2)).padStart(9)} → ${String(l.after.toFixed(2)).padStart(9)}  Δ ${l.delta >= 0 ? '+' : ''}${l.delta.toFixed(2)}`)
    if (r.warnings.length) console.log('  WARN', JSON.stringify(r.warnings))
  }
  if (process.argv.includes('--json')) writeFileSync(new URL('./bateria.json', import.meta.url), JSON.stringify(res.map(({ afterQuote, ...r }) => ({ ...r, quote: { ...afterQuote, timestamp: 0 } })), null, 2))
}
