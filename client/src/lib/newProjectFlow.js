/**
 * "Novo Projeto" sin confirm() nativo (T5a). Lógica pura, probada con dobles: la UI solo la cablea al modal
 * UnsavedDesignModal (guardar / descartar / cancelar).
 *
 *  - Lienzo vacío → 'reset' directo (nada que perder).
 *  - Con módulos → 'ask': se abre el modal y NO se toca nada hasta que el usuario elija.
 *  - Guardar → solo reinicia si el guardado FUE bien; si falla, el modal sigue abierto con el error
 *    (el diseño sigue en pantalla: no se pierde nada por un guardado fallido).
 *  - Descartar → reinicia. Cancelar → cierra el modal y deja todo como estaba.
 */
export function requestNewProject({ moduleCount }) {
  return Number(moduleCount) > 0 ? 'ask' : 'reset'
}

/**
 * @param {'save'|'discard'|'cancel'} choice
 * @param {{ save: () => Promise<{ok:boolean, error?:string}>, reset: () => void }} io
 * @returns {Promise<{ close: boolean, error: string|null, reset: boolean }>}
 */
export async function resolveNewProject(choice, { save, reset }) {
  if (choice === 'discard') { reset(); return { close: true, error: null, reset: true } }
  if (choice === 'save') {
    let r
    try { r = await save() } catch (e) { r = { ok: false, error: e?.message } }
    if (r && r.ok) { reset(); return { close: true, error: null, reset: true } }
    return { close: false, error: (r && r.error) || 'save_failed', reset: false }
  }
  return { close: true, error: null, reset: false }   // 'cancel' (y cualquier valor desconocido): no tocar nada
}
