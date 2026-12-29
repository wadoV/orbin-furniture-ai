/**
 * INTEGRACIÓN (opt-in) — con la clave ANÓNIMA contra la base real: las 4 tablas deben rechazar
 * SELECT e INSERT. No corre en el gate normal (no coincide con `*.test.js`).
 *
 *   RLS_INTEGRATION=1 SUPABASE_URL=… SUPABASE_ANON_KEY=… node --test src/integration/rls.integration.js
 *
 * Seguro de correr ANTES de aplicar la migración: los INSERT llevan un payload que viola una
 * restricción (NOT NULL / FK) → si la tabla estuviera abierta falla por la restricción y no
 * se escribe nada; con la tabla cerrada responde 401/403.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { RLS_INTEGRATION, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env
const skip = RLS_INTEGRATION !== '1' || !SUPABASE_URL || !SUPABASE_ANON_KEY
  ? 'definí RLS_INTEGRATION=1, SUPABASE_URL y SUPABASE_ANON_KEY'
  : false

const PROBES = {
  b2b_leads:     {},                 // email NOT NULL
  nurture_tasks: { lead_id: -1 },    // FK inexistente
  rrss_pillars:  {},                 // topic NOT NULL
  rrss_posts:    { pillar_id: -1 },  // FK inexistente
}
const H = () => ({ apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' })

describe('RLS real · clave anónima', { skip }, () => {
  for (const [t, probe] of Object.entries(PROBES)) {
    it(`${t}: SELECT rechazado`, async () => {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${t}?select=*&limit=1`, { headers: H() })
      assert.ok([401, 403].includes(r.status), `esperaba 401/403, llegó ${r.status}`)
    })
    it(`${t}: INSERT rechazado`, async () => {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${t}`, { method: 'POST', headers: { ...H(), Prefer: 'return=minimal' }, body: JSON.stringify(probe) })
      assert.ok([401, 403].includes(r.status), `esperaba 401/403, llegó ${r.status}`)
    })
  }
})
