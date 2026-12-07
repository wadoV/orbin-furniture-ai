/**
 * Validador — puertas abatibles: coherencia de hojas y altura mínima de 250mm.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { validateDesign } = require('./validator')

const base = (over = {}) => generateProject({
  moduleType: 'base', width: 800, height: 720, depth: 560, thickness: 18,
  hasDoors: true, numDoors: 1, doorType: 'hinged', numDrawers: 0, baseboard: true, mountHeight: null, ...over,
})

describe('puertas abatibles — validador', () => {
  it('RECHAZA puerta abatible de menos de 250mm (tira)', () => {
    const v = validateDesign(base({ width: 600, height: 300, depth: 450, baseboard: true }))
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /250mm/.test(e)))
  })
  it('avisa si faltan hojas generadas frente a numDoors (sin altura libre)', () => {
    const d = base({ numDoors: 1 })
    d.pieces = d.pieces.filter(p => p.type !== 'standard_door')
    const v = validateDesign(d)
    assert.ok(v.warnings.some(w => /generada/.test(w)))
    assert.equal(v.errors.filter(e => /abatible|Puertas abatibles/.test(e)).length, 0)
  })
  it('con gavetas, puerta de menos de 250mm es aviso (decisión de producto pendiente)', () => {
    const v = validateDesign(base({ numDrawers: 1, drawerHeight: 180, height: 500, width: 1000 }))
    assert.equal(v.errors.filter(e => /250/.test(e)).length, 0)
    assert.ok(v.warnings.some(w => /250/.test(w)))
  })
  it('acepta puerta abatible de 720mm de alto sin errores de puertas', () => {
    const v = validateDesign(base({ height: 720 }))
    assert.equal(v.errors.filter(e => /abatible|Puertas abatibles/.test(e)).length, 0)
  })
  it('avisa (no bloquea) por hoja abatible mayor de 900mm', () => {
    const v = validateDesign(base({ width: 1000, height: 720 }))
    assert.equal(v.errors.filter(e => /abatible/.test(e)).length, 0)
    assert.ok(v.warnings.some(w => /ancho/.test(w)))
  })
  it('no aplica a puertas elevables (lift)', () => {
    const v = validateDesign(generateProject({ moduleType: 'aereo', width: 800, height: 600, depth: 350, thickness: 18,
      hasDoors: true, numDoors: 1, doorType: 'lift', numDrawers: 0, baseboard: false, mountHeight: 1450 }))
    assert.equal(v.errors.filter(e => /abatible|Puertas abatibles/.test(e)).length, 0)
  })
})
