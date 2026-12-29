import { createRequire } from 'node:module'
import { computeDesignTotals } from '../../client/src/lib/designTotals.js'
const { generateProject } = createRequire(import.meta.url)('../../server/src/engine/closetEngine.js')
const P = { moduleType: 'standard', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, hasCountertop: true }
for (const [mat,t] of [['mdf_18',18],['mdf_15',15]]) { const m={...generateProject({...P,materialId:mat,thickness:t}),id:'M1'}; const q=computeDesignTotals([m]).quote; console.log(mat,q.finalPrice,q.materialTotal,q.edgeBanding.cost,q.labor,m.pieces.length) }
