// Corrección C1 — listas de piezas por el MISMO camino que el formulario: POST /api/design/generate con { params } = DEFAULTS de formState + lo tocado.
// Uso: node c1_formulario.cjs <raiz-del-repo>   (con la raíz de un árbol pre-D3 da el «antes»)
process.env.NODE_ENV = 'test'; process.env.DEMO_MODE = 'true'
const path = require('path'), { pathToFileURL } = require('url')
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'))
const express = require(path.join(root, 'server/node_modules/express'))
const design = require(path.join(root, 'server/src/routes/design.js'))
;(async () => {
  const { DEFAULTS } = await import(pathToFileURL(path.join(root, 'client/src/lib/formState.js')).href)
  const app = express(); app.use(express.json()); app.use('/api/design', design)
  const srv = await new Promise(r => { const s = app.listen(0, () => r(s)) }); const base = `http://127.0.0.1:${srv.address().port}`
  const casos = {
    'DORADO sin bancada': { numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop: false },
    'DORADO con bancada': { numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop: true },
    'BASE 2 puertas sin bancada': { numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, hasCountertop: false },
  }
  for (const [k, v] of Object.entries(casos)) {
    const r = await fetch(base + '/api/design/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ params: { ...DEFAULTS, moduleType: 'base', width: 800, height: 720, depth: 580, ...v } }) })
    const P = (await r.json()).design.pieces
    console.log(`\n== ${k} · ${P.length} piezas · techo: ${P.filter(p => p.type === 'techo').map(p => p.name + ' ' + p.width + 'x' + p.height).join(', ') || 'ninguno'}`)
    for (const p of P) console.log(`  ${String(p.quantity).padStart(2)} × ${p.name.padEnd(30)} ${p.width} x ${p.height} x ${p.thickness}`)
  }
  srv.close()
})()
