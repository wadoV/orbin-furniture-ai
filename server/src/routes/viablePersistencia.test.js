/**
 * Orbin AI — Fase 4 Ronda 4B: persistencia de la Biblioteca Verificada por cuenta.
 * ════════════════════════════════════════════════════════════════════════════
 * Cierra con aserciones el ciclo que la Ronda 4B tuvo que demostrar:
 *   crear (cuenta A) → listar (A lo ve) → otra cuenta (B) NO lo ve → B no puede
 *   borrarlo → A lo borra.  Y el perfil demo sigue viendo las filas legado (user_id NULL).
 *
 * Supabase va stubbeado (auth + tabla en memoria): determinista, sin red, sin claves.
 */
process.env.NODE_ENV = 'production'
process.env.DEMO_MODE = 'false'
process.env.SUPABASE_URL = 'https://stub.invalid'
process.env.SUPABASE_ANON_KEY = 'stub-anon-key'
process.env.SUPABASE_SERVICE_KEY = 'stub-service-key'

const { describe, it, before, after } = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')

const USERS = {
  'token-a': { id: '11111111-1111-4111-8111-111111111111', email: 'a@test.invalid', app_metadata: { plan: 'pro' } },
  'token-b': { id: '22222222-2222-4222-8222-222222222222', email: 'b@test.invalid', app_metadata: { plan: 'pro' } },
}

// ── Tabla en memoria con la superficie mínima del query-builder que usa design.js ──
const TABLE = []
let SEQ = 0
function builder(rows) {
  const state = { rows: rows.slice(), filters: [], op: 'select', insert: null }
  const api = {
    insert(rec) { state.op = 'insert'; state.insert = rec; return api },
    delete() { state.op = 'delete'; return api },
    select() { return api },
    order() { return api },
    limit() { return api },
    eq(col, val) { state.filters.push(r => r[col] === val); return api },
    is(col, val) { state.filters.push(r => r[col] === val); return api },
    single() { state.single = true; return api },
    then(resolve, reject) {
      try { resolve(run()) } catch (e) { reject(e) }
    },
  }
  function run() {
    if (state.op === 'insert') {
      const row = { id: `row-${++SEQ}`, created_at: new Date(1700000000000 + SEQ * 1000).toISOString(), ...state.insert }
      TABLE.push(row)
      return { data: row, error: null }
    }
    const match = r => state.filters.every(f => f(r))
    if (state.op === 'delete') {
      for (let i = TABLE.length - 1; i >= 0; i--) if (match(TABLE[i])) TABLE.splice(i, 1)
      return { data: null, error: null }
    }
    return { data: TABLE.filter(match).sort((x, y) => y.created_at.localeCompare(x.created_at)), error: null }
  }
  return api
}

const sdk = require('@supabase/supabase-js')
sdk.createClient = () => ({
  auth: {
    getUser: async (token) => USERS[token]
      ? { data: { user: USERS[token] }, error: null }
      : { data: { user: null }, error: { message: 'invalid token' } },
  },
  from: () => builder(TABLE),
})

const express = require('express')
const designRouter = require('./design')

let server, base
before(async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/designs', designRouter)
  server = http.createServer(app)
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}/api/designs`
})
after(() => new Promise(r => server.close(r)))

const call = (method, path, token, body) => fetch(base + path, {
  method,
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
}).then(async r => ({ status: r.status, body: await r.json() }))

const PARAMS = { moduleType: 'base', width: 800, height: 720, depth: 560, thickness: 18, numShelves: 1, numDoors: 2 }

describe('Biblioteca Verificada · persistencia por cuenta (Ronda 4B)', () => {
  it('sin sesión: guardar y listar devuelven 401 (no hay fallback silencioso en el server)', async () => {
    const s = await call('POST', '/save-viable', null, { design_name: 'Sin sesión', params: PARAMS })
    assert.equal(s.status, 401)
    const l = await call('GET', '/viable', null)
    assert.equal(l.status, 401)
  })

  let savedId
  it('cuenta A guarda → la fila queda con SU user_id y contrato replayable', async () => {
    const r = await call('POST', '/save-viable', 'token-a', { design_name: 'Balcão de A', params: PARAMS, category: 'cocina' })
    assert.equal(r.status, 201, JSON.stringify(r.body))
    savedId = r.body.saved.id
    const row = TABLE.find(x => x.id === savedId)
    assert.equal(row.user_id, USERS['token-a'].id)
    assert.ok(row.parametric_json && row.parametric_json.width > 0, 'parametric_json replayable')
    assert.ok(row.snapshot_json && row.snapshot_json.validation, 'snapshot_json con validación')
    assert.equal(row.status, 'validated')
  })

  it('cuenta A lo lista; cuenta B NO lo ve', async () => {
    const a = await call('GET', '/viable', 'token-a')
    assert.equal(a.status, 200)
    assert.deepEqual(a.body.designs.map(d => d.id), [savedId])
    const b = await call('GET', '/viable', 'token-b')
    assert.equal(b.status, 200)
    assert.deepEqual(b.body.designs, [])
  })

  it('cuenta B no puede borrar el diseño de A; A sí', async () => {
    await call('DELETE', `/viable/${savedId}`, 'token-b')
    assert.ok(TABLE.some(x => x.id === savedId), 'la fila de A sobrevive al DELETE de B')
    const del = await call('DELETE', `/viable/${savedId}`, 'token-a')
    assert.equal(del.status, 200)
    assert.ok(!TABLE.some(x => x.id === savedId))
    assert.deepEqual((await call('GET', '/viable', 'token-a')).body.designs, [])
  })

  it('perfil demo: sigue viendo las filas legado sin dueño y no toca las de una cuenta real', async () => {
    process.env.DEMO_MODE = 'true'
    try {
      TABLE.push({ id: 'legacy-1', user_id: null, design_name: 'Legado', created_at: '2020-01-01T00:00:00.000Z' })
      const own = await call('POST', '/save-viable', 'token-a', { design_name: 'Propio de A', params: PARAMS })
      assert.equal(own.status, 201)
      const demo = await call('GET', '/viable', 'demo-local-token')
      assert.equal(demo.status, 200)
      const ids = demo.body.designs.map(d => d.id)
      assert.ok(ids.includes('legacy-1'), 'el demo ve el legado')
      const del = await call('DELETE', `/viable/${own.body.saved.id}`, 'demo-local-token')
      assert.equal(del.status, 200)
      assert.ok(TABLE.some(x => x.id === own.body.saved.id), 'el demo NO borra filas de una cuenta real')
    } finally { process.env.DEMO_MODE = 'false' }
  })
})
