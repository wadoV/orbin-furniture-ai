/**
 * Tarea 6 · A (2026-12-27) — paridad formulario ↔ IA: el mismo pedido da el mismo despiece.
 * Caso dorado: Balcão Base 800×720×580, MDF 18, sin puertas, 3 gavetas de 180, 0 repisas.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject, ENGINE_DEFAULTS } = require('./closetEngine')
const { coerceEngineParams } = require('../ai/paramContract')
const { completeSpec, gateUnrequestedStructural } = require('./specCompletion')

// Espejo de client/src/lib/formState.js DEFAULTS (lo que manda el formulario).
const FORM_DEFAULTS = {
  moduleType: 'standard', materialId: 'mdf_18', width: 600, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numShelves: 1, numDrawers: 0, drawerHeight: 180, numDividers: 0, drawerLayout: 'vertical',
  hasDoors: true, numDoors: 2, doorType: 'hinged', edgeBandingType: 'thin', edgeBandThickness: 0.5, baseboard: true,
  baseboardHeight: 100, baseType: 'recessed', legHeight: 100, tamponado: 'none', hasCountertop: false,
  handleType: 'standard', hasLed: false, hasHangingRod: false, doorFinish: null, countertopMaterial: null,
  pedestalWidth: 400, hasPedestal: true, pedestalSide: 'right', drawerPrivacyPanel: true, drawerRailHeight: 50,
  drawerFrontStyle: 'flat', cavaCncWidth: 140, cavaCncDepth: 35, drawerDistributionMode: 'equal',
  drawerFrontHeights: null, drawerStackAlignment: 'auto', drawerBottomStyle: 'grooved_6mm', mountHeight: null,
  panelEdgeSides: 0, regrueso_side: 'DERECHO', tampoThickness: 30, regruesoThickness: 30, doorGapSide: 3,
  doorGapBottom: 3, doorGapTop: 30, baseRegruesoHeight: 40, frontRailHeight: 50, topRailHeight: 70,
  centerRailHeight: 50, baseboardDepth: 460,
}
const ASK = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, hasDoors: false, numDoors: 0, numDrawers: 3, drawerHeight: 180, numShelves: 0 }
// Salida típica del LLM: el prompt le exige TODAS las llaves → inventa hasCountertop:true (Ronda 2A · T1: el default pasó a false).
const LLM = { ...ASK, backThickness: 6, numDividers: 0, doorType: 'none', drawerLayout: 'vertical', handleType: 'standard', hasCountertop: true, hasHangingArea: false, baseboard: true, baseboardHeight: 100 }
const TEXT = 'Balcão base 800x720x580, MDF 18, sem portas, 3 gavetas de 180, sem prateleiras'

const sig = (d) => d.pieces.map(p => `${p.name}:${p.width}x${p.height}x${p.thickness}x${p.quantity}`)
const dims = (d, prefix) => d.pieces.filter(p => p.name.startsWith(prefix)).map(p => `${p.width}x${p.height}`)

describe('Tarea 6 · A — completado único de la especificación', () => {
  const form = generateProject(completeSpec({ ...FORM_DEFAULTS, ...ASK }))
  const adj = []
  const ia = generateProject(completeSpec(gateUnrequestedStructural(coerceEngineParams(LLM).params, [TEXT], adj)))

  it('el formulario da el despiece de referencia SIN bancada (laterales 580×720, frentes 760×193, cajas 153 (frente − 40, T1), fondo 764×532, travessa trasera, SIN techo de MDF) — Ajuste D3', () => {
    assert.deepEqual(dims(form, 'Lateral Izq'), ['580x720'])
    assert.deepEqual(dims(form, 'Frente Gaveta'), ['760x193', '760x193', '760x193'])
    assert.ok(dims(form, 'Lateral Caj').every(d => d.endsWith('x153')))
    assert.ok(dims(form, 'Fondo').includes('764x532'))
    assert.deepEqual(dims(form, 'Travesa'), ['764x70'])
    assert.deepEqual(dims(form, 'Techo'), [])
  })

  it('la IA con el mismo pedido da el MISMO despiece pieza a pieza', () => {
    assert.deepEqual(sig(ia), sig(form))
  })

  it('el valor inventado por la IA queda declarado, no se corrige en silencio', () => {
    const a = adj.find(x => x.code === 'SPEC_FIELD_NOT_REQUESTED' && x.field === 'hasCountertop')
    assert.ok(a, 'falta el aviso SPEC_FIELD_NOT_REQUESTED')
    assert.equal(a.params.aiValue, true)
    assert.equal(a.params.applied, ENGINE_DEFAULTS.hasCountertop)
  })

  it('si el usuario SÍ lo pidió («con bancada»), se respeta', () => {
    const a2 = []
    const p = gateUnrequestedStructural(coerceEngineParams(LLM).params, ['Balcão 800x720x580 con encimera, 3 gavetas'], a2)
    assert.equal(p.hasCountertop, true)
    assert.equal(a2.filter(x => x.code === 'SPEC_FIELD_NOT_REQUESTED').length, 0)
  })

  it('si la IA no lo emitió, se completa explícito y se declara', () => {
    const a3 = []
    const { hasCountertop, ...noCt } = coerceEngineParams(LLM).params
    const p = gateUnrequestedStructural(noCt, [TEXT], a3)
    assert.equal(p.hasCountertop, ENGINE_DEFAULTS.hasCountertop)
    assert.ok(a3.some(x => x.code === 'SPEC_FIELD_COMPLETED' && x.field === 'hasCountertop'))
  })

  it('completeSpec deja explícito todo campo del motor y no toca las plantillas', () => {
    const full = completeSpec(ASK)
    for (const k of Object.keys(ENGINE_DEFAULTS)) assert.ok(k in full, `falta ${k}`)
    const reg = { moduleType: 'base_regrueso', width: 1550 }
    assert.deepEqual(completeSpec(reg), reg)
    assert.deepEqual(gateUnrequestedStructural(reg, ['x'], []), reg)
  })

  it('el mismo total de piezas por ambos caminos', () => {
    const n = (d) => d.pieces.reduce((s, p) => s + (p.quantity || 1), 0)
    assert.equal(n(ia), n(form))
  })
})
