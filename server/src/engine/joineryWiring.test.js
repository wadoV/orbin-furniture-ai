/**
 * Orbin AI — Etapa 0.F: uniones OPT-IN conectadas a generateProject.
 * Spec: docs/ETAPA0_PIECE_FRAME_V1.md · joineryExtensions.attachJoineryToDespiece
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const CFG = { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, hasDoors: true, numDoors: 2 }
const dims = p => [p.id, p.width, p.height, p.thickness, p.x, p.y, p.z, p.quantity].join('|')

describe('Etapa 0.F · uniones opt-in', () => {
  it('sin joineryType: ni `joinery` en la salida ni en ninguna pieza', () => {
    const d = generateProject(CFG)
    assert.equal('joinery' in JSON.parse(JSON.stringify(d)), false)
    assert.equal(d.pieces.some(p => 'joinery' in p), false)
  })

  it("joineryType 'none' equivale a no pedirlo", () => {
    const d = generateProject({ ...CFG, joineryType: 'none' })
    assert.equal(d.joinery, undefined)
    assert.equal(d.pieces.some(p => 'joinery' in p), false)
  })

  it('dovetail: anota las cajas de gaveta y NO toca medidas ni posiciones', () => {
    const base = generateProject(CFG)
    const d = generateProject({ ...CFG, joineryType: 'dovetail' })
    assert.equal(d.joinery.type, 'dovetail')
    const annotated = d.pieces.filter(p => p.joinery)
    assert.ok(annotated.length > 0)
    assert.ok(annotated.every(p => p.type === 'drawer_box'), 'sólo cajas de gaveta')
    assert.deepEqual(d.pieces.map(dims), base.pieces.map(dims))
    assert.equal(d.joinery.specs.length, annotated.length)
  })

  it('tipo desconocido: aviso JOINERY_TYPE_UNKNOWN con params para i18n', () => {
    const d = generateProject({ ...CFG, joineryType: 'mortaja-rara' })
    const adj = d.specAdjustments.find(a => a.code === 'JOINERY_TYPE_UNKNOWN')
    assert.ok(adj, 'falta el aviso')
    assert.equal(adj.params.requested, 'mortaja-rara')
    assert.ok(adj.message, 'message (fallback) intacto')
  })
})
