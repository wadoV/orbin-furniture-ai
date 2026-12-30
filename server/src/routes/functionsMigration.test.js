/**
 * CANDADO — Seguridad de funciones (2026-12-29): la migración 015 cierra la ejecución pública de
 * las funciones SECURITY DEFINER y fija el search_path de las tres funciones del esquema.
 * Estático (sin red): lee el SQL versionado. La prueba contra la base real vive en
 * src/integration/functions.integration.js (opt-in, no frena el gate normal).
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const DIR = path.join(__dirname, '..', '..', 'supabase', 'migrations')
const FUNCS = ['increment_ai_usage', 'set_feedback_user_id', 'set_updated_at']
const CLOSED = ['increment_ai_usage', 'set_feedback_user_id']
const sql = fs.readFileSync(path.join(DIR, '015_security_definer_functions_lockdown.sql'), 'utf8')
const code = sql.replace(/--.*$/gm, '')

describe('migración 015 · funciones SECURITY DEFINER', () => {
  it('cubre las 3 funciones del esquema', () => {
    for (const fn of FUNCS) assert.ok(code.includes(`'${fn}'`), fn)
  })
  it('revoca EXECUTE a PUBLIC, anon y authenticated en las dos funciones DEFINER', () => {
    assert.match(code, /REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated/)
    assert.match(code, /IN \('increment_ai_usage', 'set_feedback_user_id'\)/)
  })
  it('service_role conserva EXECUTE (el servidor lo usa)', () => {
    assert.match(code, /GRANT EXECUTE ON FUNCTION %s TO service_role/)
  })
  it('no concede EXECUTE a anon, authenticated ni PUBLIC', () => {
    for (const m of code.matchAll(/GRANT[^;]*;/gi)) {
      assert.doesNotMatch(m[0].split(/\sTO\s/i)[1] || '', /anon|authenticated|public/i)
    }
  })
  it('fija search_path de las tres funciones', () => {
    assert.match(code, /ALTER FUNCTION %s SET search_path/)
  })
  it('ninguna migración posterior reabre EXECUTE a anon/authenticated/PUBLIC sobre ellas', () => {
    for (const f of fs.readdirSync(DIR).filter(f => f > '015' && f.endsWith('.sql'))) {
      const body = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/--.*$/gm, '')
      for (const fn of CLOSED) {
        assert.doesNotMatch(body, new RegExp(`GRANT[^;]*${fn}[^;]*(anon|authenticated|public)`, 'i'), `${f} reabre ${fn}`)
      }
    }
  })
  it('toda función SECURITY DEFINER NUEVA versionada fija search_path (no reaparece el hallazgo)', () => {
    for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.sql'))) {
      const body = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/--.*$/gm, '')
      for (const m of body.matchAll(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION[\s\S]*?\$\$[\s\S]*?\$\$/gi)) {
        if (/SECURITY\s+DEFINER/i.test(m[0])) assert.match(m[0], /SET\s+search_path/i, `${f}: DEFINER sin search_path`)
      }
    }
  })
})
