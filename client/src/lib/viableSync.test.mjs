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
const LOCAL = [
  own(1), own(2),
  { id: 'seed-002', _isSeed: true, design_name: 'Catálogo' },
  { id: 'demo-seed-v1-balcao', _isSeed: true, design_name: 'Balcão Cozinha 1200' },
]

test('classifyLocal: propios suben, semillas vigentes son catálogo, semillas viejas quedan como legado', () => {
  const c = classifyLocal(LOCAL, ['seed-002'])
  assert.deepEqual(c.own.map(d => d.id), ['local:17000:1', 'local:17000:2'])
  assert.deepEqual(c.catalog.map(d => d.id), ['seed-002'])
  assert.deepEqual(c.legacy.map(d => d.id), ['demo-seed-v1-balcao'])
})

function harness(serverRows = []) {
  let map = {}, n = 0
  const calls = []
  return {
    calls, get map() { return map },
    run: () => uploadOwnDesigns({
      own: classifyLocal(LOCAL, ['seed-002']).own, serverRows,
      saveFn: async (name, params, cat) => { calls.push(name); return { saved: { id: `srv-${++n}` } } },
      getMap: () => map, setMap: (m) => { map = { ...m } },
    }),
  }
}

test('subida idempotente: la segunda corrida no vuelve a subir nada', async () => {
  const h = harness()
  const r1 = await h.run()
  assert.equal(r1.uploaded.length, 2); assert.equal(h.calls.length, 2)
  const r2 = await h.run()
  assert.equal(r2.uploaded.length, 0); assert.equal(r2.skipped.length, 2); assert.equal(h.calls.length, 2)
  assert.deepEqual(Object.keys(h.map).sort(), ['local:17000:1', 'local:17000:2'])
})

test('si el mapa se perdió pero el servidor ya tiene el gemelo, lo adopta y no duplica', async () => {
  const twin = { id: 'srv-existing', design_name: 'Propio 1', parametric_json: { b: 2, a: 1, width: 801 } }
  const h = harness([twin])
  const r = await h.run()
  assert.equal(r.uploaded.length, 1); assert.equal(h.calls.length, 1)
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
