// Mide un diseño con la RUTA REAL /api/design/generate (handler final, sin requireAuth) + calculateQuote del cliente.
// Uso: node medir.cjs  (imprime piezas, precio y desglose de los dos dorados)
const path = require('path')
const ROOT = path.resolve(__dirname, '../..')
process.chdir(path.join(ROOT, 'server'))
const router = require(path.join(ROOT, 'server/src/routes/design.js'))
const layer = router.stack.find(l => l.route && l.route.path === '/generate' && l.route.methods.post)
const handler = layer.route.stack[layer.route.stack.length - 1].handle
async function gen(params) {
  let out
  const res = { status(c){ this.code = c; return this }, json(b){ out = { code: this.code || 200, body: b } } }
  await handler({ body: { params }, headers: {}, user: {} }, res)
  return out.body
}
async function quote(design) {
  const { calculateQuote } = await import(path.join(ROOT, 'client/src/engine/PricingEngine.js'))
  return calculateQuote([{ ...design, id: design.id || 'MOD-1' }])
}
module.exports = { gen, quote }
if (require.main === module) (async () => {
  const base = { moduleType:'base', width:800, height:720, depth:580, thickness:18, backThickness:6, numShelves:0, numDrawers:3, drawerHeight:180, hasDoors:false, numDoors:0, baseboard:true, baseboardHeight:100 }
  const origLog = console.warn; console.warn = () => {}
  for (const [k, extra] of [['SIN clave hasCountertop (nace por defecto)', {}], ['hasCountertop:true', {hasCountertop:true}], ['hasCountertop:false', {hasCountertop:false}]]) {
    const r = await gen({ ...base, ...extra })
    const d = r.design
    const q = await quote(d)
    console.log(k, '| piezas', d.pieces.length, '| cutList', d.cutList.length, '| final', q.finalPrice, '| herrajes', JSON.stringify(q.hardware))
  }
  process.exit(0)
})()
