// Ronda 2B · T6b — en el cajetín del plano de montaje ningún campo editable se solapa con otro.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CAJETIN_FIELDS, PLAN_VIEWBOX } from './planGenerator.js'
test('los campos del cajetín no se pisan entre sí (nombre del desenhista vs fecha, etc.) y caben en la hoja', () => {
  const f = Object.entries(CAJETIN_FIELDS)
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) {
    const [na, a] = f[i], [nb, b] = f[j]
    const hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
    assert.ok(!hit, `${na} se solapa con ${nb}`)
  }
  for (const [n, a] of f) assert.ok(a.x + a.w <= PLAN_VIEWBOX.w, n)
})
