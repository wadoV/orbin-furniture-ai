/**
 * Orbin — TOTALES ÚNICOS DEL DISEÑO (Tarea 6 · B, 2026-12-27).
 * Un diseño tiene UN total, calculado UNA vez desde la cotización (engine/PricingEngine.js) sobre los
 * módulos CONFIRMADOS, y los mismos contadores de módulos y piezas. App.jsx lo calcula y lo reparte
 * (encabezado, Resumo); nadie recalcula por su cuenta con otro redondeo ni muestra estados intermedios.
 * Reapertura: el total es función pura de (módulos, tabla de precios) → mismo proyecto, mismo total.
 */
import { calculateQuote } from '../engine/PricingEngine.js'
import { countPieces } from './pieceCount.js'

export function computeDesignTotals(modules = [], margin) {
  const mods = (Array.isArray(modules) ? modules : []).filter(Boolean)
  const quote = margin === undefined ? calculateQuote(mods) : calculateQuote(mods, margin)
  return {
    quote,
    total: quote.finalPrice,
    moduleCount: mods.length,
    pieceCount: countPieces(mods),
  }
}

/** Comprueba que el desglose cuadre al centavo (lo usa el test y la UI en desarrollo). */
export function breakdownAddsUp(q) {
  const c = (n) => Math.round(n * 100)
  return c(q.materialTotal) + c((q.edgeBanding && q.edgeBanding.cost) || 0) + c(q.hardware.total) + c((q.countertop && q.countertop.cost) || 0) + c(q.labor) === c(q.subtotal)
    && c(q.subtotal) + c(q.overhead) === c(q.costBase)
    && c(q.costBase) + c(q.marginAmount) === c(q.finalPrice)
}
