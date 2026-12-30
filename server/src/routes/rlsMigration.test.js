/**
 * CANDADO — Seguridad RLS (2026-12-29): la migración 014 deja las 4 tablas de marketing/ventas
 * sin acceso para anon/authenticated y con acceso completo para service_role.
 * Estático (sin red): lee el SQL versionado. La prueba contra la base real vive en
 * src/integration/rls.integration.js (opt-in, no frena el gate normal).
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const DIR = path.join(__dirname, '..', '..', 'supabase', 'migrations')
const TABLES = ['b2b_leads', 'nurture_tasks', 'rrss_pillars', 'rrss_posts']
const sql = fs.readFileSync(path.join(DIR, '014_rls_b2b_rrss_lockdown.sql'), 'utf8')
const code = sql.replace(/--.*$/gm, '')

describe('migración 014 · RLS de las 4 tablas expuestas', () => {
  it('cubre exactamente las 4 tablas del Advisor', () => {
    for (const t of TABLES) assert.ok(code.includes(`'${t}'`), t)
  })
  it('activa RLS y revoca todo a anon y authenticated', () => {
    assert.match(code, /ENABLE ROW LEVEL SECURITY/)
    assert.match(code, /REVOKE ALL ON TABLE public\.%I FROM anon, authenticated/)
    assert.match(code, /REVOKE ALL ON SEQUENCE .* FROM anon, authenticated/)
  })
  it('no concede NADA a anon, authenticated ni PUBLIC (ni GRANT ni política)', () => {
    assert.doesNotMatch(code, /GRANT\s/i)
    for (const m of code.matchAll(/CREATE POLICY[^;]*;/gi)) {
      assert.match(m[0], /TO service_role/, 'toda política es solo para service_role')
      assert.doesNotMatch(m[0].split(/\sTO\s/i)[1] || '', /anon|authenticated|public/i)
    }
  })
  it('service_role conserva acceso completo', () => {
    assert.match(code, /FOR ALL TO service_role USING \(true\) WITH CHECK \(true\)/)
  })
  it('ninguna migración posterior reabre estas tablas a anon/authenticated', () => {
    for (const f of fs.readdirSync(DIR).filter(f => f > '014' && f.endsWith('.sql'))) {
      const body = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/--.*$/gm, '')
      for (const t of TABLES) {
        assert.doesNotMatch(body, new RegExp(`GRANT[^;]*${t}[^;]*(anon|authenticated)`, 'i'), `${f} reabre ${t}`)
      }
    }
  })
})
