/**
 * Orbin AI — Tests F3: JERARQUÍA DE CAPAS DERIVADA (ADITIVO 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Verifica que la proyección modules[] → Proyecto → Capas → Subcapas:
 *   · no muta la entrada (es derivada, no persistida),
 *   · respeta los 3 niveles,
 *   · usa `cutList` como respaldo cuando no hay `pieces`,
 *   · soporta la topología panel.
 */

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { bundleClientEngine } = require('./clientBundle.helper')

const H = bundleClientEngine('layerHierarchy.js')

const MODULES = [
  {
    id: 'MOD-A',
    configuration: { moduleType: 'standard', width: 800, height: 2000, thickness: 18 },
    pieces: [
      { id: 'LAT-A-1', name: 'Lateral Izquierdo', type: 'lateral', width: 580, height: 1982, thickness: 18 },
      { id: 'TAMPO-A-2', name: 'Techo', type: 'techo', width: 764, height: 580, thickness: 18 },
    ],
  },
  {
    id: 'MOD-B',
    configuration: { moduleType: 'panel', width: 600, height: 400, thickness: 15 },
    pieces: [
      { id: 'PANEL-001', name: 'Panel MDF', type: 'panel', width: 600, height: 400, thickness: 15 },
    ],
  },
]

describe('F3 · layerHierarchy — proyección pura', () => {
  it('construye 3 niveles con los conteos correctos', () => {
    const root = H.buildLayerTree(MODULES, { projectLabel: 'Cocina' })
    assert.equal(root.level, H.LAYER_LEVEL.PROJECT)
    assert.equal(root.kind, 'project')
    assert.equal(root.children.length, 2)
    assert.equal(root.meta.moduleCount, 2)
    assert.equal(root.meta.pieceCount, 3)

    const [a, b] = root.children
    assert.equal(a.level, H.LAYER_LEVEL.MODULE)
    assert.equal(a.children.length, 2)
    assert.equal(a.children[0].level, H.LAYER_LEVEL.PIECE)
    assert.equal(a.children[0].label, 'Lateral Izquierdo')
    assert.equal(b.meta.moduleType, 'panel')
    assert.equal(b.children[0].label, 'Panel MDF')
  })

  it('usa cutList como respaldo si el módulo no trae pieces', () => {
    const root = H.buildLayerTree([{
      id: 'M1',
      configuration: { moduleType: 'base', width: 900, height: 900 },
      cutList: [{ id: 'C1', name: 'Lateral', type: 'lateral', nominalWidth: 580, nominalHeight: 882 }],
    }])
    assert.equal(root.meta.pieceCount, 1)
    const piece = root.children[0].children[0]
    assert.equal(piece.meta.width, 580)
    assert.equal(piece.meta.height, 882)
  })

  it('módulos sin piezas no rompen el árbol', () => {
    const root = H.buildLayerTree([{ id: 'EMPTY', configuration: { moduleType: 'standard' } }])
    assert.equal(root.children.length, 1)
    assert.equal(root.children[0].children.length, 0)
    assert.equal(root.meta.pieceCount, 0)
  })

  it('modules[] vacío o inválido → proyecto vacío', () => {
    assert.deepEqual(H.buildLayerTree([]).children, [])
    assert.deepEqual(H.buildLayerTree(null).children, [])
  })

  it('flatten/find/count recorren el árbol completo', () => {
    const root = H.buildLayerTree(MODULES)
    const flat = H.flattenLayerTree(root)
    assert.equal(flat.length, 1 + 2 + 3)
    assert.equal(H.findLayerNode(root, 'TAMPO-A-2').kind, 'piece')
    assert.equal(H.findLayerNode(root, 'MOD-A').kind, 'module')
    assert.equal(H.findLayerNode(root, 'NOPE'), null)
    assert.deepEqual(H.countLayerLevels(root), { project: 1, module: 2, piece: 3 })
  })

  it('es PURA: no muta modules[]', () => {
    const snapshot = JSON.stringify(MODULES)
    H.buildLayerTree(MODULES)
    assert.equal(JSON.stringify(MODULES), snapshot)
  })

  it('ids de pieza faltantes se derivan del módulo', () => {
    const root = H.buildLayerTree([{
      id: 'M9',
      configuration: { moduleType: 'standard' },
      pieces: [{ name: 'Sin ID', type: 'lateral' }],
    }])
    assert.equal(root.children[0].children[0].id, 'M9-P1')
  })
})
