/**
 * INTEGRACIÓN (opt-in) — con la clave ANÓNIMA contra la base real, las funciones SECURITY DEFINER
 * deben rechazar la ejecución (401/403 «permission denied»). No corre en el gate normal.
 *
 *   FUNCTIONS_INTEGRATION=1 SUPABASE_URL=… SUPABASE_ANON_KEY=… node --test src/integration/functions.integration.js
 *
 * Seguro: se usa un UUID inexistente. Con la función abierta fallaría por FK de auth.users (no se
 * escribe nada); con la función cerrada responde 401/403 antes de ejecutar nada.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { FUNCTIONS_INTEGRATION, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env
const skip = FUNCTIONS_INTEGRATION !== '1' || !SUPABASE_URL || !SUPABASE_ANON_KEY
  ? 'definí FUNCTIONS_INTEGRATION=1, SUPABASE_URL y SUPABASE_ANON_KEY'
  : false
const H = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' }
const rpc = (fn, body) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) })

describe('funciones DEFINER · clave anónima', { skip }, () => {
  it('increment_ai_usage(uuid, date): rechazada', async () => {
    const r = await rpc('increment_ai_usage', { p_user_id: '00000000-0000-0000-0000-000000000000', p_day_key: '2026-12-29' })
    assert.ok([401, 403].includes(r.status), `esperaba 401/403, llegó ${r.status}`)
  })
  it('set_feedback_user_id(): no expuesta ni ejecutable', async () => {
    const r = await rpc('set_feedback_user_id', {})
    assert.ok([401, 403, 404].includes(r.status), `esperaba 401/403/404, llegó ${r.status}`)
  })
})
