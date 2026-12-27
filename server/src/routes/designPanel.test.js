/**
 * Orbin AI — CANDADO F3: /api/design/generate acepta paneles planos (2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * La ruta aplicaba clamps y validaciones de CARCASA (ancho mínimo 100, alto 200,
 * zócalo 100mm) que rechazaban o deformaban un panel plano pequeño. Este test
 * golpea el router REAL por HTTP para que el comportamiento no se pierda en un
 * refactor de las normalizaciones.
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

describe('F3 · /api/design/generate — panel plano', () => {
  it('acepta un panel pequeño 60×80×18 sin clampearlo ni rechazarlo', async () => {
    const { status, body } = await post({ moduleType: 'panel', width: 60, height: 80, thickness: 18 })
    assert.equal(status, 200)
    assert.equal(body.success, true)
    assert.equal(body.design.type, 'panel')
    assert.equal(body.design.pieces.length, 1)
    assert.equal(body.design.configuration.width, 60)
    assert.equal(body.design.configuration.height, 80)
    assert.equal(body.validation.status, 'VALIDADO')
  })

  it('respeta espesor 25mm y canto en 4 lados', async () => {
    const { status, body } = await post({ moduleType: 'panel', width: 600, height: 400, thickness: 25, panelEdgeSides: 4 })
    assert.equal(status, 200)
    assert.equal(body.design.configuration.thickness, 25)
    assert.equal(body.design.pieces[0].edgeBanding.all, true)
  })

  it('acepta sobredimensionado con PIECE_EXCEEDS_PLATE (no 400)', async () => {
    const { status, body } = await post({ moduleType: 'panel', width: 3000, height: 2000, thickness: 18 })
    assert.equal(status, 200)
    assert.equal(body.success, true)
    assert.ok(body.design.specAdjustments.some(a => a.code === 'PIECE_EXCEEDS_PLATE'))
  })

  it('regresión: un módulo estándar sigue validando ancho/espesor como carcasa', async () => {
    const ok = await post({ moduleType: 'standard', width: 800, height: 2000, depth: 580 })
    assert.equal(ok.status, 200)
    assert.ok(ok.body.design.pieces.length > 1)

    // ancho 100 (mínimo de carcasa) con espesor 60: relación inválida → 400 (sólo no-panel)
    const bad = await post({ moduleType: 'standard', width: 100, height: 2000, depth: 580, thickness: 60 })
    assert.equal(bad.status, 400)
  })
})
