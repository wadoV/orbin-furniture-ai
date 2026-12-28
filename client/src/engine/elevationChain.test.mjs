/**
 * CANDADO — Fase 1 · R1 · F-01: la cadena de cotas de altura del plano ejecutivo suma el ALTO REAL
 * y cada tramo sale de bordes reales del dibujo. Antes: 200/200/207/59 = 666 ≠ 720.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pieceRectsMM, chainSegments } from './elevationModel.js'

const require = createRequire(import.meta.url)
const { generateProject } = require('../../../server/src/engine/closetEngine.js')

const GOLDEN = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, hasCountertop: true,
  baseboard: true, baseboardHeight: 100 }

const sum = (segs) => Math.round(segs.reduce((a, s) => a + s.d, 0) * 10) / 10

test('F-01 · dorado: la cadena suma 720 y empieza en el piso', () => {
  const d = generateProject(GOLDEN)
  const segs = chainSegments(pieceRectsMM(d), 720)
  assert.equal(sum(segs), 720)
  assert.equal(segs[0].from, 0)
  assert.equal(segs[segs.length - 1].to, 720)
  // continuidad: cada tramo arranca donde termina el anterior (nada descartado)
  for (let i = 1; i < segs.length; i++) assert.equal(segs[i].from, segs[i - 1].to)
})

test('F-01 · dorado: los niveles de la cadena son bordes reales de lo dibujado', () => {
  const d = generateProject(GOLDEN)
  const rects = pieceRectsMM(d)
  const edges = new Set()
  for (const r of rects) { edges.add(Math.round(r.y0 * 10) / 10); edges.add(Math.round((r.y0 + r.dy) * 10) / 10) }
  edges.add(0); edges.add(720)
  for (const s of chainSegments(rects, 720)) {
    assert.ok(edges.has(s.from), `nivel ${s.from} no es un borde dibujado`)
    assert.ok(edges.has(s.to), `nivel ${s.to} no es un borde dibujado`)
  }
  // frente de gaveta 1 arranca en 122,5 (borde inferior del frente): debe ser un nivel de la cadena
  assert.ok(chainSegments(rects, 720).some(s => s.from === 122.5 || s.to === 122.5))
})

test('F-01 · no descarta tramos cortos y no deja de sumar con puertas ni repisas', () => {
  const variantes = [
    { ...GOLDEN, numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 2 },
    { ...GOLDEN, numDrawers: 2, hasDoors: true, numDoors: 2, numShelves: 1 },
    { ...GOLDEN, moduleType: 'standard', height: 2200, numDrawers: 3, numShelves: 3, hasDoors: true, numDoors: 2 },
    { ...GOLDEN, baseboard: false, numDrawers: 4, drawerHeight: 120 },
  ]
  for (const v of variantes) {
    const d = generateProject(v)
    assert.ok(d.success, 'el motor debe generar la variante')
    const H = d.configuration.height
    const segs = chainSegments(pieceRectsMM(d), H)
    assert.equal(sum(segs), H, `variante ${JSON.stringify({ t: v.moduleType, H, dr: v.numDrawers })}: ${segs.map(s => s.d)}`)
  }
})

test('F-01 · caso sintético: tramos < 55 mm ya no se pierden', () => {
  const rects = [
    { type: 'baseboard', y0: 0, dy: 50 },
    { type: 'drawer_front', y0: 60, dy: 40 },
    { type: 'drawer_front', y0: 110, dy: 40 },
  ]
  const segs = chainSegments(rects, 400)
  assert.equal(sum(segs), 400)
  assert.ok(segs.some(s => s.d < 55), 'debe conservar tramos cortos (antes se descartaban)')
})
