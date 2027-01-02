import { useState, useEffect, useId, useCallback, useRef } from 'react'
import { Sliders, MessageSquare, RotateCcw, Zap, Box, Info, Bot, Lock, Crown } from 'lucide-react'
import { usePreferences, mmPerUnit, stepForUnit } from '../context/PreferencesContext.jsx'
import { useUser } from '../context/UserContext.jsx'
import { MATERIALS_DB } from '../data/materials.js'
import { trackEvent, EVENTS } from '../lib/analytics.js'
import { AEREO_MOUNT, DIMENSION_WARNINGS_BLOCK } from '../engine/domainConstants.js'
import { getDimensionWarnings, WARNING_CODES } from '../engine/dimensionWarnings.js'
import { DEFAULTS, hydrateForm, markDirty } from '../lib/formState.js'
import { api } from '../api/client.js'
import DisabledReason from './DisabledReason.jsx'
import { localizeAdjustment } from '../engine/adjustmentMessages.js'
import { shelfHintText, shelfLockedChange } from '../lib/shelfHint.js'
import { tieRailPlan } from '../lib/tieRailPlan.js'

// ─── FIELD ────────────────────────────────────────────────────────────────────
// Flexible numeric input: allows clearing and re-typing without state locking.
// Uses a local string state; syncs to model only on blur or valid entry.

const FIELD = ({ label, name, value, onChange, type = 'number', min, max, step = 1, suffix = '', disabled = false, describedBy = undefined }) => {
  const { t } = usePreferences()
  const id = useId()
  const hintId = useId()
  const isFocused = useRef(false)
  // Local draft value as string so user can freely clear and retype
  const [draft, setDraft] = useState(String(value ?? ''))
  // FIX #9: el clamp/restore en handleBlur era silencioso — el input cambiaba
  // de valor sin que el usuario supiera por qué. Este estado guarda un aviso
  // visible y transitorio (se borra solo, o al volver a enfocar el campo).
  const [notice, setNotice] = useState(null)
  const noticeTimer = useRef(null)

  const showNotice = (msg) => {
    setNotice(msg)
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(null), 4000)
  }

  useEffect(() => () => { if (noticeTimer.current) clearTimeout(noticeTimer.current) }, [])

  // Sync from parent when value changes externally (e.g. reset, load project)
  // BUT: skip if we are currently typing to avoid "snapping" or "cursor jumping"
  useEffect(() => {
    if (!isFocused.current) {
      setDraft(String(value ?? ''))
    }
  }, [value])

  const handleChange = (e) => {
    setDraft(e.target.value)
    if (type === 'number') {
      const num = parseFloat(String(e.target.value).replace(',', '.'))   // coma decimal (pt-BR/es)
      if (!isNaN(num)) {
        onChange(name, num)
      }
    } else {
      onChange(name, e.target.value)
    }
  }

  const handleBlur = () => {
    isFocused.current = false
    if (type === 'number') {
      const num = parseFloat(String(draft).replace(',', '.'))
      if (isNaN(num)) {
        // Restore last valid value from parent — pero ahora avisando.
        setDraft(String(value ?? ''))
        showNotice(t('fld_invalid').replace('{value}', `${value ?? '0'}${suffix}`))
      } else {
        const clamped = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, num))
        setDraft(String(clamped))
        onChange(name, clamped)
        if (clamped !== num) {
          showNotice(t(clamped === (min ?? -Infinity) ? 'fld_adjusted_min' : 'fld_adjusted_max').replace('{limit}', `${clamped === (min ?? -Infinity) ? min : max}${suffix}`))
        } else {
          setNotice(null)
        }
      }
    }
  }

  return (
    <div>
      <label htmlFor={id} className="label flex justify-between">
        {label}
        {suffix && <span className="text-primary/60 text-[9px] font-black uppercase tracking-tighter" aria-hidden="true">{suffix}</span>}
      </label>
      <input
        id={id}
        className={"input-field w-full focus-visible:ring-2 focus-visible:ring-primary focus:outline-none" + (notice ? ' ring-1 ring-amber-400/60' : '') + (disabled ? ' opacity-50 cursor-not-allowed' : '')}
        type={type === 'number' ? 'text' : type}
        inputMode={type === 'number' ? 'decimal' : undefined}
        name={name}
        value={draft}
        min={min}
        max={max}
        step={step}
        aria-describedby={notice ? hintId : describedBy}
        disabled={disabled}
        aria-disabled={disabled || undefined}
        onChange={handleChange}
        onFocus={() => { isFocused.current = true; setNotice(null); if (noticeTimer.current) clearTimeout(noticeTimer.current) }}
        onBlur={handleBlur}
      />
      {notice && (
        <p id={hintId} role="status" aria-live="polite"
          className="text-[9px] text-amber-400 mt-1 leading-tight">
          {notice}
        </p>
      )}
    </div>
  )
}

// ─── SELECT ───────────────────────────────────────────────────────────────────

const SELECT = ({ label, name, value, onChange, options }) => {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <select
          id={id}
          className="input-field w-full focus-visible:ring-2 focus-visible:ring-primary focus:outline-none appearance-none cursor-pointer pr-8"
          name={name} value={value}
          onChange={e => {
            const raw = e.target.value
            // Parse numeric strings to numbers so server engine receives the correct type
            const parsed = raw !== '' && !isNaN(Number(raw)) ? Number(raw) : raw
            onChange(name, parsed)
          }}
        >
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
          <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1 1L5 5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>
    </div>
  )
}

// ─── TOGGLE ───────────────────────────────────────────────────────────────────

const TOGGLE = ({ label, name, value, onChange }) => (
  <div className="flex items-center justify-between py-2">
    <span className="text-[11px] text-white/80 font-black uppercase tracking-widest" id={`label-${name}`}>{label}</span>
    <button
      role="switch"
      aria-checked={value}
      aria-labelledby={`label-${name}`}
      onClick={() => onChange(name, !value)}
      className={`w-10 h-6 rounded-full transition-all relative focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D] ${value ? 'bg-primary shadow-[0_0_12px_rgba(245,166,35,0.4)]' : 'bg-surface-3'}`}
    >
      <span className={`absolute top-1 left-0 w-4 h-4 bg-white rounded-full transition-transform shadow-md ${value ? 'translate-x-5' : 'translate-x-1'}`} />
    </button>
  </div>
)

// ─── DRAWER LAYOUT BUTTONS ────────────────────────────────────────────────────

const DrawerLayoutButtons = ({ value, onChange, t }) => {
  const options = [
    { value: 'left',       label: t('drawer_layout_left')   },
    { value: 'vertical',   label: t('drawer_layout_center') },
    { value: 'right',      label: t('drawer_layout_right')  },
    { value: 'horizontal', label: t('drawer_layout_horizontal') || '2×2' },
  ]
  return (
    <div>
      <p className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-2">{t('drawer_layout')}</p>
      <div className="flex gap-2">
        {options.map(opt => (
          <button
            key={opt.value}
            onClick={() => onChange('drawerLayout', opt.value)}
            className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${value === opt.value
                ? 'bg-primary text-black border-primary shadow-[0_0_12px_rgba(245,166,35,0.35)]'
                : 'bg-surface-3 text-muted border-white/5 hover:border-primary/30 hover:text-white'}`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── PEDESTAL SIDE BUTTONS ────────────────────────────────────────────────────
// ★ F2 2026-07-23: segmented control para pedestalSide (desk) — mismo patrón
// visual que DrawerLayoutButtons (pill buttons, bg-primary activo, focus ring).

const PedestalSideButtons = ({ value, onChange, t }) => {
  const options = [
    { value: 'left',  label: t('pedestal_left',  'Izquierda') },
    { value: 'right', label: t('pedestal_right', 'Derecha')   },
  ]
  return (
    <div>
      <p className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-2">{t('pedestal_side', 'Lado del gavetero')}</p>
      <div className="flex gap-2" role="group" aria-label={t('pedestal_side', 'Lado del gavetero')}>
        {options.map(opt => (
          <button
            key={opt.value}
            aria-pressed={value === opt.value}
            onClick={() => onChange('pedestalSide', opt.value)}
            className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary
              ${value === opt.value
                ? 'bg-primary text-black border-primary shadow-[0_0_12px_rgba(245,166,35,0.35)]'
                : 'bg-surface-3 text-muted border-white/5 hover:border-primary/30 hover:text-white'}`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// ★ PROTECTED: Drawer presets — quick configurations for common drawer layouts
const DRAWER_PRESETS = [
  { label: '2+2', numDrawers: 4, drawerLayout: 'horizontal', desc: '2 izq + 2 der' },
  { label: '3+3', numDrawers: 6, drawerLayout: 'horizontal', desc: '3 izq + 3 der' },
  { label: '4 Centro', numDrawers: 4, drawerLayout: 'vertical', desc: '4 centradas' },
  { label: '3 Centro', numDrawers: 3, drawerLayout: 'vertical', desc: '3 centradas' },
]

const DrawerPresets = ({ onChange, t }) => (
  <div>
    <p className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-2">{t('drawer_presets') || 'Presets de Gavetas'}</p>
    <div className="grid grid-cols-4 gap-1.5">
      {DRAWER_PRESETS.map(preset => (
        <button
          key={preset.label}
          onClick={() => {
            onChange('numDrawers', preset.numDrawers)
            onChange('drawerLayout', preset.drawerLayout)
          }}
          className="py-2 px-1 rounded-xl text-[9px] font-black uppercase tracking-wider border bg-surface-3 text-muted border-white/5 hover:border-primary/30 hover:text-white hover:bg-surface-4 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          title={preset.desc}
        >
          {preset.label}
        </button>
      ))}
    </div>
  </div>
)

// ─── Sincronía espesor/material (2026-12-27, Tarea 5 · Problema A) ────────────
// Un material admite un espesor si lo lista en `thicknesses` (catálogo) o si su espesor único coincide.
// Antes, los MDF sin `thicknesses` caían en el fallback [15,18,25] y aceptaban cualquier espesor.
const materialSupportsThickness = (mat, t) =>
  mat.thicknesses ? mat.thicknesses.includes(t) : mat.thickness === t

// Material equivalente para el nuevo espesor: misma familia y mismo acabado (textureLabel), luego mdf_<t>.
// (MATERIALS_DB no copia `manufacturer` de los tableros de catálogo: no se usa como criterio.)
const findEquivalentMaterial = (from, t) => {
  const ok = MATERIALS_DB.filter(m => materialSupportsThickness(m, t))
  return ok.find(m => m.category === from.category && m.textureLabel === from.textureLabel)
    || ok.find(m => m.id === `mdf_${t}`)
    || ok.find(m => m.category === from.category)
    || ok[0]
}

// ─── DEFAULTS ─────────────────────────────────────────────────────────────────

// ─── InputPanel ───────────────────────────────────────────────────────────────

// ★ Ronda 2A · corrección C3: el aviso dice lo que el despiece trae (cantidad y alto reales del motor).
function tieInfoText(t, plan) {
  // ★ 2027-01-02: con piedra y gavetas a ras, la frontal de apoyo tiene su propio alto (más bajo que la trasera).
  if (plan.stoneFront) return t('tie_info_stone').replace('{h}', String(plan.height)).replace('{fh}', String(plan.frontHeight))
  return t(plan.count === 1 ? 'tie_info_1' : 'tie_info_2').replace('{h}', String(plan.height))
}

export default function InputPanel({ onGenerate, loading, currentConfig, onUpdateConfig, formSeed = null, moduleId = undefined, disabledReason = null, formState = null, currentAdjustments = null }) {
  const { t, unit, convert, lang } = usePreferences()
  const { isFree, allowedThicknesses } = useUser()
  const [mode,   setMode]   = useState('manual')
  const [nlText, setNlText] = useState('')
  // ★ 2026-12-27 (Tarea 5b) — con `formState` (App) el estado sobrevive al desmontaje de la pestaña;
  //   sin él, el componente conserva su estado local (uso aislado/tests).
  const [localParams, setLocalParams] = useState({ ...DEFAULTS })
  const localDirty = useRef(new Set())
  const localSeed = useRef(null)
  const params    = formState ? formState.params : localParams
  const setParams = formState ? formState.setParams : setLocalParams
  const dirty     = formState ? formState.dirty : localDirty.current
  const seedTokenRef = formState ? formState.seedTokenRef : localSeed
  // ★ PROTECTED: Edit mode toggle — prevents accidental modification of existing modules
  const [editMode, setEditMode] = useState(false)
  // ★ F3: atajo "Cuadrado" del panel plano (W = H). Estado de UI, no va al motor.
  const [panelSquare, setPanelSquare] = useState(false)

  const selectedMaterial = MATERIALS_DB.find(m => m.id === params.materialId) || MATERIALS_DB[1]
  const thicknessOptions = selectedMaterial.thicknesses
    ? selectedMaterial.thicknesses.map(t => ({ value: t, label: `${t}mm` }))
    : [
        { value: 15, label: '15mm' },
        { value: 18, label: '18mm' },
        { value: 25, label: '25mm' },
      ]

  // ★ 2026-12-27 — aviso inline cuando el material se ajusta al cambiar el espesor (nunca en silencio).
  const [syncNotice, setSyncNotice] = useState(null)

  // Sync from parent module selection ONLY when entering edit mode
  useEffect(() => {
    if (editMode && currentConfig) {
      setParams(p => ({ ...p, ...currentConfig }))
    }
  }, [currentConfig, editMode])

  // When selected module changes, exit edit mode (user must explicitly re-enter)
  // ★ FIX 2026-10-09 (piloto): la dependencia era `currentConfig?.id || currentConfig`.
  //   `configuration` no tiene `id`, así que dependía de la IDENTIDAD del objeto: cada
  //   edición crea una config nueva → el panel salía de edición tras el PRIMER cambio
  //   y las siguientes medidas ya no llegaban al módulo. Ahora depende del id del
  //   módulo seleccionado (prop `moduleId`); sin prop, conserva el comportamiento viejo.
  useEffect(() => {
    setEditMode(false)
  }, [moduleId !== undefined ? moduleId : (currentConfig?.id || currentConfig)])

  // ★ FIX [form-sync]: hidrata el formulario con la config del módulo RECIÉN CREADO.
  //   Corre solo cuando cambia el token (una generación nueva), NO en cada selección
  //   de módulo — así se preserva la protección de editMode. Filtra por las claves de
  //   DEFAULTS: la config del engine trae campos internos (specAdjustments, etc.) que
  //   no pertenecen al formulario y contaminarían el próximo payload.
  //   materialId no viene del server (verificado): se deriva del espesor.
  useEffect(() => {
    if (!formSeed?.config || formSeed.token === seedTokenRef.current) return
    seedTokenRef.current = formSeed.token
    if (formSeed.explicit) dirty.clear()   // carga explícita de proyecto: la config cargada es la nueva base
    setParams(prev => hydrateForm(prev, formSeed.config, { dirty, explicit: !!formSeed.explicit, fromForm: !!formSeed.fromForm }))
  }, [formSeed])

  // ★ PROTECTED: Only propagates to parent when editMode is active
  // ★ FIX 2026-10-09 (piloto): `onUpdateConfig` (setState del App) se llamaba DENTRO del
  //   updater de setParams. Los updaters deben ser puros: React los re-ejecuta al
  //   re-renderizar (y 2× en StrictMode) → "Cannot update a component while rendering a
  //   different component" + "Maximum update depth exceeded" al editar medidas en vivo.
  //   El updater no dependía de `prev` para la propagación, así que se saca afuera.
  const setParam = useCallback((k, v) => {
    markDirty(dirty, k)
    setParams(prev => ({ ...prev, [k]: v }))
    if (editMode && currentConfig && onUpdateConfig) {
      onUpdateConfig({ [k]: v })
    }
  }, [editMode, currentConfig, onUpdateConfig])

  // ★ 2026-12-27 — Tarea 5 (Problema A). Cambiar el espesor a uno que el material actual no admite
  //   reemplaza el material por el equivalente de ese espesor, en el mismo cambio, y lo avisa.
  //   Opción elegida: autoajuste + aviso (no se bloquea). El precio sale del materialId resultante.
  const handleThicknessChange = useCallback((name, val) => {
    const nextT = Number(val)
    const cur = MATERIALS_DB.find(m => m.id === params.materialId) || MATERIALS_DB[1]
    if (materialSupportsThickness(cur, nextT)) {
      setSyncNotice(null)
      setParam('thickness', nextT)
      return
    }
    const eq = findEquivalentMaterial(cur, nextT)
    const patch = { thickness: nextT, materialId: eq.id }
    markDirty(dirty, patch)
    setParams(prev => ({ ...prev, ...patch }))
    if (editMode && currentConfig && onUpdateConfig) onUpdateConfig(patch)
    setSyncNotice(`⚠ Material ajustado a ${eq.fallback} por el cambio de espesor.`)
  }, [params.materialId, editMode, currentConfig, onUpdateConfig, setParam])

  const reset = () => { dirty.clear(); setParams({ ...DEFAULTS }); setNlText('') }

  const handleSubmit = () => {
    trackEvent(EVENTS.DESIGN_GENERATED, { mode, isFree })
    if (mode === 'nl') {
      if (!nlText.trim()) return
      onGenerate({ naturalLanguage: nlText })
    } else {
      onGenerate({ params })
    }
  }

  // Unit conversion: display value → internal mm value
  const m = mmPerUnit(unit)
  const setDimParam = useCallback((k, v) => {
    const num = parseFloat(v)
    if (isNaN(num)) return
    const mmValue = Math.round(num * m)
    const minVal = k === 'width' ? 100 : (k === 'depth' ? 100 : 50)
    setParam(k, Math.max(mmValue, minVal))
  }, [m, setParam])

  // ★ F3: dimensiones del panel plano. Sin mínimo de 300mm y con espejo W=H
  //   cuando el atajo Cuadrado está activo.
  const setPanelDim = useCallback((k, v) => {
    const num = parseFloat(v)
    if (isNaN(num)) return
    const mmValue = Math.max(Math.round(num * m), 50)
    const patch = panelSquare ? { width: mmValue, height: mmValue } : { [k]: mmValue }
    markDirty(dirty, patch)
    setParams(prev => ({ ...prev, ...patch }))
    if (editMode && currentConfig && onUpdateConfig) onUpdateConfig(patch)
  }, [m, panelSquare, editMode, currentConfig, onUpdateConfig])

  const isAereo = params.moduleType === 'aereo'
  const isBase  = params.moduleType === 'base'
  // ★ F1 2026-07-19: topología escritorio (vano de piernas + pedestal de gavetas)
  const isDesk  = params.moduleType === 'desk'
  // ★ F3: topología pieza plana suelta.
  const isPanel = params.moduleType === 'panel'
  // ★ ADITIVO 2026-10-29 — plantilla de taller "base con regrueso espejado".
  //   Al elegirla, el formulario carga las medidas del despiece real y fija el
  //   espesor en 15mm (el regrueso de 30mm son 2 capas). El usuario sólo elige
  //   el lado del regrueso y, si quiere, ajusta medidas/puertas.
  const isRegrueso = params.moduleType === 'base_regrueso'

  // ★ 2026-12-27 — la repisa no puede desaparecer en silencio. Con cajones + repisas se consulta al
  //   motor real (POST /design/preflight, debounce) si los cajones dejan vano. Si no hay lugar, el
  //   campo se deshabilita y el motivo queda visible ANTES de «Adicionar módulo». Si la consulta
  //   falla no se bloquea nada (el aviso del resumen y la tarjeta ámbar siguen cubriendo el caso).
  const [shelfBlock, setShelfBlock] = useState(null)
  const preflightKey = (!isDesk && !isPanel && !isRegrueso && params.numShelves > 0 && params.numDrawers > 0)
    ? JSON.stringify(params) : null
  useEffect(() => {
    if (!preflightKey) { setShelfBlock(null); return undefined }
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const r = await api.preflightDesign(JSON.parse(preflightKey))
        if (!cancelled) setShelfBlock(r && r.shelfDropped ? r.shelfDropped : null)
      } catch (e) { if (!cancelled) setShelfBlock(null) }
    }, 350)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [preflightKey])
  // ★ 2026-12-27 — avisos de vano/alto (SOLO AVISO). Cálculo puro: se recalcula con cada cambio de
  //   medidas, divisores o tipo, sin red. Los divisores ocultos (desk, regrueso) no cuentan.
  const dimWarnings = isPanel ? [] : getDimensionWarnings(params, { hasDividers: !isDesk && !isRegrueso })
  const warnSpan = dimWarnings.find(w => w.code === WARNING_CODES.SPAN)
  const warnHeight = dimWarnings.find(w => w.code === WARNING_CODES.HEIGHT)
  const dimWarnText = (w) => t(w.code === WARNING_CODES.SPAN ? 'dim_warn_span' : 'dim_warn_height')
    .replace('{v}', String(w.value)).replace('{l}', String(w.limit))
  // Con DIMENSION_WARNINGS_BLOCK=false (política actual) esto es siempre false: nunca bloquea.
  const blocksByWarnings = DIMENSION_WARNINGS_BLOCK && dimWarnings.length > 0
  const handleModuleTypeChange = useCallback((name, val) => {
    if (val === 'base_regrueso') {
      const patch = {
        moduleType: val,
        width: 1550, height: 770, depth: 530,
        thickness: 15, backThickness: 6,
        materialId: 'mdf_15',
        hasDoors: true, numDoors: 4, doorType: 'hinged',
        puxadorCava45: true,
        baseboard: true, baseboardHeight: 50, baseType: 'recessed',
        numShelves: 0, numDrawers: 0, numDividers: 0,
        hasCountertop: false,
        regrueso_side: params.regrueso_side || 'DERECHO',
      }
      markDirty(dirty, patch)
      setParams(prev => ({ ...prev, ...patch }))
      if (editMode && currentConfig && onUpdateConfig) onUpdateConfig(patch)
      return
    }
    setParam(name, val)
  }, [params.regrueso_side, editMode, currentConfig, onUpdateConfig, setParam])
  // ★ F2 2026-07-23: escritorio simple (sin pedestal) — sin gavetas posibles.
  //   El engine zeroea numDrawers en este estado (DRAWERS_REQUIRE_PEDESTAL);
  //   el UI oculta los controles para que el estado sea inalcanzable.
  const hasPedestal = params.hasPedestal !== false   // undefined = true (retro-compat)
  const deskNoPedestal = isDesk && !hasPedestal

  return (
    <div className="bg-zinc-900/60 backdrop-blur-lg border-r border-zinc-800/50 rounded-2xl p-5 space-y-6">
      {/* Greeting */}
      <div className="flex items-center gap-4 p-4 bg-primary/5 rounded-2xl border border-primary/10">
        <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center shadow-lg shadow-primary/20">
          <Bot size={24} className="text-black" />
        </div>
        <div>
          <h2 className="text-[11px] font-black text-primary uppercase tracking-widest">{t('design_assistant')}</h2>
          <p className="text-[13px] text-white/90 font-medium leading-tight mt-1">
            {t('welcome_title')}
          </p>
        </div>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-1 bg-surface-3/50 p-1 rounded-2xl border border-white/5" role="tablist">
        <button
          role="tab"
          aria-selected={mode === 'nl'}
          onClick={() => setMode('nl')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${mode === 'nl' ? 'bg-primary text-black shadow-lg' : 'text-muted hover:text-white'}`}
        >
          <MessageSquare size={14} aria-hidden="true" /> {t('nl_input')}
        </button>
        <button
          role="tab"
          aria-selected={mode === 'manual'}
          onClick={() => setMode('manual')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${mode === 'manual' ? 'bg-primary text-black shadow-lg' : 'text-muted hover:text-white'}`}
        >
          <Sliders size={14} aria-hidden="true" /> {t('tab_parameters')}
        </button>
      </div>

      {mode === 'manual' ? (
        <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-400">

          {/* ── Typology & Material ────────────────────────────────────────── */}
          <fieldset className="space-y-4">
            <legend className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-4 flex items-center gap-2">
               <Box size={12} /> {t('module_type')} & {t('material_thickness')}
            </legend>
            <div className="grid grid-cols-2 gap-4">
              <SELECT
                label={t('module_type')}
                name="moduleType"
                value={params.moduleType}
                onChange={handleModuleTypeChange}
                options={[
                  { value: 'standard', label: t('standard') },
                  { value: 'base',     label: t('base') },
                  { value: 'aereo',    label: t('aereo') },
                  { value: 'desk',     label: t('desk', 'Escritorio') },
                  { value: 'panel',    label: t('module_panel', 'Pieza suelta') },
                  { value: 'base_regrueso', label: t('module_base_regrueso', 'Bajo con regrueso') },
                ]}
              />
              {/* ── PLAN RESTRICTION: thickness locked on free ─────────── */}
              {/* ★ ADITIVO 2026-10-29 — la plantilla base_regrueso es de 15mm por
                  definición (el regrueso/tampo de 30mm son 2 capas de 15mm). Es una
                  excepción acotada a esta topología de taller, no un cambio de plan. */}
              {isRegrueso ? (
                <div>
                  <label className="label flex justify-between">
                    {t('material_thickness')}
                    <span className="text-primary/70 text-[8px] font-black uppercase tracking-tighter">
                      {t('base_regrueso_thickness', '15mm (plantilla)')}
                    </span>
                  </label>
                  <div className="input-field w-full flex items-center justify-between opacity-80 cursor-default select-none">
                    <span className="text-sm">15mm (MDF)</span>
                    <Box size={12} className="text-primary/60" />
                  </div>
                  <p className="text-[9px] text-primary/60 mt-1 font-bold">
                    {t('base_regrueso_side_hint', 'El regrueso de 30mm se hace con 2 capas de 15mm.')}
                  </p>
                </div>
              ) : isFree ? (
                <div>
                  <label className="label flex justify-between">
                    {t('material_thickness')}
                    <span className="text-yellow-400/70 text-[8px] font-black uppercase tracking-tighter flex items-center gap-0.5">
                      <Lock size={8} /> {t('plan_free_badge')}
                    </span>
                  </label>
                  <div className="relative">
                    <div className="input-field w-full flex items-center justify-between opacity-60 cursor-not-allowed select-none">
                      <span className="text-sm">18mm (MDF)</span>
                      <Lock size={12} className="text-yellow-400/60" />
                    </div>
                  </div>
                  <p className="text-[9px] text-yellow-400/60 mt-1 font-bold">
                    {t('plan_thickness_locked_desc') || 'Upgrade para 15mm y 25mm'}
                  </p>
                </div>
              ) : (
                <SELECT
                  label={t('material_thickness')}
                  name="thickness"
                  value={params.thickness}
                  onChange={handleThicknessChange}
                  options={thicknessOptions}
                />
              )}

              {/* ── ARMADO (topStyle / doorStyle) ──────────────────────────────
                  Cambian MEDIDAS DE CORTE reales, así que el marcenario debe poder
                  elegirlas. 'auto' decide por tipo de módulo (base → sobrepuesto),
                  de modo que quien no sepa qué es no tiene que tocar nada. */}
{!isPanel && !isRegrueso && (<>
              <SELECT
                label={t('top_style') || 'Armado de tapa'}
                name="topStyle"
                value={params.topStyle || 'auto'}
                onChange={setParam}
                options={[
                  { value: 'auto',    label: t('auto_by_type') || 'Automático por tipo' },
                  { value: 'overlay', label: t('top_overlay') || 'Apoyada encima (lateral = alto − espesor)' },
                  { value: 'inset',   label: t('top_inset')   || 'Encajada entre laterales' },
                ]}
              />
              <SELECT
                label={t('door_style') || 'Montaje de puerta'}
                name="doorStyle"
                value={params.doorStyle || 'auto'}
                onChange={setParam}
                options={[
                  { value: 'auto',    label: t('auto_by_type') || 'Automático por tipo' },
                  { value: 'overlay', label: t('door_overlay') || 'Sobrepuesta (la profundidad pedida es la final)' },
                  { value: 'legacy',  label: t('door_legacy')  || 'Sobrepuesta sumando espesor' },
                ]}
              />
              </>)}
            </div>
            {/* ★ ADITIVO 2026-10-29 — plantilla de taller: sólo falta elegir el lado
                del regrueso. El resto de las medidas se carga automáticamente. */}
            {isRegrueso && (
              <div className="space-y-3 p-3 bg-primary/5 rounded-xl border border-primary/10">
                <SELECT
                  label={t('regrueso_side', 'Lado del regrueso')}
                  name="regrueso_side"
                  value={params.regrueso_side || 'DERECHO'}
                  onChange={setParam}
                  options={[
                    { value: 'DERECHO',   label: t('regrueso_right', 'Derecho') },
                    { value: 'IZQUIERDO', label: t('regrueso_left', 'Izquierdo') },
                  ]}
                />
                <div className="flex gap-3">
                  <Info size={16} className="text-primary shrink-0 mt-0.5" />
                  <p className="text-[10px] text-muted font-medium leading-relaxed">
                    {t('base_regrueso_tip', 'Plantilla de taller: cuerpo 1550×770×530, tampo 30mm, regrueso lateral 30mm, 4 puertas cava 45° (3/3/30) y fondo 6mm.')}
                  </p>
                </div>
              </div>
            )}
            {/* ★ v2.6: Material Selector — free plan locked to MDF 18mm */}
            <SELECT
              label={t('material_select') || 'Material'}
              name="materialId"
              value={isRegrueso ? 'mdf_15' : isFree ? 'mdf_18' : params.materialId}
              onChange={(name, val) => {
                if (isFree && !isRegrueso) return   // locked
                setSyncNotice(null)
                setParam(name, val)   // la lista ya solo ofrece materiales compatibles con el espesor
              }}
              options={isRegrueso
                ? [{ value: 'mdf_15', label: t('base_regrueso_material', 'MDF 15mm (plantilla)') }]
                : isFree
                  ? [{ value: 'mdf_18', label: 'MDF 18mm (estándar) · Plan Free' }]
                  : MATERIALS_DB.filter(m => materialSupportsThickness(m, params.thickness))
                      .map(m => ({ value: m.id, label: `${m.fallback} · $${m.costPerM2}/m²` }))
              }
            />
            {syncNotice && (
              <p className="text-[10px] text-yellow-400/80 font-bold -mt-2" role="status">{syncNotice}</p>
            )}
            {/* ★ Ronda 2A · T4 (B6): travesa real del módulo base. Con bancada activada el motor arma travesaños de amarre
                (frontal + trasero, 70 mm históricos); este campo fija su alto (tieRailHeight) y mueve la pieza real. */}
            {isBase && params.hasCountertop && (
              <FIELD
                label={t('tie_rail_height')}
                name="tieRailHeight"
                value={params.tieRailHeight ?? 70}
                onChange={setParam}
                type="number" min={30} max={200} step={5} suffix="mm"
              />
            )}
            {/* ★ Ronda 2A · T1 (A3): el interruptor de bancada es visible y accionable en todos los tipos que el
                contrato deja actuar (standard/base/aéreo/escritorio). Nace APAGADO. `panel` y `base_regrueso` quedan
                fuera: paramContract.js los fuerza a hasCountertop:false (el regrueso ya trae su propio tampo). */}
            {!['panel', 'base_regrueso'].includes(params.moduleType) && (
              <div className="animate-in zoom-in-95 duration-200">
                <TOGGLE label={t('has_countertop')} name="hasCountertop" value={!!params.hasCountertop} onChange={setParam} />
                {isBase && !params.hasCountertop && (
                  <div className="mt-2 p-3 bg-primary/5 rounded-xl border border-primary/10 flex gap-3">
                    <Info size={16} className="text-primary shrink-0 mt-0.5" />
                    <p className="text-[10px] text-muted font-medium leading-relaxed">
                      {t('tie_strip')}: {tieInfoText(t, tieRailPlan(params))}
                    </p>
                  </div>
                )}
              </div>
            )}
            {/* ★ AEREO: Mount height control — shown only for wall-mounted modules */}
            {/* ★ 2026-07-26: el valor era `params.mountHeight || 1400` → el OR colapsaba
                el 0. Un aéreo puesto explícitamente a 0 (apoyado en el piso) volvía a
                mostrar 1400 y el número en pantalla dejaba de coincidir con el guardado.
                `??` sólo suple null/undefined. El fallback pasó a 1450 para alinearse con
                AEREO.KITCHEN_MOUNT_HEIGHT del motor: antes la UI mostraba 1400 y el motor
                aplicaba 1450. Pendiente (deuda): unificar los fallbacks de Viewer3D. */}
            {isAereo && (
              <div className="animate-in zoom-in-95 duration-200 space-y-2">
                <FIELD
                  label={t('mount_height') || 'Altura de instalação (piso → base do módulo)'}
                  name="mountHeight"
                  value={convert(params.mountHeight ?? AEREO_MOUNT.DEFAULT)}
                  onChange={setDimParam}
                  min={convert(AEREO_MOUNT.MIN)}
                  max={convert(AEREO_MOUNT.MAX)}
                  step={stepForUnit(unit)}
                  suffix={unit}
                />
                <div className="p-3 bg-sky-500/5 rounded-xl border border-sky-500/20 flex gap-3">
                  <Info size={14} className="text-sky-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-sky-300/80 font-medium leading-relaxed">
                    {t('aereo_mount_tip') || 'Recomendado: 1400–1500mm p/ cozinha · 1000mm p/ banheiro · 1200mm p/ sala'}
                  </p>
                </div>
              </div>
            )}
            {/* ★ F1 2026-07-19: DESK — ancho del pedestal de gavetas (vano restante = piernas) */}
            {isDesk && (
              <div className="animate-in zoom-in-95 duration-200 space-y-2">
                {/* ★ F2 2026-07-23: pedestal opcional — OFF = escritorio simple.
                    Ocultar (no deshabilitar) controles dependientes; el estado
                    almacenado NO se resetea al apagar (el usuario puede volver). */}
                <TOGGLE
                  label={t('has_pedestal', 'Cajonera / Pedestal')}
                  name="hasPedestal"
                  value={hasPedestal}
                  onChange={setParam}
                />
                {hasPedestal ? (
                  <>
                    <PedestalSideButtons
                      value={params.pedestalSide || 'right'}
                      onChange={setParam}
                      t={t}
                    />
                    <FIELD
                      label={t('pedestal_width', 'Ancho del gavetero (pedestal)')}
                      name="pedestalWidth"
                      value={convert(params.pedestalWidth || 400)}
                      onChange={setDimParam}
                      min={convert(300)}
                      max={convert(Math.max(300, params.width - 600))}
                      step={stepForUnit(unit)}
                      suffix={unit}
                    />
                    <div className="p-3 bg-sky-500/5 rounded-xl border border-sky-500/20 flex gap-3">
                      <Info size={14} className="text-sky-400 shrink-0 mt-0.5" />
                      <p className="text-[10px] text-sky-300/80 font-medium leading-relaxed">
                        {t('desk_tip', 'Vano libre para piernas = ancho − pedestal. Mínimo recomendado: 600mm.')}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="p-3 bg-sky-500/5 rounded-xl border border-sky-500/20 flex gap-3">
                    <Info size={14} className="text-sky-400 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-sky-300/80 font-medium leading-relaxed">
                      {t('simple_desk_tip', 'Escritorio simple: cubierta + laterales + faldón. Sin gavetas.')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </fieldset>

          {/* Acabamiento y Base (tamponado / mueble independiente) */}
          {!isPanel && (<>
          <fieldset className="space-y-4">
            <legend className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-4">{t('finishing_base') || 'Acabamiento y base'}</legend>
            {/* La plantilla base_regrueso fija zócalo retranqueado y no usa
                tamponado/patas: se ocultan esos controles para no prometer algo
                que el motor no consume en esta topología. */}
            {!isRegrueso && (
            <div className="grid grid-cols-2 gap-4 items-start [&_.label]:min-h-[2.1rem] [&_.label]:flex [&_.label]:items-end">
              <SELECT
                label={t('tamponado') || 'Tamponado (tapa tornillos)'}
                name="tamponado"
                value={params.tamponado || 'none'}
                onChange={setParam}
                options={[
                  { value: 'none',  label: t('tamponado_none')  || 'Ninguno' },
                  { value: 'left',  label: t('tamponado_left')  || 'Izquierdo' },
                  { value: 'right', label: t('tamponado_right') || 'Derecho' },
                  { value: 'both',  label: t('tamponado_both')  || 'Ambos' },
                ]}
              />
              {!isAereo && (
                <SELECT
                  label={t('base_type') || 'Base del mueble'}
                  name="baseType"
                  value={params.baseType || 'recessed'}
                  onChange={setParam}
                  options={[
                    { value: 'recessed', label: t('base_recessed') || 'Rodapie empotrado' },
                    { value: 'none',     label: t('base_none')     || 'Sin rodapie' },
                    { value: 'legs',     label: t('base_legs')     || 'Patas (independiente)' },
                  ]}
                />
              )}
            </div>
            )}
            {!isRegrueso && (
              <SELECT
                label={t('back_mount') || 'Montaje del fondo'}
                name="backMount"
                value={params.backMount || 'auto'}
                onChange={setParam}
                options={[
                  { value: 'auto',          label: t('back_mount_auto') },
                  { value: 'sobrepuesto',   label: t('back_mount_overlay') },
                  { value: 'ranurado',      label: t('back_mount_grooved') },
                  { value: 'tamponamiento', label: t('back_mount_tamponado') },
                ]}
              />
            )}
            {/* ★ Ronda 2B corrección / «Verdad de planes» T3: el aviso de lo que la opción hace (sólo el montaje del fondo) se ve JUNTO al control. */}
            {!isRegrueso && params.backMount === 'tamponamiento' && Array.isArray(currentAdjustments) &&
              currentAdjustments.filter(a => a && a.code === 'BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO').map((a, i) => (
                <p key={i} data-testid="back-mount-notice" role="status" className="text-[11px] text-amber-300 leading-snug">
                  {localizeAdjustment(a, lang)}
                </p>
              ))
            }
            {!isRegrueso && params.baseType === 'legs' && !isAereo && (
              <FIELD label={t('leg_height') || 'Altura de patas (mm)'} name="legHeight" value={params.legHeight || 100} onChange={setParam} min={50} max={300} step={5} suffix="mm" />
            )}
            {/* ★ 2026-10-17 — Espesor de cinta: el despiece descuenta este valor por cada lado canteado. */}
            <div>
              <FIELD label={t('edge_band_thickness') || 'Espesor de la cinta de canto (mm)'} name="edgeBandThickness" value={params.edgeBandThickness ?? 0.5} onChange={setParam} min={0.1} max={5} step={0.1} suffix="mm" />
              <p className="text-[9px] text-muted mt-1 leading-tight">
                {t('edge_band_hint') || 'El corte se descuenta este espesor por cada lado con cinta. Comunes: 0,45 · 0,5 · 1 · 2 · 3.'}
              </p>
            </div>
          </fieldset>

          {/* ★ F1 2026-07-19: Extras (tendencias 2026) — fieldset NUEVO, todo opcional.
              Con los toggles apagados el payload es idéntico al histórico.
              ★ 2026-10-29: la plantilla base_regrueso no usa estos extras (sin LED,
              espejo, cabideiro ni encimera); se ocultan para no agregar herrajes
              que el motor no consume en esta topología. */}
          {!isRegrueso && (<>
          <fieldset className="space-y-4">
            <legend className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-4">{t('extras_2026', 'Extras')}</legend>
            <TOGGLE label={t('has_led', 'Iluminación LED')} name="hasLed" value={!!params.hasLed} onChange={setParam} />
            {params.moduleType === 'standard' && (
              <TOGGLE label={t('has_hanging_rod', 'Cabideiro (barra de colgar)')} name="hasHangingRod" value={!!params.hasHangingRod} onChange={setParam} />
            )}
            {params.hasDoors && !isDesk && (
              <TOGGLE
                label={t('mirror_door', 'Puerta con espejo')}
                name="doorFinish"
                value={params.doorFinish === 'mirror'}
                onChange={(k, v) => setParam('doorFinish', v ? 'mirror' : null)}
              />
            )}
            {/* ★ 2026-07-23: privacidad — travesaño de cierre sobre gavetas (solo si hay gavetas) */}
            {/* ★ Ronda 2A · T4 (B6): estos dos controles SÓLO actúan en el escritorio (tira de cierre del pedestal,
                closetEngine.js generateDesk). En base/standard no movían ninguna pieza → ahora sólo se muestran en desk.
                La travesa real de un módulo base la controla el campo «Altura da travessa superior» (tieRailHeight). */}
            {isDesk && params.numDrawers > 0 && (
              <TOGGLE
                label={t('drawer_privacy_panel', 'Travesaño de cierre sobre gavetas (privacidad)')}
                name="drawerPrivacyPanel"
                value={params.drawerPrivacyPanel !== false}
                onChange={(k, v) => setParam('drawerPrivacyPanel', v)}
              />
            )}
            {isDesk && params.numDrawers > 0 && params.drawerPrivacyPanel !== false && (
              <FIELD
                label={t('drawer_rail_height', 'Alto del travesaño (mm)')}
                name="drawerRailHeight"
                value={params.drawerRailHeight || 50}
                onChange={setParam}
                type="number" min={50} max={300} step={5} suffix="mm"
              />
            )}
            {params.numDrawers > 0 && (
              <SELECT
                label={t('drawer_front_style', 'Estilo de Frente / Puxador')}
                name="drawerFrontStyle"
                value={params.drawerFrontStyle || 'flat'}
                onChange={(k, v) => setParam('drawerFrontStyle', v)}
                options={[
                  { value: 'flat', label: t('drawer_flat', 'Estándar (Tirador externo)') },
                  { value: 'cava_cnc', label: t('drawer_cava_cnc', 'Cava Central CNC (Rebajo Router)') },
                  { value: 'cava45', label: t('drawer_cava45', 'Cava Bisel 45°') },
                  { value: 'internal', label: t('drawer_internal', 'Gaveta Interna (Embutida)') },
                ]}
              />
            )}
            {params.numDrawers > 0 && params.drawerFrontStyle === 'cava_cnc' && (
              <div className="space-y-3 p-3 bg-primary/5 border border-primary/20 rounded-lg">
                <FIELD
                  label={t('cava_cnc_width', 'Ancho rebajo (mm)')}
                  name="cavaCncWidth"
                  value={params.cavaCncWidth || 140}
                  onChange={setParam}
                  type="number" min={80} max={250} step={10} suffix="mm"
                />
                <FIELD
                  label={t('cava_cnc_depth', 'Profundidad rebajo (mm)')}
                  name="cavaCncDepth"
                  value={params.cavaCncDepth || 35}
                  onChange={setParam}
                  type="number" min={20} max={50} step={5} suffix="mm"
                />
              </div>
            )}
            {/* ★ ADITIVO 2026-10-13 — Sistema maestro de gavetas (Padrão Brasil) */}
            {params.numDrawers > 0 && (
              <div className="space-y-3 p-3 bg-surface-3/50 border border-white/10 rounded-lg animate-in fade-in duration-200">
                <p className="text-[9px] font-black text-muted uppercase tracking-widest mb-2">
                  {t('drawer_system_config', 'Configuración avanzada de gavetas')}
                </p>
                <SELECT
                  label={t('drawer_stack_alignment', 'Alineación de pila')}
                  name="drawerStackAlignment"
                  value={params.drawerStackAlignment || 'auto'}
                  onChange={(k, v) => setParam('drawerStackAlignment', v)}
                  options={[
                    { value: 'auto', label: t('drawer_align_auto', 'Automático por tipología') },
                    { value: 'top', label: t('drawer_align_top', 'Superior (Cocina)') },
                    { value: 'bottom', label: t('drawer_align_bottom', 'Inferior (Clóset)') },
                  ]}
                />
                <SELECT
                  label={t('drawer_distribution', 'Distribución de frentes')}
                  name="drawerDistributionMode"
                  value={params.drawerDistributionMode || 'equal'}
                  onChange={(k, v) => setParam('drawerDistributionMode', v)}
                  options={[
                    { value: 'equal', label: t('drawer_dist_equal', 'Alturas iguales') },
                    { value: 'custom', label: t('drawer_dist_custom', 'Alturas personalizadas') },
                    { value: 'kitchen_standard', label: t('drawer_dist_kitchen', 'Estándar cocina (2 × 150 + resto)') },
                    { value: 'closet_bottom', label: t('drawer_dist_closet', 'Estándar clóset (abajo)') },
                  ]}
                />
                <SELECT
                  label={t('drawer_bottom_style', 'Construcción de fondo')}
                  name="drawerBottomStyle"
                  value={params.drawerBottomStyle || 'grooved_6mm'}
                  onChange={(k, v) => setParam('drawerBottomStyle', v)}
                  options={[
                    { value: 'grooved_6mm', label: t('drawer_bottom_grooved', 'Ranurado 6mm (estándar)') },
                    { value: 'screwed_15mm', label: t('drawer_bottom_screwed', 'Atornillado 15mm (carga pesada)') },
                  ]}
                />
              </div>
            )}
            {isBase && params.hasCountertop && (
              <SELECT
                label={t('countertop_material', 'Bancada / encimera')}
                name="countertopMaterial"
                value={params.countertopMaterial || 'external'}
                onChange={(k, v) => setParam('countertopMaterial', v === 'external' ? null : v)}
                options={[
                  { value: 'external', label: t('countertop_external', 'Piedra/porcelanato (externa)') },
                  { value: 'mdf',      label: t('countertop_mdf', 'MDF 25mm (incluida en cortes)') },
                ]}
              />
            )}
          </fieldset>
          </>)}
          </>)}

          {/* ── Dimensions ────────────────────────────────────────────────── */}
          <fieldset className="space-y-4">
            <legend className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-4">{t('external_dimensions')}</legend>
            {/* ★ UX FIX 2026-07-23: sin este aviso, editar dimensiones con un módulo
                seleccionado pero en modo "Creando nuevo" no modificaba el mueble y no
                había feedback (parecía roto). Aditivo: NO cambia la lógica de estado. */}
            {currentConfig && !editMode && (
              <p className="text-[9px] leading-relaxed text-primary/90 font-semibold uppercase tracking-wide bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
                {t('edit_mode_hint') || 'Estás en «Creando nuevo»: estos valores crearán un módulo nuevo. Para modificar el mueble seleccionado, activá «Editar módulo» más abajo.'}
              </p>
            )}
            {isPanel ? (
              <>
                <div className="grid grid-cols-2 gap-3 [&_.label]:min-h-[2.1rem] [&_.label]:flex [&_.label]:items-end">
                  <FIELD label={t('width')}  name="width"  value={convert(params.width)}  onChange={setPanelDim} min={convert(50)} max={convert(6000)} step={stepForUnit(unit)} suffix={unit} />
                  <FIELD label={t('height')} name="height" value={convert(params.height)} onChange={setPanelDim} min={convert(50)} max={convert(6000)} step={stepForUnit(unit)} suffix={unit} />
                </div>
                <TOGGLE
                  label={t('panel_square', 'Cuadrado (W = H)')}
                  name="panelSquare"
                  value={panelSquare}
                  onChange={(name, v) => setPanelSquare(v)}
                />
                <SELECT
                  label={t('panel_edge_sides', 'Canto')}
                  name="panelEdgeSides"
                  value={params.panelEdgeSides ?? 0}
                  onChange={setParam}
                  options={[
                    { value: 0, label: t('panel_edge_0', 'Sin canto (interno)') },
                    { value: 1, label: t('panel_edge_1', '1 lado visto') },
                    { value: 4, label: t('panel_edge_4', '4 lados (visto)') },
                  ]}
                />
              </>
            ) : (
              <div className="grid grid-cols-3 gap-3 [&_.label]:min-h-[2.1rem] [&_.label]:flex [&_.label]:items-end">
              <FIELD label={t('width')}  name="width"  value={convert(params.width)}  onChange={setDimParam} min={convert(300)} max={convert(3000)} step={stepForUnit(unit)} suffix={unit} />
              <FIELD label={t('height')} name="height" value={convert(params.height)} onChange={setDimParam} min={convert(300)} max={convert(2800)} step={stepForUnit(unit)} suffix={unit} />
              <FIELD label={t('depth')}  name="depth"  value={convert(params.depth)}  onChange={setDimParam} min={convert(150)} max={convert(1000)} step={stepForUnit(unit)} suffix={unit} />
            </div>
            )}
            {!isPanel && params.width < params.thickness * 2 + 50 && (
              <p className="text-[9px] text-error font-bold uppercase animate-pulse">
                ⚠ {t('width_too_small')}
              </p>
            )}
            {warnSpan && (
              <p data-testid="warn-span" role="status" className="px-3 py-2 rounded-xl border border-amber-400/40 bg-amber-400/10 text-[11px] leading-snug text-amber-300">
                {dimWarnText(warnSpan)}
              </p>
            )}
            {warnHeight && (
              <p data-testid="warn-height" role="status" className="px-3 py-2 rounded-xl border border-amber-400/40 bg-amber-400/10 text-[11px] leading-snug text-amber-300">
                {dimWarnText(warnHeight)}
              </p>
            )}
          </fieldset>

          {/* ── Interior & Dividers ───────────────────────────────────────── */}
          {!isPanel && !isRegrueso && (<>
          <fieldset className="space-y-4">
            <legend className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-4">{t('interior')}</legend>
            <div className="grid grid-cols-2 gap-4">
              {/* ★ F1 2026-07-19: en desk se OCULTAN estantes/divisores (sin sentido en
                  esa topología) — renderizado condicional, el estado no se toca. */}
              {!isDesk && <FIELD label={t('fixed_shelves')} name="numShelves"  value={shelfBlock ? 0 : params.numShelves}
                  onChange={shelfBlock ? ((n, v) => { const z = shelfLockedChange(v); if (z !== null) setParam(n, z) }) : setParam}
                  type="number" min={0} max={shelfBlock ? 0 : 10}
                  describedBy={shelfBlock ? 'shelf-blocked-hint' : undefined} />}
              {!isDesk && <FIELD label={t('num_dividers')}  name="numDividers" value={params.numDividers} onChange={setParam} type="number" min={0} max={10} />}
              {!deskNoPedestal && <FIELD label={t('drawers')}        name="numDrawers"  value={params.numDrawers}  onChange={setParam} type="number" min={0} max={10} />}
            </div>

            {shelfBlock && (
              <p id="shelf-blocked-hint" role="status" aria-live="polite" data-testid="shelf-blocked-hint"
                className="px-3 py-2 rounded-xl border border-amber-400/40 bg-amber-400/10 text-[11px] leading-snug text-amber-300">
                ⚠ {shelfHintText(t, params.moduleType, shelfBlock.drawers)}
              </p>
            )}

            {params.numDividers > 0 && (
              <div className="px-3 py-2 bg-primary/5 rounded-xl border border-primary/10 animate-in zoom-in-95 duration-200">
                <p className="text-[10px] text-primary font-black uppercase tracking-widest">
                  {params.numDividers}× {t('internal_divider')}
                </p>
              </div>
            )}

            {params.numDrawers > 0 && !deskNoPedestal && (
              <div className="space-y-4 animate-in zoom-in-95 duration-200">
                <FIELD
                  label={t('drawer_height')}
                  name="drawerHeight"
                  value={convert(params.drawerHeight)}
                  onChange={setDimParam}
                  min={convert(100)} max={convert(450)}
                  step={stepForUnit(unit)}
                  suffix={unit}
                />
                <DrawerLayoutButtons
                  value={params.drawerLayout}
                  onChange={setParam}
                  t={t}
                />
                <DrawerPresets onChange={setParam} t={t} />

                <div className="space-y-4 pt-4 border-t border-white/5">
                  <div className="flex items-center justify-between group/row">
                    <label className="text-[10px] tracking-widest uppercase font-semibold text-muted flex items-center gap-2">
                      <Bot size={12} className="text-muted" />
                      {t('divide_drawers')}
                    </label>
                    <button
                      onClick={() => setParam('divideDrawers', !params.divideDrawers)}
                      className={`w-10 h-6 rounded-full relative transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D] ${params.divideDrawers ? 'bg-primary shadow-[0_0_12px_rgba(245,166,35,0.4)]' : 'bg-surface-3'}`}
                    >
                      <span className={`absolute top-1 left-0 w-4 h-4 bg-white rounded-full transition-transform shadow-md ${params.divideDrawers ? 'translate-x-5' : 'translate-x-1'}`} />
                    </button>
                  </div>

                  {params.divideDrawers && params.numDividers > 0 && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                      <label className="text-[10px] font-black text-muted uppercase tracking-wider mb-2 block">
                        {t('drawer_column')}
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {Array.from({ length: params.numDividers + 1 }).map((_, idx) => (
                          <button
                            key={idx}
                            onClick={() => setParam('drawerColumnIndex', idx)}
                            className={`p-2 rounded-lg border text-[10px] font-bold transition-all ${
                              params.drawerColumnIndex === idx 
                                ? 'bg-primary border-primary text-black' 
                                : 'bg-white/5 border-white/5 text-muted hover:border-white/20'
                            }`}
                          >
                            Col {idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </fieldset>

          {/* ── Doors & Baseboard ─────────────────────────────────────────── */}
          <fieldset className="space-y-4">
            <legend className="text-[10px] tracking-widest uppercase font-semibold text-muted mb-4">{t('doors_and_baseboard')}</legend>
            {/* ★ F1 2026-07-19: puertas ocultas en desk (topología sin puertas) */}
            {!isDesk && !isRegrueso && <TOGGLE label={t('with_doors')} name="hasDoors" value={params.hasDoors} onChange={setParam} />}
            {params.hasDoors && !isDesk && (
              <div className="space-y-4 animate-in zoom-in-95 duration-200">
                <div className="grid grid-cols-2 gap-4">
                  <FIELD label={t('num_doors')} name="numDoors" value={params.numDoors} onChange={setParam} type="number" min={1} max={4} />
                  {/* ★ Ronda 2A · T3 (B5): holgura por hoja de puerta, configurable (predeterminado 3 mm). */}
                  {!isRegrueso && <FIELD label={t('door_gap')} name="doorGap" value={params.doorGap ?? 3} onChange={setParam} type="number" min={0} max={10} step={0.5} suffix="mm" />}
                </div>
                {isRegrueso ? (
                  <p className="text-[10px] text-primary/80 font-semibold leading-relaxed bg-primary/5 border border-primary/10 rounded-xl px-3 py-2">
                    {t('base_regrueso_doors_note', 'Puertas cava 45°: 3mm a los lados, 3mm abajo y 30mm arriba para el puxar. Sin tirador.')}
                  </p>
                ) : (
                  <>
                <SELECT
                  label={t('door_type_label')}
                  name="doorType"
                  value={params.doorType || 'hinged'}
                  onChange={setParam}
                  options={[
                    { value: 'hinged',  label: 'Sobrepuesta (Bisagra)' },
                    { value: 'lift',    label: 'Elevable (pistón neumático)' },
                    { value: 'sliding', label: 'Correr (Riel doble)' },
                    { value: 'none',    label: 'Sin puerta' },
                  ]}
                />
                
                {params.doorType === 'sliding' && (
                  <div className="space-y-3 pl-3 border-l-2 border-primary/30">
                    <FIELD 
                      label={t('sliding_leaves')}
                      name="slidingDoorSheets"
                      value={params.slidingDoorSheets || 2}
                      onChange={setParam}
                      type="number"
                      min={1}
                      max={4}
                    />
                    <TOGGLE
                      label={t('handle_cava45')}
                      name="puxadorCava45"
                      value={params.puxadorCava45 || false}
                      onChange={setParam}
                    />
                    {params.puxadorCava45 && (
                      <FIELD
                        label={t('back_rail_height')}
                        name="alturaTraviesaCava"
                        value={params.alturaTraviesaCava || 50}
                        onChange={setParam}
                        type="number"
                        min={20}
                        max={200}
                        suffix="mm"
                      />
                    )}
                  </div>
                )}
                  </>
                )}
              </div>
            )}
            {/* ★ F1 2026-07-19 (ux_ui_critic APROBADO como cofundador): handleType fuera del
                guard hasDoors — un módulo solo-gavetas (desk, cómoda) también lleva tirador.
                Mismo SELECT existente; solo cambia la condición de visibilidad + opción 'bar'. */}
            {!isRegrueso && ((params.hasDoors && !isDesk) || (params.numDrawers > 0 && !deskNoPedestal)) && (
              <SELECT
                label={t('handle_type')}
                name="handleType"
                value={params.handleType}
                onChange={setParam}
                options={[
                  { value: 'standard', label: t('standard_handle') },
                  { value: 'gola',     label: t('gola_handle') },
                  { value: 'push',     label: t('push_handle') },
                  { value: 'bar',      label: t('bar_handle', 'Puxador barra') },
                ]}
              />
            )}

            {!isAereo && (
              <div className="animate-in fade-in duration-300">
                {!isRegrueso && <TOGGLE label={t('baseboard')} name="baseboard" value={params.baseboard} onChange={setParam} />}
                {params.baseboard && (
                  <div className="mt-2 pl-4 border-l border-white/5">
                    <FIELD
                      label={t('baseboard_height')}
                      name="baseboardHeight"
                      value={convert(params.baseboardHeight)}
                      onChange={setDimParam}
                      min={convert(50)} max={convert(200)}
                      step={stepForUnit(unit)}
                      suffix={unit}
                    />
                    {/* ★ Ronda 2A · T7 (B3): recuo del zócalo configurable (predeterminado 100 mm). */}
                    {!isRegrueso && <FIELD label={t('baseboard_inset')} name="baseboardInset" value={params.baseboardInset ?? 100} onChange={setParam} min={0} max={300} step={5} suffix="mm" />}
                  </div>
                )}
              </div>
            )}
            {/* ★ Ronda 2A · T7 (B1+B2): placa y kerf del taller. Predeterminado = placa del material y kerf 4 mm. */}
            {!isRegrueso && (
              <div className="mt-3 space-y-3" data-testid="workshop-settings">
                <SELECT label={t('plate_preset')} name="platePreset" value={params.platePreset ?? 'material'} onChange={setParam}
                  options={[
                    { value: 'material', label: t('plate_material') },
                    { value: 'br', label: 'Brasil 2750×1850' },
                    { value: 'us', label: 'EE.UU. / US 2440×1220' },
                    { value: 've', label: 'Venezuela 2440×1830' },
                    { value: 'cl', label: 'Chile 2440×1520' },
                    { value: 'custom', label: t('plate_custom') },
                  ]} />
                {params.platePreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-4">
                    <FIELD label={t('plate_length')} name="plateWidth" value={params.plateWidth ?? 2750} onChange={setParam} min={300} max={4000} step={10} suffix="mm" />
                    <FIELD label={t('plate_width')} name="plateHeight" value={params.plateHeight ?? 1840} onChange={setParam} min={300} max={4000} step={10} suffix="mm" />
                  </div>
                )}
                <FIELD label={t('saw_kerf')} name="sawKerf" value={params.sawKerf ?? 4} onChange={setParam} min={0} max={10} step={0.5} suffix="mm" />
              </div>
            )}
          </fieldset>
          </>)}
        </div>
      ) : (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
          <label htmlFor="nl-input" className="label">{t('describe_furniture')}</label>
          <textarea
            id="nl-input"
            className="input-field resize-none min-h-[14rem] text-sm leading-relaxed w-full focus-visible:ring-2 focus-visible:ring-primary focus:outline-none p-4"
            placeholder={t('nl_placeholder')}
            value={nlText}
            onChange={e => setNlText(e.target.value)}
          />
        </div>
      )}

      {/* ★ PROTECTED: Edit mode toggle — only shows when a module is selected */}
      {currentConfig && (
        <div className="flex items-center justify-between py-3 px-4 bg-surface-3/50 rounded-2xl border border-white/5">
          <span className="text-[10px] font-black text-muted uppercase tracking-widest">
            {editMode ? (t('editing_module') || 'Editando módulo') : (t('creating_new') || 'Creando nuevo')}
          </span>
          <button
            onClick={() => {
              const next = !editMode
              setEditMode(next)
              if (next && currentConfig) setParams(p => ({ ...p, ...currentConfig }))
              if (!next) { dirty.clear(); setParams({ ...DEFAULTS }) }
            }}
            className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
              editMode
                ? 'bg-primary/15 text-primary border-primary/60'
                : 'bg-surface-4 text-muted border-white/10 hover:border-primary/30 hover:text-white'
            }`}
          >
            {editMode ? (t('exit_edit') || 'Salir edición') : (t('edit_module') || 'Editar módulo')}
          </button>
        </div>
      )}

      {/* ★ 2026-12-27 — resumen de avisos justo antes de «Adicionar módulo». Solo aviso. */}
      {dimWarnings.length > 0 && (
        <div data-testid="dimension-warnings-summary" role="status" className="mb-4 px-3 py-2 rounded-xl border border-amber-400/40 bg-amber-400/10">
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-300 mb-1">{t('dim_warn_summary')}</p>
          <ul className="space-y-1 text-[11px] leading-snug text-amber-300">
            {dimWarnings.map(w => <li key={w.code}>{dimWarnText(w)}</li>)}
          </ul>
        </div>
      )}

      {/* ── Actions ──────────────────────────────────────────────────────── */}
      <div className="flex gap-3 pt-6 border-t border-white/5">
        <button
          onClick={reset}
          className="p-3 bg-surface-3 hover:bg-surface-4 text-white rounded-2xl transition-all border border-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={t('reset')}
        >
          <RotateCcw size={18} aria-hidden="true" />
        </button>
        <button
          onClick={handleSubmit}
          disabled={loading || !!disabledReason || (mode === 'nl' && !nlText.trim()) || editMode || blocksByWarnings}
          title={disabledReason || undefined}
          className="btn-primary flex-1 flex items-center justify-center gap-3 text-xs font-black uppercase tracking-[0.2em] h-14 shadow-2xl shadow-primary/20 hover:shadow-primary/40 transition-all active:scale-[0.98]"
          aria-busy={loading}
        >
          {loading
            ? <><span className="w-5 h-5 border-3 border-black/30 border-t-black rounded-full animate-spin" aria-hidden="true" /> {t('generating')}</>
            : <><Zap size={18} aria-hidden="true" /> {t('generate_project')}</>
          }
        </button>
      </div>
      {/* ★ 2026-12-21: motivo visible cuando generar está bloqueado por conexión */}
      {disabledReason
        ? <DisabledReason tone="danger" testId="generate-disabled-reason">{disabledReason}</DisabledReason>
        : editMode
          ? <DisabledReason testId="generate-disabled-reason-edit">{t('gen_reason_edit')}</DisabledReason>
          : (mode === 'nl' && !nlText.trim())
            ? <DisabledReason testId="generate-disabled-reason-nl">{t('gen_reason_nl_empty')}</DisabledReason>
            : blocksByWarnings
              ? <DisabledReason testId="generate-disabled-reason-warn">{t('gen_reason_warnings')}</DisabledReason>
              : null}
    </div>
  )
}
