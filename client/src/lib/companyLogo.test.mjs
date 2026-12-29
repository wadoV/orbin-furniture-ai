import test from 'node:test'
import assert from 'node:assert/strict'
import { loadLogo, saveLogo, fitSize, logoKey } from './companyLogo.js'
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) } }
const L = { dataUrl: 'data:image/png;base64,AAAA', w: 10, h: 5 }
test('el logo persiste por cuenta y no se mezcla entre cuentas', () => {
  const s = mem()
  assert.ok(saveLogo('u1', L, s))
  assert.deepEqual(loadLogo('u1', s), L)
  assert.equal(loadLogo('u2', s), null)
  assert.notEqual(logoKey('u1'), logoKey('u2'))
})
test('quitar el logo lo borra; datos corruptos → null', () => {
  const s = mem(); saveLogo('u1', L, s); saveLogo('u1', null, s)
  assert.equal(loadLogo('u1', s), null)
  s.setItem(logoKey('u1'), '{no json'); assert.equal(loadLogo('u1', s), null)
})
test('fitSize reduce conservando proporción y no agranda', () => {
  assert.deepEqual(fitSize(800, 400, 400), { w: 400, h: 200 })
  assert.deepEqual(fitSize(100, 50, 400), { w: 100, h: 50 })
})
