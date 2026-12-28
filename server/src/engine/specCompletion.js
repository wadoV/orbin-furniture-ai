/**
 * Orbin AI — COMPLETADO ÚNICO DE LA ESPECIFICACIÓN (Tarea 6 · Problema A, 2026-12-27)
 * ─────────────────────────────────────────────────────────────────────────────
 * Problema: «el mismo» módulo salía con despieces distintos según el camino.
 *   · Formulario: manda DEFAULTS del formulario (client/src/lib/formState.js), que para los campos
 *     estructurales coinciden con los DEFAULTS del motor (closetEngine.js) — p. ej. hasCountertop:false (Ronda 2A · T1).
 *   · IA: el prompt obliga al modelo a emitir TODAS las llaves del esquema (systemPrompts.js), así que
 *     el LLM inventa valores que el usuario nunca pidió (hasCountertop:true en un balcão). Un base con
 *     hasCountertop:false cambia de topología: techo de MDF en vez de travesaños, laterales H−T,
 *     fondo más alto y frentes de gaveta más bajos. Mismo pedido, otro mueble.
 *
 * Solución (una sola función para todos los caminos):
 *   1. gateUnrequestedStructural(): en la ruta IA, un campo estructural que el LLM fijó DISTINTO del
 *      default y que el texto del usuario no menciona se descarta (se aplica el default) y queda
 *      declarado en specAdjustments (SPEC_FIELD_NOT_REQUESTED). Si el campo no vino, se completa con
 *      el default y también se declara (SPEC_FIELD_COMPLETED). Nunca en silencio.
 *   2. completeSpec(): parte de los DEFAULTS del motor (SSOT; los del formulario son su espejo) y deja
 *      EXPLÍCITO todo campo que el motor usaría. Lo usan /api/design/generate (formulario y NL),
 *      /api/chat/design (propuesta y confirmación). generateProject() hace el mismo merge, así que el
 *      despiece del formulario no cambia: la paridad sale de que todos parten del mismo punto.
 *
 * NO decide reglas de taller: no toca qué controla la travessa ni el alto de los rieles. Comportamiento
 * vigente (documentado, sin cambiar): en moduleType 'base', hasCountertop:true ⇒ sin techo de MDF,
 * travesaños de amarre de 70mm (frontal + trasero; con gavetas y sin puertas queda sólo el trasero).
 */

const { ENGINE_DEFAULTS } = require('./closetEngine')

// Topologías con defaults de plantilla PROPIOS: el generador resuelve lo no enviado (ver generateProject).
const TEMPLATE_TYPES = ['panel', 'base_regrueso']

const RAIL_WORDS = /travess|traves|amarre|tie.?rail|sarraf|riel|r[ée]gua/i
// Campos estructurales que el LLM tiende a inventar y que cambian el despiece en silencio.
const STRUCTURAL_FIELDS = [
  // announce: al COMPLETAR (campo ausente) se declara; es lo que decide la topología visible (travessa).
  { field: 'hasCountertop', announce: true, applies: (p) => p.moduleType === 'base',
    evidence: /encimera|tampo|bancada|countertop|cubierta|mesada|m[áa]rmol|granito|pedra|piedra|quartz|\btapa\b|techo|topo/i },
  { field: 'topTieRails', applies: (p) => !['aereo', 'panel', 'base_regrueso', 'desk'].includes(p.moduleType), evidence: RAIL_WORDS },
  { field: 'tieRailHeight', applies: (p) => !['aereo', 'panel', 'base_regrueso', 'desk'].includes(p.moduleType), evidence: RAIL_WORDS },
  { field: 'drawerPrivacyPanel', announce: true, applies: (p) => p.moduleType === 'desk', evidence: /privacidad|privacidade|privacy|cierre|fechamento/i },
  { field: 'drawerRailHeight', applies: (p) => p.moduleType === 'desk', evidence: /privacidad|privacidade|privacy|cierre|fechamento|travess|traves/i },
]

function textOf(texts) {
  return (Array.isArray(texts) ? texts : [texts]).filter(t => typeof t === 'string').join('\n')
}

/**
 * Ruta IA: descarta los valores estructurales que el usuario no pidió y completa los que faltan.
 * @param {object} params           params ya saneados por coerceEngineParams
 * @param {string|string[]} texts   lo que escribió el USUARIO (mensaje actual + turnos previos)
 * @param {Array} adjustments       specAdjustments al que se anexan los avisos (se muta)
 * @returns {object} params nuevos (no muta la entrada)
 */
function gateUnrequestedStructural(params, texts, adjustments = []) {
  if (!params || typeof params !== 'object') return params
  if (TEMPLATE_TYPES.includes(params.moduleType)) return params
  const out = { ...params }
  const said = textOf(texts)
  for (const { field, applies, evidence, announce } of STRUCTURAL_FIELDS) {
    if (!applies(out)) continue
    const def = ENGINE_DEFAULTS[field]
    const mentioned = evidence.test(said)
    if (out[field] !== undefined && out[field] !== def && !mentioned) {
      adjustments.push({
        code: 'SPEC_FIELD_NOT_REQUESTED', severity: 'info', field,
        params: { field, aiValue: out[field], applied: def },
        message: `"${field}" no fue pedido: la IA lo había fijado en ${out[field]}; se aplicó el estándar del formulario (${def}).`,
      })
      if (def === null || def === undefined) delete out[field]
      else out[field] = def
      continue
    }
    if (out[field] === undefined && def !== null && def !== undefined) {
      out[field] = def
      if (announce) adjustments.push({
        code: 'SPEC_FIELD_COMPLETED', severity: 'info', field,
        params: { field, applied: def },
        message: `"${field}" no fue indicado: se completó con el estándar del formulario (${def}).`,
      })
    }
  }
  return out
}

/**
 * Especificación COMPLETA que llega al motor: DEFAULTS del motor + lo pedido.
 * Las plantillas (panel, base_regrueso) se devuelven tal cual: su generador aplica sus propios defaults
 * sólo a lo NO enviado, y completar acá con los de la carcasa genérica rompería esa regla.
 */
function completeSpec(params) {
  if (!params || typeof params !== 'object') return params
  if (TEMPLATE_TYPES.includes(params.moduleType) || TEMPLATE_TYPES.includes(params.type)) return { ...params }
  const out = { ...ENGINE_DEFAULTS }
  for (const [k, v] of Object.entries(params)) if (v !== undefined) out[k] = v
  return out
}

module.exports = { completeSpec, gateUnrequestedStructural, STRUCTURAL_FIELDS }
