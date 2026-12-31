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
import { calculateQuote } from './PricingEngine.js'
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
const UNPRICED_DECLARED = {
  'qa-ceu-aereo-basculante-geladeira-800-2026-12-31': ['Herraje Elevable', 'Pistón a Gas', 'Riel Oculto Cabfix', 'Taco + Tirafondo'],
  'qa-ceu-guarda-roupa-casal-1800-batente-2026-12-31': ['Cabideiro Oval', 'Suporte Cabideiro'],
  'qa-ceu-guarda-roupa-casal-2200-2026-12-31': ['Cabideiro Oval', 'Suporte Cabideiro'],
  'qa-ceu-escrivaninha-1200-gaveteiro-2026-12-31': ['Pe Nivelador'],
}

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
    const types = [...new Set((m.hardware || []).map(h => h.type))].filter(t => !PRICED.has(t) && !FASTENERS.has(t)).sort()
    assert.deepEqual(types, (UNPRICED_DECLARED[slug] || []).slice().sort())
  })
}

test('el catálogo de precios sigue tarifando sólo bisagras, correderas, manijas y pinos (si crece, actualizar UNPRICED_DECLARED y el informe)', () => {
  const m = { ...generateProject(JSON.parse(fs.readFileSync(path.join(DIR, SLUGS[0] + '.json'), 'utf8')).input), id: 'M1' }
  assert.deepEqual(Object.keys(calculateQuote([m]).hardware).sort(), ['drawerSlides', 'handles', 'hinges', 'shelfPins', 'source', 'total'])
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
