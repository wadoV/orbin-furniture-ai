/**
 * CANDADO — guardado con nombre desde Projetos (bug 2026-12-21).
 * ProjectsPanel enviaba { modules } sin `id` y POST /api/projects/save respondía 400
 * «El campo "design" con "id" es obligatorio.» Este test:
 *   1) fija que el validador sigue exigiendo `id` (no se aflojó para que «pase»);
 *   2) usa el MISMO helper que el cliente (client/src/utils/projectPayload.js) para armar
 *      el payload: si alguien quita el id del cliente, o el endpoint rechaza ese payload,
 *      el test FALLA;
 *   3) comprueba que persiste y que al reabrir la lista de corte vuelve idéntica.
 */
'use strict'
const { describe, it, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'orbin-save-contract-'))
process.env.ORBIN_LOCAL_STORE_DIR = TMP
for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SERVICE_KEY']) delete process.env[k]

const { generateProject } = require('../engine/closetEngine')

const CASO_B = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numShelves: 0, baseboard: true, baseboardHeight: 100, numDrawers: 3, numDoors: 0, hasDoors: false, hasCountertop: true }
const cut = (m) => (m.pieces || []).map(p => `${p.name}|${p.width}|${p.height}|${p.thickness}|${p.quantity}`)

describe('Projetos «Salvar Projeto» — contrato cliente↔server', () => {
  let server, base, helper
  before(async () => {
    process.env.NODE_ENV = 'development'
    process.env.DEMO_MODE = 'true'
    helper = await import(pathToFileURL(path.join(__dirname, '..', '..', '..', 'client', 'src', 'utils', 'projectPayload.js')).href)
    const express = require('express')
    const app = express()
    app.use(express.json())
    app.use('/api/projects', require('./projects'))
    await new Promise(r => { server = app.listen(0, r) })
    base = `http://127.0.0.1:${server.address().port}/api/projects`
  })
  after(() => { server?.close(); fs.rmSync(TMP, { recursive: true, force: true }) })
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer demo-local-token' }
  const post = (design, label) => fetch(`${base}/save`, { method: 'POST', headers: H, body: JSON.stringify({ design, label }) })

  it('el payload viejo { modules } sin id sigue siendo rechazado (validador NO aflojado)', async () => {
    const mod = generateProject(CASO_B)
    const r = await post({ modules: [mod] }, 'viejo')
    assert.equal(r.status, 400)
    assert.match((await r.json()).error, /"id" es obligatorio/)
  })

  it('el payload que arma ProjectsPanel hoy se acepta y persiste', async () => {
    const mod = generateProject(CASO_B)
    const payload = helper.buildProjectSavePayload([{ ...mod, _demoSnapshot: { x: 1 } }])
    assert.match(payload.id, /^PRJ-\d{8}-\d{6}-[0-9a-f]{4}$/)
    assert.equal(payload.modules[0]._demoSnapshot, undefined, 'flags internos de UI fuera')
    const r = await post(payload, 'QA contrato')
    assert.equal(r.status, 200, 'si el endpoint rechaza este payload, el candado salta')
    const j = await r.json()
    assert.equal(j.success, true)
    assert.equal(j.id, payload.id)
    assert.ok(fs.existsSync(path.join(TMP, j.local.file)), 'persistido en disco')
  })

  it('reapertura: aparece en la lista y la lista de corte vuelve idéntica pieza por pieza', async () => {
    const mod = generateProject(CASO_B)
    const payload = helper.buildProjectSavePayload([mod])
    await post(payload, 'QA reapertura')
    const list = await (await fetch(base, { headers: H })).json()
    assert.ok(list.projects.some(p => p.id === payload.id && p.label === 'QA reapertura'))
    const got = await (await fetch(`${base}/${payload.id}`, { headers: H })).json()
    const loaded = helper.modulesFromLoadedProject(got)
    assert.equal(loaded.length, 1)
    assert.deepEqual(cut(loaded[0]), cut(mod))
    assert.deepEqual(loaded[0].configuration, mod.configuration)
    assert.equal(loaded[0].pieces.length, 20)   // 2027-01-02 (T2): 19 + travesaño frontal de apoyo (CASO_B = dorado con bancada)
  })

  it('dos guardados seguidos = dos entradas distintas', async () => {
    const mod = generateProject(CASO_B)
    const a = helper.buildProjectSavePayload([mod]), b = helper.buildProjectSavePayload([mod])
    assert.notEqual(a.id, b.id)
  })
})
