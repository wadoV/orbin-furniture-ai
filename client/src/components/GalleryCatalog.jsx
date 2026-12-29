import { useState, useEffect, useMemo } from 'react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { localizeApiError } from '../engine/apiErrors.js'
import { LayoutGrid, Filter, Search, Copy, Check, X, PackageOpen, Loader2, Hammer, AlertTriangle, Trash2 } from 'lucide-react'
// (X ya estaba importado; se reutiliza para el botón cancelar de la confirmación inline)
import { galleryWorkshopTemplates, auditWorkshopTemplate } from '../data/workshopTemplates.js'
import { api } from '../api/client.js'
import { listViable, removeViable, localUploadSummary, uploadLocalToServer } from '../api/viableStore.js'
import { DEMO_MODE } from '../config/demoMode.js'
import { GALLERY_CATEGORIES, CATEGORY_LABELS, MODULE_TYPE_KEYS } from '../data/galleryCategories.js'
import GalleryCard from './GalleryCard.jsx'
import { matchesQuery, filterWorkshop } from '../lib/gallerySearch.js'

/**
 * GalleryCatalog — Verified Templates Catalog (Fase 1).
 * Overlay charcoal que lista la biblioteca `viable_designs` (solo diseños
 * VALIDADO) con búsqueda por nombre + filtro por categoría, y expone el
 * pipeline Copiar (Ctrl+C → portapapeles) / Usar (hidrata el workspace).
 *
 * Props:
 *   onClose()            — cierra el overlay.
 *   onUseTemplate(params)— inyecta los params en el workspace (dispara generateProject).
 *   onLoadWorkshopTemplate(id) — ★ 2026-10-10: carga una plantilla de TALLER (despiece
 *                          literal, sin motor) en el visor. Local: no depende de Supabase.
 */
export default function GalleryCatalog({ onClose, onUseTemplate, onLoadWorkshopTemplate, shopCfg }) {
  const { t: tr, tn, lang } = usePreferences()
  // ★ R3B·T3: la auditoría de chapa usa la placa del TALLER (shopCfg = configuración de diseño con platePreset/plateWidth/plateHeight).
  const plateKey = `${shopCfg?.platePreset ?? ''}|${shopCfg?.plateWidth ?? ''}|${shopCfg?.plateHeight ?? ''}`
  const workshop = useMemo(() => galleryWorkshopTemplates().map(t => ({ t, audit: auditWorkshopTemplate(t, shopCfg) })), [plateKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const [designs, setDesigns] = useState([])
  const [search, setSearch]   = useState('')
  const [activeCat, setActiveCat] = useState('todos')
  const [copiedId, setCopiedId]   = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [confirmingId, setConfirmingId] = useState(null)   // tarjeta en estado "¿eliminar?"
  // R4B: subida explícita de los diseños propios que solo viven en este navegador.
  const [localSum, setLocalSum] = useState(() => localUploadSummary())
  const [uploadState, setUploadState] = useState({ busy: false, msg: null, failed: false })

  useEffect(() => {
    let alive = true
    // ★ 2026-10-10 (piloto): la fuente es viableStore — en DEMO_MODE lee localStorage
    //   (offline-first, sin 503), en producción el server con fallback local. Así los
    //   diseños guardados desde el visor 3D aparecen aquí sin depender de Supabase.
    ;(async () => {
      try {
        const list = await listViable()
        if (alive) setDesigns(Array.isArray(list) ? list : [])
      } catch (err) {
        if (alive) setError(err?.message || tr('gal_load_error'))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [])

  // Eliminación reactiva en DOS PASOS (confirmación inline, sin window.confirm nativo
  // que rompe la coherencia visual y bloquea la automatización). Quita la tarjeta al
  // instante (optimista) y revierte si el backend rechaza el borrado.
  async function doDelete(d) {
    setConfirmingId(null)
    setDeletingId(d.id)
    const prev = designs
    setDesigns(cur => cur.filter(x => x.id !== d.id))
    try {
      await removeViable(d.id)
    } catch (err) {
      setDesigns(prev)   // revertir si el backend rechaza el borrado
      setError(err?.message || tr('gal_delete_error'))
    } finally {
      setDeletingId(null)
    }
  }

  async function doUpload() {
    setUploadState({ busy: true, msg: null, failed: false })
    try {
      const r = await uploadLocalToServer()
      const failed = r.failed.length > 0
      setLocalSum(localUploadSummary())
      setUploadState({
        busy: false, failed,
        msg: failed ? tr('gal_upload_fail').replace('{n}', r.failed.length) : tr('gal_upload_done').replace('{n}', r.uploaded.length + r.skipped.length),
      })
      const list = await listViable()
      setDesigns(Array.isArray(list) ? list : [])
    } catch (err) {
      setUploadState({ busy: false, failed: true, msg: localizeApiError(err, lang) || tr('gal_upload_fail').replace('{n}', localSum.pending) })
    }
  }

  // Escape para cerrar (mismo patrón que los modales del Header)
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const filtered = useMemo(() => {
    return designs.filter(d => {
      const matchCat = activeCat === 'todos' || d.category === activeCat
      return matchCat && matchesQuery(d.design_name, search)
    })
  }, [designs, search, activeCat])

  async function handleCopy(design) {
    const params = design?.parametric_json
    if (!params) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(params))
      setCopiedId(design.id)
      setTimeout(() => setCopiedId(c => (c === design.id ? null : c)), 1600)
    } catch {
      // Clipboard API bloqueada (contexto no seguro / permisos) — degradar a "Usar".
      setCopiedId(null)
    }
  }

  // T5b: la búsqueda filtra TAMBIÉN las plantillas del taller (mismo criterio que los diseños guardados).
  const workshopShown = useMemo(() => filterWorkshop(workshop, search), [workshop, search])
  const hasWorkshop = typeof onLoadWorkshopTemplate === 'function' && workshopShown.length > 0
  const showDesigns = !loading && !error && filtered.length > 0
  const CHIPS = [{ value: 'todos', label: tr('cat_todos') }, ...GALLERY_CATEGORIES.map(c => ({ ...c, label: tr('cat_' + c.value) }))]

  return (
    <div
      className="fixed inset-0 z-[340] flex items-start justify-center bg-black/75 backdrop-blur-md overflow-y-auto py-6 sm:py-10"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gallery-title"
        className="bg-[#111] border border-white/10 rounded-3xl w-full max-w-5xl mx-4 shadow-2xl relative overflow-hidden text-white"
        onClick={e => e.stopPropagation()}
      >
        {/* Glow */}
        <div className="absolute -top-16 -left-16 w-40 h-40 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        {/* R4B: diseños propios que solo existen en este navegador → subida explícita y visible */}
        {(localSum.pending > 0 || localSum.legacy > 0 || uploadState.msg) && (
          <div className="px-5 sm:px-6 py-3 border-b border-white/5 bg-primary/5 text-[11px] text-white/80 flex flex-wrap items-center gap-3" role="status">
            {localSum.pending > 0 && (
              <>
                <span>{tr('gal_upload_banner').replace('{n}', localSum.pending)}</span>
                <button onClick={doUpload} disabled={uploadState.busy} className="px-3 py-1 rounded-lg bg-primary text-white font-bold disabled:opacity-60">
                  {uploadState.busy ? tr('gal_upload_busy') : tr('gal_upload_btn')}
                </button>
              </>
            )}
            {uploadState.msg && <span className={uploadState.failed ? 'text-danger-fg' : 'text-success'}>{uploadState.msg}</span>}
            {localSum.legacy > 0 && <span className="text-muted">{tr('gal_upload_legacy').replace('{n}', localSum.legacy)}</span>}
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <LayoutGrid size={18} className="text-primary" aria-hidden="true" />
            <h2 id="gallery-title" className="text-sm font-black text-white uppercase tracking-widest">
              {tr('hdr_gallery')} <span className="text-muted font-bold normal-case tracking-normal text-[11px]">· {tr('gal_subtitle')}</span>
            </h2>
          </div>
          <button onClick={onClose} aria-label={tr('gal_close')} className="text-muted hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Toolbar: búsqueda + chips de categoría */}
        <div className="px-5 sm:px-6 py-4 space-y-3 border-b border-white/5">
          <div className="flex items-center gap-2 min-h-[44px] bg-surface-3/50 px-3 py-2 rounded-xl border border-white/5 focus-within:border-primary/30 transition-colors">
            <Search size={14} className="text-muted shrink-0" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tr('gal_search_ph')}
              className="flex-1 min-h-[44px] bg-transparent text-white text-[12px] font-medium placeholder:text-muted outline-none"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter size={12} className="text-muted shrink-0" />
            {CHIPS.map(c => (
              <button
                key={c.value}
                onClick={() => setActiveCat(c.value)}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all ${
                  activeCat === c.value
                    ? 'bg-primary text-black border-primary'
                    : 'bg-surface-3/40 text-muted border-white/5 hover:text-white hover:border-white/15'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Contenido */}
        <div className="px-5 sm:px-6 py-5 min-h-[240px] max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-surface-3 scrollbar-track-transparent">
          {/* UNA sola grilla y UNA sola tarjeta: las plantillas de taller (guiadas por datos: viewerReady) van primero,
              luego los diseños viables. Las plantillas de taller son locales, no dependen de la carga ni del filtro. */}
          {(hasWorkshop || showDesigns) && (
            <div className="grid grid-cols-1 tablet:grid-cols-2 desktop:grid-cols-3 gap-3">
              {hasWorkshop && workshopShown.map(({ t, audit }) => {
                const obs = audit.findings.filter(f => f.level !== 'info' || f.code !== 'NOT_ENGINE_READY')
                const nPieces = (t.cutList || []).reduce((n, p) => n + (p.qty || 0), 0)
                const ov = t.declared?.overall
                return (
                  <GalleryCard
                    key={t.id}
                    title={t.name}
                    thumb={ov ? { w: ov.width, h: ov.height } : { w: 0, h: 0 }}
                    badges={[{ icon: <Hammer size={10} aria-hidden="true" />, text: tr('gal_in_production') }]}
                    lines={[
                      ...(ov ? [{ text: `${ov.width} × ${ov.height} × ${ov.depth} mm`, mono: true }] : []),
                      { text: `${tn('gal_card_modules', (t.layout || []).length)} · ${tn('gal_card_pieces', nPieces)} · ${t.source}` },
                    ]}
                    actions={
                      <button type="button" onClick={() => onLoadWorkshopTemplate(t.id)} className="btn-primary flex-1 px-3 py-2 text-xs uppercase tracking-widest">
                        {tr('gal_load_in_viewer')}
                      </button>
                    }
                    // Las observaciones del taller son preguntas al jefe de obra, NO errores del software:
                    // la tarjeta las muestra colapsadas para consulta técnica, sin alarma visual.
                    notes={obs}
                    notesLabel={tn('gal_card_notes', obs.length)}
                  />
                )
              })}
              {showDesigns && filtered.map(d => {
                const p = d.parametric_json || {}
                const copied = copiedId === d.id
                const nDoors = p.hasDoors === false ? 0 : (p.numDoors ?? 0)
                const layout = p.drawerLayout === 'horizontal' ? tr('gal_card_horizontal') : (p.numDrawers ? tr('gal_card_vertical') : '—')
                return (
                  <GalleryCard
                    key={d.id}
                    title={d.design_name}
                    thumb={{ w: p.width, h: p.height, drawers: p.numDrawers ?? 0, doors: nDoors, layout: p.drawerLayout }}
                    verified={{ label: tr('gal_verified') }}
                    category={CATEGORY_LABELS[d.category] ? tr('cat_' + d.category) : tr('cat_unclassified')}
                    badges={[{ text: MODULE_TYPE_KEYS[d.module_type] ? tr(MODULE_TYPE_KEYS[d.module_type]) : d.module_type }]}
                    lines={[
                      { text: `${(p.width ?? '—')} × ${(p.height ?? '—')} × ${(p.depth ?? '—')} mm`, mono: true },
                      // ★ 2026-10-18: detalle uniforme en todas las tarjetas (gavetas · puertas · disposición · rodapié)
                      { text: [
                        tn('gal_card_drawers', p.numDrawers ?? 0),
                        tn('gal_card_doors', nDoors),
                        layout,
                        p.baseboard ? tr('gal_card_baseboard') : tr('gal_card_no_baseboard'),
                      ].join(' · ') },
                    ]}
                    actions={
                      <>
                        <button
                          onClick={() => handleCopy(d)}
                          className={`btn-secondary flex-1 flex items-center justify-center gap-1.5 px-2 py-2 text-xs uppercase tracking-widest ${copied ? '!bg-success/15 !text-success !border-success/40' : ''}`}
                          title={tr('gal_copy_title')}
                        >
                          {copied ? <><Check size={12} /> {tr('gal_copied')}</> : <><Copy size={12} /> {tr('gal_copy')}</>}
                        </button>
                        {typeof onUseTemplate === 'function' && (
                          <button
                            onClick={() => onUseTemplate(p)}
                            className="btn-primary flex-1 flex items-center justify-center gap-1.5 px-2 py-2 text-xs uppercase tracking-widest"
                            title={tr('gal_load_title')}
                          >
                            {tr('gal_use')}
                          </button>
                        )}
                        {/* ★ 2026-10-10: eliminar de la Galería — confirmación inline (2 pasos) + remoción reactiva */}
                        {confirmingId === d.id ? (
                          <>
                            <button
                              onClick={() => doDelete(d)}
                              disabled={deletingId === d.id}
                              className="btn-secondary shrink-0 flex items-center justify-center gap-1 px-3 py-2 text-xs uppercase tracking-widest !text-danger-fg !border-danger/40 hover:!bg-danger/15 disabled:opacity-40"
                              title={tr('gal_confirm_delete')}
                              aria-label={tr('gal_confirm_delete_named').replace('{name}', d.design_name)}
                            >
                              {deletingId === d.id ? <Loader2 size={12} className="animate-spin" /> : <><Trash2 size={12} /> {tr('gal_confirm_yes')}</>}
                            </button>
                            <button
                              onClick={() => setConfirmingId(null)}
                              disabled={deletingId === d.id}
                              className="btn-secondary shrink-0 flex items-center justify-center w-11 px-0 py-2 text-muted hover:text-white disabled:opacity-40"
                              title={tr('gal_cancel')}
                              aria-label={tr('gal_cancel_delete')}
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => setConfirmingId(d.id)}
                            className="btn-secondary shrink-0 flex items-center justify-center w-11 px-0 py-2 text-danger-fg hover:!bg-danger/15 hover:!border-danger/40"
                            title={tr('gal_delete_title')}
                            aria-label={tr('gal_delete_named').replace('{name}', d.design_name)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </>
                    }
                  />
                )
              })}
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted">
              <Loader2 size={28} className="animate-spin text-primary" />
              <p className="text-[11px] font-bold uppercase tracking-widest">{tr('gal_loading')}</p>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <p className="text-[11px] font-black text-danger-fg uppercase tracking-widest">{tr('gal_error')}</p>
              <p className="text-[11px] text-muted max-w-sm">{error}</p>
            </div>
          )}

          {!loading && !error && filtered.length === 0 && !(hasWorkshop && search.trim()) && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted text-center">
              <PackageOpen size={30} className="opacity-30" />
              <p className="text-[11px] font-bold uppercase tracking-widest">
                {designs.length === 0 && !search.trim() ? tr('gal_empty_none') : tr('gal_empty_filter')}
              </p>
              {designs.length === 0 && !search.trim() && (
                <p className="text-[10px] text-muted max-w-xs">
                  {tr('gal_empty_hint')}
                </p>
              )}
            </div>
          )}

        </div>

        {/* Footer count */}
        {!loading && !error && (
          <div className="px-5 sm:px-6 py-3 border-t border-white/5 flex items-center justify-between">
            <p className="text-[9px] font-black text-muted uppercase tracking-widest">
              {tr(designs.length === 1 ? 'gal_count_one' : 'gal_count').replace('{shown}', filtered.length).replace('{total}', designs.length)}
            </p>
            <p className="text-[9px] text-muted font-medium hidden sm:block">{tr('gal_copy_hint')}</p>
          </div>
        )}
      </div>
    </div>
  )
}
