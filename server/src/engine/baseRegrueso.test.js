/**
 * Orbin AI — Tests de MUEBLE BASE CON REGRUESO ESPEJADO (ADITIVO 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Cubre las capas del feature:
 *   1. Contrato (paramContract): topología, lado, defaults de plantilla.
 *   2. Generador puro: despiece EXACTO del taller, en las dos orientaciones.
 *   3. Motor: cutList, nesting, BOM (bisagras + cava 45, sin tiradores).
 *   4. Validador: zócalo 50 y vano 1520 son válidos en esta topología.
 *   5. Cotización: área real del despiece, 8 bisagras, 0 tiradores.
 *   6. Regresión: las topologías existentes no cambian.
 */

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { generateProject, generateProjectAutoSplit } = require('./closetEngine')
const { validateDesign } = require('./validator')
const {
  generateBaseRegrueso,
  normalizeSide,
} = require('./baseRegrueso')
const { coerceEngineParams, ENGINE_PARAM_KEYS } = require('../ai/paramContract')
const { bundleClientEngine } = require('./clientBundle.helper')

const BASE = { moduleType: 'base_regrueso' }

function byName(design, name) {
  return design.pieces.filter(p => p.name === name)
}
function one(design, name) {
  const list = byName(design, name)
  assert.equal(list.length, 1, `se esperaba 1 pieza "${name}" y hay ${list.length}`)
  return list[0]
}

describe('base_regrueso · contrato NLP', () => {
  it('la topología y sus llaves están en la whitelist', () => {
    for (const k of [
      'regrueso_side', 'tampoThickness', 'regruesoThickness',
      'doorGapSide', 'doorGapBottom', 'doorGapTop',
      'baseRegruesoHeight', 'frontRailHeight', 'topRailHeight', 'centerRailHeight',
      'baseboardDepth',
    ]) {
      assert.ok(ENGINE_PARAM_KEYS.includes(k), `falta ${k} en ENGINE_PARAM_KEYS`)
    }
  })

  it('aplica los defaults de la plantilla sin que el cliente los pida', () => {
    const { params, dropped } = coerceEngineParams(BASE)
    assert.deepEqual(dropped, [])
    assert.equal(params.moduleType, 'base_regrueso')
    assert.equal(params.width, 1550)
    assert.equal(params.height, 770)
    assert.equal(params.depth, 530)
    assert.equal(params.thickness, 15)
    assert.equal(params.backThickness, 6)
    assert.equal(params.baseboardHeight, 50)
    assert.equal(params.numDoors, 4)
    assert.equal(params.regrueso_side, 'DERECHO')
    assert.equal(params.tampoThickness, 30)
    assert.equal(params.doorGapSide, 3)
    assert.equal(params.doorGapBottom, 3)
    assert.equal(params.doorGapTop, 30)
  })

  it('normaliza el lado del regrueso a MAYÚSCULAS', () => {
    assert.equal(coerceEngineParams({ ...BASE, regrueso_side: 'izquierdo' }).params.regrueso_side, 'IZQUIERDO')
    assert.equal(coerceEngineParams({ ...BASE, regrueso_side: 'Derecho' }).params.regrueso_side, 'DERECHO')
  })

  it('acepta los alias camelCase que emite el LLM', () => {
    const c = coerceEngineParams({ ...BASE, regruesoSide: 'izquierdo', regruesoTampoThickness: 30 })
    assert.equal(c.params.regrueso_side, 'IZQUIERDO')
    assert.equal(c.params.tampoThickness, 30)
    assert.deepEqual(c.dropped, [])
  })

  it('si el cliente pide 18mm, lo ajusta a 15mm y lo declara', () => {
    const c = coerceEngineParams({ ...BASE, thickness: 18 })
    assert.equal(c.params.thickness, 15)
    assert.ok(c.specAdjustments.some(a => a.code === 'NLP_VALUE_CLAMPED' && a.field === 'thickness'))
  })

  it('no inventa un aviso de espesor si el cliente no lo pidió', () => {
    const c = coerceEngineParams(BASE)
    assert.ok(!c.specAdjustments.some(a => a.field === 'thickness'))
  })

  it('neutraliza estantes, gavetas y encimera heredados', () => {
    const { params } = coerceEngineParams({ ...BASE, numShelves: 3, numDrawers: 2, hasCountertop: true })
    assert.equal(params.numShelves, 0)
    assert.equal(params.numDrawers, 0)
    assert.equal(params.hasCountertop, false)
    assert.equal(params.baseboard, true)
    assert.equal(params.puxadorCava45, true)
  })
})

describe('base_regrueso · generador puro — despiece de taller', () => {
  const g = generateBaseRegrueso(BASE)

  it('genera 19 piezas (4 puertas + 2 capas de tampo + 2 de regrueso de base)', () => {
    assert.equal(g.pieces.length, 19)
  })

  it('lateral visto 770×524 en el lado del regrueso y lateral corto 705×510 al otro', () => {
    // BASE usa regrueso DERECHO: el visto de 770 va a la derecha y el corto a la izquierda.
    const left = one(g, 'Lateral Izquierdo')
    assert.equal(left.width, 510)
    assert.equal(left.height, 705)
    assert.equal(left.edgeBanding.front, undefined)
    const right = one(g, 'Lateral Derecho')
    assert.equal(right.width, 524)
    assert.equal(right.height, 770)
    assert.equal(right.edgeBanding.front, true)
  })

  it('regrueso lateral de 30mm = lateral visto 770×524 + capa de 15mm (510×705)', () => {
    const full = one(g, 'Lateral Derecho')
    const reg = one(g, 'Regrueso Lateral Derecho')
    assert.equal(full.width, 524)
    assert.equal(full.height, 770)
    assert.equal(reg.width, 510)
    assert.equal(reg.height, 705)
    assert.equal(reg.thickness, 15)
    // la capa va encolada por dentro del visto: 15 + 15 = 30mm
    assert.ok(reg.x < full.x, 'la capa va por dentro del lateral visto derecho')
  })

  it('base 1520×524 y regrueso de borde 1520×40 (2 capas)', () => {
    const base = one(g, 'Base Inferior')
    assert.equal(base.width, 1520)
    assert.equal(base.height, 524)
    for (const n of ['Regrueso Base 1', 'Regrueso Base 2']) {
      const p = one(g, n)
      assert.equal(p.width, 1520)
      assert.equal(p.height, 40)
      assert.equal(p.thickness, 15)
    }
  })

  it('zócalo 1520×50 (frente + trasero a 460mm)', () => {
    for (const n of ['Zócalo Frontal', 'Zócalo Trasero']) {
      const p = one(g, n)
      assert.equal(p.width, 1520)
      assert.equal(p.height, 50)
    }
  })

  it('lateral central 504×690 y travesaño trasero 504×50', () => {
    const c = one(g, 'Lateral Central')
    assert.equal(c.width, 504)
    assert.equal(c.height, 690)
    const t = one(g, 'Travesaño Trasero')
    assert.equal(t.width, 504)
    assert.equal(t.height, 50)
  })

  it('L frontal: 1505×50 + 1505×70', () => {
    const v = one(g, 'Travesaño Frontal')
    assert.equal(v.width, 1505)
    assert.equal(v.height, 50)
    const h = one(g, 'Travesaño Superior')
    assert.equal(h.width, 1505)
    assert.equal(h.height, 70)
  })

  it('fondo 1535×750×6', () => {
    const f = one(g, 'Fondo')
    assert.equal(f.width, 1535)
    assert.equal(f.height, 750)
    assert.equal(f.thickness, 6)
  })

  it('4 puertas cava 45 de 376×672', () => {
    const doors = g.pieces.filter(p => p.type === 'standard_door')
    assert.equal(doors.length, 4)
    for (const d of doors) {
      assert.equal(d.width, 376)
      assert.equal(d.height, 672)
      assert.equal(d.edgeBanding.all, true)
    }
  })

  it('tampo de 30mm = 2 capas de 1550×530', () => {
    for (const n of ['Tampo 1', 'Tampo 2']) {
      const p = one(g, n)
      assert.equal(p.width, 1550)
      assert.equal(p.height, 530)
      assert.equal(p.thickness, 15)
    }
  })

  it('el espejo intercambia los laterales sin cambiar el resto', () => {
    const left = generateBaseRegrueso({ ...BASE, regrueso_side: 'IZQUIERDO' })
    assert.equal(one(left, 'Lateral Izquierdo').height, 770)
    assert.equal(one(left, 'Lateral Derecho').height, 705)
    assert.equal(one(left, 'Regrueso Lateral Izquierdo').height, 705)
    assert.equal(one(left, 'Base Inferior').width, 1520)
    assert.equal(one(left, 'Tampo 1').width, 1550)
  })

  it('normaliza lados con alias de taller', () => {
    assert.equal(normalizeSide('izq'), 'IZQUIERDO')
    assert.equal(normalizeSide('LEFT'), 'IZQUIERDO')
    assert.equal(normalizeSide('der'), 'DERECHO')
    assert.equal(normalizeSide('RIGHT'), 'DERECHO')
    assert.equal(normalizeSide('otro'), null)
  })

  it('acepta medidas con unidad explícita', () => {
    const g2 = generateBaseRegrueso({ ...BASE, width: '155cm', height: '77cm', depth: '53cm' })
    assert.equal(g2.config.width, 1550)
    assert.equal(g2.config.height, 770)
    assert.equal(g2.config.depth, 530)
  })

  it('declara los ajustes de plantilla en specAdjustments', () => {
    const g2 = generateBaseRegrueso({ ...BASE, thickness: 18, backThickness: 3, numDoors: 6 })
    assert.ok(g2.config.specAdjustments.some(a => a.field === 'thickness'))
    assert.ok(g2.config.specAdjustments.some(a => a.field === 'backThickness'))
    assert.ok(g2.config.specAdjustments.some(a => a.field === 'numDoors'))
  })

  it('con un ancho mínimo avisa hoja angosta en vez de devolver NaN', () => {
    const g2 = generateBaseRegrueso({ ...BASE, width: 120, height: 220, numDoors: 4 })
    assert.ok(Number.isFinite(g2.config.width))
    assert.ok(g2.pieces.every(p => Number.isFinite(p.width) && p.width > 0))
    assert.ok(g2.config.specAdjustments.some(a => /angosta/i.test(a.message)))
  })
})

describe('base_regrueso · motor y pipeline', () => {
  const d = generateProject(BASE)

  it('genera el proyecto con el pipeline completo', () => {
    assert.equal(d.success, true)
    assert.equal(d.type, 'base_regrueso')
    assert.equal(d.pieces.length, 19)
    assert.equal(d.cutList.length, 19)
    assert.equal(d.configuration.thickness, 15)
    assert.equal(d.configuration.backThickness, 6)
    assert.equal(d.configuration.baseboardHeight, 50)
    assert.equal(d.configuration.numDoors, 4)
    assert.equal(d.configuration.materialId, 'mdf_15')
  })

  it('cutList: canto frontal en el eje correcto (no cambia el alto del lateral)', () => {
    const row = (name) => {
      const found = d.cutList.filter(p => p.name === name)
      assert.equal(found.length, 1, `se esperaba 1 fila "${name}" y hay ${found.length}`)
      return found[0]
    }
    const fullSide = row('Lateral Derecho')
    assert.equal(fullSide.cutWidth, 523.5)
    assert.equal(fullSide.cutHeight, 770)
    const shortSide = row('Lateral Izquierdo')
    assert.equal(shortSide.cutWidth, 510)
    assert.equal(shortSide.cutHeight, 705)
    const layer = row('Regrueso Lateral Derecho')
    assert.equal(layer.cutWidth, 509.5)
    assert.equal(layer.cutHeight, 705)
    const divider = row('Lateral Central')
    assert.equal(divider.cutWidth, 503.5)
    assert.equal(divider.cutHeight, 690)
    const base = row('Base Inferior')
    assert.equal(base.cutWidth, 1520)
    assert.equal(base.cutHeight, 523.5)
    const frontRail = row('Travesaño Frontal')
    assert.equal(frontRail.cutWidth, 1505)
    assert.equal(frontRail.cutHeight, 49.5)
  })

  it('no hay piezas fuera de chapa', () => {
    for (const group of d.nesting) {
      assert.equal(group.oversizedPieces.length, 0, `piezas fuera de chapa en ${group.thickness}mm`)
    }
  })

  it('BOM: 8 bisagras, 4 mecanizados cava 45, 0 tiradores', () => {
    const hinges = d.hardware.find(h => /Dobradica/i.test(h.type))
    assert.ok(hinges)
    assert.equal(hinges.quantity, 8)
    const cnc = d.hardware.find(h => /CNC/i.test(h.type))
    assert.ok(cnc)
    assert.equal(cnc.quantity, 4)
    assert.ok(!d.hardware.some(h => /Puxador|Tirador|Manija/i.test(h.type)))
  })

  it('auto-split: la plantilla NUNCA se parte en módulos', () => {
    const r = generateProjectAutoSplit({ ...BASE, width: 3000 })
    assert.equal(r.split, false)
    assert.equal(r.count, 1)
    assert.equal(r.modules[0].type, 'base_regrueso')
  })

  it('un espesor 18 directo al motor se ajusta y se declara', () => {
    const d18 = generateProject({ ...BASE, thickness: 18 })
    assert.equal(d18.success, true)
    assert.equal(d18.configuration.thickness, 15)
    assert.ok(d18.specAdjustments.some(a => a.field === 'thickness'))
  })

  it('regresión: una topología estándar sigue generando carcasa', () => {
    const std = generateProject({ moduleType: 'standard', width: 800, height: 2000, depth: 580 })
    assert.equal(std.success, true)
    assert.equal(std.type, 'standard')
    assert.ok(std.pieces.length > 1)
    assert.ok(std.pieces.some(p => p.type === 'lateral'))
    assert.ok(!std.pieces.some(p => p.type === 'bancada' && p.name === 'Tampo 1'))
  })
})

describe('base_regrueso · validador', () => {
  it('aprueba la plantilla: zócalo 50 y vano 1520 son válidos acá', () => {
    const v = validateDesign(generateProject(BASE))
    assert.equal(v.status, 'VALIDADO')
    assert.deepEqual(v.errors, [])
    assert.ok(!v.warnings.some(w => /zócalo.*60|vano.*900/i.test(w)))
  })

  it('rechaza un lado de regrueso inválido', () => {
    const d = generateProject(BASE)
    d.configuration.regrueso_side = 'ARRIBA'
    const v = validateDesign(d)
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /lado/i.test(e)))
  })

  it('rechaza si faltan puertas o el tampo de 2 capas', () => {
    const d = generateProject(BASE)
    d.pieces = d.pieces.filter(p => p.type !== 'standard_door' && p.name !== 'Tampo 2')
    const v = validateDesign(d)
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /puertas/i.test(e)))
    assert.ok(v.errors.some(e => /2 capas/i.test(e)))
  })

  it('rechaza espesor distinto de 15 y avisa fondo distinto de 6', () => {
    const d = generateProject(BASE)
    d.configuration.thickness = 18
    d.configuration.backThickness = 3
    const v = validateDesign(d)
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /15mm/i.test(e)))
    assert.ok(v.warnings.some(w => /fondo de 6mm/i.test(w)))
  })
})

describe('base_regrueso · cotización del cliente', () => {
  it('cotiza el área real del despiece, 8 bisagras y 0 tiradores', () => {
    const { calculateQuote } = bundleClientEngine('PricingEngine.js')
    const design = generateProject(BASE)
    const q = calculateQuote([design])
    // Suma nominal de las 19 piezas ≈ 6.55 m² (incluye tampo 2 capas y regruesos).
    assert.ok(q.totalMaterialM2 > 6.4 && q.totalMaterialM2 < 6.7, `área ${q.totalMaterialM2}`)
    assert.equal(q.hardware.hinges.qty, 8)
    assert.equal(q.hardware.handles.qty, 0)
    assert.equal(q.hardware.drawerSlides.qty, 0)
    assert.equal(q.hardware.shelfPins.qty, 0)
    assert.equal(q.moduleCount, 1)
  })

  it('respeta numDoors variable en la cotización (2 puertas → 4 bisagras)', () => {
    const { calculateQuote } = bundleClientEngine('PricingEngine.js')
    const design = generateProject({ ...BASE, numDoors: 2 })
    const q = calculateQuote([design])
    assert.equal(q.hardware.hinges.qty, 4)
  })

  it('no altera la cotización de un módulo estándar', () => {
    const { calculateQuote } = bundleClientEngine('PricingEngine.js')
    const q = calculateQuote([generateProject({ moduleType: 'standard', width: 800, height: 2000, depth: 580, hasDoors: true, numDoors: 2 })])
    assert.ok(q.totalMaterialM2 > 1)
    assert.ok(q.hardware.total > 0)
  })
})
