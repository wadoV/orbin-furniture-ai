const path=require('path');const {gen}=require('./medir.cjs')
;(async()=>{
  const P={moduleType:'base',width:800,height:720,depth:580,thickness:18,backThickness:6,numShelves:1,numDrawers:0,hasDoors:true,numDoors:2,doorType:'hinged',baseboard:true,baseboardHeight:100,hasCountertop:false}
  for(const [k,x] of [['SIN doorGap (nuevo default)',{}],['doorGap=2.5 (valor ANTERIOR)',{doorGap:2.5}],['doorGap=3',{doorGap:3}],['doorGap=5',{doorGap:5}]]){
    const d=(await gen({...P,...x})).design
    const doors=d.cutList.filter(p=>p.name.startsWith('Puerta')).map(p=>`${p.nominalWidth}x${p.nominalHeight} (corte ${p.cutWidth}x${p.cutHeight})`)
    console.log(k,'| config.doorGap',d.configuration.doorGap,'|',doors.join(' ; '))
  }
  process.exit(0)})()
