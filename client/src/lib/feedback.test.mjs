// Fase 5 · T4 — candado de la lógica de feedback (sin red: la inserción se inyecta).
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateFeedback, buildFeedbackRow, sendFeedback, FEEDBACK_MAX } from './feedback.js'

// Columnas reales de public.beta_feedback (consultadas en Supabase 2026-12-30): id, user_id, message, email, page, lang, user_agent, created_at.
const TABLE_WRITABLE = ['message', 'email', 'page', 'lang', 'user_agent']

test('validación: mensaje vacío o sólo espacios no se envía; el máximo es FEEDBACK_MAX', () => {
  assert.deepEqual(validateFeedback('   '), { ok: false, reason: 'empty' })
  assert.deepEqual(validateFeedback(undefined), { ok: false, reason: 'empty' })
  assert.deepEqual(validateFeedback('x'.repeat(FEEDBACK_MAX + 1)), { ok: false, reason: 'too_long' })
  assert.deepEqual(validateFeedback('x'.repeat(FEEDBACK_MAX)), { ok: true })
})

test('la fila usa SÓLO columnas de la tabla y no envía user_id (lo pone el trigger)', () => {
  const row = buildFeedbackRow({ message: '  la puerta sale mal ', email: ' a@b.co ', page: '/app', lang: 'pt', userAgent: 'UA', userId: 'no-debe-salir', extra: 1 })
  assert.deepEqual(Object.keys(row).sort(), [...TABLE_WRITABLE].sort())
  assert.equal(row.message, 'la puerta sale mal')
  assert.equal(row.email, 'a@b.co')
  assert.equal(row.lang, 'PT')
  assert.ok(!('user_id' in row))
})

test('email vacío → null; user_agent y page se recortan', () => {
  const row = buildFeedbackRow({ message: 'm', email: '  ', page: '/' + 'p'.repeat(500), userAgent: 'u'.repeat(900) })
  assert.equal(row.email, null)
  assert.equal(row.page.length, 200)
  assert.equal(row.user_agent.length, 300)
})

test('envío: éxito, error devuelto por el cliente y excepción → nunca lanza', async () => {
  const seen = []
  assert.deepEqual(await sendFeedback(async (r) => { seen.push(r); return { error: null } }, { message: 'hola' }), { ok: true })
  assert.equal(seen.length, 1)
  assert.deepEqual(await sendFeedback(async () => ({ error: { message: 'rls' } }), { message: 'hola' }), { ok: false, reason: 'send_failed' })
  assert.deepEqual(await sendFeedback(async () => { throw new Error('red') }, { message: 'hola' }), { ok: false, reason: 'send_failed' })
})

test('un mensaje inválido no llega a la inserción', async () => {
  let calls = 0
  const r = await sendFeedback(async () => { calls++; return { error: null } }, { message: ' ' })
  assert.deepEqual(r, { ok: false, reason: 'empty' })
  assert.equal(calls, 0)
})
