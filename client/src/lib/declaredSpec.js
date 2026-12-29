/**
 * Orbin — ESPEC DECLARADA vs CONFIGURACIÓN RESUELTA (Ronda 2B · corrección de determinismo).
 *
 * `module.configuration`  = lo RESUELTO por el motor (numShelves 1→0, drawerHeight 180→145, backStyle/tamponado
 *                           derivados de backMount…). Sirve para MOSTRAR (3D, avisos). Nunca como entrada.
 * `module.declaredSpec`   = lo que el usuario DECLARÓ (la entrada, completada con defaults, antes de ajustes).
 *                           Es la ÚNICA base para editar, regenerar o hidratar el formulario.
 * Regla: para los mismos parámetros declarados, generar, editar+regenerar y tocar-un-control-y-devolverlo
 * producen la MISMA lista de corte. Ningún estado derivado vuelve al motor como si fuera entrada.
 * Módulos viejos (sin declaredSpec) caen a `configuration` (comportamiento anterior).
 */
export function declaredOf(mod) {
  return (mod && (mod.declaredSpec || mod.configuration)) || {}
}

/** Entrada para el motor tras una edición: lo declarado + el parche del usuario. */
export function mergeEdit(mod, patch) {
  return { ...declaredOf(mod), ...(patch || {}) }
}
