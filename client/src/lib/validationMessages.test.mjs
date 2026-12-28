/**
 * UX-1 P2 fixes · Fix 2 — avisos del validador y categorías de galería en el idioma activo.
 * El servidor emite español (contrato i18n); el cliente reconoce la plantilla y traduce.
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { translations } from '../i18n.js'
import { localizeValidationMessage, VALIDATION_TEMPLATES } from '../engine/validationMessages.js'
import { GALLERY_CATEGORIES } from '../data/galleryCategories.js'

const tFor = (lang) => (k) => translations[lang][k]
const SAMPLES = [
  '2 error(es) crítico(s). Corrija antes de producir.',
  'Diseño aprobado con 3 aviso(s). Revise antes de cortar.',
  'Panel plano válido. Listo para producción.',
  'Diseño estructuralmente válido. Listo para producción.',
  'Eficiencia baja (42%) para placas de 18mm.',
  'Ancho total (3000mm) excede la placa (2750mm). Dividí en módulos.',
  'Vano interno (850mm por compartimento) próximo al límite. Monitore deformación en estantes con carga.',
  'Hoja abatible "Puerta Izquierda 1" de 950mm de ancho: revisar peso y bisagras (referencia 900mm por hoja).',
  'Pieza "Lateral Izquierdo" (3000mm) excede el largo máximo de la placa (2750mm).',
]

describe('Fix 2 · mensajes del validador', () => {
  it('todas las plantillas tienen clave en PT/ES/EN', () => {
    for (const [key] of VALIDATION_TEMPLATES) for (const l of ['PT', 'ES', 'EN']) {
      assert.equal(typeof translations[l][key], 'string', `${l}.${key} falta`)
    }
  })
  it('ES reproduce el texto del servidor tal cual; PT y EN cambian y no dejan español', () => {
    for (const s of SAMPLES) {
      assert.equal(localizeValidationMessage(s, tFor('ES'), 'ES'), s, 'ES debe ser idéntico al emitido')
      const pt = localizeValidationMessage(s, tFor('PT'), 'PT')
      const en = localizeValidationMessage(s, tFor('EN'), 'EN')
      assert.notEqual(pt, s); assert.notEqual(en, s)
      assert.ok(!/Corrija|Revise|Listo para|aprobado|excede la|Dividí|Monitore deformación|Pieza|Hoja abatible/.test(en), `EN con español: ${en}`)
      assert.ok(!/Dividí|Listo para producción|Diseño /.test(pt), `PT con español: ${pt}`)
    }
  })
  it('lo que no calza pasa sin cambios (español = fallback seguro)', () => {
    assert.equal(localizeValidationMessage('Mensaje nuevo desconocido', tFor('EN'), 'EN'), 'Mensaje nuevo desconocido')
  })
  it('los 4 resúmenes que emite el validador del servidor están cubiertos', () => {
    const v = readFileSync(new URL('../../../server/src/engine/validator.js', import.meta.url), 'utf8')
    const lits = [...v.matchAll(/'((?:Panel plano válido|Diseño estructuralmente válido)[^']*)'/g)].map(m => m[1])
    assert.equal(lits.length, 2)
    for (const l of lits) assert.notEqual(localizeValidationMessage(l, tFor('EN'), 'EN'), l, `sin plantilla: ${l}`)
    assert.match(v, /Diseño aprobado con ' \+ warnings\.length \+ ' aviso\(s\)\. Revise antes de cortar\./)
  })
  it('ValidationReport traduce resumen, errores y avisos', () => {
    const src = readFileSync(new URL('../components/ValidationReport.jsx', import.meta.url), 'utf8')
    for (const x of ['lm(summary)', 'lm(e)', 'lm(w)']) assert.ok(src.includes(x), `ValidationReport sin ${x}`)
  })
})

describe('Fix 2 · categorías de galería', () => {
  it('cada categoría tiene etiqueta en PT/ES/EN (nada de «Cocina» fijo en PT/EN)', () => {
    for (const c of GALLERY_CATEGORIES) for (const l of ['PT', 'ES', 'EN']) assert.equal(typeof translations[l]['cat_' + c.value], 'string', `${l}.cat_${c.value}`)
    assert.equal(translations.PT.cat_cocina, 'Cozinha'); assert.equal(translations.EN.cat_cocina, 'Kitchen'); assert.equal(translations.ES.cat_cocina, 'Cocina')
    for (const f of ['ResultPanel', 'Viewer3D']) {
      const s = readFileSync(new URL(`../components/${f}.jsx`, import.meta.url), 'utf8')
      assert.ok(!/\{c\.label\}/.test(s), `${f} imprime c.label fijo`)
    }
  })
})
