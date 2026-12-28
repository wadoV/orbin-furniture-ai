const path=require('path'),fs=require('fs')
const ROOT=path.resolve(__dirname,'../../..')
const esbuild=require(path.join(ROOT,'client/node_modules/esbuild'))
const store={};globalThis.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}
const out=esbuild.buildSync({stdin:{resolveDir:path.join(ROOT,'client/src'),loader:'js',contents:`
export {computeDesignTotals} from './lib/designTotals.js'
export {DEFAULTS} from './lib/formState.js'
export {extractPieces,exportDesign} from './engine/exportAdapters.js'
export {generateFactoryCutlist} from './engine/CutlistGenerator.js'
`},bundle:true,write:false,format:'cjs',platform:'node',logLevel:'silent',nodePaths:[path.join(ROOT,'client/node_modules')],define:{'import.meta.env':'{}'}})
const m={exports:{}};new Function('module','exports','require',out.outputFiles[0].text)(m,m.exports,require)
const C=m.exports
const {call}=require('./gen_golden.cjs')
;(async()=>{
  const res={}
  // 1) STANDARD con los DEFAULTS del formulario (el toggle de encimera está oculto para standard, pero el valor viaja)
  const stdParams={...C.DEFAULTS, moduleType:'standard', width:800,height:720,depth:580,numShelves:0,numDrawers:3,drawerHeight:180,hasDoors:false,numDoors:0}
  const r1=await call(stdParams)
  const noCt=await call({...stdParams,hasCountertop:false})
  const sd=r1.body.design, sdn=noCt.body.design
  const tot=(d)=>C.computeDesignTotals([{...d,id:'M1'}])
  const t1=tot(sd),t0=tot(sdn)
  console.log('STANDARD hasCountertop(form default)=',stdParams.hasCountertop,'-> cfg.hasCountertop=',sd.configuration.hasCountertop)
  console.log(' piezas con/sin flag:',sd.pieces.length,sdn.pieces.length,' nombres iguales:',JSON.stringify(sd.pieces.map(p=>p.name))===JSON.stringify(sdn.pieces.map(p=>p.name)))
  console.log(' hardware con flag:',JSON.stringify(sd.hardware.map(h=>h.type)))
  console.log(' hardware sin flag:',JSON.stringify(sdn.hardware.map(h=>h.type)))
  console.log(' TOTAL con flag:',t1.total,' sin flag:',t0.total,' diferencia:',(t1.total-t0.total).toFixed(2))
  console.log(' countertop en quote:',JSON.stringify({ct:t1.quote.hardware&&t1.quote.hardware.countertop, hw:t1.quote.hardware}))
  const hasCtPiece=sd.pieces.some(p=>/encimera|tampo|countertop|bancada/i.test(p.name+' '+p.type))
  console.log(' ¿pieza de encimera/tampo en despiece?',hasCtPiece)
  fs.writeFileSync(path.join(__dirname,'standard.response.json'),JSON.stringify(r1.body,null,1))
  fs.writeFileSync(path.join(__dirname,'standard_sin_encimera.response.json'),JSON.stringify(noCt.body,null,1))
  // 2) BASE dorado: precio con/sin flag
  const g=require('./golden.response.json').design
  const gs=require('./golden_sin_tampo.response.json').design
  console.log('BASE golden total con tampo:',tot(g).total,' sin tampo:',tot(gs).total, ' piezas',g.pieces.length,gs.pieces.length)
  console.log(' golden hardware:',JSON.stringify(g.hardware.map(h=>h.type+':'+h.quantity)))
  // 3) caso 2 cajones 2 puertas
  const gc=JSON.parse(fs.readFileSync(path.join(ROOT,'server/src/engine/golden_cases/qa-ceu-2-cajones-2-puertas-travessa-2026-12-21.json'),'utf8'))
  const r3=await call(gc.input)
  console.log('CASO 2c2p', r3.code, r3.body.success, r3.body.design&&r3.body.design.pieces.map(p=>p.name+' '+p.width+'x'+p.height+' q'+(p.quantity||1)).join(' | '))
  fs.writeFileSync(path.join(__dirname,'c2d2.response.json'),JSON.stringify(r3.body,null,1))
})()
