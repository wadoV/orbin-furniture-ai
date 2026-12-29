/**
 * Orbin AI — Disposición PLANA del despiece para los archivos CAD (Fase 1 · Ronda 2B · T5)
 * ─────────────────────────────────────────────────────────────────────────────
 * Una sola función para el DXF y el DAE: las piezas «acostadas» a tamaño real BRUTO (ancho × alto de
 * la pieza, tal como se corta), sin superponerse, en filas legibles tipo plano de corte. NO es el nesting
 * (no busca el mejor aprovechamiento de la chapa): su objetivo es que cada pieza se vea, se mida y se
 * identifique por su código único.
 *
 * Una entrada por COPIA FÍSICA (una gaveta tiene 2 laterales de caja: dos entradas, dos códigos).
 *
 * Coordenadas del layout: x → derecha, y → ABAJO (y crece hacia abajo). Cada adaptador lo mapea a su eje.
 * PURO (sin DOM).
 */

export const LAYOUT_DEFAULTS = Object.freeze({
  maxRowWidth: 3200,   // ancho máximo de una fila (mm) — del orden de una chapa de 2750
  gap: 80,             // luz entre celdas (mm)
  labelBand: 96,       // banda bajo cada pieza para su rótulo (3 líneas de texto)
  minCellWidth: 300,   // el rótulo (código + medidas + canto) debe caber aunque la pieza sea angosta
})

const edgeSides = (eb) => {
  if (!eb || typeof eb !== 'object' || Array.isArray(eb)) return []
  if (eb.all) return ['F', 'V', 'E', 'D']
  const s = []
  if (eb.front) s.push('F')
  if (eb.back) s.push('V')
  if (eb.top) s.push('T')
  if (eb.bottom) s.push('B')
  if (eb.left) s.push('E')
  if (eb.right) s.push('D')
  return s
}

/**
 * @param {Array} modules  módulos YA sellados con códigos (stampPieceCodes) — las piezas traen `codes[]`.
 * @returns {{ items: Array, width: number, height: number }}
 *   item: { code, moduleIndex, moduleCode, name, type, w, h, t, x, y, edgeSides, edgeT }
 *   (x, y = esquina superior-izquierda de la PIEZA; el rótulo va bajo la pieza, en [y+h, y+h+labelBand])
 */
export function flatLayout(modules, opts = {}) {
  const o = { ...LAYOUT_DEFAULTS, ...opts }
  const cells = []
  ;(modules || []).forEach((mod, mi) => {
    if (!mod) return
    const cfg = mod.configuration || {}
    const edgeT = Number(cfg.edgeBandThickness) > 0 ? Number(cfg.edgeBandThickness) : 0.5
    const src = (mod.pieces && mod.pieces.length) ? mod.pieces : (mod.piezas || [])
    for (const p of src) {
      const w = Number(p.width), h = Number(p.height), t = Number(p.thickness)
      if (!(w > 0) || !(h > 0)) continue
      const qty = Math.max(1, Math.floor(Number(p.quantity) || 1))
      for (let k = 0; k < qty; k++) {
        const code = (Array.isArray(p.codes) && p.codes[k]) || (qty === 1 && p.code) || `${mod.moduleCode || `M${mi + 1}`}-${p.id || p.name}${qty > 1 ? `-${k + 1}` : ''}`
        cells.push({
          code, moduleIndex: mi, moduleCode: mod.moduleCode || `M${mi + 1}`,
          name: p.name, type: p.type, w, h, t: t > 0 ? t : 18,
          edgeSides: edgeSides(p.edgeBanding), edgeT,
        })
      }
    }
  })

  // Empaquetado por filas (orden de emisión; sin reordenar, para que el plano se lea como el despiece).
  let x = 0, rowTop = 0, rowH = 0, maxX = 0
  const items = []
  for (const c of cells) {
    const cellW = Math.max(c.w, o.minCellWidth)
    if (x > 0 && x + cellW > o.maxRowWidth) { rowTop += rowH + o.gap; x = 0; rowH = 0 }
    items.push({ ...c, x, y: rowTop })
    x += cellW + o.gap
    maxX = Math.max(maxX, x - o.gap)
    rowH = Math.max(rowH, c.h + o.labelBand)
  }
  return { items, width: maxX, height: items.length ? rowTop + rowH : 0 }
}

/** Texto de canto para el rótulo: «F+T 0.5mm» o «-». ASCII puro (los DXF R12 no llevan UTF-8). */
export function edgeText(item) {
  return item.edgeSides.length ? `${item.edgeSides.join('+')} ${item.edgeT}mm` : '-'
}
