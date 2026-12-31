'use strict'
// Adenda T2 (2026-12-31): con puertas corredizas la profundidad declarada es la HUELLA REAL TOTAL (hojas y guías incluidas).
// Ropero Correr 1800: declaraba 580 y ocupaba 605.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const SKIP = new Set(['bancada', 'drawer_box', 'drawer_bottom'])
function dz(p) {
  if (p.orientation === 'x') return p.width
  if (p.orientation === 'y') return p.height
  if (p.orientation === 'z') return p.thickness
  return p.type === 'sliding_door' ? p.thickness : null
}
function span(r) {
  let a = Infinity, b = -Infinity
  for (const p of r.pieces) {
    if (typeof p.z !== 'number' || SKIP.has(p.type)) continue
    const d = dz(p); if (d == null) continue
    a = Math.min(a, p.z - d / 2); b = Math.max(b, p.z + d / 2)
  }
  return b - a
}
const ROPERO = { moduleType: 'standard', width: 1800, height: 2200, depth: 580, thickness: 18, backThickness: 6, numShelves: 2, hasDoors: true, doorType: 'sliding', baseboard: true, slidingDoorSheets: 2 }

describe('Adenda T2 — corredizas: declarado = real', () => {
  it('Ropero Correr 1800: 580 declarados = 580 reales (antes 605)', () => {
    const r = generateProject(ROPERO)
    assert.ok(Math.abs(span(r) - 580) <= 0.5, `real ${span(r)}`)
    assert.equal(r.pieces.find(p => p.type === 'lateral').width, 580 - 18 - 25)   // carcasa 537
  })
  for (const mt of ['standard', 'base', 'aereo']) for (const T of [15, 18]) for (const n of [1, 2, 3, 4]) {
    it(`${mt} T${T} ${n} hoja(s): huella total = D`, () => {
      const r = generateProject({ ...ROPERO, moduleType: mt, thickness: T, slidingDoorSheets: n,
        ...(mt === 'base' ? { height: 850, hasCountertop: true } : {}), ...(mt === 'aereo' ? { height: 700, baseboard: false, backThickness: 15 } : {}) })
      assert.equal(r.success, true)
      assert.ok(Math.abs(span(r) - 580) <= 0.5, `real ${span(r)}`)
    })
  }
  it('las hojas quedan por delante de la carcasa y ninguna sobrepasa D', () => {
    const r = generateProject(ROPERO)
    const lat = r.pieces.find(p => p.type === 'lateral'), latFront = lat.z + lat.width / 2
    for (const s of r.pieces.filter(p => p.type === 'sliding_door')) {
      assert.ok(s.z - s.thickness / 2 >= latFront - 0.5, 'hoja detrás del frente de la carcasa')
      assert.ok(s.z + s.thickness / 2 <= 580 + 0.5, 'hoja sobrepasa la profundidad declarada')
    }
  })
  it('legacy explícito conserva la semántica histórica (guardados antiguos): D es la carcasa', () => {
    const r = generateProject({ ...ROPERO, doorStyle: 'legacy' })
    assert.equal(r.pieces.find(p => p.type === 'lateral').width, 580)
  })
  it('puertas batientes no cambian', () => {
    const r = generateProject({ ...ROPERO, doorType: 'hinged', numDoors: 2 })
    assert.equal(r.pieces.find(p => p.type === 'lateral').width, 562)
  })
})
