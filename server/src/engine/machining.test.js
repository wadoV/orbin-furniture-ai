/**
 * Orbin AI — Etapa 0.E: mecanizado v1 con coordenadas locales de pieza.
 * Spec: docs/ETAPA0_PIECE_FRAME_V1.md §1.4
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const CFG = { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, drawerFrontStyle: 'cava_cnc' }

describe('Etapa 0.E · machiningOps v1', () => {
  for (const [w, d] of [[140, 35], [80, 20], [250, 50], [400, 100]]) {
    it(`rebajo ${w}×${d}: dentro de la cara, centrado y abierto al canto superior`, () => {
      const r = generateProject({ ...CFG, cavaCncWidth: w, cavaCncDepth: d })
      const fronts = r.pieces.filter(p => p.type === 'drawer_front')
      assert.ok(fronts.length > 0)
      for (const f of fronts) {
        const [op] = f.machiningOps
        assert.equal(op.type, 'ROUTER_POCKET_HANDLE')          // claves históricas intactas
        assert.equal(op.width, w); assert.equal(op.depth, d)
        assert.equal(op.op, 'pocket'); assert.equal(op.face, 'A')
        const [u, v] = op.origin, [du, dv] = op.size
        assert.ok(u >= 0 && v >= 0 && u + du <= f.width + 0.05 && v + dv <= f.height + 0.05, 'fuera de la cara')
        assert.ok(Math.abs(u - (f.width - u - du)) <= 0.1, 'no centrado')
        assert.ok(Math.abs(v + dv - f.height) <= 0.1, 'no abre al canto superior')
        assert.equal(op.millingDepth, null)                      // NO IMPLEMENTADO, no inventado
      }
    })
  }

  it('sin cava_cnc no hay mecanizado', () => {
    const r = generateProject({ ...CFG, drawerFrontStyle: 'flat' })
    assert.equal(r.pieces.some(p => p.machiningOps), false)
  })
})
