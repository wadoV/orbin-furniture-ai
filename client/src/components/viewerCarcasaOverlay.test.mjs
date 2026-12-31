// T6 (taller 2026-12-31): el visor 3D dibuja la CARCASA con la profundidad del lateral del motor (D − puerta overlay),
// no con D. Si no, la puerta —que cubre el canto del lateral— queda incrustada en él y «llega a los laterales».
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const src = readFileSync(fileURLToPath(new URL('./Viewer3D.jsx', import.meta.url)), 'utf8')

test('la profundidad de carcasa Dc se lee de la pieza lateral del motor', () => {
  assert.match(src, /const _latEng = Array\.isArray\(design\?\.pieces\) \? design\.pieces\.find\(q => q\.type === 'lateral'\)/)
  assert.match(src, /const Dc = /)
})
test('laterales, base, techo y vano interior usan Dc (no D)', () => {
  assert.match(src, /makeMesh\(T, H, Dc, bodyColor, 'Lateral Izquierdo'/)
  assert.match(src, /makeMesh\(T, H, Dc, bodyColor, 'Lateral Derecho'/)
  assert.match(src, /makeMesh\(iW, T, Dc, bodyColor, 'Base'/)
  assert.match(src, /makeMesh\(iW, T, Dc, bodyColor, 'Techo'/)
  assert.match(src, /const iD = Dc - BT/)
})
test('regresión: ya no hay laterales dibujados a profundidad D completa', () => {
  assert.doesNotMatch(src, /makeMesh\(T, H, D, bodyColor, 'Lateral (Izquierdo|Derecho)'/)
})
test('la puerta del motor sigue en D − T/2 (cara frontal = D)', () => {
  assert.match(src, /dm\.position\.set\(toVx\(dp\.x\), yBase \+ dp\.y \* SCALE, D - T \/ 2\)/)
})
