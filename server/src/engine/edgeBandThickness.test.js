/**
 * Orbin AI — ESPESOR DE CINTA PARAMÉTRICO (★ 2026-10-17)
 *
 * Regla de taller: por cada lado canteado el tablero se corta más chico exactamente el
 * espesor de la cinta (la canteadora pega y refila a ras). Antes el motor descontaba un
 * 1.0 fijo; ahora el descuento ES el espesor de cinta elegido (default 0.5).
 *
 * Los tests previos de despiece no fijaban el valor que sale de generateProject, por lo
 * que el cambio de 1.0 → 0.5 pasaba sin red. Este archivo la pone.
 */
const { describe, test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject, generateCutList } = require('./closetEngine')

const BASE = { moduleType: 'standard', width: 600, height: 720, depth: 580, thickness: 18,
               numShelves: 1, numDrawers: 0, hasDoors: false }

const r1 = v => Math.round(v * 10) / 10
// El lateral lleva cinta SOLO en el canto frontal → 1 lado en el eje "width" (profundidad).
// ★ Etapa 0.B (D1): con orientation 'x' el canto frontal recorre el alto y consume PROFUNDIDAD.
const lateral = d => d.cutList.find(r => r.type === 'lateral')
const codes = d => (d.specAdjustments || []).map(a => a.code)

describe('espesor de cinta → despiece (generateProject)', () => {
  test('default: 0.5mm, publicado en configuration', () => {
    const d = generateProject({ ...BASE })
    assert.equal(d.success, true)
    assert.equal(d.configuration.edgeBandThickness, 0.5)
    const l = lateral(d)
    assert.equal(l.cutHeight, l.nominalHeight)                       // sin cinta en este eje
    assert.equal(l.cutWidth, r1(l.nominalWidth - 0.5))
    assert.ok(!codes(d).includes('EDGE_THICKNESS_INVALID'))
  })

  for (const t of [0.45, 1, 2, 3]) {
    test(`cinta ${t}mm: el lateral se corta ${t}mm más chico por lado canteado`, () => {
      const d = generateProject({ ...BASE, edgeBandThickness: t })
      const l = lateral(d)
      assert.equal(d.configuration.edgeBandThickness, t)
      assert.equal(l.cutWidth, r1(l.nominalWidth - t))
    })
  }

  test('cambiar 0.5 → 3 cambia la medida de corte exactamente 2.5mm', () => {
    const a = lateral(generateProject({ ...BASE, edgeBandThickness: 0.5 }))
    const b = lateral(generateProject({ ...BASE, edgeBandThickness: 3 }))
    assert.equal(a.nominalHeight, b.nominalHeight)                 // la medida FINAL no cambia
    assert.equal(r1(a.cutWidth - b.cutWidth), 2.5)
  })

  test('el espesor se aplica solo a los lados canteados (alto intacto en el lateral)', () => {
    const d = generateProject({ ...BASE, edgeBandThickness: 3 })
    const l = lateral(d)
    assert.equal(l.cutHeight, l.nominalHeight)                       // eje sin cinta → sin descuento
    assert.equal(l.cutWidth, r1(l.nominalWidth - 3))             // eje con cinta frontal
  })

  test('acepta coma decimal y strings numéricos ("0,5", "1")', () => {
    assert.equal(generateProject({ ...BASE, edgeBandThickness: '0,5' }).configuration.edgeBandThickness, 0.5)
    assert.equal(generateProject({ ...BASE, edgeBandThickness: '1' }).configuration.edgeBandThickness, 1)
  })

  test('el nesting usa las medidas descontadas (plan de corte coherente con el despiece)', () => {
    const a = generateProject({ ...BASE, edgeBandThickness: 0.5 })
    const b = generateProject({ ...BASE, edgeBandThickness: 3 })
    const cuts = d => d.nesting.flatMap(g => g.placements || g.pieces || []).length
    assert.equal(cuts(a), cuts(b))                                 // mismas piezas, otras medidas
  })
})

describe('precedencia y derivación', () => {
  test("edgeBandingType 'thick' sin espesor numérico → 2.0", () => {
    const d = generateProject({ ...BASE, edgeBandingType: 'thick' })
    assert.equal(d.configuration.edgeBandThickness, 2)
  })
  test('el espesor numérico gana sobre edgeBandingType', () => {
    const d = generateProject({ ...BASE, edgeBandingType: 'thick', edgeBandThickness: 1 })
    assert.equal(d.configuration.edgeBandThickness, 1)
  })
  test('null / vacío → derivado, sin aviso', () => {
    for (const v of [null, '', undefined]) {
      const d = generateProject({ ...BASE, edgeBandThickness: v })
      assert.equal(d.configuration.edgeBandThickness, 0.5)
      assert.ok(!codes(d).includes('EDGE_THICKNESS_INVALID'))
    }
  })
})

describe('valores inválidos: nunca en silencio', () => {
  for (const bad of [0, -1, 0.05, 9, 'abc', NaN, true, {}]) {
    test(`${JSON.stringify(bad) ?? String(bad)} → cae a 0.5 y deja EDGE_THICKNESS_INVALID`, () => {
      const d = generateProject({ ...BASE, edgeBandThickness: bad })
      assert.equal(d.success, true)                                // no rompe el motor
      assert.equal(d.configuration.edgeBandThickness, 0.5)
      const adj = d.specAdjustments.find(a => a.code === 'EDGE_THICKNESS_INVALID')
      assert.ok(adj, 'debe existir el aviso')
      assert.equal(adj.severity, 'warning')
      assert.equal(adj.field, 'edgeBandThickness')
      assert.equal(adj.params.applied, 0.5)
      assert.ok(adj.message.length > 0)                            // fallback legible
    })
  }
})

describe('generateCutList: la cinta por pieza sigue mandando', () => {
  const p = (o = {}) => ({ id: 'P', name: 'x', type: 'panel', width: 600, height: 400,
                           thickness: 18, quantity: 1, grainDirection: 'horizontal', ...o })
  test('pieza SIN cinta: el espesor del módulo no la toca', () => {
    const [r] = generateCutList([p({ edgeBanding: {} })], 3)
    assert.equal(r.cutWidth, 600)
    assert.equal(r.cutHeight, 400)
  })
  test('all:true con cinta 3mm → descuenta 2×3 en ambos ejes', () => {
    const [r] = generateCutList([p({ edgeBanding: { all: true } })], 3)
    assert.equal(r.cutWidth, 594)
    assert.equal(r.cutHeight, 394)
  })
  test('edgeBanding.thickness de la pieza gana sobre el valor del módulo', () => {
    const [r] = generateCutList([p({ edgeBanding: { all: true, thickness: 2 } })], 3)
    assert.equal(r.cutWidth, 596)
    assert.equal(r.cutHeight, 396)
  })
})
