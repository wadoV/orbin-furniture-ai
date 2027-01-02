// Fase 5 · Adenda — T7: la bancada (pieza externa, A3) se dibuja como REFERENCIA punteada en el plano de montaje. Solo dibujo.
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

// ── T7 ────────────────────────────────────────────────────────────────────────────────────────
test('T7 · el plano de montaje del dorado dibuja la bancada como referencia punteada, rotulada en el idioma del documento (alzado y planta)', () => {
  for (const mod of [con, sin]) for (const lang of ['ES', 'PT', 'EN']) {
    const svg = generateModulePlanSVG(mod[0], { lang, theme: 'print' })
    assert.equal(count(svg, 'data-ref="countertop"'), 1, `alzado (${lang})`)
    assert.equal(count(svg, 'data-ref="countertop-plan"'), 1, `planta (${lang})`)
    assert.equal(count(svg, REF[lang]), 2, `rótulo «${REF[lang]}» en alzado y planta (${lang})`)
    const rect = svg.match(/<rect data-ref="countertop"[^>]*>/)[0]
    assert.ok(/stroke-dasharray/.test(rect) && /fill="none"/.test(rect), 'punteada y sin relleno: no es una pieza')
  }
})

test('T7 · la referencia no es pieza: despiece = 26 con bancada de piedra (25 + travesaño frontal) / 25 sin, ninguna pieza de bancada, hoja de corte sin rótulo, dorado $242,25 / $280,62 y módulo sin mutar', () => {
  const snap = JSON.stringify([con, sin])
  generateModulePlanSVG(con[0], { lang: 'ES' }); generateConjuntoPlanSVG(con, { lang: 'ES' })
  assert.equal(JSON.stringify([con, sin]), snap, 'dibujar no muta el módulo')
  assert.equal(extractPieces(con).length, 26)   // 2027-01-02 (T2): + Travesaño Frontal de apoyo de la piedra
  assert.equal(extractPieces(sin).length, 25)
  assert.ok(!con[0].pieces.some(p => /bancada|countertop|tampo|techo/i.test(String(p.type))), 'el dorado no trae pieza de bancada ni techo')
  const hojas = generateCutlistSheetsSVG(con, { lang: 'ES', theme: 'print' })
  assert.ok(hojas.length >= 1 && hojas.every(h => !h.includes('bancada (externa)') && !h.includes('data-ref=')), 'la lista de corte no menciona la referencia')
  assert.equal(calculateQuote(sin).finalPrice, 242.25)
  assert.equal(calculateQuote(con).finalPrice, 280.62)
})

test('T7 · vista de conjunto: el módulo base lleva la referencia; un módulo que no es base no', () => {
  const sv = generateConjuntoPlanSVG(con, { lang: 'PT' })
  assert.equal(count(sv, 'data-ref="countertop"'), 1)
  const aereo = stampPieceCodes([{ ...generateProject({ ...DORADO, moduleType: 'aereo', height: 700 }), id: 'A1' }])
  assert.ok(!/data-ref="countertop/.test(generateModulePlanSVG(aereo[0], { lang: 'ES' })), 'el aéreo no lleva bancada de referencia')
  assert.ok(!/data-ref="countertop/.test(generateConjuntoPlanSVG(aereo, { lang: 'ES' })))
})

test('T7 · si el módulo YA trae una pieza real de bancada/techo, no se dibuja referencia (ya se ve)', () => {
  const real = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: true, countertopMaterial: 'mdf' }), id: 'B1' }])
  const trae = real[0].pieces.some(p => /bancada|countertop|tampo|techo|cubierta/i.test(String(p.type)))
  const svg = generateModulePlanSVG(real[0], { lang: 'ES' })
  assert.equal(/data-ref="countertop"/.test(svg), !trae)
})
