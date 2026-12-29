import { useState, useMemo } from 'react'
import { FileText, Download, Save, Trash2, Box, Wrench, DollarSign, Layers, Package, X, Copy, ShieldCheck, Lock } from 'lucide-react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { formatMoney, formatThickness } from '../lib/formatLocale.js'
import { localizePieceName } from '../engine/pieceNames.js'
import { api } from '../api/client.js'
import CutListTable from './CutListTable.jsx'
import ValidationReport from './ValidationReport.jsx'
import { calculateCostEstimation } from '../data/materials.js'
import { GALLERY_CATEGORIES, suggestCategory } from '../data/galleryCategories.js'
import { localizeAdjustment } from '../engine/adjustmentMessages.js'
import { localizeApiError } from '../engine/apiErrors.js'
import { countPieces } from '../lib/pieceCount.js'
import { plateOverflow, plateOverflowLabel, plateOverflowTitle } from '../engine/plateFit.js'
import { shopPlateOf } from '../engine/constants.js'
// ★ 2026-10-10: guard de viabilidad extraído a módulo compartido (SSOT cliente).
//   Lo usan ResultPanel (este botón) y el botón "Guardar en Galería" del visor 3D.
import { evaluateViability } from '../engine/viabilityGate.js'

// ─── Save as Viable Design ──────────────────────────────────────────────────
function SaveViableButton({ design, t }) {
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(null) // { type: 'ok' | 'error', msg }
  const [category, setCategory] = useState(() => suggestCategory(design?.configuration?.moduleType))

  const { viable, reason } = useMemo(() => evaluateViability(design), [design])

  const blockedMsg = {
    validation_missing:    t('viable_blocked_novalidation') || 'Sin validación estructural del servidor. Regenerá el diseño.',
    errors:                t('viable_blocked_errors')       || 'El diseño tiene errores estructurales. Corregilos antes de archivarlo.',
    critical_adjustments:  t('viable_blocked_critical')     || 'Hay desviaciones críticas de fabricación (piezas fuera de chapa).',
  }[reason]

  async function handleSave() {
    if (!viable || saving) return
    const suggested = `${design.configuration?.moduleType || 'Módulo'} ${design.dimensions?.external?.width || ''}x${design.dimensions?.external?.height || ''}`.trim()
    const name = window.prompt(t('viable_name_prompt') || 'Nombre del diseño verificado:', suggested)
    if (!name || !name.trim()) return

    setSaving(true)
    setStatus(null)
    try {
      await api.saveViableDesign(name.trim(), design.configuration, category || null)
      setStatus({ type: 'ok', msg: t('viable_saved') || 'Guardado en la Biblioteca Verificada.' })
    } catch (err) {
      // ★ 2026-07-26: se traduce por código de dominio del backend. Antes se mostraba
      //   `err.message` tal cual — español a usuarios PT/EN.
      setStatus({ type: 'error', msg: localizeApiError(err, lang) || 'No pudimos guardar el diseño verificado.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2">
      {viable && (
        <label className="flex items-center gap-2 bg-surface-3/40 px-3 py-2 rounded-xl border border-white/5">
          <span className="text-[9px] font-black text-muted uppercase tracking-widest shrink-0">{t('gallery_category') || 'Categoría'}</span>
          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
            className="flex-1 bg-transparent text-white text-[11px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
          >
            <option value="" className="bg-[#151518]">{t('gallery_uncategorized') || 'Sin clasificar'}</option>
            {GALLERY_CATEGORIES.map(c => (
              <option key={c.value} value={c.value} className="bg-[#151518]">{t('cat_' + c.value)}</option>
            ))}
          </select>
        </label>
      )}

      <button
        onClick={handleSave}
        disabled={!viable || saving}
        title={viable ? (t('save_viable_hint') || 'Archivar en la Biblioteca Verificada') : blockedMsg}
        aria-disabled={!viable || saving}
        className={`w-full h-14 flex items-center justify-center gap-3 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border transition-all
          ${viable
            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/25 hover:border-emerald-400/70 shadow-xl shadow-emerald-500/10 hover:shadow-emerald-500/25 active:scale-[0.98]'
            : 'bg-surface-3/30 text-muted border-white/5 cursor-not-allowed'}`}
      >
        {saving
          ? <span className="w-5 h-5 border-3 border-emerald-300/30 border-t-emerald-300 rounded-full animate-spin" aria-hidden="true" />
          : <>
              {viable ? <ShieldCheck size={18} /> : <Lock size={16} />}
              {t('save_viable_design') || 'Guardar como Diseño Viable'}
            </>
        }
      </button>

      {!viable && blockedMsg && (
        <p className="text-[10px] text-muted font-medium text-center leading-snug px-2">{blockedMsg}</p>
      )}

      {status && (
        <p className={`text-[10px] font-bold text-center leading-snug px-2 ${status.type === 'ok' ? 'text-emerald-300' : 'text-error'}`}>
          {status.msg}
        </p>
      )}
    </div>
  )
}

// ─── Cost Card ──────────────────────────────────────────────────────────────
function CostCard({ label, value, accent = false, sub }) {
  return (
    <div className={`p-4 rounded-2xl border transition-all ${accent ? 'bg-primary/10 border-primary/30' : 'bg-surface-3/40 border-white/5'}`}>
      <p className="text-[9px] text-muted font-black uppercase tracking-widest mb-1.5">{label}</p>
      <p className={`text-sm font-black tracking-tight ${accent ? 'text-primary' : 'text-white'}`}>{value}</p>
      {sub && <p className="text-[9px] text-muted mt-1">{sub}</p>}
    </div>
  )
}

// ─── Hardware BOM Section ───────────────────────────────────────────────────
function HardwareBOM({ hardware, t }) {
  if (!hardware?.length) return null
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Wrench size={14} className="text-primary" />
        <h4 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">{t('hardware_bom') || 'Hardware (BOM)'}</h4>
      </div>
      <div className="space-y-2">
        {hardware.map((item, i) => (
          <div key={i} className="flex items-center justify-between py-2.5 px-4 bg-surface-3/30 rounded-xl border border-white/5">
            <div>
              <p className="text-[11px] font-bold text-white">{item.type}</p>
              <p className="text-[9px] text-muted">{item.description}</p>
            </div>
            <span className="text-[11px] font-black text-primary font-mono">
              {item.quantity} {item.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Cost Estimation Panel ──────────────────────────────────────────────────
function CostEstimationPanel({ design, t }) {
  const { lang } = usePreferences()
  const materialId = design?.configuration?.materialId || 'mdf_18'
  const cost = calculateCostEstimation(design, materialId)
  if (!cost) return <p className="text-muted text-sm text-center py-8">{t('no_cost_data') || 'No cost data available'}</p>

  const fmt = (v) => formatMoney(v, lang)

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Total */}
      <div className="p-5 bg-gradient-to-br from-primary/15 to-primary/5 rounded-2xl border border-primary/30">
        <p className="text-[9px] text-primary font-black uppercase tracking-widest mb-1">{t('estimated_total') || 'Estimated Manufacturing Cost'}</p>
        <p className="text-3xl font-black text-white tracking-tight">{fmt(cost.total)}</p>
        <p className="text-[10px] text-muted mt-1">{t('cost_disclaimer') || 'Estimate based on material area, hardware, and labor'}</p>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-2 gap-3">
        <CostCard
          label={t('material_cost') || 'Material'}
          value={fmt(cost.material.cost)}
          sub={`${cost.material.totalAreaM2} m² × $${cost.material.costPerM2}/m²`}
        />
        <CostCard
          label={t('waste_cost') || 'Waste'}
          value={fmt(cost.waste.cost)}
          sub={`${cost.waste.percent}% waste`}
        />
        <CostCard
          label={t('hardware_cost') || 'Hardware'}
          value={fmt(cost.hardware.cost)}
          sub={`${cost.hardware.items.length} items`}
        />
        <CostCard
          label={t('edge_cost') || 'Edge Banding'}
          value={fmt(cost.edgeBanding.cost)}
          sub={`${cost.edgeBanding.totalMeters} m`}
        />
        <CostCard
          label={t('labor_cost') || 'Labor'}
          value={fmt(cost.labor.cost)}
          sub="~30% of material"
        />
        <CostCard
          label={t('weight_estimate') || 'Weight'}
          value={`${cost.weight.kg} kg`}
          sub={`${cost.plates.count} plates`}
        />
      </div>

      {/* Material info */}
      <div className="p-3 bg-surface-3/40 rounded-xl border border-white/5 flex items-center gap-3">
        <Package size={14} className="text-primary shrink-0" />
        <p className="text-[10px] text-muted">
          <span className="text-white font-bold">{cost.material.name}</span> — {cost.material.totalAreaM2} m² net · {cost.plates.count} {t('plates') || 'plates'} · {cost.waste.percent}% {t('waste') || 'waste'}
        </p>
      </div>
    </div>
  )
}

// ─── Nesting Summary ────────────────────────────────────────────────────────
function NestingSummary({ nesting }) {
  if (!nesting?.length) return null
  return (
    <div className="grid grid-cols-2 gap-3 mt-4">
      {nesting.map((group, i) => (
        <div key={i} className="p-3 bg-surface-3/40 rounded-xl border border-white/5">
          <p className="text-[9px] text-muted font-black uppercase tracking-widest mb-1">{group.thickness}mm Panels</p>
          <p className="text-sm font-black text-white">{group.plateCount} {group.plateCount === 1 ? 'plate' : 'plates'}</p>
          <div className="mt-2 h-1.5 bg-surface-4 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${Math.round(group.overallEfficiency * 100)}%` }}
            />
          </div>
          <p className="text-[9px] text-muted mt-1">{Math.round(group.overallEfficiency * 100)}% efficiency</p>
        </div>
      ))}
    </div>
  )
}

// ─── Tab Button ─────────────────────────────────────────────────────────────
const TAB_ITEMS = [
  { id: 'summary', icon: Layers,     labelKey: 'tab_summary' },
  { id: 'cutlist', icon: FileText,   labelKey: 'tab_cutlist' },
  { id: 'cost',    icon: DollarSign, labelKey: 'tab_cost' },
]

// ─── Main ResultPanel ───────────────────────────────────────────────────────
export default function ResultPanel({ design, designTotals = null, onSave, loadingSave, onDeleteModule, onDeletePiece, selectedPieceIds, onSelectPieces, onDownloadJson }) {
  const { lang, unit, format, t, convert, setClipboardModule } = usePreferences()
  const [activeTab, setActiveTab] = useState('summary')

  if (!design) return null

  const { pieces = [], configuration: cfg = {}, dimensions: dims = {}, hardware = [], nesting = [], cutList = [] } = design

  const totalArea = pieces.reduce((acc, p) => acc + (p.width * p.height * (p.quantity || 1)), 0) / 1000000

  return (
    <div className="card space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black text-white uppercase tracking-widest">{t('design_summary')}</h3>
            <span className="px-2 py-0.5 bg-primary/10 text-primary text-[9px] font-black uppercase rounded-full border border-primary/20">
              {cfg.moduleType || 'standard'}
            </span>
          </div>
          <p className="text-[10px] text-muted font-bold tracking-tight opacity-60">ID: {design.id}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              const { id, ...cleanModule } = design;
              setClipboardModule(cleanModule);
            }}
            className="p-2.5 text-muted hover:text-white bg-surface-3/50 hover:bg-surface-4 rounded-xl transition-all border border-white/5"
            title={t('copy') || 'Copiar Configuración'}
          >
            <Copy size={16} />
          </button>
          <button
            onClick={() => onDeleteModule(design.id)}
            className="p-2.5 text-muted hover:text-error bg-surface-3/50 hover:bg-error/10 rounded-xl transition-all border border-white/5"
            title={t('delete_module')}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* ── Tab Bar ─────────────────────────────────────────────────────── */}
      <div className="flex gap-1 bg-surface-3/50 p-1 rounded-xl border border-white/5" role="tablist">
        {TAB_ITEMS.map(({ id, icon: Icon, labelKey }) => (
          <button
            key={id}
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all
              ${activeTab === id ? 'bg-primary text-black shadow-sm' : 'text-muted hover:text-white hover:bg-surface-2'}`}
          >
            <Icon size={12} /> {t(labelKey) || id}
          </button>
        ))}
      </div>

      {/* ── Tab Content ─────────────────────────────────────────────────── */}
      {activeTab === 'summary' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: t('width'),  val: format(dims.external?.width) },
              { label: t('height'), val: format(dims.external?.height) },
              { label: t('depth'),  val: format(dims.external?.depth) },
              { label: 'Material',  val: `${totalArea.toFixed(2)} m²` }
            ].map((m, i) => (
              <div key={i} className="bg-surface-3/40 p-4 rounded-2xl border border-white/5 group hover:border-primary/20 transition-all">
                <p className="text-[9px] text-muted font-black uppercase tracking-widest mb-1.5 group-hover:text-primary transition-colors">{m.label}</p>
                <p className="text-sm font-black text-white tracking-tight">{m.val}</p>
              </div>
            ))}
          </div>

          {/* Desviaciones del pedido — va ANTES de la validación estructural: si el
              motor tuvo que alterar lo que pidió el cliente (p. ej. menos gavetas de
              las solicitadas), esa es la información más urgente de toda la pantalla.
              Nunca debe corregirse en silencio. */}
          {Array.isArray(design.specAdjustments) && design.specAdjustments.length > 0 && (
            <div className="space-y-2">
              {design.specAdjustments.map((a, i) => {
                const critical = a.severity === 'critical'
                const warning  = a.severity === 'warning'
                const tone = critical
                  ? 'bg-red-500/10 border-red-500/40'
                  : warning ? 'bg-amber-500/10 border-amber-500/40'
                            : 'bg-sky-500/10 border-sky-500/30'
                const dot = critical ? 'bg-red-400' : warning ? 'bg-amber-400' : 'bg-sky-400'
                const title = critical
                  ? (t('spec_changed') || 'Se modificó tu pedido')
                  : warning ? (t('spec_notice') || 'Aviso de fabricación')
                            : (t('spec_adjusted') || 'Ajuste aplicado')
                return (
                  <div key={i} className={`p-4 rounded-2xl border flex items-start gap-3 ${tone}`}>
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dot}`} />
                    <div className="min-w-0">
                      <p className="text-[10px] font-black text-white uppercase tracking-widest leading-none mb-1">
                        {title}
                        {a.requested !== undefined && a.applied !== undefined && (
                          <span className="ml-2 font-mono text-[10px] text-white/70 tracking-normal">
                            {String(a.requested)} → {String(a.applied)}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-white/75 font-medium leading-snug">{localizeAdjustment(a, lang)}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Validation — BUG FIX (Recovery item a): real structural validator output
              from the server, replacing the previous hardcoded "all checks passed" message. */}
          {design.validation
            ? <ValidationReport validation={design.validation} />
            : (
              <div className="p-4 bg-surface-3/40 rounded-2xl border border-white/5 flex items-center gap-4">
                <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center">
                  <Box size={14} className="text-muted" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-muted uppercase tracking-widest leading-none mb-1">{t('validation_unavailable') || 'Validation unavailable'}</p>
                  <p className="text-[10px] text-muted font-medium">{t('validation_unavailable_desc') || 'No structural validation data for this design.'}</p>
                </div>
              </div>
            )
          }

          {/* Pieces summary table */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-primary" />
              <h4 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">{t('cut_list')}</h4>
              <span className="text-[9px] font-black text-muted uppercase tracking-widest bg-surface-3/50 px-2 py-0.5 rounded-full border border-white/5">
                {countPieces(design)} {t('pieces')}
              </span>
            </div>
            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full text-left border-separate border-spacing-y-2">
                <thead>
                  <tr className="text-[9px] font-black text-muted uppercase tracking-[0.2em]">
                    <th className="pb-2 pl-4">{t('piece_name')}</th>
                    <th className="pb-2 text-center">{t('qty')}</th>
                    <th className="pb-2 text-right">{t('w')} ({unit.toUpperCase()})</th>
                    <th className="pb-2 text-right">{t('h')} ({unit.toUpperCase()})</th>
                    <th className="pb-2 text-right pr-2">{t('thickness')}</th>
                    <th className="pb-2 w-8" />
                  </tr>
                </thead>
                <tbody>
                  {pieces.map((p, idx) => {
                    const pKey = `${design.id}::${p.type}::${(p.name || '').replace(/\s+/g, '_')}`
                    const isSelected = selectedPieceIds instanceof Set
                      ? selectedPieceIds.has(pKey)
                      : Array.isArray(selectedPieceIds) && selectedPieceIds.includes(pKey)
                    const plateIssue = plateOverflow(p.width, p.height, shopPlateOf(cfg))
                    const exceedsMdf = plateIssue !== null
                    return (
                    <tr
                      key={idx}
                      onClick={() => onSelectPieces && onSelectPieces(new Set([pKey]))}
                      className={`group transition-all cursor-pointer border border-white/5 ${
                        exceedsMdf
                          ? 'bg-amber-500/15 border-l-4 border-amber-400 font-bold'
                          : isSelected
                          ? 'bg-primary/20 border-primary/40 shadow-[0_0_12px_rgba(245,166,35,0.15)]'
                          : 'bg-surface-3/30 hover:bg-surface-3'
                      }`}
                      title={exceedsMdf ? plateOverflowTitle(plateIssue, shopPlateOf(cfg)) : 'Click para resaltar en 3D'}
                    >
                      <td className="py-3.5 pl-4 rounded-l-2xl">
                        <div className="flex items-center gap-3">
                          <span className={`w-1.5 h-6 rounded-full transition-all ${
                            isSelected       ? 'bg-primary shadow-[0_0_8px_rgba(245,166,35,0.6)]' :
                            p.type === 'lateral' ? 'bg-primary' :
                            p.type === 'drawer_front' ? 'bg-[#00BFFF]' :
                            p.type === 'standard_door' ? 'bg-[#FFA500]' :
                            'bg-subtle/30'
                          }`} />
                          <span className={`text-[11px] font-black tracking-tight uppercase transition-colors ${isSelected ? 'text-primary' : 'text-white group-hover:text-primary'}`}>{localizePieceName(p.name, lang)}</span>
                          {exceedsMdf && (
                            <span className="ml-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                              {plateOverflowLabel(plateIssue, shopPlateOf(cfg))}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 text-center text-[11px] font-black text-white/60">{p.quantity}</td>
                      <td className={`py-3.5 text-right text-[11px] font-mono font-bold tracking-tighter ${exceedsMdf ? 'text-amber-400 font-black' : 'text-white'}`}>{convert(p.width)}</td>
                      <td className={`py-3.5 text-right text-[11px] font-mono font-bold tracking-tighter ${exceedsMdf ? 'text-amber-400 font-black' : 'text-white'}`}>{convert(p.height)}</td>
                      <td className="py-3.5 text-right pr-2 text-[10px] font-black text-muted">{formatThickness(p.thickness, unit, lang)}</td>

                      <td className="py-3.5 pr-3 rounded-r-2xl">
                        <button
                          onClick={e => { e.stopPropagation(); onDeletePiece && onDeletePiece(design.id, p.id) }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-muted hover:text-error hover:bg-error/10 transition-all"
                          title={t('cl_delete_piece')}
                        >
                          <X size={11} />
                        </button>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Hardware BOM */}
          <HardwareBOM hardware={hardware} t={t} />

          {/* Nesting */}
          <NestingSummary nesting={nesting} />
        </div>
      )}

      {activeTab === 'cutlist' && (
        <div className="animate-in fade-in duration-300">
          <CutListTable
            cutList={cutList.length ? cutList : pieces}
            selectedPieceIds={selectedPieceIds}
            onSelectPiece={onSelectPieces}
            onDeletePiece={onDeletePiece ? (pieceId) => onDeletePiece(design.id, pieceId) : null}
            moduleId={design.id}
            plate={shopPlateOf(cfg)}
          />
          {(!cutList?.length && !pieces.length) && (
            <p className="text-muted text-sm text-center py-8">{t('cutlist_from_pieces') || 'Cut list data not available.'}</p>
          )}
        </div>
      )}

      {activeTab === 'cost' && (
        <>
          {/* ★ 2026-12-27 (Tarea 6 · B): el TOTAL del diseño es el mismo valor del encabezado (lib/designTotals). */}
          <div data-testid="resumo-design-total" className="p-4 bg-surface-3/40 rounded-2xl border border-amber-500/30 flex items-center justify-between">
            <span className="text-[9px] font-black uppercase tracking-widest text-amber-400">{t('design_total_quote') || 'Total do design (cotação)'}</span>
            <span className="text-sm font-mono font-black text-white tabular-nums">
              {designTotals ? `${formatMoney(designTotals.total, lang)} · ${designTotals.moduleCount} ${t('pd_mod')} · ${designTotals.pieceCount} ${t('pd_pieces_short')}` : t('pd_calculating')}
            </span>
          </div>
          {/* ★ Ronda 2A · corrección C2: la bancada es una línea propia del presupuesto (PricingEngine) y se ve
              aquí, junto al total del diseño. El panel de costos de abajo (modelo propio) no se reescribe: Fase 3. */}
          {designTotals?.quote?.countertop?.m2 > 0 && (
            <div data-testid="resumo-bancada-externa" className="p-4 bg-surface-3/40 rounded-2xl border border-white/10 flex items-center justify-between">
              <span className="text-[9px] font-black uppercase tracking-widest text-muted">
                {t('pd_countertop_line')} · {designTotals.quote.countertop.m2} m²
              </span>
              <span className="text-sm font-mono font-black text-white tabular-nums">{formatMoney(designTotals.quote.countertop.cost, lang)}</span>
            </div>
          )}
          <CostEstimationPanel design={design} t={t} />
        </>
      )}

      {/* ── Save Button ─────────────────────────────────────────────────── */}
      <div className="pt-6 border-t border-white/5 space-y-3">
        <button
          onClick={onSave}
          disabled={loadingSave}
          className="w-full btn-primary h-14 flex items-center justify-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] shadow-xl shadow-primary/10 hover:shadow-primary/30 transition-all active:scale-[0.98]"
        >
          {loadingSave
            ? <span className="w-5 h-5 border-3 border-black/30 border-t-black rounded-full animate-spin" aria-hidden="true" />
            : <><Save size={18} /> {t('save_project')}</>
          }
        </button>

        {/* ★ 2026-10-10: JSON completo del proyecto (módulos + despiece) con un clic */}
        {typeof onDownloadJson === 'function' && (
          <button
            type="button"
            onClick={onDownloadJson}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-surface-3/40 text-[10px] font-black uppercase tracking-[0.2em] text-white/70 hover:text-primary hover:border-primary/30 transition-all"
          >
            <Download size={15} /> {t('download_project_json', 'Descargar JSON del proyecto')}
          </button>
        )}

        {/* Biblioteca Verificada — solo se habilita con diseño VALIDADO sin
            errores ni desviaciones críticas. El backend revalida igualmente. */}
        <SaveViableButton design={design} t={t} />
      </div>
    </div>
  )
}
