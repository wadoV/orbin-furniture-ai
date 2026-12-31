'use strict'
// T3 (taller 2026-12-31): un mueble de gavetas NO lleva repisas en el medio; van travessas frontales de 50 mm
// entre los frentes, reguladas hacia atrás del frente (20 mm; nunca dentro de la caja).
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { STRUCTURAL_LIMITS } = require('./constants')

const base = (o = {}) => ({ moduleType: 'base', width: 600, height: 720, depth: 580, thickness: 18, backThickness: 6, baseboard: true, baseboardHeight: 100, hasCountertop: true, hasDoors: false, numDoors: 0, ...o })
const rails = d => d.pieces.filter(p => /^Travesaño Gavetas/.test(p.name))
const fronts = d => d.pieces.filter(p => /^Frente Gaveta/.test(p.name)).sort((a, b) => a.y - b.y)
const shelves = d => d.pieces.filter(p => /^(Estante|Repisa)/.test(p.name))

describe('T3 — mueble de gavetas: travessas en lugar de repisas intermedias', () => {
  for (const [n, nd, ns] of [[3, 3, 2], [2, 2, 2], [3, 3, 1], [4, 4, 3]]) {
    it(`base ${nd} gavetas + ${ns} repisa(s) pedidas → sin repisas, travessas de 50 mm entre frentes`, () => {
      const d = generateProject(base({ numDrawers: nd, numShelves: ns }))
      assert.equal(shelves(d).length, 0, 'no debe haber repisas intermedias')
      const r = rails(d), f = fronts(d)
      assert.equal(r.length, Math.min(ns, nd - 1))
      r.forEach((t, i) => {
        assert.equal(t.height, 50, 'alto 50 mm')
        const gapMid = ((f[i].y + f[i].height / 2) + (f[i + 1].y - f[i + 1].height / 2)) / 2
        assert.ok(Math.abs(t.y - gapMid) <= 1, `cae donde cae el límite entre frentes (${t.y} vs ${gapMid})`)
        const frontFace = f[i].z + f[i].thickness / 2
        const setback = frontFace - (t.z + t.thickness / 2)
        assert.ok(setback >= STRUCTURAL_LIMITS.DRAWER_RAIL_SETBACK - 1 - 0.5 && setback <= STRUCTURAL_LIMITS.DRAWER_RAIL_SETBACK + 0.5, `retraso ≈20 mm (${setback})`)
      })
      assert.ok((d.specAdjustments || []).some(a => a.code === 'SHELF_REPLACED_BY_DRAWER_RAIL'))
    })
  }
  it('la travessa no invade ninguna caja de gaveta (z)', () => {
    for (const style of [undefined, 'cava45']) {
      const d = generateProject(base({ numDrawers: 3, numShelves: 2, drawerFrontStyle: style }))
      const boxes = d.pieces.filter(p => /^Lateral Caj/.test(p.name))
      for (const t of rails(d)) for (const b of boxes) {
        const zFront = b.z + b.width / 2
        assert.ok(zFront <= t.z - t.thickness / 2 + 0.5, `${t.name} entra en ${b.name}`)
      }
    }
  })
  it('cava45 mantiene sus travessas, ahora retrasadas', () => {
    const d = generateProject(base({ numDrawers: 3, numShelves: 2, drawerFrontStyle: 'cava45' }))
    assert.equal(rails(d).length, 2)
    const f = fronts(d)[0]
    assert.ok(f.z + f.thickness / 2 - (rails(d)[0].z + rails(d)[0].thickness / 2) >= 18, 'retrasada respecto del frente')
  })
  it('sin repisas pedidas no aparecen travessas extra (no cava45)', () => {
    const d = generateProject(base({ numDrawers: 3, numShelves: 0 }))
    assert.equal(rails(d).length, 0)
  })
  it('1 gaveta: no hay límite entre frentes → sin travessas', () => {
    assert.equal(rails(generateProject(base({ numDrawers: 1, numShelves: 2 }))).length, 0)
  })
})
