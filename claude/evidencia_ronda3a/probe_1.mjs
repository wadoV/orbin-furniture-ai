import { createRequire } from 'node:module'
import { calculateQuote } from '../engine/PricingEngine.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const D = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const m = { ...generateProject({ ...D, hasCountertop: true }), id: 'M1' }
console.log(Object.keys(m))
console.log(JSON.stringify(m.configuration))
console.log(m.pieces.length, JSON.stringify(m.pieces.slice(0,3)))
const q = calculateQuote([m]); console.log(JSON.stringify(q))
const q2 = calculateQuote([{ ...generateProject({ ...D, hasCountertop: false }), id: 'M1' }]); console.log(q2.finalPrice)
