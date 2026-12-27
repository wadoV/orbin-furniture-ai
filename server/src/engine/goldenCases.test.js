/**
 * Orbin AI — CASOS DORADOS DE PRODUCCIÓN (protocolo de casos sanos, 2026-12-21).
 * Cada fixture de ./golden_cases/*.json es un diseño que Céu verificó como SANO en
 * pantalla: parámetros de entrada + lista de corte esperada + avisos esperados.
 * Si un cambio del motor rompe uno, se corrige el MOTOR (o se justifica por escrito y
 * se regenera la fixture con scripts/export-golden-case.js --force). Ver QA_CASOS.md.
 */
'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { generateProject } = require('./closetEngine')
const { validateDesign } = require('./validator')

const DIR = path.join(__dirname, 'golden_cases')
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.json')).sort()
const key = (p) => `${p.name}|${p.width}|${p.height}|${p.thickness}|${p.quantity}`
const adj = (a) => `${a.code}|${a.severity}`
const boxes = (d) => d.pieces.filter(p => /^Lateral Cajón \d+$/.test(p.name)).map(p => p.height)

describe('casos dorados — la carpeta no está vacía', () => {
  it('hay al menos los 2 primeros casos sanos', () => {
    assert.ok(files.length >= 2, 'golden_cases/ debe tener las fixtures de Céu')
  })
})

for (const f of files) {
  const fx = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
  describe(`caso dorado: ${fx.galleryName}`, () => {
    const d = generateProject(fx.input)

    it('convención de nombre «QA CÉU <descripción> <DD/MM/AAAA>»', () => {
      assert.match(fx.galleryName, /^QA CÉU .+ \d{2}\/\d{2}\/\d{4}$/u)
      assert.equal(fx.schema, 'orbin.golden-case/v1')
    })

    it('el motor genera y valida igual que cuando Céu lo verificó', () => {
      assert.equal(d.success, true)
      assert.equal(validateDesign(d).status, fx.expected.status)
      assert.equal(d.pieces.length, fx.expected.pieceCount)
    })

    it('lista de corte idéntica pieza por pieza', () => {
      assert.deepEqual(d.pieces.map(key).sort(), fx.expected.cutList.map(key).sort())
    })

    it('avisos esperados (ni más ni menos, con su severidad)', () => {
      assert.deepEqual((d.specAdjustments || []).map(adj).sort(), fx.expected.adjustments.map(adj).sort())
    })

    it('números verificados en pantalla (independientes de la salida del motor)', () => {
      const v = fx.verified
      if (v.boxHeights) assert.deepEqual(boxes(d), v.boxHeights)
      const have = (d.specAdjustments || []).map(adj)
      for (const a of v.requiredAdjustments || []) assert.ok(have.includes(adj(a)), `falta el aviso ${adj(a)}`)
      for (const c of v.forbiddenCodes || []) assert.ok(!(d.specAdjustments || []).some(a => a.code === c), `no debe emitir ${c}`)
      if (v.frontSize) {
        const fr = d.pieces.filter(p => p.type === 'drawer_front')
        assert.ok(fr.length > 0)
        for (const p of fr) assert.deepEqual([p.width, p.height], v.frontSize)
      }
      if (v.internalWidth) assert.equal(fx.input.width - 2 * fx.input.thickness, v.internalWidth)
      if (v.boxBottom) {
        const b = d.pieces.filter(p => /^Fondo Cajón \d+$/.test(p.name))
        assert.ok(b.length > 0)
        for (const p of b) assert.deepEqual([p.width, p.height, p.thickness], [v.boxBottom.width, v.boxBottom.height, v.boxBottom.thickness])
      }
      if (v.carcassBack) {
        const b = d.pieces.filter(p => p.name === 'Fondo')
        assert.equal(b.length, 1)
        assert.deepEqual([b[0].width, b[0].height, b[0].thickness], [v.carcassBack.width, v.carcassBack.height, v.carcassBack.thickness])
      }
    })
  })
}
