/**
 * Orbin AI — Posición segura de la tarjeta de pieza (UX-1 micro-fix 2, 2026-12-27). SOLO PRESENTACIÓN.
 *
 * La tarjeta (nombre + W/H/D) está anclada abajo-izquierda del visor. Si el propio visor se extiende
 * por debajo del borde de la ventana (ventanas bajas: el visor tiene alto mínimo 360 px y la columna
 * hace scroll), la fila W/H/D quedaba cortada por el borde real de la pantalla. Esta función devuelve
 * cuántos px hay que subir la tarjeta para que se vea ENTERA con un margen respecto de ese borde.
 *
 * Todas las coordenadas son de layout (sin transform), en px del viewport.
 *
 * @param {object} a
 * @param {number} a.cardTop      borde superior de la tarjeta (sin desplazamiento aplicado)
 * @param {number} a.cardBottom   borde inferior de la tarjeta (sin desplazamiento aplicado)
 * @param {number} a.rootTop      borde superior del visor
 * @param {number} a.viewportH    alto visible de la ventana
 * @param {number} [a.margin=12]  aire mínimo entre la tarjeta y el borde de la ventana
 * @returns {number} px a subir (>= 0). Nunca sube la tarjeta por encima del borde superior del visor.
 */
export function pieceCardLift({ cardTop, cardBottom, rootTop, viewportH, margin = 12 }) {
  const nums = [cardTop, cardBottom, rootTop, viewportH, margin]
  if (nums.some(n => typeof n !== 'number' || !Number.isFinite(n))) return 0
  const overflow = cardBottom - (viewportH - margin)      // cuánto se pasa del área segura
  if (overflow <= 0) return 0                             // ya se ve entera: no se toca
  const maxLift = Math.max(0, cardTop - rootTop)          // no salir del visor por arriba
  return Math.round(Math.min(overflow, maxLift))
}
