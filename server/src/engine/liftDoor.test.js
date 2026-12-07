/**
 * Puertas elevables (pistón neumático) — reglas de carpintería y generación.
 * Ver liftDoorRules.js. Los límites de masa/ancho son [Suponiendo] hasta confirmar ficha del herraje.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { validateDesign } = require('./validator')
const { LIFT_DOOR, leafMassKg, checkLiftLeaf } = require('./liftDoorRules')

const liftAereo = (over = {}) => generateProject({
  moduleType: 'aereo', width: 800, height: 600, depth: 350, thickness: 18,
  hasDoors: true, numDoors: 1, doorType: 'lift', numDrawers: 0,
  baseboard: false, mountHeight: 1450, ...over,
})

describe('liftDoorRules — masa y límites de hoja', () => {
  it('estima masa MDF 18mm: 800×600 ≈ 7.0 kg (incluye herrajes)', () => {
    assert.ok(Math.abs(leafMassKg(800, 600, 18) - 6.98) < 0.05)
  })
  it('rechaza hoja de 900×900×18 (≈ 11 kg > límite de pistón)', () => {
    const r = checkLiftLeaf({ width: 900, height: 900, thickness: 18, name: 'H' })
    assert.ok(r.errors.some(e => /masa/.test(e)))
  })
  it('rechaza hoja más ancha que el máximo por hoja', () => {
    const r = checkLiftLeaf({ width: LIFT_DOOR.MAX_LEAF_WIDTH + 10, height: 300, thickness: 18, name: 'H' })
    assert.ok(r.errors.some(e => /ancho/.test(e)))
  })
  it('rechaza hoja por debajo de la altura mínima', () => {
    const r = checkLiftLeaf({ width: 600, height: 150, thickness: 18, name: 'H' })
    assert.ok(r.errors.some(e => /altura/.test(e)))
  })
})

describe('puerta elevable — generación y validación', () => {
  it('aéreo 800×600 con 1 hoja elevable: VALIDADO y sin bisagras abatibles', () => {
    const d = liftAereo()
    const leaves = d.pieces.filter(p => /Puerta elevable/.test(p.name))
    assert.equal(leaves.length, 1)
    assert.equal(d.pieces.filter(p => p.type === 'standard_door' && !/elevable/.test(p.name)).length, 0)
    const v = validateDesign(d)
    assert.equal(v.status, 'VALIDADO', v.errors.join(' | '))
  })

  it('ancho 1800 se divide en 2 hojas (máx. 900 por hoja)', () => {
    const d = liftAereo({ width: 1800, numDoors: 1 })
    const leaves = d.pieces.filter(p => /Puerta elevable/.test(p.name))
    assert.equal(leaves.length, 2)
    assert.ok(leaves.every(p => p.width <= LIFT_DOOR.MAX_LEAF_WIDTH))
    assert.equal(validateDesign(d).status, 'VALIDADO')
  })

  it('RECHAZA hoja elevable de 800×900 por masa', () => {
    const v = validateDesign(liftAereo({ height: 900 }))
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /masa/.test(e)))
  })

  it('RECHAZA puerta elevable con gavetas en el módulo', () => {
    const v = validateDesign(liftAereo({ numDrawers: 2 }))
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /gavetas/.test(e)))
  })

  it('RECHAZA puerta elevable en módulo base', () => {
    const v = validateDesign(generateProject({
      moduleType: 'base', width: 800, height: 720, depth: 560, thickness: 18,
      hasDoors: true, numDoors: 1, doorType: 'lift', numDrawers: 0, baseboard: true, mountHeight: 1450,
    }))
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /aéreos/.test(e)))
  })

  it('RECHAZA si la altura de montaje no deja holgura sobre la encimera', () => {
    const v = validateDesign(liftAereo({ mountHeight: 1200 }))
    assert.equal(v.status, 'RECHAZADO')
    assert.ok(v.errors.some(e => /montaje/.test(e)))
  })

  it('no altera aéreos abatibles existentes', () => {
    const d = generateProject({ moduleType: 'aereo', width: 800, height: 720, depth: 350, thickness: 18,
      hasDoors: true, numDoors: 2, doorType: 'hinged', numDrawers: 0, baseboard: false, mountHeight: 1450 })
    assert.equal(d.pieces.filter(p => /elevable/.test(p.name)).length, 0)
    assert.equal(d.pieces.filter(p => p.type === 'standard_door').length, 2)
  })
})

describe('puerta elevable — BOM de herrajes y eje de apertura', () => {
  const strutLines = d => d.hardware.filter(h => /gas/i.test(h.type))

  it('BOM: 2 pistones a gas por hoja (1 hoja)', () => {
    const d = liftAereo()
    const leaves = d.pieces.filter(p => /^Puerta elevable/.test(p.name)).length
    const struts = strutLines(d)
    assert.equal(struts.length, 1)
    assert.equal(struts[0].quantity, 2 * leaves)
    assert.match(struts[0].description, /clase <= 8 kg/)
  })

  it('BOM: 2 pistones a gas por hoja (2 hojas → 4)', () => {
    const d = liftAereo({ width: 1800 })
    const leaves = d.pieces.filter(p => /^Puerta elevable/.test(p.name)).length
    assert.equal(leaves, 2)
    assert.equal(strutLines(d)[0].quantity, 4)
  })

  it('BOM: un juego de herraje elevable por hoja', () => {
    const d = liftAereo({ width: 1800 })
    const fit = d.hardware.filter(h => /Herraje Elevable/.test(h.type))
    assert.equal(fit.length, 1)
    assert.equal(fit[0].quantity, 2)
  })

  it('módulo abatible: BOM sin líneas de pistón', () => {
    const d = generateProject({ moduleType: 'aereo', width: 800, height: 720, depth: 350, thickness: 18,
      hasDoors: true, numDoors: 2, doorType: 'hinged', numDrawers: 0, baseboard: false, mountHeight: 1450 })
    assert.equal(strutLines(d).length, 0)
  })

  it('cada hoja elevable declara el eje de apertura en sus notas', () => {
    const leaves = liftAereo({ width: 1800 }).pieces.filter(p => /^Puerta elevable/.test(p.name))
    assert.equal(leaves.length, 2)
    assert.ok(leaves.every(p => /Eje de apertura/.test(p.notes)))
    assert.ok(leaves.every(p => p.notes.startsWith('Pistón neumático (elevable) — par por hoja')))
  })
})
