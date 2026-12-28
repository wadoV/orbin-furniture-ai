// UX-1 micro-fix 2 — la tarjeta de pieza se mantiene ENTERA dentro del área segura (solo presentación).
import test from 'node:test'
import assert from 'node:assert/strict'
import { pieceCardLift } from './pieceCardPlacement.js'

const base = { cardTop: 261 + 0, cardBottom: 420, rootTop: 78, viewportH: 573 }

test('ventana alta: la tarjeta ya se ve entera → no se mueve', () => {
  assert.equal(pieceCardLift({ ...base, cardTop: 294, cardBottom: 420, viewportH: 573 }), 0)
})
test('ventana baja (400): sube lo justo para dejar 12 px de aire bajo la tarjeta', () => {
  // cardBottom 420 en ventana de 400 → debe quedar en 388
  assert.equal(pieceCardLift({ cardTop: 294, cardBottom: 420, rootTop: 78, viewportH: 400 }), 32)
  assert.equal(420 - 32, 400 - 12)
})
test('ventana muy baja (360): la tarjeta nunca sale del visor por arriba', () => {
  const lift = pieceCardLift({ cardTop: 294, cardBottom: 420, rootTop: 78, viewportH: 120 })
  assert.ok(lift <= 294 - 78, `lift ${lift} no debe superar el espacio disponible sobre la tarjeta`)
  assert.equal(lift, 216)
})
test('justo en el borde del área segura → 0', () => {
  assert.equal(pieceCardLift({ cardTop: 200, cardBottom: 388, rootTop: 78, viewportH: 400 }), 0)
})
test('margen configurable', () => {
  assert.equal(pieceCardLift({ cardTop: 294, cardBottom: 420, rootTop: 78, viewportH: 400, margin: 0 }), 20)
})
test('entradas inválidas (NaN/undefined) → 0, nunca rompe el visor', () => {
  assert.equal(pieceCardLift({ cardTop: NaN, cardBottom: 420, rootTop: 78, viewportH: 400 }), 0)
  assert.equal(pieceCardLift({}), 0)
})
