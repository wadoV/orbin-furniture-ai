// Avisos de dimensiones del formulario (SOLO AVISO, nunca rechazo).
// Función pura: sin React, testeable con node --test.
import { STRUCTURAL_LIMITS } from './domainConstants.js'

export const WARNING_CODES = Object.freeze({ SPAN: 'span', HEIGHT: 'height' })

// Luz interna libre de cada compartimento (mm). El interior va entre laterales
// (2 × grosor) y los divisores verticales (grosor cada uno) reparte el resto en
// numDividers + 1 vanos. No es el ancho total: un divisor central lo parte.
export function compartmentSpan({ width, thickness = 18, numDividers = 0 } = {}) {
  const w = Number(width) || 0
  const t = Number(thickness) || 0
  const n = Math.max(0, Math.floor(Number(numDividers) || 0))
  return Math.round((w - 2 * t - n * t) / (n + 1))
}

// Devuelve la lista de avisos activos para el estado actual del formulario.
// hasDividers=false cuando el campo de divisores no es visible (desk, regrueso).
export function getDimensionWarnings(params = {}, { hasDividers = true } = {}) {
  const warnings = []
  const span = compartmentSpan({
    width: params.width,
    thickness: params.thickness,
    numDividers: hasDividers ? params.numDividers : 0,
  })
  if (span > STRUCTURAL_LIMITS.MAX_SHELF_SPAN) {
    warnings.push({ code: WARNING_CODES.SPAN, value: span, limit: STRUCTURAL_LIMITS.MAX_SHELF_SPAN })
  }
  const h = Number(params.height) || 0
  if (h > STRUCTURAL_LIMITS.MAX_MODULE_HEIGHT) {
    warnings.push({ code: WARNING_CODES.HEIGHT, value: h, limit: STRUCTURAL_LIMITS.MAX_MODULE_HEIGHT })
  }
  return warnings
}
