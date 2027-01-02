/**
 * Orbin AI — CANDADO · Ronda 2B corrección: DETERMINISMO DEL CAMINO DE EDICIÓN.
 * Principio: mismos parámetros declarados ⇒ misma lista de corte (piezas, códigos de id, medidas, cantos),
 * se llegue por generar, por editar+regenerar o por tocar un control y devolverlo. Ningún componente
 * (validador, formulario, reconciliación) muta el spec guardado; el estado DERIVADO no se persiste como entrada.
 *
 * Se golpea el router REAL (POST /api/design/generate: motor + validateDesign, como la app) y la EDICIÓN usa el mismo
 * helper del cliente que App.handleUpdateModule/scheduleRegen (lib/declaredSpec.js: base = lo declarado).
 *   S1  reenviar la configuración post-validación → misma lista (25 piezas, sin travesaño frontal nuevo, gaveta 3 = 181).
 *   S2  backMount auto→X→auto, X ∈ {sobrepuesto, ranurado, tamponamiento} → lista idéntica a la original.
 *   S3  Editar Módulo: +1 repisa y vuelta a 0 → lista idéntica a la original (y la repisa aparece donde hay vano).
 */
process.env.NODE_ENV = 'test'
process.env.DEMO_MODE = 'true'
for (const k of ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY']) process.env[k] = ''

const { describe, it, before, after } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const express = require('express')
const design = require('./design')

let srv = null, baseUrl = '', FORM = null, helper = null

before(async () => {
  FORM = (await import(pathToFileURL(path.join(__dirname, '../../../client/src/lib/formState.js')).href)).DEFAULTS
  helper = await import(pathToFileURL(path.join(__dirname, '../../../client/src/lib/declaredSpec.js')).href)
  const app = express()
  app.use(express.json())
  app.use('/api/design', design)
  await new Promise((resolve) => { srv = app.listen(0, resolve) })
  baseUrl = `http://127.0.0.1:${srv.address().port}`
})
after(() => { if (srv) srv.close() })

const post = async (params) => {
  const r = await fetch(`${baseUrl}/api/design/generate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ params }),
  })
  assert.equal(r.status, 200)
  return (await r.json()).design
}
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0 }
const gen = (patch = {}) => post({ ...FORM, ...DORADO, ...patch })

// Lo que se fabrica: id, tipo, medidas brutas/corte, cantos. (sin ids aleatorios del diseño)
const list = (d) => d.cutList.map(r => [r.id, r.name, r.nominalWidth, r.nominalHeight, r.cutWidth, r.cutHeight, JSON.stringify(r.edgeBanding || {})].join('|'))

// Camino REAL de edición del cliente (App.handleUpdateModule → scheduleRegen): base = lo declarado + parche.
async function edit(mod, patch) {
  const fresh = await post({ ...helper.mergeEdit(mod, patch) })
  return { ...mod, ...fresh, declaredSpec: fresh.declaredSpec }
}
// Camino de reenvío «ingenuo»: la configuración tal como la devolvió generar+validar.
const resendResolved = (d, patch = {}) => post({ ...d.configuration, ...patch })

describe('S1 · el validador no muta el spec que se guarda y se reenvía', () => {
  for (const hasCountertop of [false, true]) {
    it(`dorado ${hasCountertop ? 'CON' : 'SIN'} bancada: generar → reenviar post-validación → misma lista`, async () => {
      const d0 = await gen({ hasCountertop })
      // 2027-01-02 (T2): CON bancada (piedra) el motor agrega el travesaño frontal de apoyo → 26; SIN bancada sigue en 25.
      const esperadas = hasCountertop ? 26 : 25
      assert.equal(d0.cutList.length, esperadas)
      assert.equal(d0.cutList.filter(r => r.id.startsWith('TRAV-F')).length, hasCountertop ? 1 : 0)
      assert.equal(d0.configuration.topShelf, undefined, 'el validador no debe escribir topShelf en configuration')
      const d1 = await resendResolved(d0)
      assert.deepEqual(list(d1), list(d0))
      assert.equal(d1.cutList.length, esperadas)
      assert.equal(d1.cutList.filter(r => r.id.startsWith('TRAV-F')).length, hasCountertop ? 1 : 0, 'reenviar no agrega ni quita el travesaño frontal de apoyo')
      const lat3 = d1.cutList.filter(r => /^GAV-LAT/.test(r.id)).map(r => r.nominalHeight)
      assert.ok(lat3.every(h => h === lat3[0]) && lat3[0] === d0.cutList.find(r => /^GAV-LAT/.test(r.id)).nominalHeight)
    })
  }
  it('encender y apagar la bancada vía edición no altera nada más', async () => {
    const d0 = await gen({ hasCountertop: false })
    const on = await edit(d0, { hasCountertop: true })
    const off = await edit(on, { hasCountertop: false })
    assert.equal(on.cutList.length, 26)   // 2027-01-02 (T2): encender la bancada de piedra agrega exactamente el travesaño frontal de apoyo
    assert.equal(on.cutList.length - d0.cutList.length, 1)
    assert.deepEqual(on.cutList.filter(r => !r.id.startsWith('TRAV-F')).map(r => r.id).sort(), d0.cutList.map(r => r.id).sort())
    assert.deepEqual(list(off), list(d0))
  })
})

describe('S2 · backMount es reversible (Automático recalcula siempre)', () => {
  for (const m of ['sobrepuesto', 'ranurado', 'tamponamiento']) {
    it(`auto → ${m} → auto = lista original (camino de edición)`, async () => {
      const d0 = await gen()
      const mid = await edit(d0, { backMount: m })
      assert.notDeepEqual(list(mid), list(d0), `${m} debe cambiar la lista (si no, el control no hace nada)`)
      const back = await edit(mid, { backMount: 'auto' })
      assert.deepEqual(list(back), list(d0))
      const fondo = back.cutList.find(r => /^FUNDO-/.test(r.id) || /fondo/i.test(r.name))
      assert.deepEqual([fondo.nominalWidth, fondo.nominalHeight], [764, 532])
      assert.deepEqual(fondo.edgeBanding || {}, {})
      assert.equal(back.cutList.length, 25)
    })
  }
  it('el aviso BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO viaja con el diseño que muestra el control (y no agrega paneles)', async () => {
    const mid = await edit(await gen(), { backMount: 'tamponamiento' })
    assert.ok((mid.specAdjustments || []).some(a => a.code === 'BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO'))
    assert.equal(mid.cutList.length, 25)
  })
})

describe('S3 · Editar Módulo: la repisa aplica y revierte exactamente', () => {
  it('dorado: +1 repisa → los cajones ocupan el vano (avisa) y la repisa pasa a TRAVESSA frontal (T3 2026-12-31); volver a 0 = original', async () => {
    const d0 = await gen()
    const s1 = await edit(d0, { numShelves: 1 })
    // T3: un mueble de gavetas no lleva repisa en el medio → una travessa frontal de 50 mm entre frentes; lo demás no cambia.
    const noSeq = (x) => x.replace(/^([A-Z-]+?)-\d{3}(-\d+)?\|/, '$1|')
    const extra = [...list(s1).map(noSeq)]
    for (const o of list(d0).map(noSeq)) { const i = extra.indexOf(o); assert.ok(i >= 0, 'cambió una pieza que no es la travessa: ' + o); extra.splice(i, 1) }
    assert.equal(extra.length, 1, 'sólo se agrega la travessa: ' + extra.join(' ; '))
    assert.match(extra[0], /Travesaño Gavetas/)
    assert.ok((s1.specAdjustments || []).some(a => a.code === 'SHELF_DROPPED_DRAWERS_FULL'))
    assert.ok((s1.specAdjustments || []).some(a => a.code === 'SHELF_REPLACED_BY_DRAWER_RAIL'))
    const s0 = await edit(s1, { numShelves: 0 })
    assert.deepEqual(list(s0), list(d0))
  })
  it('módulo con vano (1 cajón + 2 puertas): +1 repisa → aparece y lo demás no cambia; volver a 0 = original', async () => {
    const base = { numDrawers: 1, hasDoors: true, numDoors: 2, numShelves: 0 }
    const d0 = await gen(base)
    const s1 = await edit(d0, { numShelves: 1 })
    const shelves = (d) => d.pieces.filter(p => /Estante|Repisa|Prateleira|Shelf/i.test(p.name)).length
    assert.equal(shelves(s1), shelves(d0) + 1, 'la repisa aparece')
    // El correlativo del id se desplaza al insertar la repisa: se compara sin él (nombre + medidas + cantos).
    const noSeq = (x) => x.replace(/^([A-Z-]+?)-\d{3}(-\d+)?\|/, '$1|')
    const rest = list(s1).map(noSeq)
    const orig = list(d0).map(noSeq)
    const extra = [...rest]
    for (const o of orig) { const i = extra.indexOf(o); assert.ok(i >= 0, 'cambió una pieza que no es la repisa: ' + o); extra.splice(i, 1) }
    assert.equal(extra.length, 1, 'sólo se agrega la repisa: ' + extra.join(' ; '))
    assert.match(extra[0], /Estante|Repisa|Prateleira|Shelf/i)
    const s0 = await edit(s1, { numShelves: 0 })
    assert.deepEqual(list(s0), list(d0))
  })
})

describe('declaredSpec: contrato', () => {
  it('declaredSpec conserva lo declarado (numShelves 1, drawerHeight 180) mientras configuration muestra lo resuelto', async () => {
    const d = await gen({ numShelves: 1 })
    assert.equal(d.declaredSpec.numShelves, 1)
    assert.equal(d.declaredSpec.drawerHeight, 180)
    assert.equal(d.configuration.numShelves, 0)
  })
})
