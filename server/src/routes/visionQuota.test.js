/**
 * CANDADO — ronda «Verdad de planes» · T5: /api/vision/analyze-space pasa por el mismo contador y la misma cuota que el
 * resto de la IA. Hoy la ruta está deshabilitada (503, sin proveedor): el gate NO descuenta en ese estado; al activarla
 * (setVisionEnabled(true)) descuenta con el límite del plan igual que chat/design, y el free recibe 403 al superarlo.
 */
const { describe, it, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const { setUsageStore, limitFor } = require('../middleware/planLimits')
const vision = require('./vision')

const layer = vision.stack.find(l => l.route && l.route.path === '/analyze-space')
const handlers = layer.route.stack.map(l => l.handle)

function runGate(user) {
  const gate = handlers[1]   // requireAuth, planLimitGate, handler
  return new Promise((resolve) => {
    const req = { user }
    const res = { setHeader() {}, status(c) { this.code = c; return this }, json(b) { resolve({ status: this.code, body: b }) } }
    gate(req, res, () => resolve({ status: 200, req }))
  })
}

let n, store
beforeEach(() => { n = 0; store = { async increment() { return ++n } }; setUsageStore(store) })
afterEach(() => { setUsageStore(null); vision.setVisionEnabled(false) })

describe('visión · cuota de plan', () => {
  it('la ruta lleva requireAuth → gate de cuota → handler (mismo gate que el resto de la IA)', () => {
    assert.equal(handlers.length, 3)
    assert.equal(handlers[1].name, 'planLimitGate')
  })
  it('deshabilitada (503 en V1.0): no consume cuota', async () => {
    const r = await runGate({ id: 'u1', plan: 'free' })
    assert.equal(r.status, 200); assert.equal(n, 0)
  })
  it('activa: cada análisis descuenta y el free recibe 403 PLAN_LIMIT_REACHED al superar su límite; pro no descuenta', async () => {
    vision.setVisionEnabled(true)
    const LIMIT = limitFor('free')
    for (let i = 1; i <= LIMIT; i++) assert.equal((await runGate({ id: 'u1', plan: 'free' })).status, 200)
    assert.equal(n, LIMIT)
    const over = await runGate({ id: 'u1', plan: 'free' })
    assert.equal(over.status, 403); assert.equal(over.body.code, 'PLAN_LIMIT_REACHED')
    const before = n
    assert.equal((await runGate({ id: 'p1', plan: 'pro' })).status, 200)
    assert.equal(n, before)
  })
})
