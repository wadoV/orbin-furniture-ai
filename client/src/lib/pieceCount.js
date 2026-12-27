/**
 * Orbin — CONTEO ÚNICO DE PIEZAS (Tarea 6 · B, 2026-12-27).
 * El árbol de capas contaba FILAS de `pieces` (57) y el Resumo sumaba CANTIDADES (73) sobre el mismo diseño.
 * Regla única: una pieza = una placa a cortar → se suma `quantity` (1 si falta) sobre la MISMA lista
 * (`module.pieces`, o `cutList` de respaldo para payloads sin pieces). Sin dependencias: lo usan
 * engine/layerHierarchy.js (que el server empaqueta en sus tests), engine/projectMemory.js y la UI.
 */

/** La lista de piezas de un módulo (fuente única). */
export function piecesOf(mod) {
  if (Array.isArray(mod?.pieces)) return mod.pieces
  if (Array.isArray(mod?.cutList)) return mod.cutList
  return []
}

/** Unidades físicas de una lista de piezas. */
export function countListUnits(pieces) {
  return (Array.isArray(pieces) ? pieces : []).reduce((n, p) => {
    const q = Number(p && p.quantity)
    return n + (Number.isFinite(q) && q > 0 ? q : 1)
  }, 0)
}

/** Piezas de un conjunto de módulos (o de un único módulo). */
export function countPieces(modules) {
  const list = Array.isArray(modules) ? modules : (modules ? [modules] : [])
  return list.filter(Boolean).reduce((n, m) => n + countListUnits(piecesOf(m)), 0)
}
