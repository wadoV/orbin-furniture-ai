'use strict'
// T6 (taller 2026-12-31): la puerta externa (overlay) queda a ras de la cara EXTERIOR del lateral, con la holgura B5
// (3 mm por hoja) y sin sobresalir; su cara frontal = profundidad declarada D en todo tipo de módulo.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const CASES = [
  ['base', { moduleType: 'base', height: 850, depth: 550, hasCountertop: true, baseboard: true }],
  ['standard', { moduleType: 'standard', height: 2100, depth: 580, baseboard: true }],
  ['aereo', { moduleType: 'aereo', height: 700, depth: 320, baseboard: false }],
]
for (const [name, c] of CASES) for (const T of [15, 18]) for (const nDoors of [1, 2, 3]) {
  describe(`T6 — ${name} T${T} ${nDoors} puerta(s) externa(s)`, () => {
    const W = 1200
    const r = generateProject({ ...c, width: W, thickness: T, backThickness: 6, numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: nDoors })
    const doors = r.pieces.filter(p => p.type === 'standard_door').sort((a, b) => a.x - b.x)
    const lats = r.pieces.filter(p => p.type === 'lateral')
    it('hay una hoja por puerta', () => assert.equal(doors.length, nDoors))
    it('no sobresale: borde exterior ≥ cara exterior del lateral y ≤ W (hoja contra lateral con luz B5)', () => {
      const left = doors[0].x - doors[0].width / 2, right = doors[nDoors - 1].x + doors[nDoors - 1].width / 2
      assert.ok(left >= 0 - 0.5 && left <= 3 + 0.5, `borde izq ${left}`)
      assert.ok(right <= W + 0.5 && right >= W - 3 - 0.5, `borde der ${right}`)
    })
    it('holgura B5: entre hojas y contra el lateral, 3 mm por hoja', () => {
      const leaf = (W - 3 * nDoors) / nDoors
      for (const d of doors) assert.ok(Math.abs(d.width - leaf) <= 0.5, `hoja ${d.width} ≠ ${leaf}`)
    })
    it('cara frontal de la puerta = D declarada (a ras del frente del mueble)', () => {
      for (const d of doors) assert.ok(Math.abs(d.z + d.thickness / 2 - c.depth) <= 0.5, `cara ${d.z + d.thickness / 2} ≠ ${c.depth}`)
    })
    it('la puerta NO invade el volumen del lateral: lateral termina donde empieza la puerta (D − espesor de puerta)', () => {
      for (const l of lats) assert.ok(Math.abs((l.z + l.width / 2) - (c.depth - doors[0].thickness)) <= 0.5, `lateral llega a ${l.z + l.width / 2}`)
    })
  })
}
