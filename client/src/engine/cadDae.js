import { stampPieceCodes } from './pieceCodes.js'
import { flatLayout } from './cadLayout.js'
import { materialLabel } from './shopDocs.js'
import { MATERIALS_DB } from '../data/materials.js'

// ── SketchUp (COLLADA .dae, mm): ARCHIVO DE TRABAJO EDITABLE ─────────────────────────────────────
// ★ Ronda 2B · T5 (decisión del dueño): cada pieza es un COMPONENTE de SketchUp (definición en
//   <library_nodes>) nombrado por su código único (`M1-LAT-L-01`), con su geometría real (caja a espesor real)
//   y su material real (el del diseño: «MDF 18 mm», con el color del catálogo).
//   La escena tiene DOS grupos de primer nivel:
//     · «MODELO 3D»       — el mueble armado: un nodo por módulo, y dentro una instancia de cada componente.
//     · «DESPIECE PLANO»  — las MISMAS definiciones (mismo código, mismo espesor real) acostadas y dispuestas en
//                           filas, sin superponerse, a tamaño real BRUTO (misma disposición que el DXF).
//   Unidad: milímetro (<unit meter="0.001"/>), eje arriba = Y.
export async function buildDae(modules,options,H){
    const {moduleBoxes,moduleOrigins,extractPieces,exportMeta,abbrOf,safeId}=H
    const mimeType='model/vnd.collada+xml'
    const QUADS=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]]
    modules=stampPieceCodes(modules)
    const meta=exportMeta(modules,options)
    const r3=(v)=>Math.round(v*1000)/1000
    const xe=(s)=>String(s==null?'':s).replace(/[<>&"']/g,'_')
    const EN=String(options.lang||'').toUpperCase().startsWith('EN')
    const origins=moduleOrigins(modules,(mod)=>moduleBoxes(mod,extractPieces([mod])))
    const geos=[],defs=[],fxs=[],mats=[],matIdx=new Map()
    const modNodes=[]
    const defOf=new Map() // código → {box}
    const used=new Set(), seq={}
    const matFor=(cfg,th)=>{
      const label=materialLabel(cfg,th,'mm')
      const key=label==='—'?'Material':label
      if(!matIdx.has(key)){
        const id=`mat_${matIdx.size+1}`
        const entry=MATERIALS_DB.find(m=>m.id===(cfg.materialId||''))
        const hex=(entry&&/^#?[0-9a-f]{6}$/i.test(entry.color||''))?String(entry.color).replace('#',''):'c9a97a'
        const rgb=[0,2,4].map(k=>r3(parseInt(hex.slice(k,k+2),16)/255))
        fxs.push(`<effect id="fx_${id}"><profile_COMMON><technique sid="common"><lambert><diffuse><color>${rgb.join(' ')} 1</color></diffuse></lambert></technique></profile_COMMON></effect>`)
        mats.push(`<material id="${id}" name="${xe(key)}"><instance_effect url="#fx_${id}"/></material>`)
        matIdx.set(key,id)
      }
      return matIdx.get(key)
    }
    // ── MODELO 3D ──
    let maxZ=0
    modules.forEach((mod,i)=>{
      const cfg=mod.configuration||{}, o=origins[i], kids=[]
      for(const b of o.boxes){
        let code=b.code
        if(!code||used.has(code)){const k=`M${i+1}-${abbrOf(b.type)}`;seq[k]=(seq[k]||0)+1;code=`${k}-${String(seq[k]).padStart(2,'0')}`}
        used.add(code)
        const matId=matFor(cfg,b.thickness)
        const hx=b.dx/2,hy=b.dy/2,hz=b.dz/2
        const V=[[-hx,-hy,-hz],[hx,-hy,-hz],[hx,hy,-hz],[-hx,hy,-hz],[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]]
        const verts=[];V.forEach(v=>verts.push(r3(v[0]),r3(v[1]),r3(v[2])))
        const faces=[];for(const f of QUADS){faces.push(f[0],f[1],f[2],f[0],f[2],f[3])}
        geos.push(`<geometry id="geo_${code}" name="${code}"><mesh><source id="pos_${code}"><float_array id="posA_${code}" count="${verts.length}">${verts.join(' ')}</float_array><technique_common><accessor source="#posA_${code}" count="8" stride="3"><param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/></accessor></technique_common></source><vertices id="vtx_${code}"><input semantic="POSITION" source="#pos_${code}"/></vertices><triangles material="${matId}" count="${faces.length/3}"><input semantic="VERTEX" source="#vtx_${code}" offset="0"/><p>${faces.join(' ')}</p></triangles></mesh></geometry>`)
        defs.push(`<node id="def_${code}" name="${code}"><instance_geometry url="#geo_${code}"><bind_material><technique_common><instance_material symbol="${matId}" target="#${matId}"/></technique_common></bind_material></instance_geometry></node>`)
        defOf.set(code,{b})
        kids.push(`<node id="i3d_${code}" name="${code}"><translate sid="location">${r3(b.cx)} ${r3(b.cy)} ${r3(b.cz)}</translate><instance_node url="#def_${code}"/></node>`)
        maxZ=Math.max(maxZ,o.z+b.cz+b.dz/2)
      }
      modNodes.push(`<node id="${safeId(mod.id,i)}" name="${safeId(mod.id,i)}"><translate sid="location">${r3(o.x)} ${r3(o.y)} ${r3(o.z)}</translate>${kids.join('')}</node>`)
    })
    // ── DESPIECE PLANO: mismas definiciones, acostadas ──
    const flat=flatLayout(modules)
    const Z0=maxZ+800
    const flatNodes=[]
    for(const it of flat.items){
      const d=defOf.get(it.code); if(!d)continue
      const a=d.b.axes||{w:0,h:1,t:2}
      // R lleva el eje local de ancho → X, el de alto → Z (hacia abajo en el layout) y el de espesor → Y (arriba).
      const R=[[0,0,0],[0,0,0],[0,0,0]]
      R[0][a.w]=1;R[2][a.h]=1;R[1][a.t]=1
      const det=R[0][0]*(R[1][1]*R[2][2]-R[1][2]*R[2][1])-R[0][1]*(R[1][0]*R[2][2]-R[1][2]*R[2][0])+R[0][2]*(R[1][0]*R[2][1]-R[1][1]*R[2][0])
      if(det<0)R[1][a.t]=-1   // sigue siendo una rotación propia; la caja es simétrica respecto de su centro
      const cx=it.x+it.w/2, cy=it.t/2, cz=Z0+it.y+it.h/2
      const m=[R[0][0],R[0][1],R[0][2],r3(cx),R[1][0],R[1][1],R[1][2],r3(cy),R[2][0],R[2][1],R[2][2],r3(cz),0,0,0,1]
      flatNodes.push(`<node id="iflat_${it.code}" name="${it.code}"><matrix sid="transform">${m.join(' ')}</matrix><instance_node url="#def_${it.code}"/></node>`)
    }
    const nm=(s)=>xe(s)
    const scene=`<node id="MODELO_3D" name="${EN?'3D MODEL':'MODELO 3D'}">${modNodes.join('')}</node><node id="DESPIECE_PLANO" name="${EN?'FLAT CUT LAYOUT':'DESPIECE PLANO'}">${flatNodes.join('')}</node>`
    const esc=(s)=>String(s||'').replace(/[<>&"]/g,'_')
    const assetXml=`<asset><contributor><author>${esc(meta.client)}</author><authoring_tool>${esc(meta.generator)}</authoring_tool><comments>${esc(meta.stamp)} · ${esc(meta.project)} · ${esc(meta.company)}</comments></contributor><created>${meta.date}</created><modified>${meta.date}</modified><unit name="millimeter" meter="0.001"/><up_axis>Y_UP</up_axis></asset>`
    const dae=`<?xml version="1.0" encoding="utf-8"?>\n<!-- ${xe(meta.stamp)} -->\n<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">${assetXml}<library_effects>${fxs.join('')}</library_effects><library_materials>${mats.join('')}</library_materials><library_geometries>${geos.join('')}</library_geometries><library_nodes>${defs.join('')}</library_nodes><library_visual_scenes><visual_scene id="Scene" name="${nm(meta.project)||'Orbin'}">${scene}</visual_scene></library_visual_scenes><scene><instance_visual_scene url="#Scene"/></scene></COLLADA>`
    return{blob:new Blob([dae],{type:mimeType}),filename:`orbin-sketchup-${Date.now()}.dae`,metadata:{format:'COLLADA 1.4.1',units:'millimeter (meter=0.001)',modules:modules.length,pieces:geos.length,components:defs.length,flatPieces:flatNodes.length,...meta}}
}
