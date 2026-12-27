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
 *
 * ★ 2026-12-27 (Tarea 3) — mismo mecanismo para el ESPESOR: si el contrato ajustó el espesor pedido
 *   (12 → 15, 30 → 25, 20 → 18) el texto de la IA no puede seguir diciendo «MDF 12»: se corrige el
 *   número a lo que el motor fabrica y se agrega el aviso en el idioma de la interfaz. Las plantillas
 *   del aviso viven AQUÍ (única fuente): paramContract las reutiliza para el `message` en español.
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
function reconcileShelf(text, design, lang = 'ES') {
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

// ─── ESPESOR (Tarea 3, 2026-12-27) ───────────────────────────────────────────
const THICKNESS_REASONS = ['THICKNESS_OUT_OF_RANGE', 'THICKNESS_NOT_COMMERCIAL']

const THICKNESS_NOTE = {
  ES: {
    THICKNESS_OUT_OF_RANGE:   (r, a, p) => `Pediste ${r} mm, que está fuera del rango fabricable (${p.min}–${p.max} mm). Se ajustó a ${a} mm.`,
    THICKNESS_NOT_COMMERCIAL: (r, a, p) => `Pediste ${r} mm, que no es un espesor comercial (${p.allowed.join(', ')} mm). Se ajustó a ${a} mm.`,
  },
  PT: {
    THICKNESS_OUT_OF_RANGE:   (r, a, p) => `Você pediu ${r} mm, que está fora da faixa fabricável (${p.min}–${p.max} mm). Foi ajustado para ${a} mm.`,
    THICKNESS_NOT_COMMERCIAL: (r, a, p) => `Você pediu ${r} mm, que não é uma espessura comercial (${p.allowed.join(', ')} mm). Foi ajustado para ${a} mm.`,
  },
  EN: {
    THICKNESS_OUT_OF_RANGE:   (r, a, p) => `You asked for ${r} mm, which is outside the manufacturable range (${p.min}–${p.max} mm). It was adjusted to ${a} mm.`,
    THICKNESS_NOT_COMMERCIAL: (r, a, p) => `You asked for ${r} mm, which is not a commercial thickness (${p.allowed.join(', ')} mm). It was adjusted to ${a} mm.`,
  },
}

/** Ajuste de espesor del contrato (con `reason` THICKNESS_*) dentro de una lista de specAdjustments, o null. */
function findThicknessAdjustment(specAdjustments) {
  const list = Array.isArray(specAdjustments) ? specAdjustments : []
  return list.find(a => a && a.field === 'thickness' && THICKNESS_REASONS.includes(a.reason) && a.params && Number.isFinite(a.params.requested)) || null
}

/**
 * Frase del aviso («Pediste 12 mm, que está fuera del rango fabricable (15–25 mm). Se ajustó a 15 mm.»).
 * @param {object} adj             ajuste devuelto por findThicknessAdjustment
 * @param {string} lang            'ES' | 'PT' | 'EN'
 * @param {number} [finalThickness] espesor que el motor REALMENTE fabrica; si difiere del `applied` del
 *                                  contrato (una plantilla puede forzar otro), manda el del motor.
 */
function thicknessAdjustmentPhrase(adj, lang, finalThickness) {
  const p = adj.params
  const applied = Number.isFinite(finalThickness) ? finalThickness : p.applied
  return THICKNESS_NOTE[L(lang)][adj.reason](p.requested, applied, p)
}

const THICKNESS_KW = '(?:MDF|MDP|espesor|espessura|grosor|grosura|thickness|esp\\.)'
const THICKNESS_KW_AFTER = '(?:MDF|MDP|de\\s+MDF|de\\s+MDP|de\\s+espesor|de\\s+espessura|de\\s+grosor|de\\s+grosura|thick)'
// Calificativos «de virtud» que la prosa ata al espesor pedido («MDF reforçado de 30 mm»): al corregir el número
// se quitan, porque afirmarían una virtud del valor que ya no se fabrica. Hasta 2 palabras entre la palabra clave y «de N mm».
const THICKNESS_VIRTUE = '(?:refor[cç]ad[oa]s?|reforzad[oa]s?|reinforced|especiales?|special|extra|grosso|gruesos?|thick|robust[oa]s?|total|final|nominal)'

/** Reemplaza el espesor PEDIDO por el final sólo donde el texto lo usa como espesor (no otras medidas). */
function replaceRequestedThickness(text, requested, final) {
  if (requested === final) return text
  const num = `(?<![\\d.,])${requested}(?![\\d]|[.,]\\d)`
  // «MDF reforçado de 30 mm» → «MDF de 25 mm»; «espesor total de 30 mm» → «espesor de 25 mm»
  const virtue = new RegExp(`(\\b${THICKNESS_KW})(?:\\s+${THICKNESS_VIRTUE}){1,2}(\\s*(?:de|of|:|=)\\s*)${num}`, 'gi')
  const before = new RegExp(`(\\b${THICKNESS_KW}\\s*(?:de|of|:|=)?\\s*)${num}`, 'gi')
  const after = new RegExp(`${num}(\\s*mm)?(\\s+${THICKNESS_KW_AFTER}\\b)`, 'gi')
  return text
    .replace(virtue, `$1$2${final}`)
    .replace(before, `$1${final}`)
    .replace(after, `${final}$1$2`)
}

// Cláusula subordinada que presenta el espesor pedido como virtud especial («Como você especificou essa espessura
// especial, …»). No lleva número, así que no se puede «corregir»: se neutraliza quitando sólo la cláusula.
const SPECIAL_CLAUSE = new RegExp(
  '(^|[.!?]\\s+|\\n)' +
  '(?:como|since|as|porque|ya\\s+que|dado\\s+que|visto\\s+que|j[aá]\\s+que)\\s+' +
  '(?:voc[eê]|usted|t[uú]|you)?\\s*' +
  '(?:especificou|especificaste|especific[oó]|pediu|pediste|pidi[oó]|solicitou|solicitaste|specified|requested|asked\\s+for)\\s+' +
  '(?:essa|esa|ese|esta|esse|este|aquela|that|this|the)\\s+' +
  '(?:espessura|espesor|thickness|grosor)(?:\\s+(?:especial|special|reforçada|reforzada|reinforced|extra|grossa|gruesa|thick))?\\s*,\\s*',
  'gi'
)
// Si la cláusula no está seguida de nada que conservar, no se toca (queda para la regla general).
function neutraliseSpecialClause(text) {
  return text.replace(SPECIAL_CLAUSE, (_, lead, off, whole) => {
    const rest = whole.slice(off + _.length)
    return /^[a-zà-ÿ]/i.test(rest) ? lead + '\u0001' : _
  }).replace(/\u0001([a-zà-ÿ])/g, (_, c) => c.toUpperCase())
}

/**
 * Corrige el texto de la IA cuando el espesor pedido no era fabricable: el número vuelve a ser el del
 * motor y el aviso va en el idioma de la interfaz. Idempotente (no duplica el aviso).
 * @param {string} text
 * @param {Array}  specAdjustments  ajustes del contrato + del motor
 * @param {number} finalThickness   espesor final (configuration.thickness del despiece, o params del contrato)
 * @param {string} lang
 */
function reconcileThicknessInReply(text, specAdjustments, finalThickness, lang = 'ES') {
  if (typeof text !== 'string') return text
  const adj = findThicknessAdjustment(specAdjustments)
  if (!adj) return text
  const final = Number.isFinite(finalThickness) ? finalThickness : adj.params.applied
  const phrase = thicknessAdjustmentPhrase(adj, lang, final)
  if (text.includes(phrase)) return text
  const body = neutraliseSpecialClause(replaceRequestedThickness(text, adj.params.requested, final)).trim()
  return body ? `${body}\n\n${phrase}` : phrase
}

/** Texto de la IA ↔ despiece final: repisa descartada (Tarea 1) + espesor ajustado (Tarea 3). */
function reconcileReplyWithDesign(text, design, lang = 'ES') {
  if (typeof text !== 'string' || !design) return text
  const afterShelf = reconcileShelf(text, design, lang)
  const final = design.configuration && Number(design.configuration.thickness)
  return reconcileThicknessInReply(afterShelf, design.specAdjustments, final, lang)
}

// ★ 2026-12-27 (Tarea 6 · B) — UN SOLO TOTAL. El servidor no tiene tabla de precios: cualquier monto en la
//   prosa de la IA («R$ 3.190,00») es inventado y contradice la cotización única del cliente (encabezado).
//   Se quitan las oraciones con montos y se remite al total del encabezado. Idempotente.
const MONEY = /(?:R\$|US\$|USD|BRL|€|\$)\s?\d|\d[\d.,]*\s?(?:reais|reales|d[óo]lares|dollars|USD|BRL)\b/i
const PRICE_NOTE = {
  ES: 'El precio no lo calcula el chat: el total único del diseño está en el encabezado (cotización).',
  PT: 'O preço não é calculado pelo chat: o total único do design está no cabeçalho (cotação).',
  EN: 'The chat does not price designs: the single design total is in the header (quote).',
}
function stripInventedPrices(text, lang = 'ES') {
  if (typeof text !== 'string' || !MONEY.test(text)) return text
  const note = PRICE_NOTE[lang] || PRICE_NOTE.ES
  const kept = text.split(/(?<=[.!?\n])\s+/).filter(sentence => !MONEY.test(sentence)).join(' ').trim()
  if (kept.includes(note)) return kept
  return kept ? `${kept}\n\n${note}` : note
}

module.exports = {
  stripInventedPrices,
  reconcileReplyWithDesign, shelfDroppedPhrase, findShelfDropped, SHELF_DROPPED_CODE: CODE,
  reconcileThicknessInReply, thicknessAdjustmentPhrase, findThicknessAdjustment, THICKNESS_REASONS,
}
