/**
 * Búsqueda de la Galería (T5b). UNA sola función de coincidencia para las dos listas (diseños guardados y
 * plantillas del taller): sin distinguir mayúsculas NI acentos ("pórtico" == "portico"), porque en el taller se
 * escribe sin tildes. Las plantillas no tienen categoría, así que los chips de categoría no las afectan.
 */
export function foldText(s) {
  return String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function matchesQuery(text, query) {
  const q = foldText(query)
  return !q || foldText(text).includes(q)
}

/** Plantillas del taller que coinciden por nombre (entradas `{ t, audit }` del catálogo). */
export function filterWorkshop(entries, query) {
  return (entries || []).filter(e => matchesQuery(e?.t?.name, query))
}
