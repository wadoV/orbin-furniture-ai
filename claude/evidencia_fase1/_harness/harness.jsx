import React, { useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { PreferencesProvider } from '../../../client/src/context/PreferencesContext.jsx'
import ExportPanel from '../../../client/src/components/ExportPanel.jsx'
import CutListTable from '../../../client/src/components/CutListTable.jsx'
import Viewer3D from '../../../client/src/components/Viewer3D.jsx'
import { exportDesign, extractPieces } from '../../../client/src/engine/exportAdapters.js'
window.__exportDesign = async (f, mods) => { const r = await exportDesign(f, mods); return { filename: r.filename, text: await r.blob.text(), meta: r.metadata } }
window.__extractPieces = extractPieces

// ── hooks de descarga: capturan TODO blob que la app intenta bajar ──
window.__downloads = []
const blobs = new Map()
const origCreate = URL.createObjectURL.bind(URL)
URL.createObjectURL = (b) => { const u = origCreate(b); blobs.set(u, b); return u }
const origClick = HTMLAnchorElement.prototype.click
const origDispatch = HTMLAnchorElement.prototype.dispatchEvent
HTMLAnchorElement.prototype.dispatchEvent = function (ev) {
  if (ev && ev.type === 'click' && this.download && blobs.has(this.href)) { this.click(); return true }
  return origDispatch.call(this, ev)
}
HTMLAnchorElement.prototype.click = function () {
  if (this.download && blobs.has(this.href)) {
    const b = blobs.get(this.href)
    const name = this.download
    b.arrayBuffer().then(buf => {
      let s = ''; const u8 = new Uint8Array(buf)
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000))
      window.__downloads.push({ name, type: b.type, size: u8.length, b64: btoa(s) })
    })
    return
  }
  return origClick.call(this)
}

const mod = window.__MODULE__
function App() {
  const capRef = useRef(null), isoRef = useRef(null), wfRef = useRef(null)
  useEffect(() => { window.__cap = (k) => capRef.current && capRef.current(k) }, [])
  return (
    <PreferencesProvider>
      <div style={{ display: 'flex', gap: 12, background: '#111', padding: 8 }}>
        <div style={{ width: 900, height: 640, position: 'relative' }} id="viewer-wrap">
          <Viewer3D modules={[mod]} selectedModuleId={null} selectedPieceIds={[]}
            onSelectModule={()=>{}} onSelectPiece={()=>{}} onDeleteModule={()=>{}} onUpdateModule={()=>{}}
            onRotateModule={()=>{}} onUpdateTransform={()=>{}} onAddModule={()=>{}}
            onCaptureReady={f => { wfRef.current = f }} onIsoCaptureReady={f => { isoRef.current = f }}
            onCadCaptureReady={f => { capRef.current = f; window.__capReady = true }} />
        </div>
        <div style={{ width: 420 }} id="export-wrap">
          <ExportPanel modules={[mod]} captureWireframe={() => wfRef.current?.()} captureIsometric={() => isoRef.current?.()} captureView={(k) => capRef.current?.(k)} />
        </div>
        <div style={{ width: 900 }} id="cutlist-wrap">
          <CutListTable cutList={mod.cutList?.length ? mod.cutList : mod.pieces} selectedPieceIds={[]} onSelectPiece={()=>{}} onDeletePiece={null} moduleId={mod.id} />
        </div>
      </div>
    </PreferencesProvider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
