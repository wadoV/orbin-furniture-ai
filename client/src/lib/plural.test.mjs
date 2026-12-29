/**
 * CANDADO — T5d: plurales por clave en PT/ES/EN. "1 puertas" y familia no pueden volver.
 * Verifica (1) la regla n===1 → _one, 0/2+ → general; (2) que TODA clave `_one` tenga su par general y
 * mismos placeholders en los 3 idiomas; (3) los textos reales de las claves con cantidad; (4) que el código
 * no vuelva a interpolar a mano un conteo sobre esas claves.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { translations } from '../i18n.js'
import { pluralKey, pluralText } from './plural.js'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const LANGS = ['PT', 'ES', 'EN']

test('regla: 1 → _one; 0, 2, 12 → forma general; sin _one cae a la general', () => {
  const d = { k: '{n} cosas', k_one: '{n} cosa', solo: '{n} x' }
  assert.equal(pluralKey(d, 'k', 1), 'k_one')
  for (const n of [0, 2, 12]) assert.equal(pluralKey(d, 'k', n), 'k')
  assert.equal(pluralKey(d, 'solo', 1), 'solo')
  assert.equal(pluralText(d, 'k', 1), '1 cosa')
  assert.equal(pluralText(d, 'k', 0), '0 cosas')
})

const CASES = {
  gal_card_doors: { PT: ['1 porta', '0 portas', '3 portas'], ES: ['1 puerta', '0 puertas', '3 puertas'], EN: ['1 door', '0 doors', '3 doors'] },
  gal_card_drawers: { PT: ['1 gaveta', '0 gavetas', '2 gavetas'], ES: ['1 cajón', '0 cajones', '2 cajones'], EN: ['1 drawer', '0 drawers', '2 drawers'] },
  gal_card_modules: { PT: ['1 módulo', '0 módulos', '5 módulos'], ES: ['1 módulo', '0 módulos', '5 módulos'], EN: ['1 module', '0 modules', '5 modules'] },
  gal_card_pieces: { PT: ['1 peça', '0 peças', '8 peças'], ES: ['1 pieza', '0 piezas', '8 piezas'], EN: ['1 piece', '0 pieces', '8 pieces'] },
  gal_card_notes: { PT: ['1 nota técnica', '0 notas técnicas', '2 notas técnicas'], ES: ['1 nota técnica', '0 notas técnicas', '2 notas técnicas'], EN: ['1 technical note', '0 technical notes', '2 technical notes'] },
}
for (const [key, byLang] of Object.entries(CASES)) {
  test(`${key}: singular y plural correctos en PT, ES y EN`, () => {
    for (const l of LANGS) {
      const [one, zero, many] = byLang[l]
      assert.equal(pluralText(translations[l], key, 1), one, `${l} 1`)
      assert.equal(pluralText(translations[l], key, 0), zero, `${l} 0`)
      assert.equal(pluralText(translations[l], key, Number(many.split(' ')[0])), many, `${l} n`)
    }
  })
}

test('project_label_modules / snap_meta_modules: plural real, sin "(s)"', () => {
  for (const l of LANGS) {
    assert.equal(pluralText(translations[l], 'snap_meta_modules', 1).includes('(s)'), false)
    assert.equal(pluralText(translations[l], 'snap_meta_modules', 3).includes('(s)'), false)
    assert.match(pluralText(translations[l], 'project_label_modules', 1, { date: 'D' }), /^1 \S+ — D$/)
    assert.match(pluralText(translations[l], 'project_label_modules', 2, { date: 'D' }), /^2 \S+ — D$/)
  }
  assert.equal(pluralText(translations.EN, 'project_label_modules', 1, { date: 'D' }), '1 module — D')
  assert.equal(pluralText(translations.EN, 'project_label_modules', 2, { date: 'D' }), '2 modules — D')
})

// Claves que usan el mecanismo tn() (las _one/_many/_other previas, p. ej. shelf_blocked_*, unsaved_body_*, tienen su
// propio esquema y placeholders distintos a propósito; no se mezclan aquí).
const TN_KEYS = [...Object.keys(CASES), 'project_label_modules', 'snap_meta_modules']
test('cada clave de tn() tiene su _one y los mismos placeholders (en los 3 idiomas)', () => {
  const ph = (s) => (String(s).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',')
  const bad = []
  for (const l of LANGS) {
    for (const base of TN_KEYS) {
      const k = `${base}_one`
      if (!(k in translations[l]) || !(base in translations[l])) { bad.push(`${l}: falta ${k} o ${base}`); continue }
      if (ph(translations[l][k]) !== ph(translations[l][base])) bad.push(`${l}: ${k} vs ${base} placeholders`)
    }
  }
  assert.deepEqual(bad, [])
})

test('plantilla de modelo de oficina: sin {m}/{n} sueltos; usa {modules} y {pieces}', () => {
  for (const l of LANGS) {
    const s = translations[l].app_workshop_template_loaded
    assert.ok(s.includes('{modules}') && s.includes('{pieces}') && !s.includes('{m}') && !s.includes('{n}'), l)
  }
})

test('el código no vuelve a interpolar a mano conteos de las claves con plural', () => {
  const FILES = ['App.jsx', 'components/GalleryCatalog.jsx', 'components/Viewer3D.jsx']
  const offenders = []
  for (const f of FILES) {
    const code = readFileSync(join(SRC, f), 'utf8')
    for (const k of [...Object.keys(CASES), 'project_label_modules', 'snap_meta_modules']) {
      if (new RegExp(`\\bt[r]?\\(\\s*'${k}'\\s*\\)\\s*\\.replace`).test(code)) offenders.push(`${f}: ${k}`)
    }
  }
  assert.deepEqual(offenders, [])
})
