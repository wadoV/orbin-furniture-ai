/**
 * Orbin AI — CANDADO: el camino del FORMULARIO produce la topología D3 (Ronda 2A · corrección C1).
 * El formulario hace POST /api/design/generate con { params } = DEFAULTS de formState + lo que el usuario toca.
 * Este test golpea el router REAL por HTTP con ese mismo payload (no llama al motor directo) y exige:
 *   dorado sin/con bancada → laterales 720, frentes 193, fondo 764×532, Travesaño Trasero 764×70, sin «Techo».
 *   base con 2 puertas, sin bancada → Travesaño Frontal + Trasero, sin «Techo».
 * Si esto falla con el código al día, la divergencia es del camino; si pasa y la app muestra otra cosa, la API que
 * corre es un proceso viejo (reiniciar). La suite pre-D3 daba 702 / 188 / 764×584 / «Techo» 800×580 / sin travessas.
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

let srv = null, baseUrl = '', FORM_DEFAULTS = null

before(async () => {
  FORM_DEFAULTS = (await import(pathToFileURL(path.join(__dirname, '../../../client/src/lib/formState.js')).href)).DEFAULTS
  const app = express()
  app.use(express.json())
  app.use('/api/design', design)
  await new Promise((resolve) => { srv = app.listen(0, resolve) })
  baseUrl = `http://127.0.0.1:${srv.address().port}`
})
after(() => { if (srv) srv.close() })

async function generate(patch) {
  const r = await fetch(`${baseUrl}/api/design/generate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ params: { ...FORM_DEFAULTS, moduleType: 'base', width: 800, height: 720, depth: 580, ...patch } }),
  })
  assert.equal(r.status, 200)
  return (await r.json()).design.pieces
}
const named = (P, n) => P.find(p => p.name === n)

describe('formulario → /api/design/generate (topología D3)', () => {
  for (const hasCountertop of [false, true]) {
    it(`dorado ${hasCountertop ? 'CON' : 'SIN'} bancada`, async () => {
      const P = await generate({ numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop })
      assert.equal(named(P, 'Lateral Izquierdo').height, 720)
      assert.deepEqual([...new Set(P.filter(p => p.type === 'drawer_front').map(p => p.height))], [193])
      const f = P.find(p => p.type === 'fondo'); assert.deepEqual([f.width, f.height], [764, 532])
      const tr = named(P, 'Travesaño Trasero'); assert.deepEqual([tr.width, tr.height], [764, 70])
      assert.equal(P.filter(p => p.type === 'techo').length, 0)
      assert.equal(P.some(p => p.name === 'Techo'), false)
    })
  }
  it('base con 2 puertas, sin bancada: travessa frontal + trasera, sin techo', async () => {
    const P = await generate({ numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, hasCountertop: false })
    assert.deepEqual(P.filter(p => p.type === 'tie_strip').map(p => p.name).sort(), ['Travesaño Frontal', 'Travesaño Trasero'])
    assert.equal(P.filter(p => p.type === 'techo').length, 0)
  })
})
