/**
 * Orbin — plan de travessas superiores de un módulo base (Ronda 2A · corrección C1/C3, 2026-12-28).
 * Espejo PURO de la topología del motor (server/src/engine/closetEngine.js: countertopTies / drawerTopFlush / tieH):
 * la base cierra arriba con travessas (frontal + trasera) con o sin bancada; si las gavetas llegan hasta la
 * bancada (sin puertas, sin repisa superior, frente liso) queda UNA sola, la trasera.
 * Lo usan el aviso del formulario y el visor 3D: lo que anuncian es lo que el despiece trae
 * (tieRailPlan.test.mjs lo compara contra el motor).
 */
export const TIE_RAIL_DEFAULT_H = 70   // alto histórico de la travessa de la base (mm)

export function tieRailPlan(p = {}) {
  const isBase = p.moduleType === 'base'
  const explicit = p.topTieRails === true && p.moduleType !== 'aereo'
  if (!isBase && !explicit) return { tied: false, count: 0, height: 0, front: false, rear: false }
  const topFlush = isBase && (p.numDrawers || 0) > 0 && !p.hasDoors && !p.topShelf
    && p.drawerFrontStyle !== 'cava45' && p.topTieRails !== true
  const height = Number(p.tieRailHeight) > 0 ? Number(p.tieRailHeight) : (isBase ? TIE_RAIL_DEFAULT_H : 50)
  return { tied: true, count: topFlush ? 1 : 2, height, front: !topFlush, rear: true }
}
