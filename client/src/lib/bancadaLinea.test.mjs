// Ronda 2A · T1 (A3) — la bancada no se cobra por defecto y, activada, es una línea propia («Bancada (externa)»).
// Dorado (Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas): con bancada $180,71 · sin bancada $144,74.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculateQuote } from '../engine/PricingEngine.js'
import { computeDesignTotals, breakdownAddsUp } from './designTotals.js'
import { DEFAULTS as FORM_DEFAULTS } from './formState.js'

const dorado = (hasCountertop) => ({
  id: 'D1',
  configuration: { moduleType: 'base', materialId: 'mdf_18', width: 800, height: 720, depth: 580, thickness: 18, numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop },
  pieces: [],
})

test('el formulario nace con la bancada desactivada', () => {
  assert.equal(FORM_DEFAULTS.hasCountertop, false)
})

test('dorado CON bancada: $180,71 y la bancada es línea propia fuera de herrajes', () => {
  const q = calculateQuote([dorado(true)])
  assert.equal(q.finalPrice, 180.71)
  assert.equal(q.countertop.label, 'Bancada (externa)')
  assert.equal(q.countertop.m2, 0.46)
  assert.equal(q.countertop.cost, 20.88)
  assert.equal(q.hardware.total, 6.8)               // la bancada ya no se mezcla con los herrajes
  assert.equal(q.hardware.countertop, undefined)
  assert.ok(breakdownAddsUp(computeDesignTotals([dorado(true)]).quote))
})

test('dorado SIN bancada: $144,74, sin línea de bancada', () => {
  const q = calculateQuote([dorado(false)])
  assert.equal(q.finalPrice, 144.74)
  assert.equal(q.countertop.cost, 0)
  assert.equal(q.countertop.m2, 0)
  assert.ok(breakdownAddsUp(computeDesignTotals([dorado(false)]).quote))
})

test('la bancada no entra en el material', () => {
  const on = calculateQuote([dorado(true)]), off = calculateQuote([dorado(false)])
  assert.equal(on.materialTotal, off.materialTotal)
})
