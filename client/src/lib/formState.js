/**
 * Estado del formulario de parámetros — lógica pura (sin React), testeable.
 * Tarea 5b (2026-12-27): el estado vive en App (sobrevive al desmontaje de la pestaña) y la
 * hidratación desde el módulo generado respeta lo que el usuario fijó.
 *
 * REGLA DE HIDRATACIÓN (hydrateForm):
 *  1. Carga explícita (abrir un proyecto desde Projetos): manda la config cargada; aplica todo y
 *     el caller limpia los campos sucios.
 *  2. Generación originada en el propio formulario: NO hidrata. El formulario ya es la fuente de
 *     verdad; los recortes del motor (p.ej. drawerHeight 180→145) se comunican por specAdjustments,
 *     no moviendo en silencio lo que el usuario pidió.
 *  3. Cualquier otra generación (lenguaje natural, chat, preset): hidrata solo los campos NO
 *     sucios («sucio» = el usuario lo tocó en esta sesión). espesor+material se protegen como par.
 */

export const DEFAULTS = {
  moduleType: 'standard',
  materialId: 'mdf_18',
  width: 600, height: 720, depth: 580,
  thickness: 18, backThickness: 6,
  numShelves: 1, numDrawers: 0, drawerHeight: 180,
  numDividers: 0,
  drawerLayout: 'vertical',
  hasDoors: true, numDoors: 2, doorType: 'hinged',
  edgeBandingType: 'thin', edgeBandThickness: 0.5, baseboard: true, baseboardHeight: 100,
  baseType: 'recessed', legHeight: 100, tamponado: 'none',
  backMount: 'auto',   // ★ Ronda 2B · T4 (D4): montaje del fondo — auto = según tipo de módulo (comportamiento de siempre)
  platePreset: 'material', plateWidth: 2750, plateHeight: 1840,   // ★ T7 (B1): 'material' = sin override (placa del material / 2750×1840)
  sawKerf: 4, baseboardInset: 100,                                  // ★ T7 (B2/B3): defaults históricos
  doorGap: 3,             // ★ Ronda 2A · T3 (B5): holgura por hoja de puerta (mm). Antes 2,5 fijo en el motor.
  hasCountertop: false,   // ★ Ronda 2A · T1 (A3): la bancada NO se cobra por defecto en ningún tipo de módulo
  // ★ F1 2026-07-19 (PLAN_UI_PARAMS_2026): params nuevos con defaults neutros —
  //   mismos valores que el engine; con ellos el output es idéntico al histórico.
  handleType: 'standard',
  hasLed: false,
  hasHangingRod: false,
  doorFinish: null,
  countertopMaterial: null,
  pedestalWidth: 400,
  // ★ F2 2026-07-23: pedestal opcional (desk) — registrados en DEFAULTS para que
  //   la hidratación de formSeed (filtra por Object.keys(DEFAULTS)) no los descarte.
  hasPedestal: true,
  pedestalSide: 'right',
  drawerPrivacyPanel: true,
  // ★ Ronda 2A · T4 (B6): travesa real del módulo base. null = alto del motor (70 con bancada). Espejo de ENGINE_DEFAULTS.
  topTieRails: false, tieRailHeight: null,
  drawerRailHeight: 50,
  drawerFrontStyle: 'flat',
  cavaCncWidth: 140,
  cavaCncDepth: 35,
  // ★ ADITIVO 2026-10-13 — Sistema maestro de gavetas (Padrão Brasil)
  drawerDistributionMode: 'equal',
  drawerFrontHeights: null,
  drawerStackAlignment: 'auto',
  drawerBottomStyle: 'grooved_6mm',
  // ★ 2026-10-11: mountHeight en DEFAULTS con sentinel null (espejo de closetEngine DEFAULTS).
  //   Sin esto, reset() dejaba mountHeight=undefined → el campo del aéreo usaba siempre
  //   AEREO_MOUNT.DEFAULT y no reflejaba el estado real tras un reset del formulario.
  mountHeight: null,
  panelEdgeSides: 0,
  // ★ ADITIVO 2026-10-29 — plantilla de taller "base con regrueso espejado".
  //   Se registran en DEFAULTS para que la hidratación de formSeed no los descarte.
  regrueso_side: 'DERECHO',
  tampoThickness: 30,
  regruesoThickness: 30,
  doorGapSide: 3,
  doorGapBottom: 3,
  doorGapTop: 30,
  baseRegruesoHeight: 40,
  frontRailHeight: 50,
  topRailHeight: 70,
  centerRailHeight: 50,
  baseboardDepth: 460
}

const BY_THICKNESS = { 15: 'mdf_15', 18: 'mdf_18', 25: 'mdf_25' }

export function hydrateForm(prev, cfg, { dirty = new Set(), explicit = false, fromForm = false } = {}) {
  if (!cfg) return prev
  if (fromForm && !explicit) return prev
  const pairDirty = !explicit && (dirty.has('thickness') || dirty.has('materialId'))
  const skip = (k) => !explicit && (dirty.has(k) || (pairDirty && (k === 'thickness' || k === 'materialId')))
  const clean = {}
  for (const k of Object.keys(DEFAULTS)) {
    if (cfg[k] !== undefined && !skip(k)) clean[k] = cfg[k]
  }
  if (!skip('materialId')) {
    if (cfg.materialId) clean.materialId = cfg.materialId
    else if (BY_THICKNESS[cfg.thickness] && !skip('thickness')) clean.materialId = BY_THICKNESS[cfg.thickness]
  }
  return { ...prev, ...clean }
}

/** Marca como «sucios» los campos que el usuario fijó (acepta clave o parche). */
export function markDirty(dirty, keyOrPatch) {
  const keys = typeof keyOrPatch === 'string' ? [keyOrPatch] : Object.keys(keyOrPatch || {})
  for (const k of keys) dirty.add(k)
}
