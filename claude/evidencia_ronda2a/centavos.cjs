// Deriva de 2 centavos de la bancada: ¿redondeo o error? Usa el quote real (dorado) con y sin bancada.
const { gen, quote } = require('./medir.cjs')
const D = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const show = (n, q) => console.log(n.padEnd(14), 'material', q.materialTotal, '| herrajes', q.hardware.total, '| bancada', q.countertop.cost, '| mano obra', q.labor, '| subtotal', q.subtotal, '| overhead', q.overhead, '| costBase', q.costBase, '| FINAL', q.finalPrice)
;(async () => {
const a = await quote((await gen({ ...D, hasCountertop: false })).design), b = await quote((await gen({ ...D, hasCountertop: true })).design)
show('sin bancada', a); show('con bancada', b)
const dif = Math.round((b.finalPrice - a.finalPrice) * 100) / 100
const exacto = 20.88 * 1.12 / 0.65
console.log('diferencia de precio final =', dif, '| exacta sin redondeos = 20,88×1,12/0,65 =', exacto.toFixed(4), '(→', (Math.round(exacto * 100) / 100).toFixed(2), ')')
// Sensibilidad: el residuo ±0,01 depende del redondeo de cada final, no de la bancada
const raw = (q) => (q.costBase) / (1 - q.marginRate)
console.log('finales sin redondear:', raw(a).toFixed(5), raw(b).toFixed(5), '→ dif sin redondear final =', (raw(b) - raw(a)).toFixed(5))
})()
