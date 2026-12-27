/**
 * Orbin AI — Conciliación del texto de la IA con el despiece FINAL (2026-12-27).
 * ─────────────────────────────────────────────────────────────────────────────
 * Regla: el texto de respuesta sólo puede afirmar componentes que el despiece final
 * realmente contiene. Gemini redacta desde el PEDIDO («3 cajones y 1 prateleira») y el
 * motor puede descartar algo (SHELF_DROPPED_DRAWERS_FULL: los cajones ocupan el 100 % de
 * la altura útil). Aquí se corrige el texto DESPUÉS del motor, de forma determinista:
 *   1. se quitan del texto las menciones a la repisa ausente (cláusula, o frase entera);
 *   2. se agrega la frase explícita «sin repisa: los N cajones ocupan toda la altura».
 * Sólo comunicación: no toca geometría ni params. Si la repisa SÍ existe, no cambia nada.
 */
const CODE = 'SHELF_DROPPED_DRAWERS_FULL'

const NOTE = {
  ES: (n) => n === 1 ? 'sin repisa: el cajón ocupa toda la altura' : `sin repisa: los ${n} cajones ocupan toda la altura`,
  PT: (n) => n === 1 ? 'sem prateleira: a gaveta ocupa toda a altura' : `sem prateleira: as ${n} gavetas ocupam toda a altura`,
  EN: (n) => n === 1 ? 'no shelf: the drawer fills the full height' : `no shelf: the ${n} drawers fill the full height`,
}
const L = (lang) => (NOTE[lang] ? lang : 'ES')

/** Frase explícita en minúscula, sin punto final (para viñetas o para unir en un párrafo). */
function shelfDroppedPhrase(adj, lang) {
  const n = Number(adj && adj.params && adj.params.drawers) || 0
  return NOTE[L(lang)](n)
}

/** Ajuste de repisa descartada presente en el diseño (o null). */
function findShelfDropped(design) {
  const list = (design && design.specAdjustments) || []
  return list.find(a => a && a.code === CODE) || null
}

const SHELF_WORD = '(?:repisas?|prateleiras?|estantes?|estanter[ií]as?|shelf|shelves)'
const SHELF_ANY = new RegExp(`\\b${SHELF_WORD}\\b`, 'i')
// «, 1 prateleira» / « y una repisa» / « and 2 shelves» (cláusula nominal con su conector)
const SHELF_CLAUSE = new RegExp(
  `(?:\\s*,\\s*|\\s+(?:y|e|and)\\s+|\\s*\\+\\s*)?(?:\\d+|una?|uma|one|an?)\\s+${SHELF_WORD}(?:\\s+(?:fij[ao]s?|fixas?|internas?|fixed|internal))?`,
  'gi'
)

/**
 * @param {string} text    texto de la IA (Gemini u otro proveedor)
 * @param {object} design  salida de generateProject() (despiece final)
 * @param {string} lang    'ES' | 'PT' | 'EN'
 * @returns {string} texto sin promesas de repisa ausente + frase explícita
 */
function reconcileReplyWithDesign(text, design, lang = 'ES') {
  if (typeof text !== 'string' || !design) return text
  const adj = findShelfDropped(design)
  if (!adj) return text
  // Seguro doble: si por cualquier motivo la pieza existe, el texto es verdadero y no se toca.
  if ((design.pieces || []).some(p => String(p && p.id).startsWith('PRAT'))) return text

  const kept = []
  for (const sentence of text.split(/(?<=[.!?])[ \t]+/)) {
    if (!SHELF_ANY.test(sentence)) { kept.push(sentence); continue }
    // 1) intentar quitar sólo la cláusula («… con 3 cajones y 1 prateleira.» → «… con 3 cajones.»)
    const cleaned = sentence.replace(SHELF_CLAUSE, '').replace(/\s+([.!?,;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim()
    // 2) si aún nombra la repisa (p. ej. «La repisa queda a 300 mm»), se descarta la frase entera
    if (cleaned && !SHELF_ANY.test(cleaned)) kept.push(cleaned)
  }
  const body = kept.join(' ').replace(/[ \t]+\n/g, '\n').trim()
  const phrase = shelfDroppedPhrase(adj, lang)
  const note = phrase.charAt(0).toUpperCase() + phrase.slice(1) + '.'
  return body ? `${body}\n\n${note}` : note
}

module.exports = { reconcileReplyWithDesign, shelfDroppedPhrase, findShelfDropped, SHELF_DROPPED_CODE: CODE }
