import { createRequire } from 'node:module'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const D = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const m = generateProject({ ...D, hasCountertop: true })
let n=0; for (const p of m.pieces){ n+=p.quantity; console.log(p.id,p.type,p.orientation,p.width+'x'+p.height,'q'+p.quantity,JSON.stringify(p.edgeBanding), p.materialId||'') }
console.log('qty total',n, m.hardware.map(h=>h.type+':'+h.quantity).join(' '))
