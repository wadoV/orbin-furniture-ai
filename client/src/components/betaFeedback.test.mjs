// Fase 5 · T4 — candado del acceso al feedback: botón visible siempre, alcanzable desde la nota, sólo INSERT a beta_feedback.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { translations } from '../i18n.js'

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const HEADER = read('./Header.jsx')
const BUTTON = read('./FeedbackButton.jsx')
const MODAL = read('./FeedbackModal.jsx')
const NOTE = read('./BetaNoteModal.jsx')
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

test('el botón de feedback está en la cabecera, fuera de todo condicional (plan, sesión, demo)', () => {
  assert.match(HEADER, /import FeedbackButton from '\.\/FeedbackButton\.jsx'/)
  assert.equal((HEADER.match(/<FeedbackButton\b/g) || []).length, 1)
  const j = HEADER.indexOf('<FeedbackButton')
  const before = HEADER.slice(HEADER.indexOf('<BetaBadge />'), j)
  assert.ok(!/&&\s*\(|\?\s*\(|\bif\b/.test(code(before)), 'el botón quedó dentro de un condicional')
  assert.ok(!/useUser|PLANS|DEMO_MODE/.test(code(BUTTON)), 'el botón no consulta plan/sesión/demo')
})

test('el botón tiene área táctil ≥44 px y nombre accesible', () => {
  assert.match(BUTTON, /h-11/)
  assert.match(BUTTON, /aria-label=\{t\('beta_fb_button_title'\)\}/)
})

test('la nota de la beta ofrece abrir el feedback (evento compartido)', () => {
  assert.match(NOTE, /OPEN_FEEDBACK_EVENT/)
  assert.match(NOTE, /data-testid="beta-note-feedback"/)
  assert.match(BUTTON, /addEventListener\(OPEN_FEEDBACK_EVENT/)
})

test('el formulario inserta en beta_feedback y NO toca políticas ni migraciones', () => {
  assert.match(MODAL, /supabase\.from\('beta_feedback'\)\.insert\(row\)/)
  assert.ok(!/\.select\(|\.update\(|\.delete\(|\.rpc\(/.test(code(MODAL)), 'sólo INSERT (no hay política de lectura)')
  assert.ok(!/user_id/.test(code(MODAL)), 'user_id lo pone el trigger')
})

test('textos del feedback en PT/ES/EN con sus {placeholders}', () => {
  for (const l of ['PT', 'ES', 'EN']) {
    for (const k of ['beta_fb_button', 'beta_fb_button_title', 'beta_fb_title', 'beta_fb_intro', 'beta_fb_message_label', 'beta_fb_message_ph',
      'beta_fb_email_label', 'beta_fb_send', 'beta_fb_sending', 'beta_fb_sent', 'beta_fb_error', 'beta_fb_empty', 'beta_fb_too_long', 'beta_fb_close', 'beta_note_feedback_cta']) {
      assert.ok(translations[l][k] && translations[l][k].length > 2, `${l}.${k}`)
    }
    assert.ok(translations[l].beta_fb_too_long.includes('{n}'), `${l}.beta_fb_too_long`)
  }
})
