// Tarea 6 · B (2026-12-27): el chat no muestra un total propio. Los montos en la prosa de la IA son
// inventados (el servidor no tiene tabla de precios) y contradecían el total único del encabezado.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { stripInventedPrices } = require('./replyReconciler')

describe('Tarea 6 · B — sin precios inventados en el chat', () => {
  it('quita la oración con el monto (caso de Céu: R$ 3.190,00) y remite al total del encabezado', () => {
    const out = stripInventedPrices('Diseñé tu balcão de 4 módulos. O valor estimado é R$ 3.190,00. ¿Confirmás?', 'PT')
    assert.ok(!/3\.190/.test(out))
    assert.ok(out.includes('¿Confirmás?'))
    assert.ok(/cabeçalho/.test(out))
  })
  it('no toca medidas ni espesores (mm no es dinero)', () => {
    const t = 'Balcão de 800×720×580 mm em MDF 18 mm com 3 gavetas de 180 mm.'
    assert.equal(stripInventedPrices(t, 'ES'), t)
  })
  it('es idempotente', () => {
    const once = stripInventedPrices('Total: USD 711. Listo.', 'ES')
    assert.equal(stripInventedPrices(once, 'ES'), once)
  })
})
