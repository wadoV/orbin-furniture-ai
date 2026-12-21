/**
 * Orbin AI — SSOT de parámetros físicos del CLIENTE (★ AUDIT-FIX 2026-12-21).
 *
 * Espejo EXACTO de `server/src/engine/constants.js` (MATERIAL). El cliente no puede
 * importar CommonJS del servidor en el bundle de Vite, así que los valores se repiten
 * acá UNA sola vez y `scripts/verify-integrity.cjs` falla si divergen.
 * Ningún otro archivo del cliente debe definir placa / kerf / margen.
 */

export const MATERIAL = Object.freeze({
  PLATE_WIDTH: 2750,   // CAMPO: confirmar placa del proveedor real de Palhoça
  PLATE_HEIGHT: 1840,  // CAMPO: confirmar placa del proveedor real de Palhoça
  SAW_KERF: 4,         // CAMPO: kerf de la hoja real del taller
  NESTING_MARGIN: 10,  // refilado por lado
})

/** Placa efectiva: la del material (`sheetSize` de catálogo) o el default de la SSOT. */
export function resolvePlate(sheetSize) {
  const w = Number(sheetSize && sheetSize.width), h = Number(sheetSize && sheetSize.height)
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return { width: Math.max(w, h), height: Math.min(w, h), source: 'material' }
  }
  return { width: MATERIAL.PLATE_WIDTH, height: MATERIAL.PLATE_HEIGHT, source: 'default' }
}
