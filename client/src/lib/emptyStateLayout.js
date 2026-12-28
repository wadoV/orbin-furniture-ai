/**
 * Orbin AI — colocación del estado vacío del visor (UX-1 micro-fixes R2 · Punto 2). Funciones PURAS.
 *
 * El visor tiene dos rieles flotantes (izquierdo: herramientas; derecho: zoom). El texto del estado vacío
 * se centraba sobre TODO el visor y, en anchos chicos (≈360–585 px), una línea completa pasaba por debajo de
 * un riel y quedaba cortada («…PARÂME»). Reglas:
 *   1) El bloque se centra en el visor y deja libres, a ambos lados, los rieles (padding simétrico → el
 *      centro no se mueve) y el texto ENVUELVE dentro del espacio que queda.
 *   2) Hay un ancho mínimo de texto (minTextW). Si por eso un riel ancho (p. ej. el izquierdo a 2–3 columnas)
 *      no cabe a un costado, el bloque se desplaza en VERTICAL hasta quedar debajo (o encima) de ese riel.
 *   3) Si ni así entra, el visor prueba compacto (sin icono); si tampoco, queda centrado (mejor esfuerzo).
 *
 * Coordenadas: todas relativas a la esquina superior-izquierda del visor.
 */

/** Cuánto invade cada riel desde SU borde (izq. o der.), incluida la separación. */
export function railExtent(rail, width, gap) {
  const center = (rail.l + rail.r) / 2
  return center < width / 2 ? rail.r + gap : width - rail.l + gap
}

/**
 * Padding horizontal simétrico para el bloque + rieles que NO caben a un costado.
 * @returns {{ padX:number, blocked:Array<{t:number,b:number}> }}
 */
export function emptyStatePadX({ width, rails = [], minTextW = 168, gap = 6, floor = 16 }) {
  const ext = rails.map(r => railExtent(r, width, gap))
  const need = Math.max(floor, ...ext, 0)
  const cap = Math.max(floor, (width - minTextW) / 2)
  const padX = Math.min(need, cap)
  const blocked = rails.filter((r, i) => ext[i] > padX + 0.5).map(r => ({ t: r.t, b: r.b }))
  return { padX, blocked }
}

/**
 * Desplazamiento vertical para esquivar los rieles que no se pudieron esquivar a un costado.
 * @returns {{ shift:number, fits:boolean }}  fits=false → no hay hueco: no se mueve.
 */
export function emptyStateShiftY({ height, blockTop, blockH, blocked = [], topReserve = 72, bottomReserve = 88, gap = 12 }) {
  const hit = blocked.filter(r => blockTop < r.b + gap && blockTop + blockH > r.t - gap)
  if (hit.length === 0) return { shift: 0, fits: true }
  const below = Math.max(...hit.map(r => r.b)) + gap
  const above = Math.min(...hit.map(r => r.t)) - gap - blockH
  const opts = []
  if (below + blockH <= height - bottomReserve) opts.push(below - blockTop)
  if (above >= topReserve) opts.push(above - blockTop)
  if (opts.length === 0) return { shift: 0, fits: false }
  opts.sort((a, b) => Math.abs(a) - Math.abs(b))
  return { shift: opts[0], fits: true }
}
