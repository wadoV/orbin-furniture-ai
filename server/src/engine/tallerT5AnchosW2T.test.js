'use strict'
// T5 (taller 2026-12-31): las piezas que cierran entre laterales (base/tampo inferior, techo, travessas, zócalos)
// miden W − 2·T con el espesor REAL del diseño: T=18 → 1164 · T=15 → 1170 en un módulo de 1200.
// Auditoría 2026-12-31: el motor ya cumplía; este test lo CIERRA (candado) para 15 y 18 y para todos los tipos.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const SPAN = /^(Base Inferior|Techo|Piso|Travesaño Frontal|Travesaño Trasero|Travesaño Superior|Zócalo Frontal|Zócalo Trasero)\b/
const TYPES = {
  base_puertas: { moduleType: 'base', height: 850, depth: 550, hasCountertop: true, baseboard: true, hasDoors: true, numDoors: 2, numShelves: 1 },
  base_gavetas: { moduleType: 'base', height: 850, depth: 550, hasCountertop: true, baseboard: true, numDrawers: 2, numShelves: 0, topTieRails: true },
  standard: { moduleType: 'standard', height: 2100, depth: 580, baseboard: true, hasDoors: true, numDoors: 2, numShelves: 2 },
  aereo: { moduleType: 'aereo', height: 700, depth: 320, baseboard: false, hasDoors: true, numDoors: 2, numShelves: 2 },
}

describe('T5 — anchos W − 2T con el espesor real (15 y 18)', () => {
  for (const W of [600, 800, 1200]) for (const T of [15, 18]) for (const [name, c] of Object.entries(TYPES)) {
    it(`${name} W${W} T${T}: piezas de cierre = ${W - 2 * T}`, () => {
      const r = generateProject({ width: W, thickness: T, backThickness: 6, numDrawers: 0, ...c })
      assert.equal(r.success, true)
      assert.equal(r.configuration.thickness, T)
      const span = r.pieces.filter(p => SPAN.test(p.name))
      assert.ok(span.length >= 2, 'debe haber piezas de cierre')
      for (const p of span) assert.equal(p.width, W - 2 * T, `${p.name}: ${p.width} ≠ ${W - 2 * T}`)
    })
  }
  it('módulo de 1200: 1164 con T18 y 1170 con T15 (los números de la revisión de taller)', () => {
    const w = T => generateProject({ moduleType: 'base', width: 1200, height: 850, depth: 550, thickness: T, backThickness: 6, hasCountertop: true, baseboard: true, hasDoors: true, numDoors: 2, numShelves: 1 })
      .pieces.find(p => p.name === 'Base Inferior').width
    assert.equal(w(18), 1164)
    assert.equal(w(15), 1170)
  })
  it('el espesor real manda: base_regrueso (plantilla de 15) mide 1170 aunque se pida 18', () => {
    const r = generateProject({ moduleType: 'base_regrueso', width: 1200, height: 850, depth: 550, thickness: 18 })
    assert.equal(r.configuration.thickness, 15)
    assert.equal(r.pieces.find(p => p.name === 'Base Inferior').width, 1200 - 2 * r.configuration.thickness)
  })
  it('la repisa regulable y los travesaños entre frentes llevan SU holgura declarada (no son piezas de cierre)', () => {
    const r = generateProject({ ...TYPES.base_gavetas, width: 1200, thickness: 15, backThickness: 6, numShelves: 1, numDrawers: 2, drawerFrontStyle: 'cava45' })
    for (const p of r.pieces.filter(q => /^Repisa Separadora/.test(q.name))) assert.equal(p.width, 1200 - 2 * 15 - 2)   // −1 mm por lado (molde)
    for (const p of r.pieces.filter(q => /^Travesaño Gavetas/.test(q.name))) assert.equal(p.width, 1200 - 2 * 15 - 4) // entre frentes: −2·DRAWER_FRONT_GAP
  })
})
