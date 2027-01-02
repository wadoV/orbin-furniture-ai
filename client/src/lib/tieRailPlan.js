/**
 * Orbin — plan de travessas superiores de un módulo base (Ronda 2A · corrección C1/C3, 2026-12-28).
 * Espejo PURO de la topología del motor (server/src/engine/closetEngine.js: countertopTies / drawerTopFlush / tieH):
 * la base cierra arriba con travessas (frontal + trasera) con o sin bancada; si las gavetas llegan hasta la
 * bancada (sin puertas, sin repisa superior, frente liso) queda UNA sola, la trasera.
 * Lo usan el aviso del formulario y el visor 3D: lo que anuncian es lo que el despiece trae
 * (tieRailPlan.test.mjs lo compara contra el motor).
 */
export const TIE_RAIL_DEFAULT_H = 70   // alto histórico de la travessa de la base (mm)
// ★ 2027-01-02 (T2, Eduardo) — base con bancada de PIEDRA (`hasCountertop` y material ≠ 'mdf', misma definición que el motor:
//   closetEngine.isStoneCountertop) y gavetas a ras del tampo: el motor agrega una travessa frontal de apoyo. Sobre la caja de la
//   gaveta superior sólo caben STONE_RAIL_FLUSH_H mm (frente − 40 de caja + junta de 3 + luz de 1 − 1 de luz sobre la caja):
//   es el alto real del despiece (el motor lo declara con STONE_FRONT_RAIL_REDUCED cuando es menor al pedido).
//   Valor espejo del motor: lo fija tieRailPlan.test.mjs contra generateProject.
export const STONE_RAIL_FLUSH_H = 43

export function tieRailPlan(p = {}) {
  const isBase = p.moduleType === 'base'
  const explicit = p.topTieRails === true && p.moduleType !== 'aereo'
  if (!isBase && !explicit) return { tied: false, count: 0, height: 0, frontHeight: 0, front: false, rear: false, stoneFront: false }
  const topFlush = isBase && (p.numDrawers || 0) > 0 && !p.hasDoors && !p.topShelf
    && p.drawerFrontStyle !== 'cava45' && p.topTieRails !== true
  const height = Number(p.tieRailHeight) > 0 ? Number(p.tieRailHeight) : (isBase ? TIE_RAIL_DEFAULT_H : 50)
  const stone = isBase && p.moduleType !== 'standard' && !!p.hasCountertop && p.countertopMaterial !== 'mdf'
  const stoneFront = topFlush && stone          // la piedra apoyaría sobre los frentes: se agrega la travessa frontal de apoyo
  const front = !topFlush || stoneFront
  // `height` = alto de la travessa TRASERA (y de la frontal normal); `frontHeight` = el de la frontal realmente emitida.
  return { tied: true, count: front ? 2 : 1, height, frontHeight: stoneFront ? Math.min(height, STONE_RAIL_FLUSH_H) : height, front, rear: true, stoneFront }
}
