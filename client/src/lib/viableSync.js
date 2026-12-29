/**
 * Orbin AI — Biblioteca Verificada: lógica pura de guardado y subida (Fase 4 · Ronda 4B).
 * Sin DOM, sin red, sin localStorage: todo entra por parámetros → testeable en Node.
 *
 * REGLAS (las que 4B tuvo que restituir):
 *   1. Un guardado que no llegó al servidor NO figura como guardado: se lanza ViableSaveError.
 *      (Antes viableStore.saveViable devolvía un registro `local:` ante 401/503/red/500 y
 *       la UI decía «Guardado en la Galería».)
 *   2. La subida de lo local es idempotente y no destructiva: nada local se borra ni se pisa.
 */

/** Códigos traducibles por engine/apiErrors.js (`localizeApiError`). */
export function saveFailureCode(err) {
  if (err?.code === 'NETWORK') return 'NETWORK'
  if (err?.status === 401 || err?.status === 403) return err?.serverCode || 'AUTH_EXPIRED'
  if (err?.serverCode === 'STORAGE_UNAVAILABLE' || err?.status === 503) return 'STORAGE_UNAVAILABLE'
  return err?.serverCode || 'SAVE_FAILED'
}

/** El diseño NO quedó guardado. `serverCode` permite localizar el mensaje por idioma. */
export class ViableSaveError extends Error {
  constructor(cause) {
    super(cause?.message || 'No se pudo guardar el diseño.')
    this.name = 'ViableSaveError'
    this.serverCode = saveFailureCode(cause)
    this.status = cause?.status ?? null
    this.cause = cause
  }
}

/**
 * Guarda vía `saveFn` (api.saveViableDesign). Éxito → devuelve la fila del server.
 * Rechazo del guard (400 / NOT_VIABLE / BAD_INPUT) → `onBlocked(err)` (lanza el error tipado de viabilidad).
 * Cualquier otro fallo → ViableSaveError. NUNCA devuelve un registro que no esté en el server.
 */
export async function persistViable(saveFn, { designName, params, category }, onBlocked) {
  try {
    const res = await saveFn(designName, params, category || null)
    const saved = res?.saved || res
    if (!saved || typeof saved.id !== 'string' || !saved.id) {
      throw new ViableSaveError({ message: 'El servidor no confirmó el guardado.', serverCode: 'SAVE_FAILED' })
    }
    return saved
  } catch (err) {
    if (err instanceof ViableSaveError) throw err
    if (err?.status === 400 || err?.serverCode === 'NOT_VIABLE' || err?.serverCode === 'BAD_INPUT') {
      throw onBlocked(err)
    }
    throw new ViableSaveError(err)
  }
}

const isLocalId = (id) => typeof id === 'string' && id.startsWith('local:')

/**
 * Clasifica lo que hay en localStorage (`seedIds` = ids de las semillas de código vigentes).
 *   own     → diseños del dueño (`local:`): se suben como suyos.
 *   catalog → semillas vigentes de código: catálogo, NO se suben.
 *   legacy  → semillas que ya no existen en código (p. ej. demo-seed-v1): NO se suben, se señalan
 *             para decisión del dueño. Nunca se borran.
 */
export function classifyLocal(local, seedIds) {
  const ids = new Set(seedIds)
  const out = { own: [], catalog: [], legacy: [] }
  for (const d of Array.isArray(local) ? local : []) {
    if (!d || typeof d.id !== 'string') continue
    if (isLocalId(d.id) && !d._isSeed) out.own.push(d)
    else if (d._isSeed || d.id.startsWith('seed')) (ids.has(d.id) ? out.catalog : out.legacy).push(d)
  }
  return out
}

const stable = (v) => JSON.stringify(v, (_k, x) =>
  (x && typeof x === 'object' && !Array.isArray(x))
    ? Object.keys(x).sort().reduce((o, k) => { o[k] = x[k]; return o }, {})
    : x)

/**
 * Sube los diseños propios (`own`) al servidor. Idempotente:
 *   · `map` ({localId → serverId}) recuerda lo ya subido → no se vuelve a subir.
 *   · Si el server ya tiene una fila con mismo nombre y mismos parámetros (mapa perdido), se
 *     adopta esa fila en el mapa en vez de duplicar.
 * Se persiste el mapa tras CADA subida (`setMap`), así un corte a mitad no duplica al reintentar.
 * @returns {{uploaded:string[], skipped:string[], failed:{id:string,error:string}[]}}
 */
export async function uploadOwnDesigns({ own, serverRows, saveFn, getMap, setMap }) {
  const map = { ...(getMap() || {}) }
  const res = { uploaded: [], skipped: [], failed: [] }
  for (const d of own) {
    if (map[d.id]) { res.skipped.push(d.id); continue }
    const twin = (serverRows || []).find(r =>
      r.design_name === d.design_name && stable(r.parametric_json) === stable(d.parametric_json))
    if (twin) { map[d.id] = twin.id; setMap(map); res.skipped.push(d.id); continue }
    try {
      const saved = await saveFn(d.design_name, d.parametric_json, d.category || null)
      const id = (saved?.saved || saved)?.id
      if (!id) throw new Error('El servidor no confirmó el guardado.')
      map[d.id] = id; setMap(map); res.uploaded.push(d.id)
    } catch (err) {
      res.failed.push({ id: d.id, error: err?.serverCode || err?.message || 'SAVE_FAILED' })
    }
  }
  return res
}
