// Fase 5 · Adenda — T6: fuera el QR de la segunda vía de etiquetas (decisión A6 del dueño: logo en su lugar, sin logo nada).
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { stampPieceCodes } from './pieceCodes.js'
import { extractPieces } from './exportAdapters.js'
import { buildEtiquetasDoc } from './labelsPdf.js'
import { generateModulePlanSVG, generateConjuntoPlanSVG, generateCutlistSheetsSVG, generatePieceStickerSVG } from './planGenerator.js'
import { calculateQuote } from './PricingEngine.js'
import { translations } from '../i18n.js'

const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const HERE = dirname(fileURLToPath(import.meta.url))
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const con = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: true }), id: 'M1' }])
const sin = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: false }), id: 'M1' }])
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const REF = { ES: 'bancada (externa)', PT: 'bancada (externa)', EN: 'countertop (external)' }
const count = (s, sub) => s.split(sub).length - 1

// ── T6 ────────────────────────────────────────────────────────────────────────────────────────
test('T6 · la etiqueta SVG (segunda vía) ya no trae QR ni QR_HOOK, en ningún idioma, con o sin logo, para las 26 piezas', () => {
  const pieces = extractPieces(con)
  assert.equal(pieces.length, 26)   // 2027-01-02 (T2): + travesaño frontal de apoyo
  for (const lang of ['ES', 'PT', 'EN']) for (const logo of [null, { dataUrl: PNG, w: 2, h: 1 }]) for (const p of pieces) {
    const svg = generatePieceStickerSVG(p, 'proj', lang, logo)
    assert.ok(!/QR/.test(svg), `«QR» en la etiqueta de ${p.code || p.id} (${lang})`)
    assert.ok(!/QR_HOOK/.test(svg) && !/track\/piece/.test(svg), 'sin placeholder ni URL de rastreo')
  }
})

test('T6 · A6: con logo ocupa el lugar del QR (proporción conservada); sin logo no se dibuja nada (ni recuadro) y el texto usa todo el ancho', () => {
  const p = extractPieces(con)[0]
  const sl = generatePieceStickerSVG(p, 'proj', 'ES', null)
  assert.ok(!/<image/.test(sl) && !/stroke-dasharray/.test(sl), 'sin logo: ni imagen ni recuadro punteado')
  assert.ok(/<text x="10" y="25"/.test(sl), 'sin logo: el texto arranca en el margen izquierdo')
  const cl = generatePieceStickerSVG(p, 'proj', 'ES', { dataUrl: PNG, w: 2, h: 1 })
  assert.equal(count(cl, '<image'), 1)
  assert.ok(cl.includes(PNG))
  assert.ok(/width="80" height="40"/.test(cl), 'logo 2:1 en caja 80×80 → 80×40')
  assert.ok(/<text x="100" y="25"/.test(cl), 'con logo: el texto se desplaza a la derecha del logo')
  assert.ok(sl.includes(p.code), 'imprime el código único de pieza (el mismo de labelsPdf)')
})

test('T6 · ninguna vía de etiquetas contiene «QR»: SVG, PDF térmico y el código fuente de planGenerator', () => {
  const pieces = extractPieces(con)
  const t = (k) => translations.ES[k] ?? k
  for (const logo of [null, { dataUrl: PNG, w: 1, h: 1 }]) assert.ok(!/QR/.test(buildEtiquetasDoc({ pieces, lang: 'ES', t, logo }).output()))
  assert.ok(!/QR_HOOK|Placeholder for Barcode/.test(readFileSync(join(HERE, 'planGenerator.js'), 'utf8')), 'el placeholder no vuelve al código')
})

