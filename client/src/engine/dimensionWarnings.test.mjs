import assert from 'node:assert/strict'
import test from 'node:test'
import { compartmentSpan, getDimensionWarnings, WARNING_CODES } from './dimensionWarnings.js'

test('compartmentSpan — sin divisores el vano es el interior entre laterales', () => {
  assert.equal(compartmentSpan({ width: 1200, thickness: 15, numDividers: 0 }), 1170)
})

test('compartmentSpan — un divisor central parte el interior en dos vanos', () => {
  // 1800 - 2*18 - 1*18 = 1746 → 873 por vano
  assert.equal(compartmentSpan({ width: 1800, thickness: 18, numDividers: 1 }), 873)
})

test('getDimensionWarnings — 1200×2700 avisa vano (1170) y alto (2700)', () => {
  const w = getDimensionWarnings({ width: 1200, height: 2700, thickness: 15, numDividers: 0 })
  assert.deepEqual(w.map(x => x.code), [WARNING_CODES.SPAN, WARNING_CODES.HEIGHT])
  assert.equal(w[0].value, 1170)
  assert.equal(w[1].value, 2700)
})

test('getDimensionWarnings — 800×720 no avisa', () => {
  assert.deepEqual(getDimensionWarnings({ width: 800, height: 720, thickness: 18, numDividers: 0 }), [])
})

test('getDimensionWarnings — ancho con divisor central que deja vanos ≤900 no avisa por vano', () => {
  // 1800 con 1 divisor → 873 por vano: dentro de 900
  assert.deepEqual(getDimensionWarnings({ width: 1800, height: 2200, thickness: 18, numDividers: 1 }), [])
})

test('getDimensionWarnings — el aviso desaparece al corregir el valor', () => {
  const bad = { width: 1200, height: 2700, thickness: 15, numDividers: 0 }
  assert.ok(getDimensionWarnings(bad).length > 0)
  assert.deepEqual(getDimensionWarnings({ ...bad, numDividers: 1, height: 2400 }), [])
})

test('getDimensionWarnings — hasDividers=false ignora divisores ocultos', () => {
  const p = { width: 1800, height: 2200, thickness: 18, numDividers: 1 }
  assert.equal(getDimensionWarnings(p, { hasDividers: false }).length, 1)
})

test('getDimensionWarnings — 900 exacto no avisa (límite inclusivo)', () => {
  // (1836 - 2*18 - 1*18) / 2 = 891 → sin aviso; ancho que da exactamente 900 con 0 divisores
  assert.deepEqual(getDimensionWarnings({ width: 936, height: 2600, thickness: 18, numDividers: 0 }), [])
})
