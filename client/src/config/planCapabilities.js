/**
 * Orbin AI — CAPA DE CAPACIDADES DEL PLAN (fuente única).
 * Módulo puro (sin React): lo importan UserContext (UI), exportAdapters (compuerta en el motor de exportación) y los tests.
 *
 * Ronda «Verdad de planes» · T4 (decisión CEO 2026-12-30):
 *   · DXF (AutoCAD) y SketchUp/DAE exigen plan Pro o superior.
 *   · BOM de herrajes, etiquetas y CNC se mantienen en Industrial (D2, sin cambios).
 *   · La cuenta del dueño es enterprise: todo abierto; esta capa no toca ningún plan de cuenta.
 *
 * ¿DÓNDE SE APLICA? DXF y DAE se generan ENTERAMENTE en el navegador (exportAdapters.js); el servidor no sirve ninguna
 * exportación (no hay endpoint de export/DXF/DAE/BOM). Por eso la compuerta vive en el cliente: botón bloqueado en
 * ExportPanel + `assertExportAllowed` dentro de exportDesign (un llamador nuevo que olvide la UI también topa con ella).
 * Límite honesto: un usuario técnico puede saltarse una compuerta cliente. Cerrarla de verdad exige que el servidor
 * genere esos archivos — fuera del alcance de esta ronda; ver claude/VERDAD_PLANES_INFORME_2026-12-30.md.
 */

export const PLANS = {
  free: {
    id: 'free', name: { ES: 'Gratuito', PT: 'Gratuito', EN: 'Free' },
    price: { BRL: 0, USD: 0 }, maxModules: 3, aiChat: false,
    thicknesses: [18], exportPDF: false, exportCSV: false,
    exportCNC: false, exportBOM: false, exportDXF: false, exportDAE: false, unlimitedAI: false, priority: 0,
  },
  pro: {
    id: 'pro', name: { ES: 'Marceneiro Pro', PT: 'Marceneiro Pro', EN: 'Pro' },
    price: { BRL: 99, USD: 19 }, maxModules: Infinity, aiChat: true,
    thicknesses: [15, 18, 25], exportPDF: true, exportCSV: true,
    exportCNC: false, exportBOM: false, exportDXF: true, exportDAE: true, unlimitedAI: true, priority: 1,
  },
  enterprise: {
    id: 'enterprise', name: { ES: 'Industrial / Empresa', PT: 'Industrial / Empresa', EN: 'Enterprise' },
    price: { BRL: 249, USD: 49 }, maxModules: Infinity, aiChat: true,
    thicknesses: [15, 18, 25], exportPDF: true, exportCSV: true,
    exportCNC: true, exportBOM: true, exportDXF: true, exportDAE: true, unlimitedAI: true, priority: 2,
  },
}

/** Capacidad (clave de PLANS) que exige cada formato de exportación gobernado por plan. Alias incluidos. */
export const EXPORT_CAPABILITY = Object.freeze({ dxf: 'exportDXF', dae: 'exportDAE', skp: 'exportDAE' })

/** ¿Este plan tiene la capacidad? Plan desconocido o ausente → free (fail-closed). */
export function planAllows(plan, capability) {
  const cfg = PLANS[String(plan || 'free').toLowerCase()] || PLANS.free
  return cfg[capability] === true
}

export class PlanGateError extends Error {
  constructor(format, plan, required = 'pro') {
    super(`El formato ${String(format).toUpperCase()} requiere plan ${required === 'pro' ? 'Pro o superior' : required}.`)
    this.name = 'PlanGateError'
    this.code = 'PLAN_REQUIRED'
    this.format = format
    this.plan = plan || 'free'
    this.requiredPlan = required
  }
}

/** Lanza PlanGateError si el formato está gobernado por plan y el plan no lo permite. Formatos sin gobierno: no hace nada. */
export function assertExportAllowed(format, plan) {
  const cap = EXPORT_CAPABILITY[format]
  if (cap && !planAllows(plan, cap)) throw new PlanGateError(format, plan, 'pro')
}
