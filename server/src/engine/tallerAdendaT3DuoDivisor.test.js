'use strict'
// Adenda T3 (2026-12-31): Cozinha Modular Dúo 1200 lleva un DIVISOR VERTICAL central (no una tercera repisa):
// la luz de 1162 mm en MDF 18 se pandea (máx. 900 sin apoyo); el divisor la parte y las repisas quedan a ambos lados con 20 mm de holgura.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { generateProject } = require('./closetEngine')
const { STRUCTURAL_LIMITS } = require('./constants')

const DUO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'claude', 'evidencia_parametros_taller', 'galeria_propuesta', 'duo.json'), 'utf8'))

describe('Adenda T3 — Dúo 1200 con divisor central', () => {
  const d = generateProject(DUO)
  const shelves = d.pieces.filter(p => /^Estante/.test(p.name))
  it('la propuesta pide 1 divisor y 2 repisas por vano (aéreo 1200×700×320)', () => {
    assert.equal(DUO.moduleType, 'aereo'); assert.equal(DUO.width, 1200); assert.equal(DUO.numDividers, 1); assert.equal(DUO.numShelves, 2)
    assert.equal(d.success, true)
  })
  it('hay un divisor central y las repisas se generan POR vano (2 vanos × 2 repisas)', () => {
    assert.equal(d.pieces.filter(p => /^Lateral Central/.test(p.name)).length, 1)
    assert.equal(shelves.length, 4)
  })
  it('luz resultante bajo 900 mm en cada repisa', () => {
    for (const s of shelves) assert.ok(s.width < STRUCTURAL_LIMITS.MAX_SHELF_SPAN, `${s.name}: luz ${s.width}`)
  })
  it('holgura de 20 mm con la puerta: repisa = vano − 20', () => {
    const div = d.pieces.find(p => /^Lateral Central/.test(p.name))
    for (const s of shelves) assert.equal(s.height, div.width - STRUCTURAL_LIMITS.SHELF_DOOR_CLEARANCE)
  })
  it('regresión: sin divisor la luz de 1162 supera el máximo (por eso el divisor)', () => {
    const w = generateProject({ ...DUO, numDividers: 0 }).pieces.find(p => /^Estante/.test(p.name))
    assert.ok(w.width > STRUCTURAL_LIMITS.MAX_SHELF_SPAN)
  })
})
