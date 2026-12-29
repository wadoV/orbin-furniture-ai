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

// ★ Ronda 2B · T6c — PLACA Y KERF DEL TALLER (espejo de server/src/engine/constants.js: resolveWorkshopPlate / resolveKerf).
//   El taller configura placa y kerf en el formulario (platePreset / plateWidth / plateHeight / sawKerf, Ronda 2A · T7).
//   Todo consumidor del cliente que antes leía MATERIAL.PLATE_* / SAW_KERF globales debe leer ESTO.
export const PLATE_PRESETS = Object.freeze({
  br: { width: 2750, height: 1850 },
  us: { width: 2440, height: 1220 },
  ve: { width: 2440, height: 1830 },
  cl: { width: 2440, height: 1520 },
})
export const PLATE_LIMITS = Object.freeze({ min: 300, max: 4000 })
export const KERF_LIMITS = Object.freeze({ min: 0, max: 10 })

export function resolveWorkshopPlate(cfg) {
  if (!cfg) return null
  const w = Number(cfg.plateWidth), h = Number(cfg.plateHeight)
  if (cfg.platePreset === 'custom' || (!cfg.platePreset && cfg.plateWidth != null && cfg.plateHeight != null)) {
    if (Number.isFinite(w) && Number.isFinite(h) && w >= PLATE_LIMITS.min && h >= PLATE_LIMITS.min && w <= PLATE_LIMITS.max && h <= PLATE_LIMITS.max) {
      return { width: Math.max(w, h), height: Math.min(w, h) }
    }
    return null
  }
  const pr = PLATE_PRESETS[cfg.platePreset]
  return pr ? { width: pr.width, height: pr.height } : null
}
export function resolveKerf(cfg) {
  const k = Number(cfg && cfg.sawKerf)
  return (cfg && cfg.sawKerf != null && cfg.sawKerf !== '' && Number.isFinite(k) && k >= KERF_LIMITS.min && k <= KERF_LIMITS.max) ? k : MATERIAL.SAW_KERF
}
/** Placa + kerf efectivos del taller para una configuración de diseño (sin configuración de taller ⇒ default SSOT). */
export function shopPlateOf(cfg) {
  const p = resolveWorkshopPlate(cfg)
  return { width: p ? p.width : MATERIAL.PLATE_WIDTH, height: p ? p.height : MATERIAL.PLATE_HEIGHT, kerf: resolveKerf(cfg), source: p ? 'shop' : 'default' }
}
