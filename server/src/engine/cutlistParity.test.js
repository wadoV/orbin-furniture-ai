/**
 * Orbin AI — Paridad de despiece servidor ↔ CSV de taller (cliente).
 * ★ Auditoría Etapa 0 (2026-12-06): D1 se aplicó también a los laterales de cajón y el
 *   CSV del cliente colapsaba `top`→`front`; ningún test comparaba ambos lados. El taller
 *   CSV de respaldo (diseños sin cutList), etiquetas y nesting del cliente usan esta regla;
 *   el plano y el CSV principal usan el cutList del servidor: las medidas deben coincidir.
 */
const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { bundleClientEngine } = require('./clientBundle.helper')

const CASES = [
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, hasDoors: true, numDoors: 2 },
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDividers: 1, numShelves: 3, tamponado: 'both' },
  { moduleType: 'base', width: 800, height: 720, depth: 580, numDrawers: 4, drawerLayout: 'horizontal', hasCountertop: true },
  { moduleType: 'desk', width: 1200, height: 750, depth: 600, numDrawers: 3 },
  { moduleType: 'base_regrueso' },
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, edgeBandThickness: 2 },
]

let EA, CG
before(async () => {
  EA = await bundleClientEngine('exportAdapters.js')
  CG = await bundleClientEngine('CutlistGenerator.js')
})

const key = (a, b) => [Math.max(a, b), Math.min(a, b)].map(v => (Math.round(v * 10) / 10).toFixed(1)).join('x')

describe('Paridad de medidas netas: server cutList ↔ CSV del cliente', () => {
  for (const cfg of CASES) {
    it(`${cfg.moduleType} ${JSON.stringify(cfg).slice(0, 80)}`, async () => {
      const d = generateProject(cfg)
      assert.equal(d.success, true)
      const server = d.cutList.map(r => key(r.cutWidth, r.cutHeight)).sort()
      // Lo que recibe el taller: el CSV (Nombre, Cantidad, Largo, Ancho, …).
      const out = CG.generateFactoryCutlist(EA.extractPieces([d]), { edgeThickness: d.configuration.edgeBandThickness })
      const lines = (await out.blob.text()).replace(/^\uFEFF/, '').trim().split('\n').slice(1)
      const client = []
      for (const line of lines) {
        const cols = line.match(/("[^"]*"|[^,]+)/g)
        for (let i = 0; i < Number(cols[1]); i++) client.push(key(Number(cols[2]), Number(cols[3])))
      }
      // Se comparan las medidas netas DISTINTAS: valida la regla de canto (eje) en ambos
      // lados. Las CANTIDADES no se comparan acá: extractPieces ignora `quantity` (bug
      // previo a la Etapa 0, registrado en docs/ETAPA0 §7 · pendiente).
      assert.deepEqual([...new Set(client)].sort(), [...new Set(server)].sort())
    })
  }

  it('lateral de cajón: el canto superior descuenta ALTO (largo = corredera)', () => {
    const d = generateProject(CASES[0])
    const side = d.cutList.find(r => /Lateral Cajón/.test(r.name))
    assert.equal(side.cutWidth, side.nominalWidth, 'el largo debe igualar la corredera')
    assert.ok(side.cutHeight < side.nominalHeight)
  })
})
