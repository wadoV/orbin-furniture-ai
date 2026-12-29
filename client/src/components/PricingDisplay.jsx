/**
 * Orbin AI — PricingDisplay v1.0
 * ────────────────────────────────────────────────────────────────
 * Widget de cotización en tiempo real.
 * Posición: esquina superior izquierda (fixed overlay).
 * Animación CountUp tipo odómetro en cada cambio de precio.
 *
 * PROPS:
 *   modules  {Array}   - Array de módulos del estado de App.jsx
 *   margin   {number}  - Margen comercial override (opcional, 0–1)
 *   currency {string}  - 'USD' | 'BRL' | 'CLP' (default: 'USD')
 */

import { useState, useEffect, useRef } from 'react'
import { getLatestPriceUpdateDate } from '../engine/PricingEngine.js'
import { ChevronDown, ChevronUp, DollarSign, Package, Wrench, Layers } from 'lucide-react'
import { trackEvent, EVENTS } from '../lib/analytics.js'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { formatMoney, formatNumber } from '../lib/formatLocale.js'

// ─── FORMATEADOR ─────────────────────────────────────────────────
const CURRENCY_SYMBOLS = { USD: '$', BRL: 'R$', CLP: '$' }
const CURRENCY_LOCALES = { USD: 'en-US', BRL: 'pt-BR', CLP: 'es-CL' }

function formatPrice(value, currency = 'USD', decimals = 0, lang = 'PT') {
  // UX-1 P2 · B: el locale sale del IDIOMA ELEGIDO en la app (no de la moneda ni del SO).
  return formatMoney(value, lang, { currency, decimals })
}

// ─── FILA DE DETALLE ─────────────────────────────────────────────
function DetailRow({ label, value, currency, lang, sub = false, highlight = false }) {
  // ★ 2026-12-27 (Tarea 6 · B): sin animación (mostraba montos intermedios falsos) y en CENTAVOS, para
  //   que el desglose cuadre a la vista: componentes = costo base; costo base + margen = total.
  return (
    <div
      className={`flex justify-between items-center py-0.5 ${
        sub ? 'pl-3 text-xs text-muted' : 'text-sm'
      } ${highlight ? 'text-[#F5A623] font-semibold' : ''}`}
    >
      <span>{label}</span>
      <span className={sub ? 'tabular-nums' : 'tabular-nums font-medium'}>
        {formatPrice(value, currency, 2, lang)}
      </span>
    </div>
  )
}

// ─── CHIP DE HERRAJE ─────────────────────────────────────────────
function HardwareChip({ icon, label, qty, unit }) {
  if (!qty) return null
  return (
    <div className="flex items-center gap-1 bg-white/5 rounded px-2 py-0.5 text-xs text-muted">
      {icon}
      <span className="tabular-nums text-white font-medium">{qty}</span>
      <span>{unit} {label}</span>
    </div>
  )
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────
// ★ 2026-12-27 (Tarea 6 · B): NO calcula. Recibe `totals` (lib/designTotals.js) calculado UNA vez en App.
//   `totals === null` ⇒ la tabla de precios aún no se resolvió ⇒ «calculando…», nunca un número provisorio.
export default function PricingDisplay({ modules = [], totals = null, currency = 'USD', defaultExpanded = false }) {
  const { t, lang } = usePreferences()
  const quote = totals ? totals.quote : null
  const [expanded, setExpanded] = useState(defaultExpanded)   // defaultExpanded: solo para renderizar el desglose en tests (SSR)
  const [flash,    setFlash]    = useState(false)
  const [updateDate, setUpdateDate] = useState(() => getLatestPriceUpdateDate())
  const prevPriceRef            = useRef(null)
  const dropdownRef             = useRef(null)

  useEffect(() => { setUpdateDate(getLatestPriceUpdateDate()) }, [totals])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setExpanded(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  // Analytics tracking when expanded
  useEffect(() => {
    if (expanded) {
      trackEvent(EVENTS.PRICING_MODAL_VIEWED, { currency });
    }
  }, [expanded, currency])

  // Flash visual cuando el total REAL cambia (no en el primer cálculo)
  useEffect(() => {
    if (!quote) return
    if (prevPriceRef.current !== null && quote.finalPrice !== prevPriceRef.current) {
      setFlash(true)
      const id = setTimeout(() => setFlash(false), 800)
      prevPriceRef.current = quote.finalPrice
      return () => clearTimeout(id)
    }
    prevPriceRef.current = quote.finalPrice
  }, [quote])

  // No renderiza si no hay módulos
  if (!modules || modules.length === 0) return null

  return (
    <div className="relative select-none flex items-center" ref={dropdownRef}>
      {/* Trigger Button inside Header */}
      <button
        onClick={() => setExpanded(e => !e)}
        className={`
          flex items-center gap-2 px-3 py-1.5 bg-surface-3/60 border rounded-xl hover:bg-surface-3 transition-all cursor-pointer select-none
          ${flash ? 'border-amber-500/60 shadow-[0_0_12px_rgba(245,158,11,0.3)] bg-amber-500/5' : 'border-white/5 hover:border-primary/30'}
        `}
      >
        {/* Ícono */}
        <div className={`
          w-5 h-5 rounded-lg flex items-center justify-center flex-shrink-0
          ${flash ? 'bg-amber-500/20 animate-pulse' : 'bg-amber-500/10'}
        `}>
          <DollarSign size={12} className="text-amber-500" />
        </div>

        {/* Total único (sin animación: nunca un número intermedio) */}
        <span data-testid="design-total" className="text-xs font-mono text-amber-500 font-bold leading-none tabular-nums">
          {quote ? formatPrice(quote.finalPrice, currency, 0, lang) : t('pd_calculating')}
        </span>

        {/* Módulos Count Badge — mismo contador que el árbol y el Resumo */}
        <span className="text-[8px] bg-primary/10 text-primary border border-primary/20 px-1.5 py-0.5 rounded font-black uppercase tracking-wider scale-90 shrink-0">
          {totals ? totals.moduleCount : modules.length} {(totals ? totals.moduleCount : modules.length) !== 1 ? t('pd_mods') : t('pd_mod')}
          {totals ? ` · ${totals.pieceCount} ${t('pd_pieces_short')}` : ''}
        </span>

        {/* Toggle expand */}
        <ChevronDown size={12} className={`text-muted transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {/* ── Desglose expandible en formato Dropdown absoluto ───────────────────────────── */}
      {expanded && quote && (
        <div
          className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-1.5rem)] bg-zinc-950/95 backdrop-blur-md border border-zinc-800 rounded-xl shadow-2xl p-3 space-y-2 text-white z-[200] animate-in zoom-in-95 duration-200"
        >
          {/* Materiales */}
          <div>
            <div className="flex items-center gap-1.5 text-[10px] text-muted uppercase tracking-widest mb-1">
              <Layers size={10} />
              {t('pd_materials')} — {formatNumber(quote.totalMaterialM2, lang, { maximumFractionDigits: 2 })} m²
            </div>
            {quote.materials.map(m => (
              <DetailRow
                key={m.id}
                label={`${m.name} (${formatNumber(m.m2, lang, { maximumFractionDigits: 2 })}m²)`}
                value={m.cost}
                currency={currency} lang={lang}
                sub
              />
            ))}
          </div>

          {/* ★ R3A · T1: Tapacanto = línea propia (metros de bordes canteados del despiece) */}
          {quote.edgeBanding && quote.edgeBanding.meters > 0 && (
            <DetailRow
              label={`${t('pd_edge_banding')} (${formatNumber(quote.edgeBanding.meters, lang, { maximumFractionDigits: 2 })} m)`}
              value={quote.edgeBanding.cost}
              currency={currency} lang={lang}
              sub
            />
          )}

          {/* Herrajes */}
          <div>
            <div className="flex items-center gap-1.5 text-[10px] text-muted uppercase tracking-widest mb-1">
              <Wrench size={10} />
              {t('pd_hardware')}
            </div>
            <div className="flex flex-wrap gap-1 mb-1">
              <HardwareChip
                label={t('pd_hinges')}
                qty={quote.hardware.hinges.qty}
                unit={t('pd_un')}
              />
              <HardwareChip
                label={t('pd_slides')}
                qty={quote.hardware.drawerSlides.qty}
                unit={t('pd_par')}
              />
              <HardwareChip
                label={t('pd_handles')}
                qty={quote.hardware.handles.qty}
                unit={t('pd_un')}
              />
            </div>
            <DetailRow
              label={t('pd_hardware_total')}
              value={quote.hardware.total}
              currency={currency} lang={lang}
              sub
            />
          </div>

          {/* ★ Ronda 2A · T1 (A3): Bancada (externa) = línea propia, ni material ni herraje. Sólo con interruptor activado. */}
          {quote.countertop && quote.countertop.m2 > 0 && (
            <DetailRow
              label={`${t('pd_countertop_line')} (${formatNumber(quote.countertop.m2, lang, { maximumFractionDigits: 2 })} m²)`}
              value={quote.countertop.cost}
              currency={currency} lang={lang}
              sub
            />
          )}

          {/* Mano de obra */}
          <DetailRow
            label={t('pd_labor')}
            value={quote.labor}
            currency={currency} lang={lang}
            sub
          />

          {/* Overhead */}
          <DetailRow
            label={t('pd_overhead')}
            value={quote.overhead}
            currency={currency} lang={lang}
            sub
          />

          {/* Divisor */}
          <div className="border-t border-white/8" />

          {/* Subtotal y margen */}
          <DetailRow label={t('pd_base_cost')} value={quote.costBase} currency={currency} lang={lang} />
          <DetailRow
            label={`${t('pd_margin')} (${Math.round(quote.marginRate * 100)}%)`}
            value={quote.marginAmount}
            currency={currency} lang={lang}
            sub
          />

          {/* Total final destacado */}
          <div
            className="flex justify-between items-center pt-1 border-t border-[#F5A623]/20 mt-1"
          >
            <span className="text-sm font-bold text-white">{t('pd_sale_price')}</span>
            <span className="text-base font-mono text-amber-500 font-bold tabular-nums">
              {formatPrice(quote.finalPrice, currency, 2, lang)}
            </span>
          </div>

          {/* Badge de precios actualizados */}
          {updateDate && (
            <div className="text-[9px] text-muted text-center pt-2 border-t border-zinc-800/55 mt-2 select-none">
              {t('pd_prices_updated')}: {updateDate}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
