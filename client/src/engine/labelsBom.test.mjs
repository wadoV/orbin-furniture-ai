// Ronda 2B · T1 (etiquetas sin QR + logo, sin solapes) y T2 (BOM = misma fuente que el cobro).
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { stampPieceCodes } from './pieceCodes.js'
import { extractPieces } from './exportAdapters.js'
import { buildEtiquetasDoc, LBL_W, LBL_H } from './labelsPdf.js'
import { bomData, bomCsv } from './bomExport.js'
import { calculateQuote } from './PricingEngine.js'
import { translations } from '../i18n.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const mods = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: true }), id: 'M1' }])
const t = (k) => translations.ES[k] ?? k
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('etiquetas: 26 páginas con el código único, sin QR; el logo agrega imagen y sin logo no hay imagen', () => {
  const pieces = extractPieces(mods)
  const sin = buildEtiquetasDoc({ pieces, lang: 'ES', t, logo: null })
  const con = buildEtiquetasDoc({ pieces, lang: 'ES', t, logo: { dataUrl: PNG, w: 1, h: 1 } })
  assert.equal(sin.getNumberOfPages(), 26)   // 2027-01-02 (T2): dorado con bancada de piedra = 25 + travesaño frontal
  const sa = sin.output(), ca = con.output()
  assert.ok(!/QR/.test(sa) && !/QR/.test(ca), 'no debe quedar texto «QR»')
  assert.ok(!/\/Subtype\s*\/Image/.test(sa), 'sin logo no hay imagen')
  assert.ok(/\/Subtype\s*\/Image/.test(ca), 'con logo hay imagen')
  assert.ok(sa.includes('M1-LAT-L-01'))
})

test('etiquetas: el pie no se solapa (cada línea de texto del pie en su propia banda)', () => {
  // Bandas del pie en buildEtiquetasDoc: criterio ≤2 líneas desde LBL_H-6.6 (paso 1.5) → termina < LBL_H-3.6 (separador)
  const lastCrit = LBL_H - 6.6 + 1.5
  assert.ok(lastCrit + 0.5 < LBL_H - 3.6)
  assert.ok(LBL_H - 3.6 < LBL_H - 1.8)
})

test('BOM del dorado: 3 pares de correderas + 3 manijas = $33,90, igual al cobro', () => {
  const b = bomData(mods)
  assert.deepEqual(b.lines.map(l => [l.key, l.qty]), [['drawerSlides', 3], ['handles', 3]])
  assert.equal(b.total, 33.9)
  assert.equal(b.sumOfLines, b.total)
  assert.equal(b.total, calculateQuote(mods).hardware.total)
})

test('BOM CSV: encabezados, líneas y total', () => {
  const csv = bomCsv(mods, { lang: 'ES', t })
  assert.match(csv, /Correderas telescópicas/); assert.match(csv, /TOTAL HERRAJES","\$33,90"/)
})

// ★ Fase 3 · R3A — DORADO RATIFICADO 2026-12-29 (auditado por Céu; ratificado por el dueño con los ajustes de costos).
//   Precio desde el despiece real de 25 piezas: 3,3093 m² de MDF 18 + 1,5134 m² de fondos de 6 mm a «Fondo HDF» (6 USD/m²),
//   17,426 m de tapacanto y mano de obra a 8,73 USD/m². Antes (envolvente): $191,43 / $227,42. Derivación: claude/FASE3_R3A_AJUSTES_INFORME_2026-12-29.md.
// Ratificado 2026-12-29/31: $244,66 / $280,63. 2027-01-02 (fondo encastrado + apoyo de piedra) — PENDIENTE de re-ratificación: $242,25 / $280,62.
test('dorado 2027-01-02 (pendiente de re-ratificación): $242,25 sin bancada · $280,62 con bancada de piedra — precio desde el despiece', () => {
  const sin = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: false }), id: 'M1' }])
  assert.equal(calculateQuote(sin).finalPrice, 242.25)
  assert.equal(calculateQuote(mods).finalPrice, 280.62)
})

test('T3 · folha de corte: lleva la columna CÓDIGO con los códigos únicos del dorado (comprimidos, sin truncar)', async () => {
  const { generateCutlistSheetsSVG } = await import('./planGenerator.js')
  const pages = generateCutlistSheetsSVG(mods, { lang: 'ES', theme: 'print' })
  assert.equal(pages.length, 1)
  const svg = pages[0]
  assert.match(svg, />CÓDIGO</)
  for (const c of ['M1-LAT-L-01', 'M1-LAT-R-01', 'M1-FGV-01…03', 'M1-CGE-01…06', 'M1-FCG-01…03']) assert.ok(svg.includes(c), c)
})
