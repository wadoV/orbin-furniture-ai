// Fase 5 · T3 — candado de la nota «qué es esta beta»: accesible desde el sello, texto honesto en PT/ES/EN.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { translations } from '../i18n.js'

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const BADGE = read('./BetaBadge.jsx')
const MODAL = read('./BetaNoteModal.jsx')

test('el sello BETA es un botón que abre la nota (teclado y foco incluidos)', () => {
  assert.match(BADGE, /<button[\s\S]*type="button"/)
  assert.match(BADGE, /onClick=\{\(\) => setOpen\(true\)\}/)
  assert.match(BADGE, /<BetaNoteModal onClose=/)
  assert.match(MODAL, /role="dialog"/)
  assert.match(MODAL, /aria-modal="true"/)
  assert.match(MODAL, /e\.key === 'Escape'/)
  assert.match(MODAL, /closeRef\.current\.focus\(\)/)
})

test('la nota cubre las tres cosas pedidas: qué hace, qué está probado, qué verificar antes de cortar', () => {
  for (const l of ['PT', 'ES', 'EN']) {
    for (const k of ['beta_note_title', 'beta_note_intro', 'beta_note_does', 'beta_note_tested', 'beta_note_verify', 'beta_note_close']) {
      assert.ok(translations[l][k] && translations[l][k].length > 3, `${l}.${k}`)
    }
  }
  for (const k of ['beta_note_does_title', 'beta_note_tested_title', 'beta_note_verify_title']) assert.match(MODAL, new RegExp(k))
})

test('texto corto, sin promesas comerciales', () => {
  const COMMERCIAL = /garant|100\s*%|sem erros|sin errores|without errors|error-free|perfeit|perfect|ilimitad|unlimited|gr[aá]tis|free forever|desconto|descuento|discount/i
  for (const l of ['PT', 'ES', 'EN']) {
    const body = ['beta_note_intro', 'beta_note_does', 'beta_note_tested', 'beta_note_verify'].map(k => translations[l][k]).join(' ')
    assert.ok(body.length < 900, `${l}: nota demasiado larga (${body.length})`)
    assert.ok(!COMMERCIAL.test(body), `${l}: promesa comercial en la nota`)
  }
})

test('la nota dice que se verifique antes de cortar y cita el aviso de las exportaciones', () => {
  assert.match(translations.ES.beta_note_verify, /antes de cortar/i)
  assert.match(translations.PT.beta_note_verify, /antes de cortar/i)
  assert.match(translations.EN.beta_note_verify, /before cutting/i)
  assert.match(translations.ES.beta_note_verify, /«VERSIÓN DE PRUEBA»/)
  assert.match(translations.PT.beta_note_verify, /«VERSÃO DE TESTE»/)
  assert.match(translations.EN.beta_note_verify, /«TEST VERSION»/)
})
