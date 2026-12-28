const fs=require('fs'),path=require('path')
const ROOT=path.resolve(__dirname,'../../..')
const esbuild=require(path.join(ROOT,'client/node_modules/esbuild'))
const store={};globalThis.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}
const out=esbuild.buildSync({stdin:{resolveDir:path.join(ROOT,'client/src'),loader:'js',contents:`export {exportDesign,extractPieces} from './engine/exportAdapters.js'`},bundle:true,write:false,format:'cjs',platform:'node',logLevel:'silent',nodePaths:[path.join(ROOT,'client/node_modules')],define:{'import.meta.env':'{}'}})
const m={exports:{}};new Function('module','exports','require',out.outputFiles[0].text)(m,m.exports,require)
const {call}=require('./gen_golden.cjs')
const base=JSON.parse(fs.readFileSync(path.join(ROOT,'server/src/engine/golden_cases/qa-ceu-2-cajones-2-puertas-travessa-2026-12-21.json'),'utf8')).input
;(async()=>{
 const r=await call({...base,numDoors:1}); const mod={...r.body.design,id:'M1'}
 fs.writeFileSync(__dirname+'/door798.response.json',JSON.stringify(r.body,null,1))
 const ps=m.exports.extractPieces([mod]); console.log('extractPieces door:',ps.filter(p=>/puerta|door/i.test(p.name)).map(p=>p.name+' '+p.width+'x'+p.height).join(';'))
 console.log('cutList door:',r.body.design.cutList.filter(x=>/puerta/i.test(x.name)).map(x=>x.name+' '+x.cutWidth+'x'+x.cutHeight).join(';'))
 for(const f of ['dxf','dae','csv','cnc']){try{const x=await m.exports.exportDesign(f,[mod]);const t=await x.blob.text();console.log(f,'menciona puerta:',/puerta/i.test(t),'798' ,/798/.test(t))}catch(e){console.log(f,'ERR',e.message)}}
 const g=require('./golden.response.json').design
 console.log('golden doors in pieces:',g.pieces.filter(p=>/puerta|door/i.test(p.name+p.type)).length)
 // ancho piso 764 + gap etc
})()
;(async()=>{const r=JSON.parse(fs.readFileSync(__dirname+'/door798.response.json','utf8'));const mod={...r.design,id:'M1'}
 const x=await m.exports.exportDesign('dxf',[mod]);const t=await x.blob.text();console.log('DXF layers:',[...new Set(t.match(/M1-[A-Z_0-9-]+/g))].join(' '))
 const c=await m.exports.exportDesign('cnc',[mod]);const ct=await c.blob.text();console.log(ct.split('\n').filter(l=>/Puerta/.test(l)).join('\n'))
 const ps=m.exports.extractPieces([mod]);console.log(JSON.stringify(ps.find(p=>/Puerta/.test(p.name||''))))})()
