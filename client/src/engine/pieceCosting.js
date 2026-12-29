/**
 * Orbin — COSTEO DESDE EL DESPIECE (Fase 3 · Ronda 3A · T1).
 * Lo que se cotiza es lo que se corta: material y tapacanto salen de las piezas generadas (`mod.pieces`),
 * no de la envolvente del módulo. Funciones puras, sin precios: devuelven áreas (m²) y metros lineales; los
 * precios los aplica PricingEngine.calculateQuote.
 *
 *  · Área de una pieza = MEDIDA BRUTA (width × height, la misma que lista el despiece) × quantity.
 *  · Canto de una pieza = suma de los bordes EFECTIVAMENTE canteados (`piece.edgeBanding`) por su largo real.
 *    Convención geométrica = la del propio motor (server/src/engine/closetEngine.js · generateCutList):
 *    un borde descuenta el espesor de cinta de la dimensión PERPENDICULAR a él, así que
 *      left / right  → recorren el ALTO (largo = height)
 *      top / bottom  → recorren el ANCHO (largo = width)
 *      front / back  → recorren el ALTO si la pieza tiene `orientation: 'x'` (laterales, divisorios), si no el ANCHO
 *      all           → los 4 bordes (2·width + 2·height)
 *      none          → ninguno
 */

/** Largo de canto (mm) de UNA unidad de la pieza, según sus bordes canteados. */
export function edgeLengthMm(piece) {
  if (!piece) return 0
  const eb = piece.edgeBanding
  if (!eb || typeof eb !== 'object' || eb.none) return 0
  const w = Number(piece.width) || 0
  const h = Number(piece.height) || 0
  if (eb.all) return 2 * w + 2 * h
  const frontBackLen = piece.orientation === 'x' ? h : w
  let len = 0
  if (eb.left) len += h
  if (eb.right) len += h
  if (eb.top) len += w
  if (eb.bottom) len += w
  if (eb.front) len += frontBackLen
  if (eb.back) len += frontBackLen
  return len
}

/**
 * ★ R3A (ajustes · 1) — «PIEZA DE FONDO»: panel delgado de fondo (fondo del módulo y fondo de gaveta de 6 mm). Se cobra
 * al precio del material de fondo del catálogo («Fondo HDF»), no al del material del diseño. Se decide por TIPO y por
 * ESPESOR: un fondo estructural (p. ej. el de 15 mm de un aéreo) es MDF del diseño y NO es pieza de fondo.
 */
export const BACK_PANEL_TYPES = ['fondo', 'drawer_bottom']
export const BACK_PANEL_MAX_THICKNESS_MM = 6
export function isBackPanelPiece(piece) {
  return !!piece && BACK_PANEL_TYPES.includes(piece.type) && Number(piece.thickness) > 0 && Number(piece.thickness) <= BACK_PANEL_MAX_THICKNESS_MM
}

const qtyOf = (p) => Math.max(1, Number(p && p.quantity) || 1)

/** Área bruta (m²) de una pieza × su cantidad. */
export function pieceAreaM2(piece) {
  if (!piece) return 0
  return ((Number(piece.width) || 0) * (Number(piece.height) || 0) * qtyOf(piece)) / 1e6
}

/** Metros lineales de canto de una pieza × su cantidad. */
export function pieceEdgeMeters(piece) {
  return (edgeLengthMm(piece) * qtyOf(piece)) / 1000
}

/** Totales de un despiece: { areaM2, edgeMeters, pieceCount (con cantidades), rows (rastro por pieza) }. */
export function summarizePieces(pieces = []) {
  const list = Array.isArray(pieces) ? pieces.filter(Boolean) : []
  const rows = list.map(p => ({
    id: p.id, name: p.name, type: p.type, width: p.width, height: p.height, quantity: qtyOf(p),
    isBack: isBackPanelPiece(p), areaM2: pieceAreaM2(p), edgeMeters: pieceEdgeMeters(p), edgeBanding: p.edgeBanding || null,
  }))
  const backAreaM2 = list.filter(isBackPanelPiece).reduce((a, p) => a + pieceAreaM2(p), 0)
  const areaM2 = rows.reduce((a, r) => a + r.areaM2, 0)
  return {
    areaM2,
    backAreaM2,                       // piezas de fondo (6 mm) — material de fondo
    bodyAreaM2: areaM2 - backAreaM2,  // resto — material del diseño
    edgeMeters: rows.reduce((a, r) => a + r.edgeMeters, 0),
    pieceCount: rows.reduce((a, r) => a + r.quantity, 0),
    rows,
  }
}
