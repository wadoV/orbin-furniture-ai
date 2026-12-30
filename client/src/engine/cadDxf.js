import { stampPieceCodes } from './pieceCodes.js'
import { flatLayout, edgeText } from './cadLayout.js'

const TITLE_LAYER='ORBIN-TITULO'
// ── DXF (R12 ASCII, mm): ARCHIVO DE TRABAJO EDITABLE ────────────────────────────────────────────
// ★ Ronda 2B · T5 (decisión del dueño): Orbin es complemento de AutoCAD/SketchUp — el DXF es un archivo para
//   SEGUIR TRABAJANDO, no una imagen. Contiene DOS cosas, cada una con su familia de capas:
//   (a) MODELO 3D ARMADO — cada pieza física es un BLOCK nombrado por su código único (`M1-LAT-L-01`), con
//       geometría 3DFACE de sus 6 caras a espesor real, insertado en su posición del ensamble, en la capa
//       `3D-{código}` (se puede aislar/congelar/editar pieza por pieza). Ejes: X = ancho, Y = profundidad,
//       Z = altura (Z arriba, como se modela en AutoCAD).
//   (b) PLANO DE DESPIECE PLANO — las mismas piezas acostadas a tamaño real BRUTO, sin superponerse, en filas
//       (no es el nesting), UNA CAPA POR PIEZA con el nombre exacto de su código; cada pieza lleva su rótulo
//       (código · medidas · canto). Se dibuja DEBAJO del modelo (Y negativo).
//   Más: `M{n}-COTAS` (cotas del módulo en planta) y `ORBIN-TITULO` (cajetín de procedencia).
//   Unidades: `$INSUNITS = 4` (milímetros).
export async function buildDxf(modules,options,H){
    const {moduleBoxes,moduleOrigins,extractPieces,exportMeta,abbrOf,aciOf,safeId,dimMM}=H
    const mimeType='application/dxf'
    modules=stampPieceCodes(modules)
    const meta=exportMeta(modules,options)
    const EN=String(options.lang||'').toUpperCase().startsWith('EN')
    const ascii=(s)=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'_')
    const r3=(v)=>Math.round(v*1000)/1000
    const layers=new Map(), blocks=[]
    const addLayer=(n,aci)=>{if(!layers.has(n))layers.set(n,aci)}
    const ext={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity}
    const track=(x,y,z=0)=>{ext.minX=Math.min(ext.minX,x);ext.maxX=Math.max(ext.maxX,x);ext.minY=Math.min(ext.minY,y);ext.maxY=Math.max(ext.maxY,y);ext.minZ=Math.min(ext.minZ,z);ext.maxZ=Math.max(ext.maxZ,z)}
    const line3=(l,x1,y1,z1,x2,y2,z2)=>`0\nLINE\n8\n${l}\n10\n${r3(x1)}\n20\n${r3(y1)}\n30\n${r3(z1)}\n11\n${r3(x2)}\n21\n${r3(y2)}\n31\n${r3(z2)}\n`
    const face=(l,pts)=>`0\n3DFACE\n8\n${l}\n`+pts.map((p,i)=>`${10+i}\n${r3(p[0])}\n${20+i}\n${r3(p[1])}\n${30+i}\n${r3(p[2])}\n`).join('')
    const text=(l,x,y,z,t,h)=>`0\nTEXT\n8\n${l}\n10\n${r3(x)}\n20\n${r3(y)}\n30\n${r3(z)}\n40\n${h}\n1\n${ascii(t)}\n`
    const origins=moduleOrigins(modules,(mod)=>moduleBoxes(mod,extractPieces([mod])))
    const used=new Set(), seq={}
    let entities='', model3dPieces=0
    let modMinY=Infinity
    // ── (a) MODELO 3D ARMADO ──
    modules.forEach((mod,i)=>{
      const cfg=mod.configuration||{}, o=origins[i]
      const cotas=`M${i+1}-COTAS`; addLayer(cotas,8)
      let mMinX=Infinity,mMaxX=-Infinity,mMinY=Infinity,mMaxY=-Infinity,mMinZ=Infinity,mMaxZ=-Infinity
      for(const b of o.boxes){
        let code=b.code
        if(!code||used.has(code)){const k=`M${i+1}-${abbrOf(b.type)}`;seq[k]=(seq[k]||0)+1;code=`${k}-${String(seq[k]).padStart(2,'0')}`}
        used.add(code)
        const lay=`3D-${code}`; addLayer(lay,aciOf(b.type))
        // BLOCK centrado en su caja: 6 caras 3DFACE a espesor real. Ejes DXF: X=ancho, Y=profundidad (z motor), Z=altura (y motor).
        const hx=b.dx/2,hy=b.dz/2,hz=b.dy/2
        const P=[[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]]
        const QS=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]]
        blocks.push(`0\nBLOCK\n8\n${lay}\n2\n${code}\n70\n0\n10\n0\n20\n0\n30\n0\n3\n${code}\n`+QS.map(q=>face(lay,q.map(k=>P[k]))).join('')+`0\nENDBLK\n8\n${lay}\n`)
        const X=o.x+b.cx, Y=o.z+b.cz, Z=o.y+b.cy
        entities+=`0\nINSERT\n8\n${lay}\n2\n${code}\n10\n${r3(X)}\n20\n${r3(Y)}\n30\n${r3(Z)}\n`
        track(X-hx,Y-hy,Z-hz);track(X+hx,Y+hy,Z+hz)
        mMinX=Math.min(mMinX,X-hx);mMaxX=Math.max(mMaxX,X+hx);mMinY=Math.min(mMinY,Y-hy);mMaxY=Math.max(mMaxY,Y+hy);mMinZ=Math.min(mMinZ,Z-hz);mMaxZ=Math.max(mMaxZ,Z+hz)
        model3dPieces++
      }
      if(!isFinite(mMinX)){mMinX=o.x;mMaxX=o.x+(cfg.width||600);mMinY=0;mMaxY=cfg.depth||580;mMinZ=0;mMaxZ=cfg.height||720}
      modMinY=Math.min(modMinY,mMinY)
      // COTAS en planta (z = 0): ancho (X) y profundidad (Y), más el alto como texto.
      const W=mMaxX-mMinX, D=mMaxY-mMinY, H=mMaxZ-mMinZ, tick=25
      const cy=mMinY-120, cx=mMinX-120
      entities+=line3(cotas,mMinX,cy,0,mMaxX,cy,0)+line3(cotas,mMinX,cy-tick,0,mMinX,cy+tick,0)+line3(cotas,mMaxX,cy-tick,0,mMaxX,cy+tick,0)
      entities+=text(cotas,(mMinX+mMaxX)/2-40,cy+12,0,dimMM(W),40)
      entities+=line3(cotas,cx,mMinY,0,cx,mMaxY,0)+line3(cotas,cx-tick,mMinY,0,cx+tick,mMinY,0)+line3(cotas,cx-tick,mMaxY,0,cx+tick,mMaxY,0)
      entities+=text(cotas,cx-130,(mMinY+mMaxY)/2,0,dimMM(D),40)
      entities+=text(cotas,mMinX,cy-70,0,`${EN?'HEIGHT':'ALTURA'} ${dimMM(H)}`,40)
      entities+=text(TITLE_LAYER,mMinX,mMaxY+90,0,`${safeId(mod.id,i)}  ${dimMM(W)}x${dimMM(H)}x${dimMM(D)} mm`,50)
      track(cx-130,cy-70,0);track(mMaxX,mMaxY+140,0)
    })
    if(!isFinite(modMinY))modMinY=0
    // ── (b) PLANO DE DESPIECE PLANO: una CAPA por pieza, nombrada por su código ──
    const flat=flatLayout(modules)
    const Y0=modMinY-800, TXTH=18
    for(const it of flat.items){
      let code=it.code; if(layers.has(code)&&!/^3D-/.test(code)){const k=`${code}-X`;code=k}
      addLayer(code,aciOf(it.type))
      const x0=it.x, x1=it.x+it.w, yT=Y0-it.y, yB=yT-it.h
      entities+=line3(code,x0,yB,0,x1,yB,0)+line3(code,x1,yB,0,x1,yT,0)+line3(code,x1,yT,0,x0,yT,0)+line3(code,x0,yT,0,x0,yB,0)
      entities+=text(code,x0,yB-30,0,code,TXTH+4)
      entities+=text(code,x0,yB-56,0,`${dimMM(it.w)} x ${dimMM(it.h)} x ${dimMM(it.t)} mm`,TXTH)
      entities+=text(code,x0,yB-82,0,`${EN?'EDGE':'CANTO'} ${edgeText(it)}`,TXTH)
      track(x0,yB-90,0);track(x1,yT,0)
    }
    // Cajetín de procedencia (capa única de rótulo)
    const tx=isFinite(ext.minX)?ext.minX:0, ty=isFinite(ext.minY)?ext.minY-200:0
    entities+=text(TITLE_LAYER,tx,ty,0,`${meta.project} - ${meta.company||meta.generator} - ${meta.date.slice(0,10)} - ${meta.units}`,45)
    track(tx,ty-60,0)
    // ★ Fase 5 · T2: estampa de versión de prueba, TEXTO VISIBLE bajo el cajetín (capa ORBIN-TITULO). R12 es ASCII: sin acentos.
    entities+=text(TITLE_LAYER,tx,ty-90,0,meta.stampAscii,45)
    track(tx,ty-150,0)
    if(!isFinite(ext.minX)){ext.minX=ext.minY=ext.minZ=0;ext.maxX=ext.maxY=ext.maxZ=0}
    const allLayers=[{name:TITLE_LAYER,aci:7},...[...layers].map(([name,aci])=>({name,aci}))]
    // ── HEADER · TABLES · BLOCKS · ENTITIES ──
    // Comentario 999 al inicio del archivo (válido en DXF ASCII): también lo ve quien abre el archivo como texto.
    let dxf=`999\n${meta.stampAscii}\n`+'0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n9\n$MEASUREMENT\n70\n1\n'
    dxf+=`9\n$EXTMIN\n10\n${r3(ext.minX)}\n20\n${r3(ext.minY)}\n30\n${r3(ext.minZ)}\n9\n$EXTMAX\n10\n${r3(ext.maxX)}\n20\n${r3(ext.maxY)}\n30\n${r3(ext.maxZ)}\n`
    dxf+='9\n$LTSCALE\n40\n1\n9\n$DIMSCALE\n40\n1\n0\nENDSEC\n'
    dxf+='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0\n0\nENDTAB\n'
    dxf+='0\nTABLE\n2\nLAYER\n70\n'+(allLayers.length+1)+'\n0\nLAYER\n2\n0\n70\n0\n62\n7\n6\nCONTINUOUS\n'
    allLayers.forEach(l=>dxf+=`0\nLAYER\n2\n${l.name}\n70\n0\n62\n${l.aci}\n6\nCONTINUOUS\n`)
    dxf+='0\nENDTAB\n0\nENDSEC\n'
    dxf+='0\nSECTION\n2\nBLOCKS\n'+blocks.join('')+'0\nENDSEC\n'
    dxf+='0\nSECTION\n2\nENTITIES\n'+entities+'0\nENDSEC\n0\nEOF\n'
    return{blob:new Blob([dxf],{type:mimeType}),filename:`orbin-cad-${Date.now()}.dxf`,metadata:{format:'DXF R12',units:'mm ($INSUNITS=4)',layers:allLayers.length,pieces:model3dPieces,flatPieces:flat.items.length,blocks:blocks.length,titleLayer:TITLE_LAYER,dimLayers:modules.length,...meta}}
}

