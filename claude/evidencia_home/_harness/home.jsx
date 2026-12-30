// Harness de capturas del home: monta componentes REALES de la app (InputPanel, Viewer3D, ExportPanel, CutListTable, GalleryCatalog).
import React, { useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { PreferencesProvider } from '../../../client/src/context/PreferencesContext.jsx'
import ExportPanel from '../../../client/src/components/ExportPanel.jsx'
import CutListTable from '../../../client/src/components/CutListTable.jsx'
import Viewer3D from '../../../client/src/components/Viewer3D.jsx'
import InputPanel from '../../../client/src/components/InputPanel.jsx'
import GalleryCatalog from '../../../client/src/components/GalleryCatalog.jsx'

// hooks de descarga (idénticos al harness de fase1): capturan los blobs que la app intenta bajar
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
    const b = blobs.get(this.href), name = this.download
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
const scene = new URLSearchParams(location.search).get('scene') || 'design'

function Design() {
  // panel de diseño (InputPanel real hidratado con la config del dorado) + visor 3D real con cotas
  return (
    <div style={{ display: 'flex', width: 1600, height: 1200, background: '#0D0D0D' }}>
      <div id="panel-wrap" style={{ width: 440, height: 1200, overflow: 'hidden', background: '#111', borderRight: '1px solid #222', padding: 12, boxSizing: 'border-box' }}>
        <InputPanel onGenerate={() => {}} loading={false} currentConfig={mod.configuration} formSeed={{ config: mod.configuration, token: 1, explicit: true }} moduleId={mod.id} onUpdateConfig={() => {}} />
      </div>
      <div id="viewer-wrap" style={{ width: 1160, height: 1200, position: 'relative' }}>
        <Viewer3D modules={[mod]} selectedModuleId={null} selectedPieceIds={[]}
          onSelectModule={() => {}} onSelectPiece={() => {}} onDeleteModule={() => {}} onUpdateModule={() => {}}
          onRotateModule={() => {}} onUpdateTransform={() => {}} onAddModule={() => {}}
          onCaptureReady={f => { window.__wf = f }} onIsoCaptureReady={f => { window.__iso = f }}
          onCadCaptureReady={f => { window.__capf = f; window.__capReady = true }} />
      </div>
    </div>
  )
}

function Exports() {
  // ExportPanel real (genera plano/etiquetas/BOM al hacer clic) + tabla de corte real
  const capRef = useRef(null), isoRef = useRef(null), wfRef = useRef(null)
  useEffect(() => { window.__cap = (k) => capRef.current && capRef.current(k) }, [])
  return (
    <div style={{ display: 'flex', gap: 12, background: '#111', padding: 8 }}>
      <div style={{ width: 900, height: 640, position: 'relative' }} id="viewer-wrap">
        <Viewer3D modules={[mod]} selectedModuleId={null} selectedPieceIds={[]}
          onSelectModule={() => {}} onSelectPiece={() => {}} onDeleteModule={() => {}} onUpdateModule={() => {}}
          onRotateModule={() => {}} onUpdateTransform={() => {}} onAddModule={() => {}}
          onCaptureReady={f => { wfRef.current = f }} onIsoCaptureReady={f => { isoRef.current = f }}
          onCadCaptureReady={f => { capRef.current = f; window.__capReady = true }} />
      </div>
      <div style={{ width: 420 }} id="export-wrap">
        <ExportPanel modules={[mod]} captureWireframe={() => wfRef.current?.()} captureIsometric={() => isoRef.current?.()} captureView={(k) => capRef.current?.(k)} />
      </div>
      <div style={{ width: 900 }} id="cutlist-wrap">
        <CutListTable cutList={mod.cutList?.length ? mod.cutList : mod.pieces} selectedPieceIds={[]} onSelectPiece={() => {}} onDeletePiece={null} moduleId={mod.id} />
      </div>
    </div>
  )
}

function Gallery() {
  return <div id="gal-wrap" style={{ width: 1600, height: 1200, position: 'relative', background: '#0D0D0D' }}><GalleryCatalog onClose={() => {}} onUseTemplate={() => {}} onLoadWorkshopTemplate={() => {}} shopCfg={null} /></div>
}

createRoot(document.getElementById('root')).render(
  <PreferencesProvider>{scene === 'gallery' ? <Gallery /> : scene === 'exports' ? <Exports /> : <Design />}</PreferencesProvider>
)
