/**
 * Orbin — Vista del diseño CONFIRMADO vs. propuesta pendiente de la IA (Tarea 3, 2026-12-27).
 *
 * Regla: una propuesta del chat («Design com IA») que el usuario todavía no confirmó NO es parte del
 * diseño. El despiece (lista de cortes), los totales y el contador de módulos salen SÓLO de `modules`
 * (lo confirmado). La propuesta se ve únicamente como fantasma aparte en el visor, rotulada como
 * «propuesta no confirmada».
 *
 * Antes: App.jsx hacía `shownResult = volatileOverlay || currentResult` y la lista mostraba las piezas
 * de la propuesta (frentes 766×190) como si ya fueran del diseño.
 *
 * Funciones puras, sin React: se prueban con node --test (proposalView.test.mjs).
 */

/**
 * @param {{ modules?: Array, selectedModuleId?: string|null, proposal?: object|null }} args
 *   `proposal` se acepta a propósito y se IGNORA: así quien llama no puede mezclarla por error.
 * @returns {{ modules: Array, moduleCount: number, pieceCount: number, shownResult: object|undefined }}
 */
export function getConfirmedView({ modules, selectedModuleId } = {}) {
  const mods = Array.isArray(modules) ? modules : []
  const pieceCount = mods.reduce((n, m) => n + (m && Array.isArray(m.pieces) ? m.pieces.length : 0), 0)
  const shownResult = mods.find(m => m && m.id === selectedModuleId)
  return { modules: mods, moduleCount: mods.length, pieceCount, shownResult }
}

/** ¿Es una propuesta pendiente (aún no está entre los módulos confirmados)? */
export function isUnconfirmedProposal(proposal, modules) {
  if (!proposal) return false
  return !(Array.isArray(modules) ? modules : []).some(m => m && m.id === proposal.id)
}

/**
 * ★ 2026-12-27 (Tarea 6 · C) — CONFIRMAR SUMA, NO REEMPLAZA.
 * Confirmar una propuesta con un diseño cargado AGREGA el módulo. Reemplazar sólo ocurre si la propuesta
 * lo declara explícitamente (`proposal.replace === true`), y la UI lo muestra antes de confirmar.
 * Idempotente: confirmar dos veces la misma propuesta (doble clic) no la duplica.
 * `modules` debe ser el estado CONFIRMADO más reciente (App usa modulesRef, no un closure del render).
 * @returns {Array} nuevo array de módulos (no muta la entrada)
 */
export function applyConfirmedProposal(modules, proposal) {
  const mods = Array.isArray(modules) ? modules.filter(Boolean) : []
  if (!proposal) return mods
  const { replace, ...mod } = proposal
  if (replace === true) return [mod]
  if (mods.some(m => m.id === mod.id)) return mods
  return [...mods, mod]
}

/** ¿La propuesta pide reemplazar el diseño? (para avisarlo ANTES de confirmar) */
export function proposalReplacesDesign(proposal) {
  return !!(proposal && proposal.replace === true)
}
