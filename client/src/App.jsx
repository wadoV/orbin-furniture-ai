// Orbin AI - Main App
import { declaredOf, mergeEdit } from './lib/declaredSpec.js'
import { DEFAULTS as FORM_DEFAULTS } from './lib/formState.js'
import UnsavedDesignModal from './components/UnsavedDesignModal.jsx'
import { requestNewProject, resolveNewProject } from './lib/newProjectFlow.js'
import { useState, useEffect, Suspense, Component, lazy, useRef, useCallback, useMemo } from 'react'
import Header from './components/Header.jsx'
import InputPanel from './components/InputPanel.jsx'
import ResultPanel from './components/ResultPanel.jsx'
import ChatPanel from './components/ChatPanel.jsx'
import ProjectsPanel from './components/ProjectsPanel.jsx'
import GalleryCatalog from './components/GalleryCatalog.jsx'
import CarpentryAdvisor from './components/CarpentryAdvisor.jsx'
const Viewer3D = lazy(() => import('./components/Viewer3D.jsx'))
import ExportPanel from './components/ExportPanel.jsx'
import MemoryPanel from './components/MemoryPanel.jsx'
import DesignHealthPanel from './components/DesignHealthPanel.jsx'
// ★ ADITIVO F3 2026-10-29 — árbol de capas DERIVADO de modules[] (no persiste nada).
import LayerTree from './components/LayerTree.jsx'
import WelcomeScreen from './components/WelcomeScreen.jsx'
import OnboardingWizard from './components/OnboardingWizard.jsx'
import MultiplayerLayer from './components/MultiplayerLayer.jsx'
import ImageToParametricPanel from './components/ImageToParametricPanel.jsx'
import { UpgradePrompt } from './components/UpgradePrompt.jsx'
import { api } from './api/client.js'
import { parseNaturalLanguage, buildOfflineReply } from './engine/offlineParser.js'
import { useConnectionStatus } from './hooks/useConnectionStatus.js'
import ConnectionBanner from './components/ConnectionBanner.jsx'
import { initCollaboration, getSocket, disconnectCollaboration } from './engine/collaboration.js'
import { planAlertFrom } from './engine/apiErrors.js'
import {
  loadMemory, saveMemory, saveVersion, revertToVersion,
  getVersionHistory, logPrompt, logAction, logExport,
  getRecentActions, generateProjectSummary, clearMemory
} from './engine/projectMemory.js'
import { Sliders, MessageSquare, FolderOpen, Box, RotateCcw, Undo2, Redo2, Users, Camera, Lock, Crown, AlertTriangle, Eye, PanelLeft } from 'lucide-react'

import { usePreferences } from './context/PreferencesContext.jsx'
import { useUser } from './context/UserContext.jsx'
import { calculateAerialAlignment, findBaseForAerial, isAerialModule } from './lib/stackingMath.js'
import { DEMO_MODE } from './config/demoMode.js'
import DEMO_BASE_MODULE from './data/demoBaseModule.js'
import { nextRotation, normalizeRotation } from './lib/dimensionLayout.js'
import { getConfirmedView, isUnconfirmedProposal, applyConfirmedProposal, proposalReplacesDesign } from './lib/proposalView.js'
import { computeDesignTotals } from './lib/designTotals.js'
import { stampPieceCodes, stampModuleAt } from './engine/pieceCodes.js'
import { arePricesSettled } from './engine/PricingEngine.js'
import { buildWorkshopModules } from './data/workshopTemplates.js'

// ── Plan Upgrade Banner ────────────────────────────────────────────────────────
// [2026-06-23] Inline PlanLimitAlert replaced by real UpgradePrompt component
// (analytics-instrumented, was built but orphaned — never wired in). See
// client/src/components/UpgradePrompt.jsx. Render call site below.

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) {
    // Non-blocking error report — fails silently if server is down
    try {
      const API_BASE = import.meta.env.VITE_API_URL || ''
      fetch(`${API_BASE}/api/errors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error?.message || String(error),
          stack: error?.stack?.slice(0, 800),
          componentStack: info?.componentStack?.slice(0, 400),
          url: window.location.href,
          ts: new Date().toISOString(),
        }),
      }).catch(() => {}) // never throw — best-effort only
    } catch (_) {}
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-6 card border-danger/20">
            <div className="w-16 h-16 bg-danger/10 text-danger-fg rounded-full flex items-center justify-center mx-auto">
              <Box size={32} />
            </div>
            <div className="space-y-2">
              <h2 className="text-white text-xl font-bold tracking-tight">Error en el Motor Visual</h2>
              <div className="text-left bg-black/60 border border-red-500/30 rounded-lg p-3 text-red-400 font-mono text-[11px] leading-relaxed overflow-auto max-h-60 select-text whitespace-pre-wrap">
                <p className="font-bold text-red-300 mb-1">{this.state.error?.name}: {this.state.error?.message}</p>
                {this.state.error?.stack}
              </div>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="btn-primary w-full h-12 text-sm font-bold uppercase tracking-widest"
            >
              Reiniciar Aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ★ 2026-10-09: el flag `_demoSnapshot` sobrevive a ediciones por spread ({...mod}),
//   así que NO basta para decidir la re-hidratación: se exige además que config y
//   cantidad de piezas sigan idénticas al snapshot. Nunca se pisa trabajo del usuario.
function isPristineDemoModule(m) {
  if (!m?._demoSnapshot) return false
  const a = m.configuration || {}, b = DEMO_BASE_MODULE.configuration
  return ['moduleType', 'width', 'height', 'depth', 'thickness', 'numShelves', 'numDrawers', 'hasDoors']
    .every(k => a[k] === b[k]) && (m.pieces?.length === DEMO_BASE_MODULE.pieces.length)
}

function sanitizeModulesPositions(mods) {
  if (!Array.isArray(mods)) return []
  // ★ 2026-10-10: X por defecto ACUMULATIVA y CONTIGUA (gap 0; antes 50 mm). El visor
  //   ya ubicaba los módulos tocándose ("unificar encimera"); con 50 mm de hueco las
  //   cotas corridas (tolerancia 5 mm) nunca se formaban. Dos pasadas: un módulo nuevo
  //   se ubica a la derecha del borde más a la derecha de los que YA tienen posición
  //   (antes podía caer encima de uno ubicado más adelante en el array).
  const footX = (m) => {
    const c = m?.configuration || {}
    const rot = ((Math.round((Number(m?.rotation) || 0) / 90) * 90) % 360 + 360) % 360
    return (rot === 90 || rot === 270) ? (c.depth || 580) : (c.width || 600)
  }
  let currentX = 0
  for (const m of mods) {
    if (m && typeof m === 'object' && m.position && typeof m.position.x === 'number' && !Number.isNaN(m.position.x)) {
      // borde derecho real: position.x es el borde izq. del ancla SIN girar; girado,
      // la huella (ancho fx) queda centrada en x + W/2 → derecha = x + (W + fx)/2
      const W = m.configuration?.width || 600
      currentX = Math.max(currentX, m.position.x + (W + footX(m)) / 2)
    }
  }
  return mods.map((mod) => {
    if (!mod || typeof mod !== 'object') return mod
    if (!mod.position || typeof mod.position.x !== 'number' || Number.isNaN(mod.position.x)) {
      const updated = {
        ...mod,
        position: {
          x: currentX,
          y: mod.position?.y || 0,
          z: mod.position?.z || 0
        }
      }
      currentX += footX(mod)
      return updated
    }
    return mod
  })
}

export default function App() {
  const { t, tn, lang, clipboardModule, fmtDateTime, fmtDate } = usePreferences()
  const { isFree, canAddModule, canUseChat, planConfig, refreshPlan, user } = useUser()
  const [planAlert, setPlanAlert] = useState(null)   // { message, description }
  // RECOVERY [2026-06-26]: feedback post-checkout (Stripe/Mercado Pago redirige a
  // /app?checkout=success|pending|failure). Ver useEffect abajo y billing.js back_urls.
  const [checkoutAlert, setCheckoutAlert] = useState(null)   // { type, message }
  const [showExports, setShowExports] = useState(true)
  // ★ PLANO EJECUTIVO: read-only capture ref — set by Viewer3D, consumed by ExportPanel
  const captureWireframeRef = useRef(null)
  const handleCaptureReady  = useCallback(fn => { captureWireframeRef.current = fn }, [])
  // ★ Captura isométrica (gris CAD) del visor para el Plano de Montaje
  const captureIsometricRef = useRef(null)
  const handleIsoCaptureReady = useCallback(fn => { captureIsometricRef.current = fn }, [])
  // ★ Captura CAD unificada (front/top/iso) para el Plano de Montaje
  const cadCaptureRef = useRef(null)
  const handleCadCaptureReady = useCallback(fn => { cadCaptureRef.current = fn }, [])
  // DEMO_MODE: ni WelcomeScreen ni wizard — el taller abre directo al visor.
  const [showWelcome, setShowWelcome] = useState(() => {
    if (DEMO_MODE) return false
    try { return !localStorage.getItem('orbin_onboarded') } catch { return false }
  })
  // ★ 2026-10-09 (piloto): el módulo base ya NO es una lista de piezas escrita a mano
  //   (le faltaban las cajas de cajón y los frentes no respetaban la holgura). Ahora es
  //   el snapshot real del motor (data/demoBaseModule.js) → despiece exacto desde el
  //   primer frame, con o sin backend. Clon profundo: el estado nunca muta el import.
  const DEFAULT_INITIAL_MODULE = JSON.parse(JSON.stringify(DEMO_BASE_MODULE))

  const [activeTab, setActiveTab] = useState('params')
  const [loading,   setLoading]   = useState(false)
  // ★ 2026-10-11: arranque limpio — nunca inyecta mod-base-demo.
  //   Si hay autosave válido → pendingRecovery=true via useEffect; modules=[] hasta decisión.
  //   Si no hay autosave   → modules=[], visor vacío listo para recibir módulos.
  const [modules,   setModules]   = useState(() => {
    try {
      // Botón de pánico: /app?reset borra autosave y arranca limpio (DEMO_MODE)
      if (DEMO_MODE && new URLSearchParams(window.location.search).has('reset')) {
        localStorage.removeItem('orbin-autosave')
        localStorage.removeItem('orbin-autosave-ts')
        localStorage.removeItem('orbin-project-id')
        const url = new URL(window.location.href); url.searchParams.delete('reset')
        window.history.replaceState({}, '', url)
        return []
      }
      return []   // siempre vacío — el modal de recuperación carga si hay autosave
    } catch { return [] }
  })
  // ★ FIX: ref siempre actualizado para evitar stale closure en saveHistory/undo
  const modulesRef = useRef([])
  const [history,   setHistory]   = useState([])
  const [redoStack, setRedoStack] = useState([])
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  // ★ 2026-10-11: modal de recuperación — true cuando hay autosave pendiente de decidir
  const [pendingRecovery, setPendingRecovery] = useState(false)
  const [selectedModuleId, setSelectedModuleId] = useState(null)

  // ★ FIX [form-sync]: el formulario de InputPanel mantiene su propio estado local y
  //   solo se sincroniza con el módulo seleccionado si editMode está activo (protección
  //   deliberada contra edición accidental). Efecto colateral: tras generar un módulo
  //   el panel seguía mostrando params viejos (ej. 15mm de un preset de cocina previo)
  //   aunque el módulo real fuera de 18mm — parecía que "se perdía" la config.
  //   Este seed hidrata el formulario SOLO al crear un módulo, sin activar editMode
  //   ni propagar cambios al módulo existente.
  const [formSeed, setFormSeed] = useState(null)   // { config, token, fromForm?, explicit? }
  // ★ 2026-12-27 (Tarea 5b) — estado del formulario ELEVADO a App: InputPanel se desmonta al cambiar
  //   de pestaña y antes volvía a DEFAULTS. `dirty` = campos que el usuario fijó en esta sesión;
  //   `seedTokenRef` = última semilla ya consumida (evita re-hidratar al remontar). Regla en lib/formState.js.
  const [formParams, setFormParams] = useState(() => ({ ...FORM_DEFAULTS }))
  const formDirtyRef = useRef(new Set())
  const formSeedTokenRef = useRef(null)
  const formState = { params: formParams, setParams: setFormParams, dirty: formDirtyRef.current, seedTokenRef: formSeedTokenRef }
  const [selectedPieceIds, setSelectedPieceIds] = useState(new Set())
  const [error,     setError]     = useState(null)
  const [show3D,    setShow3D]    = useState(true)
  // ★ Server health tracking — enables offline fallback in handleSendMessage
  // ★ 2026-12-21: ÚNICO estado de conexión (API / Supabase / Gemini) — ver hooks/useConnectionStatus.
  //   serverOnline queda como alias derivado (API arriba) para no tocar la lógica que lo consume.
  const connection = useConnectionStatus()
  const serverOnline = connection.engineOnline
  const healthTick = connection.tick
  const setServerOnline = connection.report
  const [mobileView, setMobileView] = useState('panel')
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [pasteToast, setPasteToast] = useState(null) // { type:'ok'|'error', msg }
  const [showOnboardingWizard, setShowOnboardingWizard] = useState(() => {
    if (DEMO_MODE) return false
    try { return !localStorage.getItem('orbin_onboarded') } catch { return false }
  })
  const [showUndoToast, setShowUndoToast] = useState(false)
  const [chatMessages, setChatMessages] = useState([])
  // BLOQUE 2 (HITL): módulo propuesto en espera de validación.
  // null = sin propuesta. NO es estado firme, NO se persiste en Supabase.
  const [volatileOverlay, setVolatileOverlay] = useState(null)
  // ★ 2026-12-27 (Tarea 6 · B): la cotización espera a que la tabla de precios se resuelva (una vez).
  const [pricesTick, setPricesTick] = useState(() => (arePricesSettled() ? 1 : 0))
  useEffect(() => {
    if (arePricesSettled()) { setPricesTick(t => t || 1); return }
    const onSettled = () => setPricesTick(t => t + 1)
    window.addEventListener('live-prices-settled', onSettled)
    return () => window.removeEventListener('live-prices-settled', onSettled)
  }, [])
  const [chatLoading, setChatLoading] = useState(false)
  const [lastPrompt, setLastPrompt] = useState('')
  const [aiStatus, setAiStatus] = useState('')

  // Project Memory state
  const [projectMemory, setProjectMemory] = useState(() => loadMemory())
  const refreshMemory = () => setProjectMemory(loadMemory())

  // Collaboration State
  const [roomId, setRoomId] = useState(null)
  const [socket, setSocket] = useState(null)

  // TASK 3: UNSAVED CHANGES GUARD & SESSION CONTROLS
  // ★ 2026-10-11: detectar autosave al montar y activar modal de recuperación
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).has('reset')) {
        return
      }
      const saved = localStorage.getItem('orbin-autosave')
      if (!saved) return
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 0) {
        setPendingRecovery(true)
      }
    } catch { /* autosave corrupto — ignorar */ }
  }, [])  // solo al montar

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      // Advertir al usuario si hay módulos en el lienzo o cambios sin guardar
      if ((modules.length > 0 || hasUnsavedChanges) && !DEMO_MODE) {
        e.preventDefault();
        e.returnValue = '¿Desea guardar los cambios del diseño antes de salir?';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges, modules.length]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const room = params.get('room')
    if (room) {
      let userName = localStorage.getItem('orbin-username')
      if (!userName) {
        userName = prompt('Estás ingresando a una sala compartida. ¿Cuál es tu nombre?') || 'Invitado'
        localStorage.setItem('orbin-username', userName)
      }
      const sock = initCollaboration(room, userName)
      setSocket(sock)
      setRoomId(room)

      sock.on('state-change', (incomingModules) => {
        setModules(incomingModules)
      })

      return () => {
        sock.off('state-change')
        disconnectCollaboration()
      }
    }
  }, [])

  // RECOVERY [2026-06-26]: handler para retorno de checkout real (Stripe/Mercado Pago).
  // billing.js redirige a /app?checkout=success|pending|failure tras el pago.
  // En 'success' refresca el plan (refreshSession + app_metadata.plan ya actualizado
  // por el webhook); en cualquier caso limpia el query param para no re-disparar en reload.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const checkout = params.get('checkout')
    if (!checkout) return

    if (checkout === 'success') {
      refreshPlan?.()
      setCheckoutAlert({ type: 'success', message: t('checkout_success_alert') })
    } else if (checkout === 'pending') {
      setCheckoutAlert({ type: 'pending', message: t('checkout_pending_alert') })
    } else if (checkout === 'failure') {
      setCheckoutAlert({ type: 'failure', message: t('checkout_failure_alert') })
    }

    const url = new URL(window.location.href)
    url.searchParams.delete('checkout')
    window.history.replaceState({}, '', url)

    const timer = setTimeout(() => setCheckoutAlert(null), 8000)
    return () => clearTimeout(timer)
  }, [])

  const TABS = [
    { id: 'params', label: t('tab_parameters'), icon: Sliders },
    { id: 'chat',   label: t('tab_chat'),    icon: MessageSquare },
    // V2 FEATURE: Vision AI - Pending
    // { id: 'vision', label: 'AI Vision',      icon: Camera },
    { id: 'projects', label: t('tab_projects'),  icon: FolderOpen },
    { id: 'export', label: t('tab_export'),    icon: Box },
  ]

  // ★ 2026-12-21: el ping a /api/health vive en useConnectionStatus (estado único).

  // ★ 2026-10-09 (piloto): re-hidrata el módulo base contra el motor vivo.
  //   Solo si sigue siendo el snapshot intacto (nunca pisa trabajo del usuario) y en
  //   silencio: si el server no responde, el snapshot embebido ya es exacto.
  useEffect(() => {
    const only = modulesRef.current.length ? modulesRef.current : modules
    if (only.length !== 1 || !isPristineDemoModule(only[0])) return
    let cancelled = false
    api.generateDesign({ params: { ...DEMO_BASE_MODULE.configuration } })
      .then(data => {
        const fresh = data?.design
        if (cancelled || !fresh?.pieces?.length) return
        setModules(cur => (cur.length === 1 && isPristineDemoModule(cur[0]))
          ? [{ ...fresh, id: cur[0].id, position: cur[0].position, _demoSnapshot: true }]
          : cur)
      })
      .catch(() => { /* offline → snapshot embebido */ })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    modulesRef.current = modules  // ★ FIX: mantener ref sincronizado
    try {
      if (modules.length > 0) {
        localStorage.setItem('orbin-autosave', JSON.stringify(modules))
        localStorage.setItem('orbin-autosave-ts', new Date().toISOString())
      } else {
        // BUG FIX: When all modules are deleted, clear autosave so reload doesn't restore stale data
        localStorage.removeItem('orbin-autosave')
        localStorage.removeItem('orbin-autosave-ts')
      }
    } catch {}
  }, [modules])

  const saveHistory = (newModules, label, isRemote = false) => {
    const sanitized = sanitizeModulesPositions(newModules)
    setHistory(prev => [...prev, modulesRef.current].slice(-20))  // ★ FIX: usar ref para evitar stale closure
    setRedoStack([])
    setModules(sanitized)
    setHasUnsavedChanges(true)

    if (!isRemote) {
      const sock = getSocket()
      if (sock) sock.emit('state-change', sanitized)
    }

    try {
      const mem = loadMemory()
      saveVersion(mem, sanitized, label || '')
      refreshMemory()
    } catch {}
  }

  const handleGenerate = async (payload, opts = {}) => {
    // ── PLAN RESTRICTION: Free plan max 3 modules ─────────────────────────
    // Un preset con replace:true reemplaza el diseño (resultado = 1 módulo),
    // así que nunca excede el límite y no debe bloquearse por él.
    if (!payload?.replace && isFree && !canAddModule(modules.length)) {
      setPlanAlert({
        feature:     t('plan_module_limit_feature') || 'Módulos ilimitados',
        message:     t('plan_module_limit')     || 'Límite de módulos alcanzado',
        description: t('plan_module_limit_desc') || 'El plan Gratuito permite hasta 3 módulos. Haz upgrade para crear proyectos ilimitados.',
      })
      return
    }
    // ★ 2026-12-21: sin API no hay motor — no simular una generación que va a fallar.
    if (!serverOnline) {
      setError(t('conn_generate_blocked', 'Generar deshabilitado: API sin conexión'))
      connection.retry()
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await api.generateDesign(payload)
      let design = data?.design || (data?.modules && data.modules[0])
      // BUG FIX (Recovery item a): thread the server's real structural validation
      // through to ResultPanel instead of relying on its hardcoded success message.
      if (design && data?.validation) {
        design = { ...design, validation: data.validation }
      }
      // ★ 2026-10-10: el guard de viabilidad (botón "Guardar en Galería" del visor y
      //   ResultPanel) lee design.specAdjustments para bloquear piezas fuera de chapa
      //   (severity 'critical'). Se asegura que viaje junto al módulo aunque el server
      //   lo devuelva a nivel raíz del response.
      if (design && (design.specAdjustments || data?.specAdjustments)) {
        design = { ...design, specAdjustments: design.specAdjustments || data.specAdjustments }
      }
      if (design && design.pieces) {
        // ★ FIX: Ensure configuration wrapper exists so Viewer3D uses the parametric builder
        // (not the legacy buildFromPieces fallback which lacks drawer animation, countertop system, drag & snap)
        if (!design.configuration) {
          const md = design.metadata?.dimensions || {}
          design = {
            ...design,
            configuration: {
              moduleType:     design.type || 'standard',
              width:          md.width    || design.dimensions?.width    || 600,
              height:         md.height   || design.dimensions?.height   || 2200,
              depth:          md.depth    || design.dimensions?.depth    || 580,
              thickness:      18,
              backThickness:  6,
              numShelves:     0,
              numDrawers:     0,
              hasDoors:       false,
              baseboard:      true,
              baseboardHeight: 100,
              hasCountertop:  FORM_DEFAULTS.hasCountertop,   // ★ Tarea 6 · A: paridad con el formulario
              materialBody:   'oak_light',
              materialFront:  'white',
            }
          }
        }
        const newModule = { ...design, id: design.id || ('MOD-' + Date.now()) }
        // ★ Preset "quick-start" (replace:true) reemplaza el diseño actual →
        //   resultado limpio de 1 módulo, sin apilar. "Generar" manual y NL
        //   siguen AGREGANDO a la composición existente. Reversible con Ctrl+Z
        //   porque pasa por saveHistory.
        // ★ FIX: usar modulesRef (igual que saveHistory) — con `modules` del estado,
        //   un closure viejo apilaba sobre un array obsoleto y el módulo anterior
        //   desaparecía: el usuario veía "reemplaza en vez de agregar".
        const nextModules = payload?.replace ? [newModule] : [...modulesRef.current, newModule]
        saveHistory(nextModules, (payload?.replace ? 'Preset ' : 'Generated ') + (design.type || 'module'))
        setSelectedModuleId(newModule.id)
        // ★ FIX [form-sync]: refleja en el formulario la config REAL del módulo recién
        //   creado (el server es la fuente de verdad, ya aplicó defaults y clamps).
        if (newModule.configuration) {
          setFormSeed({ config: declaredOf(newModule), token: newModule.id + ':' + Date.now(), fromForm: !!opts.fromForm })
        }
        try {
          const mem = loadMemory()
          logAction(mem, 'generate', {
            moduleType: design.type || (design.configuration && design.configuration.moduleType),
            width: design.configuration && design.configuration.width,
            height: design.configuration && design.configuration.height,
          })
          refreshMemory()
        } catch {}
        setTimeout(() => {
          // ★ 2026-10-10: en split-screen (≥1024 px) NO se desplaza: el scroll movía la
          //   columna derecha y el visor 3D quedaba fuera de vista justo al generar.
          if (window.innerWidth >= 1024) return
          const el = document.getElementById('results')
          if (el) el.scrollIntoView({ behavior: 'smooth' })
        }, 100)
      } else if (data && data.error) {
        // En la práctica client.js ya lanza una excepción antes de llegar acá
        // cuando success=false, así que esta rama es defensiva. data.error ya
        // viene en español/apto para el usuario — no concatenar campos técnicos.
        console.error('[App/Generate] Server Error:', data.error)
        setError(data.error)
      }
    } catch (err) {
      console.error('[App/Generate] Connection Error:', err)
      const quotaAlert = planAlertFrom(err, 'FEATURE_AI_GENERATION')
      if (quotaAlert) setPlanAlert(quotaAlert)
      setError(err.message || 'Error connecting to server.')
      // ★ FIX [presets-silenciosos] 2026-07-19: el banner de error vive debajo del
      //   formulario; sin este scroll el fallo era invisible al clicar un preset.
      setTimeout(() => {
        const el = document.getElementById('generate-error')
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 100)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateFromVision = (analysisResult) => {
    try {
      if (!analysisResult.modules || analysisResult.modules.length === 0) {
        throw new Error('La IA no pudo detectar módulos válidos en la imagen.')
      }

      // ★ FIX: Intercept incoming design payload and hydrate preview entities to prevent crash
      const newModules = (analysisResult.modules || []).map(mod => {
        if (mod.configuration && mod.id) return mod; // Already hydrated
        return {
          id: mod.id || crypto.randomUUID(),
          type: mod.type || 'base',
          configuration: {
            width: Number(mod.width) || 600,
            height: Number(mod.height) || 900,
            depth: Number(mod.depth) || 600,
            moduleType: mod.moduleType || 'base',
            numShelves: Number(mod.numShelves ?? 2),
            numDrawers: Number(mod.numDrawers ?? 0),
            numDividers: Number(mod.numDividers ?? 0),
            showDoors: mod.showDoors !== false,
            hasRodapie: mod.hasRodapie !== false
          }
        };
      });

      saveHistory(newModules, 'Generado desde IA Vision')
      
      if (analysisResult.source === 'vision-fallback') {
        setChatMessages(prev => [...prev, {
          role: 'assistant',
          content: 'Aviso: Conexión con Gemini Vision temporalmente no disponible. Cargando propuesta de diseño base Orbin para edición paramétrica.',
          source: 'vision-fallback'
        }])
        setActiveTab('chat')
      } else {
        setActiveTab('params')
      }

      if (analysisResult.obstacles && analysisResult.obstacles.length > 0) {
        setTimeout(() => alert(`${t('app_ai_obstacles')}\n\n- ${analysisResult.obstacles.join('\n- ')}`), 500)
      }
    } catch (err) {
      alert(err.message || 'Error aplicando diseño de IA Vision')
    }
  }

  const handleApplyModification = (updates) => {
    // ★ FIX: `design` was undefined — use selected module as base or create from updates
    const baseModule = modules.find(m => m.id === selectedModuleId) || {}
    const newModule = {
      ...baseModule,
      ...updates,
      id: baseModule.id || ('MOD-' + Date.now()),
      configuration: { ...(baseModule.configuration || {}), ...(updates.configuration || updates) }
    }
    saveHistory(modules.map(m => m.id === newModule.id ? newModule : m), 'Modificado')
    setSelectedModuleId(newModule.id)
    setActiveTab('params')
  }

  const AI_PHASES = [
    { msg: 'Routing request...', delay: 0 },
    { msg: 'Thinking...', delay: 800 },
    { msg: 'Analyzing design intent...', delay: 2200 },
    { msg: 'Generating 3D model...', delay: 4000 },
  ]

  // BLOQUE 2: normaliza un design crudo de IA -> módulo completo (shape de Viewer3D).
  // Extraído tal cual del cuerpo de handleChatDesign; MISMA salida, sin cambio de conducta.
  function buildModuleFromDesign(design) {
    const configuration = design.configuration
      ? design.configuration
      : {
          moduleType:   design.moduleType   || design.type || 'standard',
          width:        design.width        || 600,
          height:       design.height       || 2200,
          depth:        design.depth        || 580,
          thickness:    Number(design.thickness)    || 18,
          backThickness: Number(design.backThickness) || 6,
          numShelves:   design.numShelves   ?? 1,
          numDrawers:   design.numDrawers   ?? 0,
          drawerHeight: design.drawerHeight || 180,
          hasDoors:     design.hasDoors     ?? true,
          numDoors:     design.numDoors     ?? 2,
          baseboard:    design.baseboard    ?? true,
          baseboardHeight: design.baseboardHeight || 100,
          // ★ Tarea 6 · A: mismo default que el formulario (antes false → otra topología en un base).
          hasCountertop:  design.hasCountertop ?? FORM_DEFAULTS.hasCountertop,
          materialBody:  design.materialBody  || 'oak_light',
          materialFront: design.materialFront || 'white',
        }
    return {
      ...design,
      id:            design.id || ('CHAT-' + Date.now()),
      type:          design.type || configuration.moduleType || 'standard',
      configuration,
    }
  }

  // BLOQUE 2: pone el módulo propuesto en overlay translúcido. Sin saveHistory, sin Supabase.
  const stageVolatileModule = (design) => {
    if (!design) return
    let mod = buildModuleFromDesign(design)
    // BLOQUE 3: si el diseño es aéreo, se alinea sobre una base firme (herencia geométrica).
    if (isAerialModule(mod)) {
      const match = findBaseForAerial(modules, mod.configuration)
      if (match) {
        const baseWithX = { ...match.module, _centerXMM: match.centerXMM }
        const aligned = calculateAerialAlignment(baseWithX, mod.configuration)
        mod = { ...mod, configuration: aligned, __overlayXmm: aligned._centerXMM }
      }
    }
    setVolatileOverlay(mod)
  }

  // BLOQUE 2: [Confirmar] overlay -> firme (undo gratis) + ÚNICO commit a Supabase.
  const confirmVolatileModule = () => {
    const mod = volatileOverlay
    if (!mod) return
    // ★ 2026-12-27 (Tarea 6 · C): confirmar AGREGA al diseño confirmado MÁS RECIENTE (modulesRef, igual que
    //   handleGenerate): con `modules` del closure se apilaba sobre un array viejo y el diseño cargado
    //   desaparecía del lienzo. Reemplazar sólo si la propuesta lo pide (y la barra del chat lo avisa).
    const current = modulesRef.current
    if (!proposalReplacesDesign(mod) && isFree && !canAddModule(current.length)) {
      setPlanAlert({
        feature:     t('plan_module_limit_feature') || 'Módulos ilimitados',
        message:     t('plan_module_limit')     || 'Límite de módulos alcanzado',
        description: t('plan_module_limit_desc') || 'El plan Gratuito permite hasta 3 módulos. Haz upgrade.',
      })
      return
    }
    saveHistory(applyConfirmedProposal(current, mod), 'Chat — módulo confirmado')
    setSelectedModuleId(mod.id)
    setActiveTab('params')
    setVolatileOverlay(null)
    // ★ 2026-10-10: el try/catch no atrapaba el rechazo de la promesa (→ "Uncaught
    //   (in promise)" en consola). Ahora el request realmente guarda (fix en client.js).
    api.saveProject(mod, 'Chat — ' + (mod.type || 'módulo'))
      .catch(e => { if (import.meta.env.DEV) console.warn('[HITL] saveProject', e?.message) })
    handleSendMessage(t('hitl_confirm_next') || 'Módulo confirmado. Continuá con los muebles aéreos alineados.')
  }

  // BLOQUE 2: [Deshacer] limpia overlay + borra la última propuesta del log. DB intacta.
  const discardVolatileModule = () => {
    setVolatileOverlay(null)
    setChatMessages(prev => prev.slice(0, -1))
  }

  // ★ FIX: handleChatDesign was called in handleSendMessage but never defined.
  //   Converts a raw AI design object into a proper module and pushes it to history.
  const handleChatDesign = ({ design }) => {
    // ── PLAN RESTRICTION: Free plan max 3 modules via chat too ───────────
    if (isFree && !canAddModule(modules.length)) {
      setPlanAlert({
        feature:     t('plan_module_limit_feature') || 'Módulos ilimitados',
        message:     t('plan_module_limit')     || 'Límite de módulos alcanzado',
        description: t('plan_module_limit_desc') || 'El plan Gratuito permite hasta 3 módulos. Haz upgrade.',
      })
      return
    }
    if (!design) return
    // BLOQUE 2: normalización extraída a buildModuleFromDesign (misma salida).
    const newModule = buildModuleFromDesign(design)
    // ★ Tarea 6 · C: misma regla que confirmar — agrega sobre el estado confirmado más reciente.
    saveHistory(applyConfirmedProposal(modulesRef.current, newModule), 'Chat — ' + (newModule.type || 'módulo'))
    setSelectedModuleId(newModule.id)
    setActiveTab('params')
  }

  const handleSendMessage = async (text) => {
    if (!text.trim() || chatLoading) return
    setChatLoading(true)
    setLastPrompt(text)
    setChatMessages(prev => [...prev, { role: 'user', content: text }])
    const timers = AI_PHASES.map(p => setTimeout(() => setAiStatus(p.msg), p.delay))

    // ★ OFFLINE FALLBACK: if server is unreachable, use client-side NL parser
    if (!serverOnline) {
      timers.forEach(clearTimeout)
      setAiStatus('⚡ Modo offline...')
      try {
        const parsed = parseNaturalLanguage(text)
        const reply  = buildOfflineReply(parsed)
        setChatMessages(prev => [...prev, { role: 'assistant', content: reply, source: 'offline' }])
        setServerOnline(false)
        // Generate module from parsed params
        const offlineDesign = {
          id: 'offline-' + Date.now(),
          type: parsed.params.moduleType || 'standard',
          configuration: parsed.params,
          pieces: [],
          cutList: [],
          _cutListStale: true,   // ★ se recalcula con el motor al volver el backend
        }
        handleChatDesign({ design: offlineDesign })
        try { const mem = loadMemory(); logPrompt(mem, text, reply, 'offline', true); refreshMemory() } catch {}
      } catch (e) {
        setChatMessages(prev => [...prev, { role: 'assistant', content: 'Erro no parser offline: ' + e.message, source: 'error' }])
      } finally {
        setAiStatus('')
        setChatLoading(false)
      }
      return
    }

    // ★ ONLINE PATH: call backend with automatic offline fallback on network error
    try {
      const data = await api.chatDesign(text, 'default-session', { lang, userName: user?.name, company: user?.company_name })
      setServerOnline(true)
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: data.reply,
        source: data.source || 'unknown'
      }])
      try {
        const mem = loadMemory()
        logPrompt(mem, text, data.reply, data.source || 'unknown', !!data.design)
        refreshMemory()
      } catch {}
      if (data.design && data.status === 'pending_validation') {
        stageVolatileModule(data.design)          // BLOQUE 2: previsualizar, NO persistir
      } else if (data.design) {
        handleChatDesign({ design: data.design }) // legacy: intacto (back-compat)
      }
    } catch (err) {
      // Network error → switch to offline mode immediately for next message
      // FIX #8 (QA 2026-06-26): antes se detectaba "es un error de red" buscando
      // substrings ('conectar'/'connect'/'fetch') dentro del mensaje en español —
      // se rompía apenas cambiara una palabra del texto. client.js ahora adjunta
      // err.code='NETWORK' de forma explícita, así que ya no depende del wording.
      const isNetworkError = err.code === 'NETWORK'
      if (isNetworkError) {
        setServerOnline(false)
        const parsed = parseNaturalLanguage(text)
        const reply  = buildOfflineReply(parsed)
        setChatMessages(prev => [...prev, { role: 'assistant', content: reply, source: 'offline' }])
        const offlineDesign = {
          id: 'offline-' + Date.now(),
          type: parsed.params.moduleType || 'standard',
          configuration: parsed.params,
          pieces: [],
          cutList: [],
          _cutListStale: true,   // ★ se recalcula con el motor al volver el backend
        }
        handleChatDesign({ design: offlineDesign })
      } else {
        const quotaAlert = planAlertFrom(err, 'FEATURE_AI_CHAT')
        if (quotaAlert) setPlanAlert(quotaAlert)
        setChatMessages(prev => [...prev, {
          role: 'assistant',
          content: 'Error: ' + err.message,
          source: 'error'
        }])
      }
    } finally {
      timers.forEach(clearTimeout)
      setAiStatus('')
      setChatLoading(false)
    }
  }

  // ★ 2026-10-09 (piloto) — DESPIECE EN VIVO.
  //   BUG: editar medidas solo fusionaba `configuration`. El 3D (que se construye desde
  //   la config) cambiaba, pero `pieces/cutList/nesting` quedaban del tamaño ANTERIOR:
  //   con ancho 1000 la tabla seguía mostrando frente 760 y caja 738. Para un taller
  //   eso es un despiece falso. Ahora:
  //     1. el módulo editado queda marcado `_cutListStale` (la UI lo avisa, nunca miente)
  //     2. se recalcula contra el motor real con debounce de 350 ms
  //     3. si el server no responde, queda marcado y se reintenta al volver online
  //   Guardas anti-carrera: token por módulo + la config debe seguir siendo la misma.
  const regenTimersRef = useRef({})
  const regenTokensRef = useRef({})
  const scheduleRegen = useCallback((id, cfg) => {
    if (!id || !cfg) return
    clearTimeout(regenTimersRef.current[id])
    const token = (regenTokensRef.current[id] || 0) + 1
    regenTokensRef.current[id] = token
    const cfgKey = JSON.stringify(cfg)
    regenTimersRef.current[id] = setTimeout(async () => {
      try {
        const data = await api.generateDesign({ params: { ...cfg } })
        const fresh = data?.design
        if (!fresh?.pieces || regenTokensRef.current[id] !== token) return
        setModules(cur => cur.map(m => (m.id === id && JSON.stringify(declaredOf(m)) === cfgKey)
          ? { ...m, ...fresh, declaredSpec: fresh.declaredSpec, id: m.id, position: m.position, _cutListStale: false, _demoSnapshot: false }
          : m))
        setServerOnline(true)
      } catch (err) {
        console.warn('[App/regen] despiece pendiente (server no disponible):', err?.message)
      } finally {
        if (regenTokensRef.current[id] === token) delete regenTimersRef.current[id]
      }
    }, 350)
  }, [])

  // ★ 2026-10-10 — TRANSFORMACIONES en el modelo de datos (mm / grados).
  //   `rotation` ∈ {0,90,180,270} sobre Y; `position` {x,y,z}. Pasan por saveHistory
  //   (Ctrl+Z las deshace) y quedan en autosave + guardado local del proyecto.
  //   No tocan `configuration` → no disparan recálculo de despiece (el corte no cambia
  //   por girar o mover un mueble).
  const handleRotateModule = (id) => {
    if (!id) return
    saveHistory(modulesRef.current.map(m => m.id === id ? { ...m, rotation: nextRotation(m.rotation) } : m), 'Girar módulo 90°')
  }
  const handleUpdateTransform = (id, { position } = {}) => {
    if (!id || !position) return
    saveHistory(modulesRef.current.map(m => m.id === id
      ? { ...m, position: { x: 0, y: 0, z: 0, ...(m.position || {}), ...position } }
      : m), 'Mover módulo')
  }

  const handleUpdateModule = (id, newConfig) => {
    if (!id) return
    const target = modulesRef.current.find(m => m.id === id) || modules.find(m => m.id === id)
    if (!target) return
    // ★ Ronda 2B corrección: se edita sobre lo DECLARADO, nunca sobre lo resuelto por el motor.
    const merged = mergeEdit(target, newConfig)
    // ★ 2026-10-10 — REFLUJO EN X: si cambia el ancho de un módulo sin girar, los módulos
    //   a su derecha en la misma fila se corren el mismo delta (siguen contiguos y la cota
    //   corrida se mantiene). Solo datos: el visor los recoloca desde `position`.
    const oldW = Number(target.configuration?.width), newW = Number(merged.width)
    const dW = Number.isFinite(oldW) && Number.isFinite(newW) ? newW - oldW : 0
    const tp = target.position
    const reflow = (m) => {
      if (!dW || !tp || typeof tp.x !== 'number' || normalizeRotation(target.rotation) !== 0) return m
      const p = m.position
      if (m.id === id || !p || typeof p.x !== 'number') return m
      const sameRow = Math.abs((p.z || 0) - (tp.z || 0)) < (Number(target.configuration?.depth) || 600)
      return (sameRow && p.x >= tp.x + oldW - 5) ? { ...m, position: { ...p, x: p.x + dW } } : m
    }
    saveHistory(modules.map(m => m.id === id ? { ...m, configuration: merged, declaredSpec: merged, _cutListStale: true } : reflow(m)))
    scheduleRegen(id, merged)
  }

  // Reintento: módulos que quedaron desactualizados (server caído, undo/redo, reload
  // con autosave viejo, diseño offline del chat) se recalculan al volver el backend.
  useEffect(() => {
    if (!serverOnline) return
    modules.forEach(m => {
      if (m?._cutListStale && m.configuration && !regenTimersRef.current[m.id]) scheduleRegen(m.id, declaredOf(m))
    })
  }, [modules, serverOnline, healthTick, scheduleRegen])

  // ★ Delete a single piece from a module — undoable with Ctrl+Z
  const handleDeletePiece = (moduleId, pieceId) => {
    const module = modules.find(m => m.id === moduleId)
    if (!module) return
    const updatedPieces   = (module.pieces  || []).filter(p => p.id !== pieceId)
    const updatedCutList  = (module.cutList || []).filter(p => p.id !== pieceId)
    const updatedModules  = modules.map(m =>
      m.id === moduleId ? { ...m, pieces: updatedPieces, cutList: updatedCutList } : m
    )
    saveHistory(updatedModules, 'Deleted piece')
    setShowUndoToast(true)
    setTimeout(() => setShowUndoToast(false), 5000)
    setSelectedPieceIds(prev => { const next = new Set(prev); next.delete(pieceId); return next })
  }

  const handleDeleteModule = (id) => {
    const target = modules.find(m => m.id === id)
    if (!target) return
    try {
      const mem = loadMemory()
      logAction(mem, 'delete', { moduleId: id })
      refreshMemory()
    } catch {}
    saveHistory(modules.filter(m => m.id !== id), 'Deleted module')
    setShowUndoToast(true)
    setTimeout(() => setShowUndoToast(false), 5000)
    if (selectedModuleId === id) {
      setSelectedModuleId(null)
      setSelectedPieceIds(new Set())
    }
  }

  const undo = () => {
    if (history.length === 0) return
    const prev = history[history.length - 1]
    setRedoStack(rs => [...rs, modules])
    setHistory(h => h.slice(0, -1))
    setModules(prev)
    const sock = getSocket()
    if (sock) sock.emit('state-change', prev)
  }

  const redo = () => {
    if (redoStack.length === 0) return
    const next = redoStack[redoStack.length - 1]
    setHistory(h => [...h, modules])
    setRedoStack(rs => rs.slice(0, -1))
    setModules(next)
    const sock = getSocket()
    if (sock) sock.emit('state-change', next)
  }

  // ── Pipeline paramétrico (Galería / Ctrl+V) ─────────────────────────────────
  // Los params de una plantilla son la ENTRADA replayable del motor; hidratar =
  // regenerar vía handleGenerate para que Viewer3D + despiece se reconstruyan.
  const isLikelyEngineParams = (o) =>
    o && typeof o === 'object' && !Array.isArray(o) &&
    ['width', 'height', 'depth'].every(k => Number.isFinite(Number(o[k])) && Number(o[k]) > 0)

  // ★ 2026-10-10 — GUARDADO LOCAL REAL. El botón "Guardar proyecto" solo hacía
  //   console.log. Ahora persiste TODO el proyecto (todos los módulos con su despiece)
  //   en el backend local → server/data/approved_projects/*.json (+ Supabase si existe).
  //   El id es estable por navegador: re-guardar sobrescribe el mismo archivo.
  const [savingProject, setSavingProject] = useState(false)
  const getProjectId = () => {
    try {
      let pid = localStorage.getItem('orbin-project-id')
      if (!pid) {
        const d = new Date(), z = n => String(n).padStart(2, '0')
        pid = `PRJ-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`
        localStorage.setItem('orbin-project-id', pid)
      }
      return pid
    } catch { return 'PRJ-' + Date.now() }
  }
  const buildProjectPayload = () => ({
    id: getProjectId(),
    modules: (modulesRef.current.length ? modulesRef.current : modules)
      .map(({ _demoSnapshot, ...m }) => m),   // flags internos de UI fuera del archivo
  })
  const handleSaveProject = async () => {
    if (savingProject) return { ok: false, error: null }
    const project = buildProjectPayload()
    if (!project.modules.length) return { ok: false, error: null }
    if (project.modules.some(m => m?._cutListStale)) {
      flashPaste('error', t('app_cutlist_recalc_save'))
      return { ok: false, error: t('app_cutlist_recalc_save') }
    }
    setSavingProject(true)
    try {
      const label = tn('project_label_modules', project.modules.length, { date: fmtDateTime(new Date()) })
      const r = await api.saveProject(project, label, lang)
      setHasUnsavedChanges(false)
      flashPaste('ok', r?.local?.file
        ? t('app_saved_local').replace('{file}', r.local.file)
        : t('app_saved_storage').replace('{storage}', r?.storage || t('app_storage_server')))
      return { ok: true }
    } catch (err) {
      flashPaste('error', err?.message || t('app_save_failed'))
      return { ok: false, error: err?.message || t('app_save_failed') }
    } finally {
      setSavingProject(false)
    }
  }

  // ★ [2026-10-11] ADITIVO: Nuevo Proyecto + limpieza de estado
  const resetProject = () => {
    setModules([])
    modulesRef.current = []
    setHistory([])
    setRedoStack([])
    setSelectedModuleId(null)
    setSelectedPieceIds(new Set())
    setHasUnsavedChanges(false)
    localStorage.removeItem('orbin-autosave')
    localStorage.removeItem('orbin-autosave-ts')
    localStorage.removeItem('orbin-project-id')
    flashPaste('ok', lang === 'PT' ? 'Novo projeto em branco iniciado' : lang === 'EN' ? 'New blank project started' : 'Nuevo proyecto en blanco iniciado')
  }
  // T5a: sin window.confirm. Con módulos en el lienzo se abre UnsavedDesignModal (guardar / descartar / cancelar).
  const [newProjectAsk, setNewProjectAsk] = useState({ open: false, saving: false, error: null })
  const handleNewProject = () => {
    if (requestNewProject({ moduleCount: modules.length }) === 'reset') { resetProject(); return }
    setNewProjectAsk({ open: true, saving: false, error: null })
  }
  const handleNewProjectChoice = async (choice) => {
    if (newProjectAsk.saving) return
    if (choice === 'save') setNewProjectAsk(a => ({ ...a, saving: true, error: null }))
    const r = await resolveNewProject(choice, { save: handleSaveProject, reset: resetProject })
    setNewProjectAsk(r.close ? { open: false, saving: false, error: null } : { open: true, saving: false, error: r.error === 'save_failed' ? t('app_save_failed') : r.error })
  }
  // Descarga el JSON completo (módulos + despiece + nesting + herrajes) con un clic.
  const handleDownloadProjectJson = () => {
    const project = buildProjectPayload()
    const doc = { schema: 'orbin.project/v1', exportedAt: new Date().toISOString(), ...project }
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${project.id}.json`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  // ★ 2026-10-10 — Plantilla de TALLER (p. ej. Ilha Gosa 02): reemplaza la composición
  //   por los módulos de la plantilla con su despiece LITERAL (sin motor, sin recálculo).
  //   Pasa por saveHistory → Ctrl+Z vuelve al diseño anterior.
  const handleLoadWorkshopTemplate = (templateId) => {
    const mods = buildWorkshopModules(templateId)
    if (!mods?.length) { flashPaste('error', t('app_template_unavailable')); return }
    saveHistory(mods, 'Plantilla de taller')
    setSelectedModuleId(mods[Math.floor(mods.length / 2)].id)
    setGalleryOpen(false)
    const n = mods.reduce((acc, m) => acc + (m.pieces || []).reduce((k, p) => k + (p.quantity || 0), 0), 0)
    flashPaste('ok', t('app_workshop_template_loaded').replace('{modules}', tn('gal_card_modules', mods.length)).replace('{pieces}', tn('gal_card_pieces', n)))
  }

  const flashPaste = (type, msg) => {
    setPasteToast({ type, msg })
    setTimeout(() => setPasteToast(t => (t && t.msg === msg ? null : t)), 2600)
  }

  const handleUseTemplateParams = (params) => {
    if (!isLikelyEngineParams(params)) {
      flashPaste('error', t('paste_invalid') || 'El diseño copiado no es válido.')
      return
    }
    // Apila la plantilla como un módulo nuevo (reversible con Ctrl+Z).
    handleGenerate({ params })
    setActiveTab('params')
    flashPaste('ok', t('paste_ok') || 'Plantilla cargada en el lienzo.')
  }

  // Ctrl+V global: lee el portapapeles, valida el JSON y lo hidrata.
  const handleClipboardPaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return
      let parsed
      try { parsed = JSON.parse(text) } catch { return } // no era JSON nuestro → ignorar
      const params = parsed?.parametric_json || parsed?.params || parsed
      if (!isLikelyEngineParams(params)) return
      handleUseTemplateParams(params)
    } catch {
      // Portapapeles inaccesible (permisos / contexto no seguro) → silencioso.
    }
  }

  useEffect(() => {
    const handleKeyDown = (e) => {
      const isInput = ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) || document.activeElement.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isInput) return
        e.preventDefault()
        undo()
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        if (isInput) return
        e.preventDefault()
        redo()
      }
      // Ctrl+V / Cmd+V — pegar plantilla paramétrica. Nunca secuestra el paste
      // nativo dentro de inputs/textarea/contentEditable.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (isInput) return
        handleClipboardPaste()
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (isInput) return
        // ★ FIX: si hay un módulo seleccionado, Delete lo borra directamente.
        // No requiere deseleccionar piezas primero.
        if (selectedModuleId) {
          e.preventDefault()
          setSelectedPieceIds(new Set())
          handleDeleteModule(selectedModuleId)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modules, history, redoStack, selectedModuleId, selectedPieceIds])

  const handleMemoryRevert = (versionId) => {
    try {
      const mem = loadMemory()
      const snapshot = revertToVersion(mem, versionId)
      if (snapshot) {
        saveHistory(snapshot, 'Reverted to ' + versionId)
        setSelectedModuleId(null)
        setSelectedPieceIds(new Set())
        refreshMemory()
      }
    } catch {}
  }

  const handleShareRoom = () => {
    if (roomId) {
      navigator.clipboard.writeText(window.location.href)
      alert(t('app_room_link_copied'))
    } else {
      const newRoom = 'orbin-' + Math.random().toString(36).substr(2, 6)
      const url = new URL(window.location.href)
      url.searchParams.set('room', newRoom)
      window.location.href = url.toString()
    }
  }

  const handleClearMemory = () => {
    clearMemory()
    refreshMemory()
  }

  const memVersions = getVersionHistory(projectMemory)
  const memActions = getRecentActions(projectMemory, 8)
  const memSummary = modules.length > 0 ? generateProjectSummary(projectMemory, modules) : null

  const currentResult = (modules || []).find(m => m.id === selectedModuleId)

  // BUGFIX 2026-07-22 (despiece flujo IA): el chat propone un módulo en `volatileOverlay`
  // (previsualización HITL) que alimenta el Viewer3D pero NO entra a `modules`, así que
  // `currentResult` queda undefined y ResultPanel (lista de cortes) no se renderiza.
  // Aditivo: el despiece refleja el preview activo — overlay volátil si existe, si no el
  // módulo confirmado. No altera la persistencia (Confirmar sigue siendo el único commit).
  // ★ 2026-12-27 (Tarea 3): REVERTIDO el criterio de arriba. La propuesta pendiente de la IA NO es parte
  //   del diseño: el despiece/totales salen sólo de lo CONFIRMADO (módulos). La propuesta se ve únicamente
  //   como fantasma aparte en el visor, rotulado «propuesta no confirmada» (ver lib/proposalView.js).
  const { shownResult: shownRaw } = getConfirmedView({ modules, selectedModuleId })
  // ★ Ronda 2B · T3: código único de pieza (M{n}-TIPO[-L|R]-NN), el MISMO que usan CSV, etiquetas, folha, DXF y DAE.
  //   Se sella acá porque el índice del módulo en el proyecto sólo se conoce desde `modules`.
  const codedModules = useMemo(() => stampPieceCodes(modules), [modules])
  const shownResult = useMemo(() => {
    if (!shownRaw) return shownRaw
    const idx = (modules || []).findIndex(m => m.id === shownRaw.id)
    return stampModuleAt(shownRaw, idx >= 0 ? idx : (modules || []).length)
  }, [shownRaw, modules])
  // ★ 2026-12-27 (Tarea 6 · B): UN total del diseño, calculado UNA vez desde la cotización sobre lo
  //   confirmado; encabezado y Resumo leen este mismo objeto (antes cada vista recalculaba/animaba).
  const designTotals = useMemo(
    () => (pricesTick > 0 ? computeDesignTotals(modules) : null),
    [modules, pricesTick]
  )

  if (showWelcome) {
    return (
      <ErrorBoundary>
        <WelcomeScreen onStart={() => setShowWelcome(false)} />
      </ErrorBoundary>
    )
  }

  // ★ UX-1 micro-fixes R2 · Punto 1: contenido de la pestaña activa, definido UNA vez. Se coloca en el aside según la
  //   pestaña: Projetos al FINAL (tras resultados), el resto donde siempre (tras el selector de pestañas).
  const tabPanel = (
    <div id={'panel-' + activeTab}>
                {activeTab === 'params' && (
                  <>
                    {/* ★ FIX [presets-silenciosos] 2026-07-19: con el server caído, el clic en un
                        preset moría en un banner renderizado DEBAJO del formulario (fuera de
                        pantalla) → "los presets no funcionan". Aviso visible ARRIBA, aditivo. */}
                    <ConnectionBanner connection={connection} className="mb-4" />
                    <InputPanel
                      onGenerate={(p) => handleGenerate(p, { fromForm: !!(p && p.params) })}
                      formState={formState}
                      loading={loading}
                      disabledReason={serverOnline ? null : t('conn_generate_blocked', 'Generar deshabilitado: API sin conexión')}
                      currentConfig={currentResult && (currentResult.declaredSpec || currentResult.configuration)}
                      currentAdjustments={currentResult && currentResult.specAdjustments}
                      formSeed={formSeed}
                      moduleId={selectedModuleId ?? null}
                      onUpdateConfig={(newConfig) => handleUpdateModule(selectedModuleId, newConfig)}
                    />
                    {error && (
                      <div id="generate-error" className="mt-4 bg-danger/10 border border-danger/30 rounded-xl px-4 py-3 text-sm text-danger-fg" role="alert">
                        {error}
                      </div>
                    )}
                  </>
                )}
                {activeTab === 'chat' && (
                  <ChatPanel
                    messages={chatMessages}
                    onSendMessage={handleSendMessage}
                    loading={chatLoading}
                    aiStatus={aiStatus}
                    connection={connection}
                    lastPrompt={lastPrompt}
                    currentDesign={currentResult}
                    planLocked={!canUseChat}
                    pendingValidation={!!volatileOverlay}
                    pendingReplace={proposalReplacesDesign(volatileOverlay)}
                    onConfirmModule={confirmVolatileModule}
                    onUndoModule={discardVolatileModule}
                  />
                )}
                {activeTab === 'vision' && <ImageToParametricPanel onApplyDesign={handleGenerateFromVision} onPlanLimit={setPlanAlert} />}
                {activeTab === 'projects' && (
                  <ProjectsPanel
                    modules={modules}
                    onLoadDesign={(data) => {
                      if (data.modules) setModules(data.modules)
                      else if (data.design) setModules([data.design])
                      // ★ Tarea 6 · C: la base sobre la que se confirma es ESTE diseño, ya (no tras el efecto).
                      modulesRef.current = data.modules || (data.design ? [data.design] : modulesRef.current)
                      // ★ 2026-12-27 (Tarea 5b · B4): abrir un proyecto es carga EXPLÍCITA → el formulario
                      //   toma los valores del proyecto (último módulo con configuración).
                      const loadedMods = data.modules || (data.design ? [data.design] : [])
                      const lastCfg = [...loadedMods].reverse().find(m => m && m.configuration)
                      if (lastCfg) setFormSeed({ config: declaredOf(lastCfg), token: 'load:' + (lastCfg.id || '') + ':' + Date.now(), explicit: true })
                    }}
                  />
                )}
    </div>
  )

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#0D0D0D]">
        {showOnboardingWizard && (
          <OnboardingWizard
            onComplete={(payload, startTab) => {
              try { localStorage.setItem('orbin_onboarded', '1') } catch {}
              setShowOnboardingWizard(false)
              if (startTab) setActiveTab(startTab)
              handleGenerate(payload)
            }}
            onSkip={() => {
              try { localStorage.setItem('orbin_onboarded', '1') } catch {}
              setShowOnboardingWizard(false)
            }}
          />
        )}
        <UnsavedDesignModal
          open={newProjectAsk.open}
          moduleCount={modules.length}
          saving={newProjectAsk.saving}
          error={newProjectAsk.error}
          onSave={() => handleNewProjectChoice('save')}
          onDiscard={() => handleNewProjectChoice('discard')}
          onCancel={() => handleNewProjectChoice('cancel')}
        />

        {/* ★ 2026-10-11: Modal de Recuperación de Sesión (Charcoal) */}
        {pendingRecovery && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <div className="bg-[#0D0D0D] border border-white/10 rounded-2xl p-8 max-w-sm w-full mx-4 shadow-2xl">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-2xl">🗂️</span>
                <h2 className="text-white font-black text-lg tracking-tight">
                  {lang === 'PT' ? '¿Continuar o último projeto?' : lang === 'EN' ? 'Continue your last project?' : '¿Continuar tu último proyecto?'}
                </h2>
              </div>
              <p className="text-white/50 text-sm mb-6 leading-relaxed">
                {lang === 'PT' ? 'Detectamos um design salvo na memória local.' : lang === 'EN' ? 'We detected a saved design in local memory.' : 'Detectamos un diseño guardado en la memoria local.'}
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => {
                    try {
                      const saved = localStorage.getItem('orbin-autosave')
                      if (saved) {
                        const parsed = JSON.parse(saved)
                        const valid = Array.isArray(parsed)
                          ? parsed.filter(m => m && typeof m === 'object' && (m.configuration || m.pieces))
                          : []
                        const loaded = valid.length > 0 ? sanitizeModulesPositions(valid) : []
                        setModules(loaded)
                        modulesRef.current = loaded
                        if (loaded.length > 0) setSelectedModuleId(loaded[0].id)
                      }
                    } catch {}
                    setPendingRecovery(false)
                    flashPaste('ok', lang === 'PT' ? 'Projeto recuperado' : lang === 'EN' ? 'Project recovered' : 'Proyecto recuperado')
                  }}
                  className="w-full py-3 rounded-xl bg-primary text-black font-black text-sm uppercase tracking-widest hover:bg-primary/90 transition-all shadow-[0_0_20px_rgba(245,166,35,0.3)]"
                >
                  {lang === 'PT' ? 'Continuar Design' : lang === 'EN' ? 'Continue Design' : 'Continuar Diseño'}
                </button>
                <button
                  onClick={() => {
                    localStorage.removeItem('orbin-autosave')
                    localStorage.removeItem('orbin-autosave-ts')
                    localStorage.removeItem('orbin-project-id')
                    setModules([])
                    modulesRef.current = []
                    setHistory([])
                    setRedoStack([])
                    setSelectedModuleId(null)
                    setHasUnsavedChanges(false)
                    setPendingRecovery(false)
                    flashPaste('ok', lang === 'PT' ? 'Novo projeto em branco' : lang === 'EN' ? 'New blank project' : 'Nuevo proyecto en blanco')
                  }}
                  className="w-full py-3 rounded-xl border border-red-500/30 text-red-400 font-bold text-sm uppercase tracking-widest hover:bg-red-500/10 transition-all"
                >
                  {lang === 'PT' ? 'Começar do Zero' : lang === 'EN' ? 'Start Fresh' : 'Comenzar de Nuevo'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Header containing inline pricing dropdown */}
        <Header
          modules={modules}
          designTotals={designTotals}
          serverOnline={serverOnline}
          connection={connection}
          onOpenGallery={() => setGalleryOpen(true)}
          onPasteModule={m => {
            saveHistory([...modules, m], 'Módulo pegado');
            setSelectedModuleId(m.id);
            setActiveTab('params');
          }}
        />

        {/* ── Galería de plantillas verificadas ──────────────────────────── */}
        {galleryOpen && (
          <GalleryCatalog
            onClose={() => setGalleryOpen(false)}
            onUseTemplate={(params) => {
              setGalleryOpen(false)
              handleUseTemplateParams(params)
            }}
            onLoadWorkshopTemplate={handleLoadWorkshopTemplate}
            shopCfg={formParams}
          />
        )}
        {/* ★ LAYOUT 2026-10-10 — split-screen restaurado desde `lg` (1024 px).
            Antes el split arrancaba en `xl` (1280 px): con Windows al 125 % una laptop de
            1366 px reporta ~1093 px CSS → la app caía al modo alternante "Ver 3D / Panel".
            Desde lg: alto acotado bajo el Header (3.75rem), sin scroll global, y cada
            columna con scroll interno propio. */}
        <main className="max-w-screen-2xl desktop:max-w-none mx-auto px-3 sm:px-4 py-4 sm:py-6 pb-24 tablet:py-4 tablet:pb-4 tablet:h-[calc(100dvh-var(--hdr-h,3.75rem))] tablet:overflow-hidden tablet:flex tablet:flex-col">
          {/* Mobile view toggle */}
          <div className="desktop:hidden flex items-center justify-between mb-3">
            <span className="text-[10px] font-black text-muted uppercase tracking-widest flex items-center gap-2">
              {mobileView === 'panel' ? <><PanelLeft size={13} className="text-primary" /> {t('app_panel')}</> : <><Eye size={13} className="text-primary" /> {t('chip_viewer3d')}</>}
            </span>
            <button onClick={() => setMobileView(v => v === 'panel' ? 'viewer' : 'panel')}
              className="btn-secondary flex items-center gap-2 px-4 py-2 min-h-[44px] text-[10px] font-black text-white uppercase tracking-widest active:scale-95">
              {mobileView === 'panel' ? <><Eye size={11} /> {t('app_see3d')}</> : <><PanelLeft size={11} /> {t('app_panel')}</>}
            </button>
          </div>
          <div className="grid grid-cols-1 desktop:grid-cols-[400px_minmax(0,1fr)] gap-4 desktop:gap-6 tablet:flex-1 tablet:min-h-0">
            {/* Panel de trabajo: móvil = vista conmutada · tablet = cajón superpuesto (se conmuta con el botón) · desktop = columna fija ~400 px */}
            <aside aria-label={t('app_panel_aria')} className={`flex-col gap-4 pb-4 scrollbar-thin scrollbar-thumb-surface-3 scrollbar-track-transparent tablet:fixed tablet:left-0 tablet:top-[var(--hdr-h,3.75rem)] tablet:bottom-0 tablet:w-[380px] tablet:max-w-[85vw] tablet:z-40 tablet:bg-[#0D0D0D] tablet:border-r tablet:border-white/10 tablet:px-4 tablet:pt-4 tablet:shadow-2xl tablet:overflow-y-auto desktop:static desktop:w-auto desktop:max-w-none desktop:z-auto desktop:bg-transparent desktop:border-0 desktop:px-0 desktop:pt-0 desktop:shadow-none desktop:h-full desktop:min-h-0 desktop:overscroll-contain desktop:pr-1 ${mobileView === "viewer" ? "hidden desktop:flex" : "flex"}`}>
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <h1 className="text-xl font-black text-white leading-tight">
                  {(t('title') || '').split('—')[0]}<br />
                  <span className="text-primary">{'—'} {(t('title') || '').split('—')[1]}</span>
                </h1>
                {/* ── Plan badge ──────────────────────────────────────── */}
                {isFree && (
                  <a href="/register?plan=pro"
                     className="flex items-center gap-1 px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-[9px] font-black uppercase tracking-widest hover:bg-primary/20 transition-all"
                  >
                    <Crown size={9} /> {t('app_plan_free')}
                  </a>
                )}
                {!isFree && (
                  <span className="flex items-center gap-1 px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-[9px] font-black uppercase tracking-widest">
                    <Crown size={9} /> {planConfig?.id === 'enterprise' ? 'Enterprise' : 'Pro'}
                  </span>
                )}
              </div>

              {/* Toolbar Row */}
              <div className="flex items-center justify-between bg-zinc-950/40 p-2 rounded-xl border border-zinc-800/40 gap-2">
                <button onClick={() => setShowExports(v => !v)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                  title={t('app_toggle_lists')}>
                  {showExports ? t('lists_hide') : t('lists_show')}
                </button>
                <div className="flex items-center gap-1">
                  <button onClick={undo} disabled={history.length === 0}
                    className="flex items-center gap-1 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all disabled:opacity-20 disabled:pointer-events-none"
                    title={t('undo_title')}>
                    <Undo2 size={12} /> {t('undo')}
                  </button>
                  <button onClick={redo} disabled={redoStack.length === 0}
                    className="p-2 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5 rounded-lg transition-all disabled:opacity-20 disabled:pointer-events-none"
                    title={t('redo')}>
                    <Redo2 size={14} />
                  </button>
                  {clipboardModule && (
                    <button onClick={() => {
                      const newModule = { ...clipboardModule, id: crypto.randomUUID() };
                      saveHistory([...modules, newModule]);
                    }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all"
                      title={t('paste')}>
                      {t('paste')}
                    </button>
                  )}
                  <button onClick={handleShareRoom}
                    className={`p-2 rounded-lg border transition-all ${roomId ? 'text-primary bg-primary/10 border-primary/20' : 'text-white/70 hover:text-white bg-white/5 border-white/5'}`}
                    title={roomId ? 'Copiar Enlace de Sala' : 'Crear Sala Compartida'}>
                    <Users size={14} />
                  </button>
                </div>
              </div>

              <div className="bg-surface-3 p-1 rounded-xl" role="tablist">
                <div className="grid grid-cols-2 gap-1.5">
                  {TABS.map(({ id, label, icon: Icon }) => (
                    <button key={id} onClick={() => setActiveTab(id)}
                      className={'flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap ' +
                        (activeTab === id ? 'bg-primary text-black shadow-sm' : 'text-muted hover:text-white hover:bg-surface-2')}>
                      <Icon size={12} /> {label}
                    </button>
                  ))}
                </div>
              </div>

              {activeTab !== 'projects' && tabPanel}
              {currentResult && <CarpentryAdvisor design={currentResult} />}
              {modules.length > 0 && showExports && (
                <ExportPanel
                  modules={codedModules}
                  captureWireframe={() => captureWireframeRef.current?.()}
                  captureIsometric={() => captureIsometricRef.current?.()}
                  captureView={(kind) => cadCaptureRef.current?.(kind)}
                />
              )}

              {modules.length > 0 && (
                <LayerTree
                  modules={modules}
                  selectedModuleId={selectedModuleId}
                  selectedPieceIds={selectedPieceIds}
                  onSelectModule={setSelectedModuleId}
                  onSelectPiece={setSelectedPieceIds}
                />
              )}
              {modules.length > 0 && <DesignHealthPanel modules={modules} />}

              <MemoryPanel
                versions={memVersions}
                recentActions={memActions}
                summary={memSummary}
                onRevert={handleMemoryRevert}
                onClearMemory={handleClearMemory}
              />
              {/* ★ UX-1 micro-fixes R2 · Punto 1: «Projetos Salvos» va DESPUÉS de los resultados en el ORDEN DEL DOM
                  (no por CSS `order`): así el orden visual, el de tabulación y el del lector de pantalla coinciden y no
                  depende de que la hoja de estilos servida traiga una utilidad concreta. Mismo componente, sin duplicar. */}
              {activeTab === 'projects' && tabPanel}
            </aside>

            <div className={`space-y-4 desktop:space-y-6 tablet:h-full tablet:min-h-0 tablet:overflow-y-auto tablet:overscroll-contain scrollbar-thin scrollbar-thumb-surface-3 scrollbar-track-transparent ${mobileView === 'panel' ? 'hidden tablet:block tablet:ml-[380px] desktop:ml-0' : 'block'}`}>
              {/* ★ UX-1 micro-fix 4 (2026-12-27): en tablet el panel es un cajón `fixed` de 380 px; sin este margen
                  el visor seguía a ancho completo DEBAJO del cajón y su contenido (estado vacío, píldora, overlays,
                  canvas 3D) se centraba contra la ventana. Con el cajón abierto el visor cede esos 380 px (el
                  ResizeObserver del Viewer3D re-encuadra solo); cerrado → ancho completo; desktop → columna del grid. */}
              {/* ★ FIX 2026-10-09 (piloto): era `h-full` dentro de una columna de grid estirada →
                  la tarjeta heredaba el alto de TODA la columna (visor + despiece ≈ 2800 px) y la
                  cámara centraba el mueble fuera de la pantalla. Alto acotado al viewport. */}
              {/* lg+: el visor ocupa TODO el alto de la columna derecha (el despiece queda
                  debajo, con el scroll propio de la columna). Móvil: alto de viewport. */}
              {/* Alto del visor = alto de ventana − header − franja que deja asomar el panel de resultados (sin mínimo fijo de 600 px) */}
              <div data-testid="viewer-card" className="relative w-full h-[calc(100dvh-7rem)] max-h-[900px] min-h-[420px] tablet:h-[calc(100dvh-var(--hdr-h,3.75rem)-8.5rem)] tablet:max-h-none tablet:min-h-[360px] overflow-hidden card p-0 border-primary/10 shadow-2xl shadow-primary/5">
                {/* ★ 2026-12-27 (Tarea 3): la propuesta del chat se ve como fantasma, FUERA del diseño. */}
                {isUnconfirmedProposal(volatileOverlay, modules) && (
                  <div role="status" data-testid="unconfirmed-proposal-badge" className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full border border-sky-400/40 bg-sky-400/10 text-sky-300 text-[10px] font-black uppercase tracking-widest backdrop-blur-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                    {t('hitl_unconfirmed_badge') || 'Propuesta no confirmada — fuera del diseño'}
                  </div>
                )}
                {show3D ? (
                  <Suspense fallback={
                    <div className="flex items-center justify-center h-full min-h-[280px] gap-3 text-muted">
                      <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                      <span className="text-[11px] font-bold uppercase tracking-widest">{t('app_loading3d')}</span>
                    </div>
                  }>
                  <Viewer3D
                    modules={modules}
                    overlayModule={volatileOverlay}
                    selectedModuleId={selectedModuleId}
                    selectedPieceIds={selectedPieceIds}
                    onSelectModule={setSelectedModuleId}
                    onSelectPiece={setSelectedPieceIds}
                    onDeleteModule={handleDeleteModule}
                    onUpdateModule={handleUpdateModule}
                    onRotateModule={handleRotateModule}
                    onUpdateTransform={handleUpdateTransform}
                    onCaptureReady={handleCaptureReady}
                    onIsoCaptureReady={handleIsoCaptureReady}
                    onCadCaptureReady={handleCadCaptureReady}
                    onAddModule={() => {
                      // ★ FIX: el botón "+" decía "Agregar Módulo" pero solo cambiaba de
                      //   pestaña y hacía scroll — no creaba nada. El usuario pulsaba
                      //   después un preset (replace:true) y el módulo anterior se perdía.
                      //   Aditivo: genera un módulo nuevo partiendo de la config actual y
                      //   lo APILA (handleGenerate sin replace). Reversible con Ctrl+Z.
                      const base = (currentResult && (currentResult.declaredSpec || currentResult.configuration)) || {}
                      handleGenerate({ params: { ...base } })
                      setActiveTab('params')
                      setTimeout(() => {
                        const el = document.getElementById('panel-params')
                        if (el) el.scrollIntoView({ behavior: 'smooth' })
                      }, 80)
                    }}
                    onNewProject={handleNewProject}
                    onSaveProject={handleSaveProject}
                  />
                  </Suspense>
                ) : (
                  <div className="w-full h-[600px] flex flex-col items-center justify-center gap-4 text-muted bg-surface/50 backdrop-blur-sm border-dashed border-2 border-white/5">
                    <Box size={48} className="opacity-20" />
                    <p className="font-medium tracking-widest uppercase text-xs">{t('app_3d_disabled')}</p>
                    <button onClick={() => setShow3D(true)} className="btn-primary px-6 py-2 mt-2">{t('app_activate_viewer')}</button>
                  </div>
                )}
              </div>

              {showExports && (
                <div id="results">
                  {shownResult?._cutListStale && (
                    <div role="status" className="mb-3 flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[11px] font-black uppercase tracking-widest">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      {serverOnline ? t('conn_cutlist_recalc', 'Recalculando despiece…') : t('conn_cutlist_stale_down', 'API sin conexión — despiece desactualizado, se recalcula al reconectar')}
                    </div>
                  )}
                  <ResultPanel
                    design={shownResult}
                    designTotals={designTotals}
                    selectedPieceIds={selectedPieceIds}
                    onSelectPieces={setSelectedPieceIds}
                    onDeleteModule={handleDeleteModule}
                    onDeletePiece={handleDeletePiece}
                    onSave={handleSaveProject}
                    loadingSave={savingProject}
                    onDownloadJson={handleDownloadProjectJson}
                  />
                </div>
              )}
            </div>
          </div>
        </main>

        {/* ── Plan Limit Alert ──────────────────────────────────────────── */}
        {/* DEMO_MODE: sin modales comerciales en la demo de taller */}
        {planAlert && !DEMO_MODE && (
          <UpgradePrompt
            featureName={planAlert.feature}
            featureCode={planAlert.featureCode}
            requiredPlan="Pro"
            price="R$99/mês"
            details={planAlert}
            onClose={() => setPlanAlert(null)}
          />
        )}

        {showUndoToast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-surface-3 border border-white/10 px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-300 z-50">
            <span className="text-sm text-white">{t('app_module_deleted')}</span>
            <button onClick={undo} className="text-primary text-sm font-bold uppercase tracking-widest hover:underline flex items-center gap-1.5">
              <RotateCcw size={14} /> {t('undo')}
            </button>
          </div>
        )}

        {pasteToast && (
          <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 border px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom-4 duration-300 z-[360] ${
            pasteToast.type === 'ok' ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-danger/10 border-danger/30'
          }`}>
            <span className={`text-sm font-bold ${pasteToast.type === 'ok' ? 'text-emerald-300' : 'text-danger-fg'}`}>{pasteToast.msg}</span>
          </div>
        )}

        {checkoutAlert && (
          <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 border px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-4 duration-300 z-50 ${
            checkoutAlert.type === 'success' ? 'bg-success/10 border-success/30' :   // C1 FIX: token Charcoal
            checkoutAlert.type === 'pending' ? 'bg-warning/10 border-warning/30' :   // C1 FIX: token Charcoal
            'bg-danger/10 border-danger/30'                                           // C1 FIX: token Charcoal
          }`}>
            <span className="text-sm text-white">{checkoutAlert.message}</span>
            <button onClick={() => setCheckoutAlert(null)} className="text-white/60 hover:text-white text-xs uppercase tracking-widest">✕</button>
          </div>
        )}

      </div>
    </ErrorBoundary>
  )
}
