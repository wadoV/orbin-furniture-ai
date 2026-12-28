/**
 * Orbin AI — Selección del texto del aviso «sin repisa» del formulario (2026-12-27, aprobado por Jess).
 * Pura (sin React ni red) para poder fijarla con test.
 *  · Variante A (`moduleType === 'base'`): el motor solo descarta la repisa ahí (base sin puertas) y la
 *    ÚNICA acción que la habilita es agregar puertas → el texto lo dice.
 *  · Variante B (cualquier otro tipo): solo el hecho, sin consejo (ninguna acción está verificada).
 *  · Singular cuando llenan la altura 1 gaveta; plural en el resto.
 * Solo cambia el TEXTO: el bloqueo, su momento y su lugar en pantalla no se tocan.
 */
export function shelfHintKey(moduleType, drawers) {
  const one = Number(drawers) === 1
  if (moduleType === 'base') return one ? 'shelf_blocked_drawers_full_one' : 'shelf_blocked_drawers_full'
  return one ? 'shelf_blocked_other_one' : 'shelf_blocked_other'
}

/** @param {(k:string)=>string} t  @param {string} moduleType  @param {number} drawers */
export function shelfHintText(t, moduleType, drawers) {
  return t(shelfHintKey(moduleType, drawers)).replace('{n}', String(drawers))
}
