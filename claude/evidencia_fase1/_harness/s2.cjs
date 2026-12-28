const fs=require('fs'),path=require('path')
const ROOT=path.resolve(__dirname,'../../..')
const {call}=require('./gen_golden.cjs')
const base=JSON.parse(fs.readFileSync(path.join(ROOT,'server/src/engine/golden_cases/qa-ceu-2-cajones-2-puertas-travessa-2026-12-21.json'),'utf8')).input
;(async()=>{
 for(const v of [{numDoors:1},{numDoors:2},{numDoors:2,numDrawers:3},{numDoors:1,numDrawers:3},{numDoors:2,numDrawers:0}]){
  const r=await call({...base,...v}); const d=r.body.design
  if(!d){console.log(JSON.stringify(v),r.code,JSON.stringify(r.body).slice(0,200));continue}
  const doors=d.pieces.filter(p=>/puerta|door|porta/i.test(p.name+p.type))
  console.log(JSON.stringify(v),'doors:',doors.map(p=>p.name+' '+p.width+'x'+p.height).join(' | '),'| adj:',(d.specAdjustments||[]).map(a=>a.code).join(','))
 }
})()
