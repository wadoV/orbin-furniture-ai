// Material de auditoría Fase 1 — genera el dorado con la RUTA REAL /api/design/generate
// (se invoca el handler final saltando solo requireAuth/checkPlanLimit).
const path = require('path')
const ROOT = path.resolve(__dirname, '../../..')
process.chdir(path.join(ROOT, 'server'))
const router = require(path.join(ROOT, 'server/src/routes/design.js'))
const layer = router.stack.find(l => l.route && l.route.path === '/generate' && l.route.methods.post)
const handler = layer.route.stack[layer.route.stack.length - 1].handle
async function call(params) {
  let out
  const res = { status(c){ this.code = c; return this }, json(b){ out = { code: this.code || 200, body: b } } }
  await handler({ body: { params }, headers: {}, user: {} }, res)
  return out
}
module.exports = { call }
if (require.main === module) (async () => {
  const fs = require('fs')
  const variants = {
    golden: { moduleType:'base', width:800, height:720, depth:580, thickness:18, backThickness:6, numShelves:0, numDrawers:3, drawerHeight:180, hasDoors:false, numDoors:0, hasCountertop:true, baseboard:true, baseboardHeight:100 },
    golden_sin_tampo: { moduleType:'base', width:800, height:720, depth:580, thickness:18, backThickness:6, numShelves:0, numDrawers:3, drawerHeight:180, hasDoors:false, numDoors:0, hasCountertop:false, baseboard:true, baseboardHeight:100 },
  }
  for (const [k, p] of Object.entries(variants)) {
    const r = await call(p)
    console.log(k, r.code, r.body.success, 'pieces', r.body.design && r.body.design.pieces.length, 'cutList', r.body.design && r.body.design.cutList.length, 'keys', Object.keys(r.body.design||{}).join(','))
    fs.writeFileSync(path.join(__dirname, k + '.response.json'), JSON.stringify(r.body, null, 1))
  }
})()
