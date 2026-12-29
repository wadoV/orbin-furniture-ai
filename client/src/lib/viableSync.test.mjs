/**
 * CANDADO — R4B: la Biblioteca Verificada no puede decir «guardado» si no se guardó en el servidor,
 * y la subida de lo local es idempotente y no destructiva.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { persistViable, ViableSaveError, saveFailureCode, classifyLocal, uploadOwnDesigns } from './viableSync.js'
import { localizeApiError } from '../engine/apiErrors.js'

const ARGS = { designName: 'Balcão 1200', params: { width: 1200 }, category: 'cocina' }
const blocked = (e) => Object.assign(new Error('blocked'), { blocked: true, code: e?.serverCode })
const apiErr = (o) => Object.assign(new Error(o.message || 'x'), o)

test('éxito: devuelve la fila del servidor', async () => {
  const r = await persistViable(async () => ({ success: true, saved: { id: 'srv-1' } }), ARGS, blocked)
  assert.equal(r.id, 'srv-1')
})

for (const [name, e, code] of [
  ['401 sesión vencida', { status: 401 }, 'AUTH_EXPIRED'],
  ['503 sin almacenamiento', { status: 503, serverCode: 'STORAGE_UNAVAILABLE' }, 'STORAGE_UNAVAILABLE'],
  ['red caída', { code: 'NETWORK' }, 'NETWORK'],
  ['500 genérico', { status: 500 }, 'SAVE_FAILED'],
]) {
  test(`NO silencioso · ${name}: lanza ViableSaveError y no devuelve registro`, async () => {
    await assert.rejects(
      persistViable(async () => { throw apiErr(e) }, ARGS, blocked),
      (err) => err instanceof ViableSaveError && err.serverCode === code,
    )
  })
}

test('respuesta sin id del servidor NO cuenta como guardado', async () => {
  await assert.rejects(persistViable(async () => ({ success: true }), ARGS, blocked), ViableSaveError)
})

test('rechazo del guard (400/NOT_VIABLE) sigue siendo error de viabilidad, no de transporte', async () => {
  await assert.rejects(
    persistViable(async () => { throw apiErr({ status: 400, serverCode: 'NOT_VIABLE' }) }, ARGS, blocked),
    (err) => err.blocked === true && !(err instanceof ViableSaveError),
  )
})

test('los mensajes de fallo existen en ES/PT/EN y dicen que NO se guardó', () => {
  for (const code of ['AUTH_EXPIRED', 'SAVE_FAILED', 'STORAGE_UNAVAILABLE', 'NETWORK']) {
    const err = new ViableSaveError(apiErr({ status: code === 'AUTH_EXPIRED' ? 401 : 500, serverCode: code === 'AUTH_EXPIRED' ? undefined : code }))
    for (const lang of ['ES', 'PT', 'EN']) assert.ok(localizeApiError(err, lang), `${code}/${lang}`)
  }
  assert.match(localizeApiError(new ViableSaveError(apiErr({ status: 401 })), 'ES'), /NO se guard/)
  assert.match(localizeApiError(new ViableSaveError(apiErr({ status: 401 })), 'EN'), /NOT saved/)
})

test('saveFailureCode', () => {
  assert.equal(saveFailureCode({ status: 403 }), 'AUTH_EXPIRED')
  assert.equal(saveFailureCode(null), 'SAVE_FAILED')
})

// ── Clasificación y subida ──────────────────────────────────────────────────────
const own = (n) => ({ id: `local:17000:${n}`, design_name: `Propio ${n}`, parametric_json: { width: 800 + n, a: 1, b: 2 }, category: 'cocina' })
const legacy = (n, name) => ({ id: `demo-seed-v1-${n}`, _isSeed: true, design_name: name, parametric_json: { width: 600 + n, a: 1 }, category: 'cocina' })
const LOCAL = [
  own(1), own(2),
  { id: 'seed-002', _isSeed: true, design_name: 'Catálogo' },
  legacy(1, 'Balcão Cozinha 1200'), legacy(2, 'Aéreo Banheiro 600'), legacy(3, 'Ropero Casal 900'),
]

test('classifyLocal: propios y legado son subibles; semillas vigentes son catálogo y no suben', () => {
  const c = classifyLocal(LOCAL, ['seed-002'])
  assert.deepEqual(c.own.map(d => d.id), ['local:17000:1', 'local:17000:2'])
  assert.deepEqual(c.catalog.map(d => d.id), ['seed-002'])
  assert.deepEqual(c.legacy.map(d => d.id), ['demo-seed-v1-1', 'demo-seed-v1-2', 'demo-seed-v1-3'])
})

function harness(serverRows = []) {
  let map = {}, n = 0
  const calls = []
  return {
    calls, get map() { return map },
    run: () => uploadOwnDesigns({
      own: [...classifyLocal(LOCAL, ['seed-002']).own, ...classifyLocal(LOCAL, ['seed-002']).legacy], serverRows,
      saveFn: async (name, params, cat) => { calls.push(name); return { saved: { id: `srv-${++n}` } } },
      getMap: () => map, setMap: (m) => { map = { ...m } },
    }),
  }
}

test('subida idempotente: la segunda corrida no vuelve a subir nada', async () => {
  const h = harness()
  const r1 = await h.run()
  assert.equal(r1.uploaded.length, 5); assert.equal(h.calls.length, 5)
  assert.ok(!h.calls.includes('Catálogo'), 'las semillas de código no se suben')
  const r2 = await h.run()
  assert.equal(r2.uploaded.length, 0); assert.equal(r2.skipped.length, 5); assert.equal(h.calls.length, 5)
  assert.equal(Object.keys(h.map).length, 5)
})

test('si el mapa se perdió pero el servidor ya tiene el gemelo, lo adopta y no duplica', async () => {
  const twin = { id: 'srv-existing', design_name: 'Propio 1', parametric_json: { b: 2, a: 1, width: 801 } }
  const h = harness([twin])
  const r = await h.run()
  assert.equal(r.uploaded.length, 4); assert.equal(h.calls.length, 4)
  assert.equal(h.map['local:17000:1'], 'srv-existing')
})

test('un fallo a mitad no pierde lo ya subido ni borra nada: reintento sube solo lo faltante', async () => {
  let map = {}, fail = true
  const run = () => uploadOwnDesigns({
    own: [own(1), own(2)], serverRows: [],
    saveFn: async (name) => { if (fail && name === 'Propio 2') throw apiErr({ status: 503 }); return { saved: { id: `srv-${name}` } } },
    getMap: () => map, setMap: (m) => { map = { ...m } },
  })
  const r1 = await run()
  assert.equal(r1.uploaded.length, 1); assert.equal(r1.failed.length, 1)
  fail = false
  const r2 = await run()
  assert.deepEqual(r2.uploaded, ['local:17000:2']); assert.deepEqual(r2.skipped, ['local:17000:1'])
})

test('5 propios + 3 legado: subir dos veces deja 8 filas, no 16; las legado ya existentes en el servidor se adoptan', async () => {
  const five = [own(1), own(2), own(3), own(4), own(5)]
  const items = [...five, legacy(1, 'Balcão Cozinha 1200'), legacy(2, 'Aéreo Banheiro 600'), legacy(3, 'Ropero Casal 900')]
  const server = []
  let map = {}, n = 0
  // el servidor ya tiene el gemelo de una legado (mapa perdido) → se adopta, no se duplica
  server.push({ id: 'srv-pre', design_name: 'Aéreo Banheiro 600', parametric_json: { a: 1, width: 602 } })
  const run = () => uploadOwnDesigns({
    own: items, serverRows: server.slice(),
    saveFn: async (name, params) => { const id = `srv-${++n}`; server.push({ id, design_name: name, parametric_json: params }); return { saved: { id } } },
    getMap: () => map, setMap: (m) => { map = { ...m } },
  })
  await run(); await run()
  assert.equal(server.length, 8)
  assert.equal(map['demo-seed-v1-2'], 'srv-pre')
  assert.equal(Object.keys(map).length, 8)
})
