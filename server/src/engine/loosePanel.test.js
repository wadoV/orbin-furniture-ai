/**
 * Orbin AI — Tests F2: PANEL PLANO SUELTO (ADITIVO 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Cubre las 5 capas de F2:
 *   1. Contrato (paramContract): topología 'panel', canto, espesor de catálogo.
 *   2. Generador puro (loosePanel): 1 pieza, medidas, orientación de veta.
 *   3. Motor (generateProject): cutList, BOM vacío, nesting/sobredimensionado.
 *   4. Auto-split: un panel NUNCA se parte en módulos.
 *   5. Validador: reglas propias, sin invariantes de módulo cerrado.
 *   6. Cotización (cliente): área de UNA cara y cero herrajes.
 *
 * Invariante transversal: las topologías existentes no cambian.
 */

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { generateProject, generateProjectAutoSplit } = require('./closetEngine')
const { validateDesign } = require('./validator')
const { generateLoosePanel } = require('./loosePanel')
const { coerceEngineParams, ENGINE_PARAM_KEYS } = require('../ai/paramContract')
const { bundleClientEngine } = require('./clientBundle.helper')
const { MATERIAL } = require('./constants')

const BASE = { moduleType: 'panel', width: 600, height: 400, thickness: 18 }

describe('F2 · paramContract — topología panel', () => {
  it('panelEdgeSides está en la whitelist', () => {
    assert.ok(ENGINE_PARAM_KEYS.includes('panelEdgeSides'))
  })

  it("moduleType 'panel' NO se coacciona a 'standard'", () => {
    const { params, dropped } = coerceEngineParams(BASE)
    assert.equal(params.moduleType, 'panel')
    assert.deepEqual(dropped, [])
  })

  it('neutraliza puertas/gavetas/zócalo heredados de los defaults comerciales', () => {
    const { params } = coerceEngineParams({ ...BASE, hasDoors: true, numDoors: 2, numDrawers: 3, baseboard: true })
    assert.equal(params.hasDoors, false)
    assert.equal(params.numDoors, 0)
    assert.equal(params.numDrawers, 0)
    assert.equal(params.baseboard, false)
    assert.equal(params.depth, params.thickness)
  })

  it('no emite supuestos de puertas ni de profundidad para un panel', () => {
    const c = coerceEngineParams({ ...BASE, hasDoors: true })
    assert.ok(!c.specAdjustments.some(a => a.field === 'numDoors'))
    assert.ok(!c.specAdjustments.some(a => a.field === 'depth'))
    assert.equal(c.params.depth, c.params.thickness)
  })

  it('solo admite espesores 15/18/25 (ajusta al más cercano con aviso)', () => {
    assert.equal(coerceEngineParams({ ...BASE, thickness: 15 }).params.thickness, 15)
    assert.equal(coerceEngineParams({ ...BASE, thickness: 25 }).params.thickness, 25)
    const c = coerceEngineParams({ ...BASE, thickness: 20 })
    assert.equal(c.params.thickness, 18)
    assert.ok(c.specAdjustments.some(a => a.code === 'NLP_VALUE_CLAMPED' && a.field === 'thickness'))
  })

  it('canto: 0/1/4 válidos; cualquier otro se descarta con aviso', () => {
    for (const sides of [0, 1, 4]) {
      assert.equal(coerceEngineParams({ ...BASE, panelEdgeSides: sides }).params.panelEdgeSides, sides)
    }
    const bad = coerceEngineParams({ ...BASE, panelEdgeSides: 3 })
    assert.ok(bad.dropped.includes('panelEdgeSides'))
    assert.equal(bad.params.panelEdgeSides, undefined)
    assert.ok(bad.specAdjustments.some(a => a.code === 'NLP_ENUM_INVALID' && a.field === 'panelEdgeSides'))
  })
})

describe('F2 · generateLoosePanel — función pura', () => {
  it('acepta unidades explícitas y NO infiere metros sin unidad', () => {
    const p = generateLoosePanel({ width: '60cm', height: '0.4m', thickness: 15 })
    assert.equal(p.pieces[0].width, 600)
    assert.equal(p.pieces[0].height, 400)
    assert.equal(p.pieces[0].thickness, 15)
    assert.equal(generateLoosePanel({ width: '8', height: '8' }).pieces[0].width, 8)
  })

  it('genera exactamente una pieza con veta según el lado largo', () => {
    assert.equal(generateLoosePanel(BASE).pieces.length, 1)
    assert.equal(generateLoosePanel(BASE).pieces[0].grainDirection, 'horizontal')
    assert.equal(generateLoosePanel({ ...BASE, width: 300, height: 800 }).pieces[0].grainDirection, 'vertical')
  })
})

describe('F2 · closetEngine — panel dentro del pipeline real', () => {
  it('genera 1 pieza, 1 línea de corte y BOM sin herrajes', () => {
    const d = generateProject(BASE)
    assert.equal(d.success, true)
    assert.equal(d.type, 'panel')
    assert.equal(d.pieces.length, 1)
    assert.equal(d.pieces[0].type, 'panel')
    assert.equal(d.cutList.length, 1)
    assert.deepEqual(d.hardware, [])
    assert.equal(d.drawerBox, null)
    assert.equal(d.dimensions.internal.width, 600)
    assert.equal(d.dimensions.internal.height, 400)
  })

  it('canto 0 no descuenta; canto 1 descuenta un borde; canto 4 descuenta perímetro', () => {
    const c0 = generateProject({ ...BASE, panelEdgeSides: 0 })
    assert.equal(c0.cutList[0].cutWidth, 600)
    assert.equal(c0.cutList[0].cutHeight, 400)

    const c1 = generateProject({ ...BASE, panelEdgeSides: 1 })
    assert.equal(c1.cutList[0].cutWidth, 600)      // sin canto en el ancho
    assert.ok(c1.cutList[0].cutHeight < 400)       // un borde descontado

    const c4 = generateProject({ ...BASE, panelEdgeSides: 4 })
    assert.ok(c4.cutList[0].cutWidth < 600)
    assert.ok(c4.cutList[0].cutHeight < 400)
  })

  it('espesor inválido directo al motor se ajusta y se declara', () => {
    const d = generateProject({ ...BASE, thickness: 20 })
    assert.equal(d.success, true)
    assert.equal(d.configuration.thickness, 18)
    assert.ok(d.specAdjustments.some(a => a.code === 'NLP_VALUE_CLAMPED' && a.field === 'thickness'))
  })

  it('sobredimensionado: se acepta con PIECE_EXCEEDS_PLATE (no se rechaza)', () => {
    const d = generateProject({ ...BASE, width: MATERIAL.PLATE_WIDTH + 250, height: MATERIAL.PLATE_HEIGHT + 160 })
    assert.equal(d.success, true)
    const adj = d.specAdjustments.find(a => a.code === 'PIECE_EXCEEDS_PLATE')
    assert.ok(adj, 'debe emitir PIECE_EXCEEDS_PLATE')
    const group = d.nesting.find(n => n.thickness === 18)
    assert.equal(group.oversizedPieces.length, 1)
    assert.equal(group.plateCount, 0)
  })

  it('auto-split: un panel de 3000mm NO se parte en módulos', () => {
    const r = generateProjectAutoSplit({ ...BASE, width: 3000 })
    assert.equal(r.split, false)
    assert.equal(r.count, 1)
    assert.equal(r.modules.length, 1)
    assert.equal(r.modules[0].type, 'panel')
  })

  it('regresión: una topología estándar sigue generando carcasa', () => {
    const d = generateProject({ moduleType: 'standard', width: 800, height: 2000, depth: 580 })
    assert.equal(d.success, true)
    assert.equal(d.type, 'standard')
    assert.ok(d.pieces.length > 1)
    assert.ok(d.pieces.some(p => p.type === 'lateral'))
    assert.ok(!d.pieces.some(p => p.type === 'panel'))
  })
})

describe('F2 · validator — reglas propias del panel', () => {
  it('un panel válido se APRUEBA sin invariantes de módulo cerrado', () => {
    const v = validateDesign(generateProject(BASE))
    assert.equal(v.status, 'VALIDADO')
    assert.deepEqual(v.errors, [])
  })

  it('acepta el sobredimensionado como aviso, no como error', () => {
    const v = validateDesign(generateProject({ ...BASE, width: 3200, height: 2000 }))
    assert.equal(v.status, 'VALIDADO')
    assert.ok(v.warnings.some(w => /fuera de chapa/i.test(w)))
  })

  it('rechaza espesor fuera de catálogo y piezas inconsistentes', () => {
    const v = validateDesign({
      configuration: { moduleType: 'panel', width: 600, height: 400, thickness: 20 },
      pieces: [],
    })
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /espesor/i.test(e)))
    assert.ok(v.errors.some(e => /1 pieza/i.test(e)))
  })
})

describe('F2 · cotización del cliente — área de una cara, cero herrajes', () => {
  it('un panel 600×400 cotiza 0.24 m² y hardware total 0', () => {
    const { calculateQuote } = bundleClientEngine('PricingEngine.js')
    const design = generateProject(BASE)
    const q = calculateQuote([design])
    assert.equal(q.totalMaterialM2, 0.24)          // 0.6 × 0.4, NO área de carcasa
    assert.equal(q.hardware.total, 0)
    assert.equal(q.hardware.hinges.qty, 0)
    assert.equal(q.hardware.drawerSlides.qty, 0)
    assert.equal(q.hardware.shelfPins.qty, 0)
    assert.equal(q.moduleCount, 1)
  })

  it('no altera la cotización de un módulo estándar', () => {
    const { calculateQuote } = bundleClientEngine('PricingEngine.js')
    const q = calculateQuote([generateProject({ moduleType: 'standard', width: 800, height: 2000, depth: 580, hasDoors: true, numDoors: 2 })])
    // El área de carcasa debe seguir siendo > 1 m² (no cae en la rama panel).
    assert.ok(q.totalMaterialM2 > 1)
    assert.ok(q.hardware.total > 0)
  })
})
