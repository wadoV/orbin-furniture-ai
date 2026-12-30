/**
 * Fase 5 · T4 — Feedback de la beta (tabla `beta_feedback`, Supabase).
 * Lógica PURA (sin DOM ni cliente de Supabase) para poder probarla con node --test.
 *   · Columnas reales de la tabla: message (obligatoria), email, page, lang, user_agent. `user_id` NO se envía:
 *     lo pone el trigger `trg_beta_feedback_user` (auth.uid()). La política RLS no se toca en esta ronda.
 *   · `sendFeedback` recibe la función de inserción (la UI le pasa `supabase.from('beta_feedback').insert`),
 *     así ningún test necesita red.
 */
export const FEEDBACK_MAX = 2000
const UA_MAX = 300

/** @returns {{ok:true}|{ok:false,reason:'empty'|'too_long'}} */
export function validateFeedback(message) {
  const m = String(message ?? '').trim()
  if (!m) return { ok: false, reason: 'empty' }
  if (m.length > FEEDBACK_MAX) return { ok: false, reason: 'too_long' }
  return { ok: true }
}

/** Fila lista para insertar: sólo columnas que existen en `beta_feedback`. */
export function buildFeedbackRow({ message, email, page, lang, userAgent } = {}) {
  const e = String(email ?? '').trim()
  return {
    message: String(message ?? '').trim(),
    email: e || null,
    page: page ? String(page).slice(0, 200) : null,
    lang: lang ? String(lang).toUpperCase().slice(0, 5) : null,
    user_agent: userAgent ? String(userAgent).slice(0, UA_MAX) : null,
  }
}

/** Envía el feedback. `insert(row)` devuelve `{ error }` como supabase-js. Nunca lanza. */
export async function sendFeedback(insert, input) {
  const v = validateFeedback(input && input.message)
  if (!v.ok) return v
  try {
    const res = await insert(buildFeedbackRow(input))
    if (res && res.error) return { ok: false, reason: 'send_failed' }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'send_failed' }
  }
}
