/**
 * Orbin AI — CANDADO: /api/design/generate acepta la plantilla base_regrueso
 * ─────────────────────────────────────────────────────────────────────────────
 * La ruta aplicaba defaults de carcasa (zócalo 100, 2 puertas, 18mm, ancho 600)
 * que deformaban el despiece de taller. Este test golpea el router REAL por HTTP
 * para que los defaults de la plantilla (1550×770×530, 15mm, zócalo 50, 4 puertas)
 * no se pierdan en un refactor de las normalizaciones.
 */

process.env.NODE_ENV = 'test'
process.env.DEMO_MODE = 'true'
for (const k of ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY']) {
  process.env[k] = ''
}

const { describe, it, before, after } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const design = require('./design')

let srv = null
let baseUrl = ''

before(async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/design', design)
  await new Promise((resolve) => { srv = app.listen(0, resolve) })
  baseUrl = `http://127.0.0.1:${srv.address().port}`
})

after(() => { if (srv) srv.close() })

async function post(params) {
  const r = await fetch(`${baseUrl}/api/design/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ params }),
  })
  return { status: r.status, body: await r.json() }
}

describe('base_regrueso · /api/design/generate', () => {
  it('sin parámetros aplica el despiece de taller, no los defaults de carcasa', async () => {
    const { status, body } = await post({ moduleType: 'base_regrueso' })
    assert.equal(status, 200)
    assert.equal(body.success, true)
    assert.equal(body.design.type, 'base_regrueso')
    assert.equal(body.design.pieces.length, 19)
    assert.equal(body.design.configuration.width, 1550)
    assert.equal(body.design.configuration.height, 770)
    assert.equal(body.design.configuration.depth, 530)
    assert.equal(body.design.configuration.thickness, 15)
    assert.equal(body.design.configuration.backThickness, 6)
    assert.equal(body.design.configuration.baseboardHeight, 50)
    assert.equal(body.design.configuration.numDoors, 4)
    assert.equal(body.validation.status, 'VALIDADO')
  })

  it('el zócalo de 50mm NO se rechaza en esta topología', async () => {
    const { status, body } = await post({ moduleType: 'base_regrueso', baseboardHeight: 50 })
    assert.equal(status, 200)
    assert.equal(body.design.configuration.baseboardHeight, 50)
    assert.equal(body.validation.status, 'VALIDADO')
    assert.deepEqual(body.validation.errors, [])
  })

  it('regrueso a la izquierda deja el lateral visto a la izquierda', async () => {
    const { status, body } = await post({ moduleType: 'base_regrueso', regrueso_side: 'IZQUIERDO' })
    assert.equal(status, 200)
    const left = body.design.pieces.find(p => p.name === 'Lateral Izquierdo')
    const right = body.design.pieces.find(p => p.name === 'Lateral Derecho')
    assert.equal(left.height, 770)
    assert.equal(right.height, 705)
    assert.ok(body.design.pieces.some(p => p.name === 'Regrueso Lateral Izquierdo'))
  })

  it('un pedido de 18mm se ajusta a 15mm y se declara, sin 500', async () => {
    const { status, body } = await post({ moduleType: 'base_regrueso', thickness: 18 })
    assert.equal(status, 200)
    assert.equal(body.design.configuration.thickness, 15)
    assert.ok(body.design.specAdjustments.some(a => a.field === 'thickness'))
  })

  it('respeta medidas y número de puertas explícitos', async () => {
    const { status, body } = await post({
      moduleType: 'base_regrueso', width: 1800, height: 800, depth: 550, numDoors: 3,
    })
    assert.equal(status, 200)
    assert.equal(body.design.configuration.width, 1800)
    assert.equal(body.design.configuration.numDoors, 3)
    assert.equal(body.design.pieces.filter(p => p.type === 'standard_door').length, 3)
  })

  it('regresión: una base estándar sigue usando los defaults de carcasa', async () => {
    const { status, body } = await post({ moduleType: 'base', width: 800, height: 900, depth: 580 })
    assert.equal(status, 200)
    assert.equal(body.design.type, 'base')
    assert.notEqual(body.design.configuration.baseboardHeight, 50)
    assert.ok(body.design.pieces.length > 1)
  })
})
