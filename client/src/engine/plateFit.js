/**
 * Orbin AI — Ley de chapa (placa estándar MDF/MDP 2750 × 1840 mm).
 *
 * ★ 2026-10-09: CutListTable/ResultPanel solo comparaban cada lado contra 2750.
 *   Una pieza 2000 × 1900 pasaba "OK" aunque NO entra en la placa en ninguna
 *   orientación (lado corto 1900 > 1840). La regla correcta, con rotación libre:
 *     lado largo ≤ 2750  Y  lado corto ≤ 1840.
 *   Nunca bloquea el render 3D: solo clasifica para el aviso en tabla.
 */
import { MATERIAL } from './constants.js'

// ★ AUDIT-FIX 2026-12-21: valores leídos de la SSOT del cliente.
export const PLATE_LONG_MM = MATERIAL.PLATE_WIDTH
export const PLATE_SHORT_MM = MATERIAL.PLATE_HEIGHT

/** @returns {null | 'LONG' | 'SHORT'} motivo por el que la pieza no entra en la placa */
export function plateOverflow(w, h, plate = null) {
  const PL = (plate && plate.width) || PLATE_LONG_MM, PS = (plate && plate.height) || PLATE_SHORT_MM
  const a = Number(w), b = Number(h)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  const long = Math.max(a, b), short = Math.min(a, b)
  if (long > PL) return 'LONG'
  if (short > PS) return 'SHORT'
  return null
}

export function plateOverflowLabel(reason, plate = null) {
  if (reason === 'LONG') return `⚠️ > ${(plate && plate.width) || PLATE_LONG_MM}mm (Excede placa MDF)`
  if (reason === 'SHORT') return `⚠️ > ${(plate && plate.height) || PLATE_SHORT_MM}mm de ancho (Excede placa MDF)`
  return ''
}

export function plateOverflowTitle(reason, plate = null) {
  if (!reason) return ''
  return `⚠️ No entra en placa MDF estándar ${(plate && plate.width) || PLATE_LONG_MM} × ${(plate && plate.height) || PLATE_SHORT_MM} mm — requiere empalme o placa especial`
}
