/**
 * Orbin AI - Header v2.0
 * User dropdown + plan badge + real logout + promo code modal.
 */
import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Ruler, Crown, LogOut, Settings, Zap, ChevronDown, Tag, Check, X, Globe, ArrowLeft, Loader2, Clipboard, Lock, Unlock, LayoutGrid } from 'lucide-react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { useUser, PLANS } from '../context/UserContext.jsx'
import PricingDisplay from './PricingDisplay.jsx'
import { api } from '../api/client.js'
import OrbinLogo from './OrbinLogo.jsx'
import BetaBadge from './BetaBadge.jsx'
import FeedbackButton from './FeedbackButton.jsx'
import { DEMO_MODE } from '../config/demoMode.js'
import { issueLabel } from './ConnectionBanner.jsx'

function UpgradeModal({ onClose }) {
  const { t } = usePreferences()
  const { upgradePlan, applyPromoCode, plan } = useUser()
  const [code, setCode]       = useState('')
  const [status, setStatus]   = useState(null)
  const [message, setMessage] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [loadingPlan, setLoadingPlan] = useState(null)

  // A11Y [2026-06-27]: cerrar con Escape — patrón estándar esperado en cualquier
  // modal, antes solo se podía cerrar con click en el fondo o en la X.
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // SECURITY [2026-06-27]: applyPromoCode ahora es async (redime contra el
  // server, ya no otorga nada client-side) — hay que esperarlo.
  const handlePromo = async () => {
    if (!code.trim()) return
    const r = await applyPromoCode(code)
    setStatus(r.success ? 'success' : 'error')
    setMessage(r.message)
    if (r.success) setCode('')
  }

  // FIX [2026-06-27]: antes este botón llamaba upgradePlan(p) directo para
  // CUALQUIER plan, incluyendo pro/enterprise — sin pasar por ningún cobro
  // real. Bloqueo temporal reemplazado el mismo día por el checkout real:
  // el backend (server/src/routes/billing.js) YA tenía Stripe + Mercado Pago
  // implementados end-to-end (sesión real, webhook con firma verificada,
  // upgrade server-side vía service_role) — solo nunca se llamó desde la UI.
  // Ahora el click pide la sesión real a /api/billing/checkout y redirige al
  // checkout. Si STRIPE_SECRET_KEY/STRIPE_PRICE_* no están configurados en el
  // server todavía, el backend devuelve un error controlado que se muestra acá
  // tal cual (ya viene en español, ver billing.js catch). upgradePlan() se deja
  // intacto: lo sigue usando el webhook real para confirmar el pago.
  const handlePlanClick = async (p, active) => {
    if (active || checkoutLoading) return
    if (p === 'free') { upgradePlan(p); return }
    setStatus(null)
    setCheckoutLoading(true)
    setLoadingPlan(p)
    try {
      const r = await api.createCheckout(p)
      if (r.checkoutUrl) {
        window.location.href = r.checkoutUrl
        return
      }
      throw new Error('No se recibió la URL de pago.')
    } catch (err) {
      setStatus('error')
      setMessage(err.message || 'No pudimos iniciar el proceso de pago. Intentá de nuevo o contactá a Eduardo.')
    } finally {
      setCheckoutLoading(false)
      setLoadingPlan(null)
    }
  }

  const COLORS = {
    free:       { border: 'border-white/10 hover:border-white/25',      accent: 'text-white/60' },
    pro:        { border: 'border-primary/30 hover:border-primary/60',   accent: 'text-primary' },
    enterprise: { border: 'border-blue-500/30 hover:border-blue-500/60', accent: 'text-blue-400' },
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="upgrade-modal-title"
        className="bg-[#1A1A1A] border border-white/10 rounded-3xl p-6 w-full max-w-sm mx-4 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crown size={16} className="text-primary" aria-hidden="true" />
            <h3 id="upgrade-modal-title" className="text-sm font-black text-white">{t('hdr_upgrade')}</h3>
          </div>
          <button onClick={onClose} aria-label={t('btn_close')} className="text-muted hover:text-white transition-colors"><X size={16} /></button>
        </div>

        <div className="space-y-2">
          {['free','pro','enterprise'].map(p => {
            const cfg     = PLANS[p]
            const active  = plan === p
            const c       = COLORS[p]
            const loading = loadingPlan === p
            return (
              <button key={p} onClick={() => handlePlanClick(p, active)}
                disabled={active || checkoutLoading}
                aria-busy={loading}
                className={"w-full flex items-center justify-between px-4 py-3 rounded-xl border bg-white/3 transition-all text-left disabled:cursor-not-allowed " +
                  (active ? 'border-primary bg-primary/8 cursor-default' : c.border) +
                  (checkoutLoading && !loading ? ' opacity-40' : '')}>
                <div>
                  <p className={"text-[11px] font-black uppercase tracking-widest " + (active ? 'text-primary' : c.accent)}>
                    {cfg.name.ES}
                    {active && <span className="ml-2 text-[9px] opacity-60">{t('hdr_active_plan')}</span>}
                    {loading && <span className="ml-2 text-[9px] opacity-70 animate-pulse">{t('hdr_redirecting')}</span>}
                  </p>
                  <p className="text-[9px] text-muted mt-0.5">
                    {p === 'free' ? 'Gratuito' : p === 'pro' ? 'R$99 / U$19 por mes' : 'R$249 / U$49 por mes'}
                  </p>
                </div>
                {!active && <ChevronDown size={12} className={c.accent + ' -rotate-90'} aria-hidden="true" />}
              </button>
            )
          })}
        </div>

        <div className="h-px bg-white/5" />

        <div className="space-y-2">
          <label htmlFor="promo-code-input" className="text-[10px] font-black text-muted uppercase tracking-widest flex items-center gap-1.5">
            <Tag size={10} className="text-primary/70" aria-hidden="true" />{t('hdr_promo')}
          </label>
          <div className="flex gap-2">
            <input id="promo-code-input" type="text" value={code}
              onChange={e => { setCode(e.target.value.toUpperCase()); setStatus(null) }}
              onKeyDown={e => e.key === 'Enter' && handlePromo()}
              placeholder={t('hdr_promo_ph')}
              autoComplete="off"
              className="input-field flex-1 text-[11px] uppercase tracking-widest" />
            <button type="button" onClick={handlePromo} disabled={!code.trim()}
              className="px-4 py-2 bg-primary/15 text-primary border border-primary/30 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary/25 transition-all disabled:opacity-40">
              {t('hdr_apply')}
            </button>
          </div>
          <div aria-live="polite">
            {status === 'success' && (
              <p className="text-[10px] text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
                <Check size={10} aria-hidden="true" />{message}
              </p>
            )}
            {status === 'error' && (
              <p className="text-[10px] text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-1.5">{message}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function MenuItem({ icon: Icon, label, onClick, accent, danger }) {
  return (
    <button onClick={onClick}
      className={"w-full flex items-center gap-3 px-4 py-2.5 text-[11px] font-bold transition-colors text-left " +
        (danger ? 'text-red-400 hover:bg-red-400/8' : accent ? 'text-primary hover:bg-primary/8' : 'text-white/70 hover:bg-white/5 hover:text-white')}>
      <Icon size={13} />{label}
    </button>
  )
}

function UserDropdown({ onClose, onUpgrade, onSettings }) {
  const { user, plan, logout } = useUser()
  const { t, lang, setLang } = usePreferences()
  const navigate = useNavigate()

  const LABEL = { free: 'Free', pro: 'Pro', enterprise: 'Industrial' }
  const COLOR = { free: 'text-white/50', pro: 'text-primary', enterprise: 'text-blue-400' }

  const handleLogout = async () => {
    onClose()
    await logout()
    navigate('/')
  }

  const cycleLang = () => {
    const langs = ['ES','PT','EN']
    setLang(langs[(langs.indexOf(lang) + 1) % langs.length])
    onClose()
  }

  const [keepSession, setKeepSession] = useState(() => localStorage.getItem('orbin_keep_session') !== 'false')

  const toggleSession = () => {
    const next = !keepSession
    setKeepSession(next)
    localStorage.setItem('orbin_keep_session', String(next))
  }

  return (
    <div className="absolute right-0 top-full mt-2 w-[220px] bg-[#1A1A1A] border border-white/10 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden z-[200]">
      <div className="px-4 py-3 border-b border-white/5">
        <p className="text-[10px] text-muted truncate">{user.email}</p>
        <p className={"text-[9px] font-black uppercase tracking-widest mt-0.5 " + COLOR[plan]}>
          Plan {LABEL[plan]}
        </p>
      </div>
      <div className="py-1">
        <MenuItem icon={Settings} label={t('hdr_settings')} onClick={() => { onClose(); onSettings() }} />
        <MenuItem icon={Globe}    label={"Idioma: " + lang} onClick={cycleLang} />
        <MenuItem 
          icon={keepSession ? Lock : Unlock} 
          label={keepSession ? "Mantener sesión abierta" : "Cerrar sesión al salir"} 
          onClick={toggleSession} 
        />
        {/* DEMO BYPASS (condicional): upgrade oculto solo con DEMO_MODE */}
        {!DEMO_MODE && <div className="h-px bg-white/5 my-1" />}
        {!DEMO_MODE && <MenuItem icon={Crown}  label={t('hdr_upgrade')}   accent  onClick={() => { onClose(); onUpgrade() }} />}
        <div className="h-px bg-white/5 my-1" />
        <MenuItem icon={LogOut} label={t('hdr_logout')}  danger  onClick={handleLogout} />
      </div>
    </div>
  )
}


function PlanBadge({ plan }) {
  const MAP = {
    free:       { label: 'Free',       cls: 'text-white/50 border-white/10 bg-white/3' },
    pro:        { label: 'Pro',        cls: 'text-primary border-primary/25 bg-primary/8' },
    enterprise: { label: 'Industrial', cls: 'text-blue-400 border-blue-400/25 bg-blue-400/8' },
  }
  const c = MAP[plan] || MAP.free
  return (
    <span className={"hidden sm:inline-flex items-center px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-widest " + c.cls}>
      {c.label}
    </span>
  )
}

function SettingsModal({ onClose }) {
  const { t } = usePreferences()
  const { user, plan, companySettings, updateCompanySettings } = useUser()
  const [activeTab, setActiveTab] = useState('security')
  const [company, setCompany] = useState(companySettings?.name || '')
  const [phone, setPhone] = useState(companySettings?.phone || '')
  const [address, setAddress] = useState(companySettings?.address || '')
  const [saveAsDefault, setSaveAsDefault] = useState(true)
  const [portalLoading, setPortalLoading] = useState(false)
  const [portalError, setPortalError] = useState('')

  // RECOVERY [2026-06-27] Tarea #5 Layer 3: portal real de Stripe Customer
  // Portal (antes simulaba un redirect con alert() y quedaba deshabilitado).
  // Se muestra para CUALQUIER usuario logueado, no solo planes pagos activos:
  // alguien que pagó y luego bajó a free conserva su stripe_customer_id
  // (downgrade-free solo limpia stripe_subscription_id, ver billing.js) y debe
  // poder ver facturas pasadas. Usuarios MP/BR o de código promocional nunca
  // tuvieron stripe_customer_id — el backend responde 400 con un mensaje claro
  // en español que se muestra tal cual (decisión Layer 2: MP es pago único de
  // por vida, no necesita portal ni cancelación).
  const handlePortalClick = async () => {
    setPortalError('')
    setPortalLoading(true)
    try {
      const r = await api.openBillingPortal()
      if (r?.url) {
        window.location.href = r.url
        return
      }
      throw new Error('No se recibió la URL del portal de facturación.')
    } catch (err) {
      setPortalError(err.message || 'No pudimos abrir el portal de facturación. Intentá de nuevo.')
      setPortalLoading(false)
    }
  }

  // A11Y [2026-06-27]: mismo patrón Escape que UpgradeModal.
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const handleSaveCompany = (e) => {
    e.preventDefault()
    updateCompanySettings({
      ...companySettings,
      name: company,
      phone,
      address
    }, saveAsDefault)
    alert(t('hdr_company_saved'))
  }

  return (
    <div className="fixed inset-0 z-[350] flex items-center justify-center bg-black/75 backdrop-blur-md"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="settings-modal-title"
        className="bg-[#151518] border border-white/10 rounded-3xl p-6 w-full max-w-lg mx-4 space-y-6 shadow-2xl relative overflow-hidden text-white"
        onClick={e => e.stopPropagation()}>
        {/* Glow */}
        <div className="absolute -top-12 -left-12 w-32 h-32 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings size={18} className="text-primary" aria-hidden="true" />
            <h3 id="settings-modal-title" className="text-sm font-black text-white uppercase tracking-widest">{t('hdr_settings_title')}</h3>
          </div>
          <button onClick={onClose} aria-label={t('btn_close')} className="text-muted hover:text-white transition-colors"><X size={16} /></button>
        </div>

        {/* Tab Buttons */}
        <div className="flex bg-white/5 p-1 rounded-xl gap-1">
          {['security', 'brand', 'billing'].map(tab => (
            <button key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 text-center rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                activeTab === tab ? 'bg-primary text-black' : 'text-muted hover:text-white'
              }`}>
              {tab === 'security' ? 'Seguridad' : tab === 'brand' ? 'Marca Blanca' : 'Facturación'}
            </button>
          ))}
        </div>

        <div className="min-h-[220px] flex flex-col justify-between">
          {activeTab === 'security' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">{t('hdr_active_user')}</span>
                <p className="text-sm font-semibold text-white">{user?.email || '—'}</p>
              </div>
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">{t('hdr_subscription')}</span>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border ${
                    plan === 'enterprise' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20 shadow-[0_0_12px_rgba(59,130,246,0.2)]'
                    : plan === 'pro' ? 'bg-primary/10 text-primary border-primary/20'
                    : 'bg-white/5 text-muted border-white/10'
                  }`}>
                    {plan === 'enterprise' ? 'Enterprise' : plan === 'pro' ? 'Pro' : 'Gratuito'}
                  </span>
                  {plan === 'enterprise' && (
                    <span className="text-[9px] font-bold text-amber-400 uppercase tracking-widest bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      {t('hdr_full_access')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'brand' && (
            <form onSubmit={handleSaveCompany} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('hdr_company_name')}</label>
                  <input type="text" value={company} onChange={e => setCompany(e.target.value)}
                    className="input-field w-full text-xs" placeholder={t('hdr_company_name_ph')} />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('hdr_phone')}</label>
                  <input type="text" value={phone} onChange={e => setPhone(e.target.value)}
                    className="input-field w-full text-xs" placeholder="+55 (11) 99999-9999" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('hdr_address')}</label>
                <input type="text" value={address} onChange={e => setAddress(e.target.value)}
                  className="input-field w-full text-xs" placeholder={t('hdr_address_ph')} />
              </div>
              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={saveAsDefault} onChange={e => setSaveAsDefault(e.target.checked)}
                    className="rounded border-white/10 bg-white/5 text-primary focus:ring-0" />
                  <span className="text-[10px] text-muted uppercase tracking-wider">{t('hdr_save_default')}</span>
                </label>
                <button type="submit"
                  className="btn-primary px-4 py-2 text-[10px] font-black uppercase tracking-widest">
                  {t('hdr_save')}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-4 text-center py-6">
              <p className="text-xs text-muted leading-relaxed">
                {t('hdr_billing_desc')}
              </p>
              {portalError && (
                <p className="text-[10px] text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2 text-center">
                  {portalError}
                </p>
              )}
              <button type="button" onClick={handlePortalClick} disabled={portalLoading}
                aria-busy={portalLoading}
                className="btn-primary inline-flex items-center gap-2 px-6 py-3 text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary/10 disabled:opacity-50 disabled:cursor-not-allowed">
                {portalLoading
                  ? <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                  : <Zap size={12} aria-hidden="true" />}
                {portalLoading ? 'Abriendo portal…' : 'Administrar Facturación'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Header({ modules, designTotals = null, serverOnline = true, connection = null, onPasteModule, onOpenGallery }) {
  const { unit, setUnit, t, clipboardModule, lang, setLang } = usePreferences()
  const connIssues = connection?.issues || []
  const { user, plan, logout, isLoading } = useUser()
  const navigate = useNavigate()
  const location = useLocation()
  const [dropOpen,   setDropOpen]   = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const ref = useRef(null)
  const headerRef = useRef(null)

  // Altura real del header → variable CSS que usa el layout (--hdr-h). Solo presentación:
  // evita asumir 3.75rem si el header pasa a dos líneas.
  useEffect(() => {
    const el = headerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const apply = () => document.documentElement.style.setProperty('--hdr-h', el.offsetHeight + 'px')
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const connOk = serverOnline && !connIssues.length
  const connLabel = connIssues.length
    ? connIssues.map(i => issueLabel(t, i)).join(' · ')
    : t(serverOnline ? 'hdr_backend_online' : 'hdr_backend_offline')

  const handleHeaderLogout = async () => {
    await logout()
    navigate('/')
  }

  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) setDropOpen(false) }
    document.addEventListener('mousedown', fn)
    return () => document.removeEventListener('mousedown', fn)
  }, [])

  return (
    <>
      <header ref={headerRef} className="border-b border-white/5 glass sticky top-0 z-50">
        {/* Layout de tres grupos con espacio reservado (sin posicionamiento absoluto):
            izquierda = marca · centro = estado del proyecto (módulos/total) · derecha = conexión, unidades, galería, idioma, usuario.
            <lg el centro baja a una segunda línea; nunca se superpone. */}
        <div className="max-w-screen-2xl desktop:max-w-none mx-auto px-3 sm:px-6 py-2 min-h-[3.75rem] flex flex-wrap lg:flex-nowrap items-center gap-x-3 gap-y-2 lg:gap-x-4">

          {/* Izquierda: marca */}
          <div data-testid="hdr-left" className="order-1 flex items-center gap-3 shrink-0">
            <button type="button" onClick={() => navigate('/')} aria-label={t('hdr_home_aria')} className="flex items-center gap-3 group cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl min-h-[44px]">
              <OrbinLogo variant="isotipo" theme="dark" className="w-9 h-9 group-hover:scale-105 transition-transform duration-300" />
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="font-black text-white text-[17px] tracking-tight leading-none">Orbin</span>
                  <span className="text-primary font-black text-[17px] tracking-tight leading-none">AI</span>
                </div>
                <span className="hidden sm:block text-[8px] text-muted font-bold tracking-[0.28em] uppercase leading-none">Furniture Engine</span>
              </div>
            </button>
            {/* Fase 5 · T1: sello BETA, fuera de todo condicional (visible para todas las cuentas, dueño incluido). */}
            <BetaBadge />
            {/* Fase 5 · T4: canal de feedback de la beta, siempre alcanzable. */}
            <FeedbackButton />
            {!DEMO_MODE && location.pathname === '/app' && (
              <button onClick={() => navigate('/')}
                className="hidden sm:flex items-center justify-center w-11 h-11 md:w-8 md:h-8 rounded-xl bg-white/5 border border-white/10 hover:border-white/25 hover:bg-white/10 text-white transition-colors active:scale-95 focus-visible:ring-2 focus-visible:ring-primary"
                title={t('hdr_back')} aria-label={t('hdr_back')}>
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Centro: estado del proyecto (módulos · total). Desaparece si no hay contenido. */}
          <div data-testid="hdr-center" className="order-3 basis-full lg:order-2 lg:basis-auto lg:flex-1 min-w-0 empty:hidden flex flex-wrap items-center justify-center gap-2">
            {clipboardModule && typeof onPasteModule === 'function' && (
              <button
                onClick={() => onPasteModule({ ...clipboardModule, id: crypto.randomUUID() })}
                className="flex items-center gap-2 bg-primary/10 text-primary border border-primary/20 hover:border-primary/40 hover:bg-primary/20 px-3 h-11 md:h-9 rounded-lg transition-colors text-[9px] font-black uppercase tracking-widest focus-visible:ring-2 focus-visible:ring-primary"
                title={t('hdr_paste_title')}
              >
                <Clipboard size={12} aria-hidden="true" /> {t('paste')}
              </button>
            )}
            {location.pathname === '/app' && (
              <PricingDisplay modules={modules} totals={designTotals} currency="USD" />
            )}
          </div>

          {/* Derecha: conexión · unidades · galería · idioma · usuario */}
          <div data-testid="hdr-right" className="order-2 lg:order-3 ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Indicador de conexión API/IA (estado que la app ya conoce; superficie plana) */}
            <div role="status" data-testid="hdr-connection" title={connLabel}
              className={`flex items-center gap-2 h-11 md:h-9 px-2.5 rounded-full border bg-surface-3/60 ${connOk ? 'border-white/10' : 'border-amber-500/40'}`}>
              <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${connOk ? 'bg-success' : 'bg-amber-400'}`} />
              <span className="sr-only">{connLabel}</span>
              <span aria-hidden="true" className={`hidden xl:inline text-[9px] font-black uppercase tracking-widest ${connOk ? 'text-white/80' : 'text-amber-400'}`}>
                {connIssues.length ? issueLabel(t, connIssues[0]) : (serverOnline ? t('hdr_cloud_badge') : t('hdr_offline_badge'))}
              </span>
            </div>

            <label className="flex items-center gap-2 bg-surface-3/60 px-2.5 h-11 md:h-9 rounded-lg border border-white/5 group hover:border-primary/25 transition-colors cursor-pointer">
              <Ruler size={13} aria-hidden="true" className="text-muted group-hover:text-primary transition-colors shrink-0" />
              <select value={unit} onChange={e => setUnit(e.target.value)} aria-label={t('hdr_unit_aria')}
                className="bg-transparent text-white text-[10px] font-black uppercase tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer">
                <option value="mm">MM</option>
                <option value="cm">CM</option>
                <option value="in">IN</option>
              </select>
            </label>

            {location.pathname === '/app' && typeof onOpenGallery === 'function' && (
              <button onClick={onOpenGallery} aria-label={t('hdr_gallery_title')}
                className="flex items-center justify-center gap-1.5 px-3 h-11 md:h-9 min-w-[44px] rounded-xl bg-surface-3/60 border border-white/5 hover:border-primary/30 hover:bg-primary/10 text-white/70 hover:text-primary text-[10px] font-black uppercase tracking-widest transition-colors focus-visible:ring-2 focus-visible:ring-primary"
                title={t('hdr_gallery_title')}>
                <LayoutGrid size={13} aria-hidden="true" /> <span className="hidden sm:inline">{t('hdr_gallery')}</span>
              </button>
            )}

            <label className="flex items-center gap-1.5 bg-surface-3/60 px-2.5 h-11 md:h-9 rounded-lg border border-white/5 group hover:border-primary/25 transition-colors cursor-pointer">
              <Globe size={13} aria-hidden="true" className="text-muted group-hover:text-primary transition-colors shrink-0" />
              <select data-testid="hdr-lang" value={lang} onChange={e => setLang(e.target.value)} aria-label={t('hdr_lang_aria')}
                className="bg-transparent text-white text-[10px] font-black uppercase tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer">
                <option value="PT">PT</option>
                <option value="ES">ES</option>
                <option value="EN">EN</option>
              </select>
            </label>

            {!isLoading && user.isLoggedIn && (
              <div className="relative" ref={ref}>
                <button onClick={() => setDropOpen(o => !o)} aria-haspopup="menu" aria-expanded={dropOpen} aria-label={t('hdr_user_menu')}
                  className="flex items-center gap-2 bg-surface-3/60 px-3 h-11 md:h-9 rounded-xl border border-white/5 hover:border-primary/30 transition-colors focus-visible:ring-2 focus-visible:ring-primary">
                  <div className="w-6 h-6 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-[9px] font-black text-primary uppercase">
                    {(user.name || user.email || '?')[0]}
                  </div>
                  <PlanBadge plan={plan} />
                  <ChevronDown size={11} aria-hidden="true" className={"text-muted transition-transform " + (dropOpen ? 'rotate-180' : '')} />
                </button>
                {dropOpen && (
                  <UserDropdown onClose={() => setDropOpen(false)} onUpgrade={() => setUpgradeOpen(true)} onSettings={() => setSettingsOpen(true)} />
                )}
              </div>
            )}

            {!DEMO_MODE && !isLoading && !user.isLoggedIn && (
              <button onClick={() => navigate('/login')}
                className="flex items-center gap-1.5 bg-primary/10 text-primary border border-primary/25 px-3 h-11 md:h-9 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary/20 transition-colors focus-visible:ring-2 focus-visible:ring-primary">
                <Zap size={11} aria-hidden="true" />{t('hdr_login')}
              </button>
            )}

            {/* Salir: acción secundaria neutra (el rojo se reserva a confirmar acciones destructivas) */}
            {!DEMO_MODE && location.pathname === '/app' && (
              <button onClick={handleHeaderLogout} aria-label={t('hdr_logout')}
                className="hidden sm:flex items-center justify-center gap-1.5 px-3 h-11 md:h-9 min-w-[44px] rounded-xl bg-surface-3/60 border border-white/10 hover:border-white/30 text-white/80 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors active:scale-95 focus-visible:ring-2 focus-visible:ring-primary"
                title={t('hdr_logout')}>
                <LogOut size={11} aria-hidden="true" /> <span className="hidden xl:inline">{t('hdr_logout_short')}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {!DEMO_MODE && upgradeOpen && <UpgradeModal onClose={() => setUpgradeOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </>
  )
}
