/**
 * Orbin AI — Tarea 3: espesor fuera de rango avisado en el chat y nada aplicado sin confirmar (2026-12-27)
 * ─────────────────────────────────────────────────────────────────────────────
 * REPRODUCCIÓN (QA en vivo 2026-12-21): «un mueble en MDF 12» →
 *   (1) Gemini dice «espessura de 12 mm» sin avisar que 12 no es fabricable;
 *   (2) el motor sí ajusta a 15, pero el aviso no llega al texto del chat antes de confirmar;
 *   (3) la propuesta pendiente se cuela en la lista/totales del diseño (ver proposalView.test.mjs).
 *
 * Se usa el flujo REAL del cliente: POST /api/chat/design con Gemini simulado (el cliente actual
 * no manda confirmFlow: recibe `design` + status 'pending_validation' y lo pone en overlay).
 * También se cubre el modo confirmFlow (Fase 1), que debe dar el mismo aviso.
 */
process.env.NODE_ENV = 'test'
delete process.env.SUPABASE_URL
delete process.env.SUPABASE_ANON_KEY
for (const k of ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY']) process.env[k] = ''
process.env.AI_PROVIDER_TIMEOUT_MS = '1500'

const { describe, it, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')

// Gemini simulado: devuelve lo que el modelo diría para el pedido, con el espesor PEDIDO tal cual.
const geminiClient = require('../ai/geminiClient')
const openrouterClient = require('../ai/openrouterClient')
openrouterClient.chatDesign = async () => { throw new Error('down (test)') }
let GEMINI_REPLY
geminiClient.chatDesign = async () => GEMINI_REPLY()

const chatRouter = require('./chat')
const { coerceEngineParams } = require('../ai/paramContract')

let server, base
before(async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/chat', chatRouter)
  await new Promise(r => { server = app.listen(0, r) })
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => server && server.close())

const post = (body) => fetch(base + '/api/chat/design', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer dev-token' },
  body: JSON.stringify(body),
}).then(async r => ({ status: r.status, json: await r.json() }))

// Mueble de las regresiones del taller: base 800×720×580, 3 cajones, sin puertas ni repisa.
const modelSays = (thickness, text) => () => ({
  message: text,
  params: { moduleType: 'base', width: 800, height: 720, depth: 580, thickness, numDrawers: 3, numShelves: 0, hasDoors: false, numDoors: 0 },
  source: 'gemini-api',
})
const GEMINI_12 = 'Listo. Armé un mueble bajo de 800x720x580 en MDF 12 con 3 cajones. Espesor de 12 mm en toda la carcasa. Los frentes quedan al ras.'
const GEMINI_30 = 'Listo. Armé un mueble bajo de 800x720x580 en MDF 30 con 3 cajones. La espessura de 30 mm da más rigidez.'
const GEMINI_18 = 'Listo. Armé un mueble bajo de 800x720x580 en MDF 18 con 3 cajones. Los frentes quedan al ras.'

const piece = (d, id) => d.pieces.find(p => String(p.id).startsWith(id))
const thicknessAdj = (list) => (list || []).filter(a => a && a.field === 'thickness')

describe('Tarea 3 — chat IA, flujo real del cliente (sin confirmFlow)', () => {
  it('(a) MDF 12 → el chat avisa ANTES de confirmar, ecoa 15 y las medidas son las de 15', async () => {
    GEMINI_REPLY = modelSays(12, GEMINI_12)
    const { status, json } = await post({ message: 'un mueble en MDF 12', sessionId: 't3-a', lang: 'ES' })
    assert.equal(status, 200)
    assert.equal(json.status, 'pending_validation')
    // aviso en lenguaje claro, en el chat
    assert.match(json.reply, /Pediste 12 mm, que está fuera del rango fabricable \(15–25 mm\)\. Se ajustó a 15 mm\./)
    // el texto libre de Gemini ya no afirma 12 mm fuera del aviso
    const sinAviso = json.reply.replace(/Pediste 12 mm[^.]*\.[^.]*\./, '')
    assert.doesNotMatch(sinAviso, /\b12\s*mm\b/i, 'el texto libre aún afirma 12 mm')
    assert.doesNotMatch(sinAviso, /MDF 12\b/, 'el texto libre aún dice «MDF 12»')
    assert.match(sinAviso, /MDF 15/, 'el texto libre no ecoa el espesor final')
    assert.match(sinAviso, /frentes quedan al ras/i, 'las frases sin espesor se conservan')
    // registro
    const adj = thicknessAdj(json.specAdjustments)
    assert.equal(adj.length, 1, 'exactamente un ajuste de espesor')
    assert.equal(adj[0].code, 'NLP_VALUE_CLAMPED')
    assert.equal(json.params.thickness, 15)
    // medidas coherentes con 15 (800 de ancho): interno 770, frente 766, fondo de caja 724 (ranurado: abertura 714 + 2×5; antes 744 clavado)
    const d = json.design
    assert.equal(piece(d, 'FUNDO-').width, 770)
    assert.equal(piece(d, 'GAV-FF-').width, 766)
    assert.equal(piece(d, 'GAV-FUNDO-').width, 724)
  })

  it('(a2) el aviso sale en el idioma de la interfaz (PT / EN)', async () => {
    GEMINI_REPLY = modelSays(12, GEMINI_12)
    const pt = await post({ message: 'um móvel em MDF 12', sessionId: 't3-a2', lang: 'PT' })
    assert.match(pt.json.reply, /Você pediu 12 mm, que está fora da faixa fabricável \(15–25 mm\)\. Foi ajustado para 15 mm\./)
    const en = await post({ message: 'a cabinet in MDF 12', sessionId: 't3-a3', lang: 'EN' })
    assert.match(en.json.reply, /You asked for 12 mm, which is outside the manufacturable range \(15–25 mm\)\. It was adjusted to 15 mm\./)
  })

  it('(b) MDF 30 → aviso y ajuste a 25 ecoado', async () => {
    GEMINI_REPLY = modelSays(30, GEMINI_30)
    const { json } = await post({ message: 'un mueble en MDF 30', sessionId: 't3-b', lang: 'ES' })
    assert.match(json.reply, /Pediste 30 mm, que está fuera del rango fabricable \(15–25 mm\)\. Se ajustó a 25 mm\./)
    const sinAviso = json.reply.replace(/Pediste 30 mm[^.]*\.[^.]*\./, '')
    assert.doesNotMatch(sinAviso, /\b30\s*mm\b/i)
    assert.match(sinAviso, /25 mm/)
    assert.equal(json.params.thickness, 25)
    assert.equal(thicknessAdj(json.specAdjustments).length, 1)
  })

  it('(d) MDF 18 → sin aviso ni ajuste de espesor; el texto no se toca', async () => {
    GEMINI_REPLY = modelSays(18, GEMINI_18)
    const { json } = await post({ message: 'un mueble en MDF 18', sessionId: 't3-d', lang: 'ES' })
    assert.equal(thicknessAdj(json.specAdjustments).length, 0)
    assert.doesNotMatch(json.reply, /Pediste|rango fabricable|ajust/i)
    assert.match(json.reply, /MDF 18/)
    assert.equal(json.params.thickness, 18)
    const d = json.design
    assert.equal(piece(d, 'FUNDO-').width, 764)       // geometría válida intacta
    assert.equal(piece(d, 'GAV-FF-').width, 760)
    assert.equal(piece(d, 'GAV-FUNDO-').width, 712)   // 2027-01-02: fondo en ranura (abertura 702 + 2×5); antes 738
  })

  it('espesor 20 (dentro del rango pero no comercial) → ajusta a 18 y lo dice', async () => {
    GEMINI_REPLY = modelSays(20, 'Listo. Mueble en MDF 20 con 3 cajones.')
    const { json } = await post({ message: 'un mueble en MDF 20', sessionId: 't3-e', lang: 'ES' })
    assert.match(json.reply, /Pediste 20 mm, que no es un espesor comercial \(15, 18, 25 mm\)\. Se ajustó a 18 mm\./)
    assert.equal(json.params.thickness, 18)
  })
})

describe('Tarea 3 — chat IA en modo confirmFlow (Fase 1: propuesta)', () => {
  it('la propuesta trae el aviso en el idioma de la UI, ecoa el espesor final y NO trae diseño', async () => {
    GEMINI_REPLY = modelSays(12, GEMINI_12)
    for (const [lang, aviso, ecoa] of [
      ['ES', /Pediste 12 mm, que está fuera del rango fabricable \(15–25 mm\)\. Se ajustó a 15 mm\./, /Espesor: 15 mm/],
      ['PT', /Você pediu 12 mm, que está fora da faixa fabricável \(15–25 mm\)\. Foi ajustado para 15 mm\./, /Espessura: 15 mm/],
      ['EN', /You asked for 12 mm, which is outside the manufacturable range \(15–25 mm\)\. It was adjusted to 15 mm\./, /Thickness: 15 mm/],
    ]) {
      const { json } = await post({ message: 'un mueble en MDF 12', sessionId: 't3-f-' + lang, lang, confirmFlow: true })
      assert.equal(json.phase, 'proposal')
      assert.equal(json.status, 'awaiting_confirmation')
      assert.match(json.reply, aviso, lang)
      assert.match(json.reply, ecoa, lang)
      assert.equal(json.design, undefined, 'la propuesta no puede traer el despiece pesado')
      assert.equal(json.proposedParams.thickness, 15)
      assert.equal(thicknessAdj(json.specAdjustments).length, 1, lang)
    }
  })

  it('MDF 18 → la propuesta ecoa 18 mm y no avisa nada', async () => {
    GEMINI_REPLY = modelSays(18, GEMINI_18)
    const { json } = await post({ message: 'un mueble en MDF 18', sessionId: 't3-g', lang: 'ES', confirmFlow: true })
    assert.match(json.reply, /Espesor: 18 mm/)
    assert.doesNotMatch(json.reply, /Pediste|rango fabricable/)
    assert.equal(thicknessAdj(json.specAdjustments).length, 0)
  })
})

describe('Tarea 3 — paramContract (validación antes de armar la propuesta)', () => {
  const base = { moduleType: 'base', width: 800, height: 720, depth: 580 }

  it('12 → 15, 30 → 25, 20 → 18 (un único ajuste registrado, con requested/applied)', () => {
    for (const [req, fin] of [[12, 15], [30, 25], [20, 18], [22, 25], [5, 15]]) {
      const r = coerceEngineParams({ ...base, thickness: req })
      assert.equal(r.params.thickness, fin, `thickness ${req}`)
      const adj = thicknessAdj(r.specAdjustments)
      assert.equal(adj.length, 1, `thickness ${req}: ajustes ${adj.length}`)
      assert.equal(adj[0].code, 'NLP_VALUE_CLAMPED')
      assert.equal(adj[0].params.requested, req)
      assert.equal(adj[0].params.applied, fin)
    }
  })

  it('espesor válido (15/18/25) o ausente → sin ajuste', () => {
    for (const t of [15, 18, 25, undefined]) {
      const r = coerceEngineParams({ ...base, thickness: t })
      assert.equal(thicknessAdj(r.specAdjustments).length, 0, `thickness ${t}`)
    }
    assert.equal(coerceEngineParams({ ...base }).params.thickness, 18)
  })

  it('espesor como texto del modelo: «18» sigue siendo 18 (no 18000 → 25) y «12» se ajusta a 15', () => {
    for (const t of ['18', '18mm', '18 mm']) {
      const r = coerceEngineParams({ ...base, thickness: t })
      assert.equal(r.params.thickness, 18, JSON.stringify(t))
      assert.equal(thicknessAdj(r.specAdjustments).length, 0, JSON.stringify(t))
    }
    const r = coerceEngineParams({ ...base, thickness: '12' })
    assert.equal(r.params.thickness, 15)
    assert.equal(thicknessAdj(r.specAdjustments)[0].params.requested, 12)
  })

  it('el set sale de la SSOT (constants.MATERIAL.THICKNESS_ALLOWED), no de una copia', () => {
    const { MATERIAL } = require('../engine/constants')
    const r = coerceEngineParams({ ...base, thickness: 12 })
    const adj = thicknessAdj(r.specAdjustments)[0]
    assert.deepEqual(adj.params.allowed, MATERIAL.THICKNESS_ALLOWED)
  })
})
