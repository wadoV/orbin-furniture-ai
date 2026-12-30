// Fase 5 · T1 — candado del sello BETA: presente en la cabecera para TODAS las cuentas (dueño incluido).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { translations } from '../i18n.js'

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const HEADER = read('./Header.jsx')
const BADGE = read('./BetaBadge.jsx')
const BADGE_CODE = BADGE.replace(/\/\*[\s\S]*?\*\//g, '')   // sin comentarios

test('el sello BETA se monta en la cabecera junto a la marca', () => {
  assert.match(HEADER, /import BetaBadge from '\.\/BetaBadge\.jsx'/)
  assert.equal((HEADER.match(/<BetaBadge\b/g) || []).length, 1)
  const i = HEADER.indexOf('<OrbinLogo variant="isotipo"'), j = HEADER.indexOf('<BetaBadge')
  assert.ok(i > 0 && j > i && j - i < 1500, 'el sello va pegado al bloque de la marca')
})

test('el sello NO depende de plan, rol, sesión ni modo demo (lo ve también la cuenta del dueño)', () => {
  // Nada condicional abierto en la línea que lo monta: el elemento anterior cierra con </button> y sólo hay un comentario.
  const before = HEADER.slice(HEADER.lastIndexOf('</button>', HEADER.indexOf('<BetaBadge')), HEADER.indexOf('<BetaBadge'))
  assert.ok(!/&&\s*\(|\?\s*\(|\bif\b/.test(before), 'el sello quedó dentro de un condicional')
  assert.ok(!/useUser|PLANS|DEMO_MODE|plan\b|isOwner|isAdmin/.test(BADGE_CODE), 'BetaBadge no puede consultar plan/rol/demo')
})

test('texto del sello: claves beta_badge y beta_badge_title en PT/ES/EN', () => {
  for (const l of ['PT', 'ES', 'EN']) {
    assert.equal(translations[l].beta_badge, 'BETA')
    assert.ok(translations[l].beta_badge_title.length > 20, `${l}.beta_badge_title`)
  }
  assert.match(BADGE, /t\('beta_badge'\)/)
  assert.match(BADGE, /data-testid="beta-badge"/)
})
