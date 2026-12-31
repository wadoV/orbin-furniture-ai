// Tipologías retail (2026-12-31, rama tipologias-retail): la cotización de cada fixture «QA CÉU … 31/12/2026» sale COMPLETA del
// despiece (nada estimado, nada sin precio de material) y cuadra al centavo. Además deja DECLARADO qué herrajes del BOM del motor
// el catálogo de precios todavía no tarifa (hoy el catálogo sólo precia bisagras, correderas, manijas y pinos): si el catálogo se
// amplía, este test falla a propósito para que el informe y los precios se actualicen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { calculateQuote, HARDWARE_MATRIX, isExtraPriced } from './PricingEngine.js'
import { bomData } from './bomExport.js'
import { computeDesignTotals, breakdownAddsUp } from '../lib/designTotals.js'
import { summarizePieces } from './pieceCosting.js'
import { localizeAdjustment } from './adjustmentMessages.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'server', 'src', 'engine', 'golden_cases')
const SLUGS = [
  'qa-ceu-aereo-basculante-geladeira-800-2026-12-31', 'qa-ceu-paneleiro-torre-700-2026-12-31',
  'qa-ceu-guarda-roupa-casal-1800-batente-2026-12-31', 'qa-ceu-guarda-roupa-casal-2200-2026-12-31',
  'qa-ceu-armario-multiuso-600-2026-12-31', 'qa-ceu-gabinete-banheiro-suspenso-800-2026-12-31',
  'qa-ceu-rack-tv-1800-gavetas-2026-12-31', 'qa-ceu-escrivaninha-1200-gaveteiro-2026-12-31',
]
// Tarifados por el catálogo (PricingEngine.hardwareFromDesign) y tornillería/fijaciones que el catálogo no cobra en NINGÚN módulo.
const PRICED = new Set(['Dobradica', 'Corredica Telescopica', 'Pino para Prateleira'])
const FASTENERS = new Set(['Minifix', 'Parafuso Confirmat', 'Canto ABS 2mm'])
// Lo que el catálogo SIGUE sin tarifar tras T2 (el resto de los herrajes extra ya tiene precio: pistón, herraje elevable, cabideiro, soportes, niveladores).
const UNPRICED_DECLARED = {
  'qa-ceu-aereo-basculante-geladeira-800-2026-12-31': ['Riel Oculto Cabfix', 'Taco + Tirafondo'],
}
// T2 — ANTES / DESPUÉS de cargar los precios (USD, precio final con overhead 12 % y margen 35 %; «antes» = cotización con el catálogo previo).
const PRECIOS_T2 = {
  'qa-ceu-aereo-basculante-geladeira-800-2026-12-31': { herrajesAntes: 0,     herrajesDespues: 6.6,    finalAntes: 56.63,   finalDespues: 68.02,   extras: { 'Pistón a Gas': [2, 4.4], 'Herraje Elevable': [1, 2.2] } },
  'qa-ceu-guarda-roupa-casal-1800-batente-2026-12-31': { herrajesAntes: 134.7, herrajesDespues: 143.52, finalAntes: 881.42,  finalDespues: 896.62,  extras: { 'Cabideiro Oval': [1.73, 4.32], 'Suporte Cabideiro': [6, 4.5] } },
  'qa-ceu-guarda-roupa-casal-2200-2026-12-31': { herrajesAntes: 146,   herrajesDespues: 157.28, finalAntes: 1136.4,  finalDespues: 1155.85, extras: { 'Cabideiro Oval': [2.11, 5.28], 'Suporte Cabideiro': [8, 6] } },
  'qa-ceu-escrivaninha-1200-gaveteiro-2026-12-31': { herrajesAntes: 33.9,  herrajesDespues: 37.5,   finalAntes: 240.51,  finalDespues: 246.71,  extras: { 'Pe Nivelador': [4, 3.6] } },
}
const SIN_CAMBIO = ['paneleiro-torre-700', 'armario-multiuso-600', 'gabinete-banheiro-suspenso-800', 'rack-tv-1800-gavetas']

for (const slug of SLUGS) {
  const fx = JSON.parse(fs.readFileSync(path.join(DIR, slug + '.json'), 'utf8'))
  const m = { ...generateProject(fx.input), id: 'M1' }
  test(`${fx.galleryName}: cotización completa desde el despiece y cuadrada al centavo`, () => {
    const { quote, total, moduleCount, pieceCount } = computeDesignTotals([m])
    assert.equal(quote.complete, true)
    assert.equal(quote.materialSource, 'pieces')
    assert.deepEqual(quote.warnings || [], [], 'sin material sin precio ni avisos de cotización')
    assert.equal(quote.hardware.source, 'design', 'herrajes desde el BOM real, no estimados')
    assert.ok(breakdownAddsUp(quote), JSON.stringify(quote))
    assert.ok(quote.materialTotal > 0 && quote.labor > 0 && quote.finalPrice > 0)
    assert.equal(total, quote.finalPrice)
    assert.equal(moduleCount, 1)
    assert.equal(pieceCount, summarizePieces(m.pieces).pieceCount)
    assert.equal(calculateQuote([m]).finalPrice, quote.finalPrice, 'determinista: mismo despiece, mismo precio')
  })
  test(`${fx.galleryName}: reabrir lo guardado (JSON → motor) cotiza igual`, () => {
    const again = { ...generateProject(JSON.parse(JSON.stringify(fx.input))), id: 'M1' }
    assert.equal(calculateQuote([again]).finalPrice, calculateQuote([m]).finalPrice)
  })
  test(`${fx.galleryName}: herrajes del BOM que el catálogo NO tarifa = los declarados`, () => {
    const types = [...new Set((m.hardware || []).filter(h => !isExtraPriced(h)).map(h => h.type))].filter(t => !PRICED.has(t) && !FASTENERS.has(t)).sort()
    assert.deepEqual(types, (UNPRICED_DECLARED[slug] || []).slice().sort())
  })
}

test('T2 · antes/después: los herrajes extra tarifados entran al total de herrajes y al precio final; los demás modelos no cambian', () => {
  for (const [slug, e] of Object.entries(PRECIOS_T2)) {
    const m = { ...generateProject(JSON.parse(fs.readFileSync(path.join(DIR, slug + '.json'), 'utf8')).input), id: 'M1' }
    const q = calculateQuote([m])
    assert.equal(q.hardware.total, e.herrajesDespues, slug + ' herrajes')
    assert.equal(q.finalPrice, e.finalDespues, slug + ' final')
    assert.ok(breakdownAddsUp(q), slug)
    assert.deepEqual(Object.fromEntries(q.hardware.extras.map(x => [x.type, [x.qty, x.cost]])), e.extras, slug + ' extras')
    const sinExtras = q.hardware.total - q.hardware.extras.reduce((a, x) => a + x.cost, 0)
    assert.equal(Math.round(sinExtras * 100) / 100 + 0, e.herrajesAntes, slug + ': sin los extras vuelve al precio anterior de herrajes')
    // el BOM exportado: la suma de líneas con precio = total (los extras suman) y nada con precio se repite como «sin precio»
    const b = bomData([m])
    assert.equal(b.sumOfLines, b.total, slug + ' BOM cuadra al centavo')
    for (const t of Object.keys(e.extras)) assert.ok(!b.unpriced.some(u => u.type === t), `${t} ya tiene precio: no debe salir «sin precio»`)
  }
  for (const frag of SIN_CAMBIO) {
    const slug = SLUGS.find(x => x.includes(frag))
    const m = { ...generateProject(JSON.parse(fs.readFileSync(path.join(DIR, slug + '.json'), 'utf8')).input), id: 'M1' }
    assert.deepEqual(calculateQuote([m]).hardware.extras, [], frag)
  }
})
test('T2 · el basculante conserva MARCADO «sin precio» y fuera del total: Riel Oculto Cabfix y Taco + Tirafondo', () => {
  const m = { ...generateProject(JSON.parse(fs.readFileSync(path.join(DIR, SLUGS[0] + '.json'), 'utf8')).input), id: 'M1' }
  const b = bomData([m])
  assert.deepEqual(b.unpriced.map(u => u.type).filter(t => /Riel|Taco/.test(t)).sort(), ['Riel Oculto Cabfix', 'Taco + Tirafondo'])
  assert.equal(b.total, calculateQuote([m]).hardware.total)
})
test('T2 · precios cargados en el catálogo (si se cambian, actualizar PRECIOS_T2 y la adenda del informe)', () => {
  const p = (k) => [HARDWARE_MATRIX[k].unitCost, HARDWARE_MATRIX[k].unit]
  assert.deepEqual(p('gas_piston'), [2.2, 'un']); assert.deepEqual(p('lift_set'), [2.2, 'un']); assert.deepEqual(p('hanging_rod'), [2.5, 'm'])
  assert.deepEqual(p('rod_support'), [0.75, 'un']); assert.deepEqual(p('leveler'), [0.9, 'un'])
})
test('T2 · un tubo de cabideiro de un proyecto viejo (sin lengthMm) se cobra leyendo el largo de la descripción; sin largo conocido queda «sin precio»', () => {
  assert.equal(isExtraPriced({ type: 'Cabideiro Oval', quantity: 1, description: 'Tubo oval 30x15mm x 1764mm' }), true)
  assert.equal(isExtraPriced({ type: 'Cabideiro Oval', quantity: 1, description: 'Tubo oval' }), false)
})

// T1 (tope de puertas 6 + apoyo de bisagra): los dos avisos nuevos se traducen por CÓDIGO (el servidor emite español + código).
test('avisos de puertas: DOOR_COUNT_CAPPED y DOOR_HINGE_UNSUPPORTED se traducen a ES/PT/EN con sus parámetros (sin caer al fallback)', () => {
  const cap = { code: 'DOOR_COUNT_CAPPED', severity: 'warning', requested: 7, applied: 6, max: 6, message: 'FALLBACK-ES' }
  const hinge = { code: 'DOOR_HINGE_UNSUPPORTED', severity: 'warning', doors: 6, leaves: '2, 5', count: 2, message: 'FALLBACK-ES' }
  for (const lang of ['ES', 'PT', 'EN']) {
    for (const adj of [cap, hinge]) {
      const t = localizeAdjustment(adj, lang)
      assert.notEqual(t, 'FALLBACK-ES', `${adj.code}/${lang} cayó al fallback`)
      assert.ok(!/\{[a-zA-Z]+\}/.test(t), `${adj.code}/${lang} dejó un placeholder sin llenar: ${t}`)
    }
  }
  assert.match(localizeAdjustment(cap, 'EN'), /7 hinged doors.*6/)
  assert.match(localizeAdjustment(cap, 'PT'), /7 portas.*6/)
  assert.match(localizeAdjustment(hinge, 'EN'), /leaf\/leaves 2, 5/)
  assert.match(localizeAdjustment(hinge, 'PT'), /folha\(s\) 2, 5/)
  assert.match(localizeAdjustment(hinge, 'ES'), /hoja\(s\) 2, 5/)
})
