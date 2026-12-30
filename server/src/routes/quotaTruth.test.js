/**
 * CANDADO — la cuota de IA RIGE (ronda «Verdad de planes», 2026-12-30).
 * Antes: planLimits.js llamaba increment_ai_usage con p_day/p_feature, parámetros que la función real no tiene;
 * la RPC fallaba, el gate dejaba pasar todo (fail-open) y ai_usage quedó con 0 filas. Los tests viejos inyectaban
 * el contador YA resuelto (setUsageStore), así que el contrato RPC↔SQL nunca se probó. Este archivo lo prueba:
 *   1. Estático: los nombres de parámetros que usa el código son EXACTAMENTE los de la función versionada (016),
 *      con EXECUTE sólo para service_role y search_path fijo; la 008 ya no define nada.
 *   2. Dinámico: un cliente falso que se comporta como Postgres (rechaza parámetros inexistentes) alimenta el
 *      store REAL: el contador incrementa por uso y el usuario free recibe 403 al superar su límite.
 *   3. Todo fallo de la RPC queda en el log del servidor (y sólo entonces se deja pasar).
 */
const { describe, it, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const planLimits = require('../middleware/planLimits')
const { createSupabaseStore, INCREMENT_RPC, INCREMENT_ARGS, checkPlanLimit, setUsageStore, limitFor } = planLimits

const DIR = path.join(__dirname, '..', '..', 'supabase', 'migrations')
const strip = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/--.*$/gm, '')
const sql016 = strip('016_ai_usage_quota_truth.sql')

/** Parámetros declarados de increment_ai_usage en el SQL versionado: [{name,type}]. */
function declaredParams(sql, fn) {
  const m = new RegExp(`FUNCTION\\s+public\\.${fn}\\s*\\(([^)]*)\\)`, 'i').exec(sql)
  assert.ok(m, `no se encontró ${fn} en el SQL`)
  return m[1].split(',').map(s => s.trim().split(/\s+/)).map(([name, type]) => ({ name, type }))
}

describe('016 · una sola verdad versionada de la cuota', () => {
  it('increment_ai_usage(p_user_id uuid, p_day_key date) — y el código llama EXACTAMENTE con esos nombres', () => {
    const params = declaredParams(sql016, 'increment_ai_usage')
    assert.deepEqual(params, [{ name: 'p_user_id', type: 'uuid' }, { name: 'p_day_key', type: 'date' }])
    assert.deepEqual(Object.keys(INCREMENT_ARGS('u', '2026-12-30')).sort(), params.map(p => p.name).sort())
    assert.equal(INCREMENT_RPC, 'increment_ai_usage')
  })
  it('opera sobre la tabla real (day_key / request_count) con UNIQUE (user_id, day_key) y RLS', () => {
    assert.match(sql016, /CREATE TABLE IF NOT EXISTS public\.ai_usage/)
    assert.match(sql016, /day_key\s+DATE/)
    assert.match(sql016, /request_count\s+INTEGER/)
    assert.match(sql016, /UNIQUE \(user_id, day_key\)/)
    assert.match(sql016, /ENABLE ROW LEVEL SECURITY/)
    assert.match(sql016, /ON CONFLICT \(user_id, day_key\)/)
  })
  it('nace cerrada: EXECUTE sólo service_role y search_path fijo; no queda la sobrecarga de 3 argumentos', () => {
    assert.match(sql016, /SET search_path = ''/)
    assert.match(sql016, /REVOKE ALL ON FUNCTION public\.increment_ai_usage\(uuid, date\) FROM PUBLIC, anon, authenticated/)
    assert.match(sql016, /GRANT EXECUTE ON FUNCTION public\.increment_ai_usage\(uuid, date\) TO service_role/)
    assert.match(sql016, /DROP FUNCTION IF EXISTS public\.increment_ai_usage\(uuid, date, text\)/)
  })
  it('la 008 quedó superada: no define tablas ni funciones', () => {
    const s008 = strip('008_create_ai_usage.sql')
    assert.doesNotMatch(s008, /CREATE\s+(TABLE|OR REPLACE FUNCTION|FUNCTION)/i)
    const raw = fs.readFileSync(path.join(DIR, '008_create_ai_usage.sql'), 'utf8')
    assert.match(raw, /SUPERADA por 016/)
  })
})

// ─── Cliente falso con el comportamiento del servidor: rechaza lo que la función no declara ──────────────
let rows, calls
function fakeAdmin({ failWith } = {}) {
  const declared = declaredParams(sql016, 'increment_ai_usage').map(p => p.name).sort()
  return {
    async rpc(name, args) {
      calls.push({ name, args })
      if (failWith) return { data: null, error: failWith }
      if (name !== 'increment_ai_usage') return { data: null, error: { code: 'PGRST202', message: `no existe ${name}` } }
      if (JSON.stringify(Object.keys(args).sort()) !== JSON.stringify(declared)) {
        return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${name}(${Object.keys(args).join(', ')})` } }
      }
      const key = `${args.p_user_id}|${args.p_day_key}`
      rows.set(key, (rows.get(key) || 0) + 1)
      return { data: rows.get(key), error: null }
    },
  }
}

function run(mw, user) {
  return new Promise((resolve) => {
    const req = { user }
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v }, status(c) { this.code = c; return this }, json(b) { resolve({ status: c403(this), body: b, res: this }) } }
    const c403 = (r) => r.code
    mw(req, res, () => resolve({ status: 200, req, res }))
  })
}

let errors
const realError = console.error
beforeEach(() => { rows = new Map(); calls = []; errors = []; console.error = (...a) => errors.push(a.join(' ')) })
const restore = () => { console.error = realError }

describe('la cuota rige: contador real + 403 al superar el límite free', () => {
  it('cada uso INCREMENTA una fila de ai_usage y el free recibe 403 al superar su límite', async () => {
    setUsageStore(createSupabaseStore(fakeAdmin()))
    try {
      const LIMIT = limitFor('free')
      assert.ok(Number.isFinite(LIMIT) && LIMIT >= 1 && LIMIT <= 100)
      const gate = checkPlanLimit('test.feature')
      const user = { id: '11111111-1111-1111-1111-111111111111', plan: 'free' }
      for (let i = 1; i <= LIMIT; i++) {
        const r = await run(gate, user)
        assert.equal(r.status, 200, `llamada ${i} de ${LIMIT} debe pasar`)
        assert.equal(r.req.planUsage.used, i)
      }
      assert.equal([...rows.values()][0], LIMIT, 'la fila de ai_usage cuenta cada uso')
      const over = await run(gate, user)
      assert.equal(over.status, 403)
      assert.equal(over.body.code, 'PLAN_LIMIT_REACHED')
      assert.equal(over.body.limit, LIMIT)
      assert.equal(over.body.used, LIMIT + 1)
      assert.equal(errors.length, 0, 'sin fallos de RPC en el camino feliz')
    } finally { setUsageStore(null); restore() }
  })
  it('el contador es por usuario: otro free arranca en 1; pro no consulta ni escribe', async () => {
    setUsageStore(createSupabaseStore(fakeAdmin()))
    try {
      const gate = checkPlanLimit('test.feature')
      await run(gate, { id: 'a', plan: 'free' }); await run(gate, { id: 'a', plan: 'free' })
      const b = await run(gate, { id: 'b', plan: 'free' })
      assert.equal(b.req.planUsage.used, 1)
      const before = calls.length
      await run(gate, { id: 'p', plan: 'pro' })
      assert.equal(calls.length, before, 'pro no toca la RPC')
    } finally { setUsageStore(null); restore() }
  })
  it('el cliente falso SÍ rechaza la firma vieja (p_day/p_feature): el arnés detecta el bug original', async () => {
    const admin = fakeAdmin()
    const r = await admin.rpc('increment_ai_usage', { p_user_id: 'u', p_day: '2026-12-30', p_feature: 'x' })
    assert.equal(r.error.code, 'PGRST202')
    restore()
  })
})

describe('todo fallo de la RPC queda en el log; el fail-open es sólo para fallos inesperados', () => {
  it('error de la RPC → RPC_FAIL + COUNTER_FAIL en el log, y la petición pasa', async () => {
    setUsageStore(createSupabaseStore(fakeAdmin({ failWith: { code: '42501', message: 'permission denied' } })))
    try {
      const r = await run(checkPlanLimit('test.feature'), { id: 'u', plan: 'free' })
      assert.equal(r.status, 200)
      assert.ok(errors.some(e => e.includes('RPC_FAIL') && e.includes('permission denied') && e.includes('test.feature')), errors.join('\n'))
      assert.ok(errors.some(e => e.includes('COUNTER_FAIL')))
    } finally { setUsageStore(null); restore() }
  })
  it('respuesta no numérica (null) NO cuenta como 0 en silencio: se registra RPC_BAD_RESULT', async () => {
    setUsageStore(createSupabaseStore({ rpc: async () => ({ data: null, error: null }) }))
    try {
      const r = await run(checkPlanLimit('test.feature'), { id: 'u', plan: 'free' })
      assert.equal(r.status, 200)
      assert.ok(errors.some(e => e.includes('RPC_BAD_RESULT')), errors.join('\n'))
    } finally { setUsageStore(null); restore() }
  })
})
