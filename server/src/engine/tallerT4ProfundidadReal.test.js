'use strict'
// T4 (taller 2026-12-31): la profundidad declarada CIERRA con las piezas, en todo tipo de módulo:
// laterales + puerta (overlay) = D. Antes 'standard' y 'aéreo' con puerta eran 'legacy' y sumaban +T.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const SKIP = new Set(['bancada', 'drawer_box', 'drawer_bottom'])
function dz(p) {
  const th = p.thickness, w = p.width, h = p.height
  if (p.orientation === 'x') return w
  if (p.orientation === 'y') return h
  if (p.orientation === 'z') return th
  return null
}
function zSpan(r) {
  let a = Infinity, b = -Infinity
  for (const p of r.pieces) {
    if (typeof p.z !== 'number' || SKIP.has(p.type)) continue
    const d = dz(p); if (d == null) continue
    a = Math.min(a, p.z - d / 2); b = Math.max(b, p.z + d / 2)
  }
  return b - a
}
const B = { width: 800, backThickness: 6, numShelves: 1, numDrawers: 0 }
const CASES = [['base', 850, 550], ['base', 850, 580], ['standard', 2100, 580], ['standard', 1800, 600], ['aereo', 700, 320], ['aereo', 700, 350]]

describe('T4 — profundidad real = profundidad declarada (laterales + puerta/fondo)', () => {
  for (const [mt, h, D] of CASES) for (const doors of [false, true]) for (const T of [15, 18]) {
    it(`${mt} H${h} D${D} T${T} ${doors ? 'con' : 'sin'} puertas`, () => {
      const r = generateProject({ ...B, moduleType: mt, height: h, depth: D, thickness: T, hasDoors: doors, numDoors: doors ? 2 : 0,
        baseboard: mt !== 'aereo', hasCountertop: mt === 'base' })
      assert.equal(r.success, true)
      assert.ok(Math.abs(zSpan(r) - D) <= 0.5, `declarada ${D}, real ${zSpan(r)}`)   // ±0,5: posiciones enteras de makePiece
    })
  }
  it('la cara exterior de la puerta queda en z = D (a ras del frente declarado) en todo tipo', () => {
    for (const [mt, h, D] of CASES) {
      const r = generateProject({ ...B, moduleType: mt, height: h, depth: D, thickness: 18, hasDoors: true, numDoors: 2, baseboard: mt !== 'aereo', hasCountertop: mt === 'base' })
      for (const p of r.pieces.filter(q => q.type === 'standard_door')) assert.ok(Math.abs(p.z + p.thickness / 2 - D) <= 0.5, `${mt}: puerta en ${p.z + p.thickness / 2} ≠ ${D}`)
    }
  })
  it('lateral = D − espesor de puerta cuando hay puertas; = D sin puertas (todo tipo)', () => {
    for (const [mt, h, D] of CASES) {
      const w = generateProject({ ...B, moduleType: mt, height: h, depth: D, thickness: 18, hasDoors: true, numDoors: 2, baseboard: mt !== 'aereo', hasCountertop: mt === 'base' })
      const n = generateProject({ ...B, moduleType: mt, height: h, depth: D, thickness: 18, hasDoors: false, numDoors: 0, baseboard: mt !== 'aereo', hasCountertop: mt === 'base' })
      assert.equal(w.pieces.find(p => p.type === 'lateral').width, D - 18, `${mt} con puertas`)
      assert.equal(n.pieces.find(p => p.type === 'lateral').width, D, `${mt} sin puertas`)
    }
  })
  it('hoja de puerta: ancho = (W − 2·doorGap)/2 con B5 (3 mm por hoja) y alto = vano − DOOR_GAP_H', () => {
    const r = generateProject({ ...B, moduleType: 'base', height: 850, depth: 550, thickness: 18, hasDoors: true, numDoors: 2, baseboard: true, hasCountertop: true })
    for (const p of r.pieces.filter(q => q.type === 'standard_door')) {
      assert.equal(p.width, (800 - 2 * 3) / 2)
      assert.equal(p.height, 728)    // 850 − 100 zócalo − 18 tampo/tira superior − 4 (DOOR_GAP_H) − luz de zócalo
    }
  })
  it('legacy sigue disponible si se declara (guardados antiguos): D es la carcasa y la puerta suma +T', () => {
    const r = generateProject({ ...B, moduleType: 'aereo', height: 700, depth: 320, thickness: 18, hasDoors: true, numDoors: 2, baseboard: false, doorStyle: 'legacy' })
    assert.ok(Math.abs(zSpan(r) - 338) <= 0.5)
  })
})
