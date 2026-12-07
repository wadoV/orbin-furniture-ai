/**
 * Orbin AI — Reglas de carpintería para PUERTAS ELEVABLES (pistón neumático / gas strut).
 * ─────────────────────────────────────────────────────────────────────────────
 * Tipo de apertura: la hoja se fija en el borde superior del aéreo y sube hacia arriba
 * (tipo Aventos HK-S o equivalente). Las hojas son sobrepuestas (overlay) como las
 * abatibles; la diferencia está en peso, ancho máximo por hoja y holgura de apertura.
 *
 * Valores marcados [Suponiendo] NO están verificados contra ficha técnica de un
 * fabricante de herraje. Antes de producir, confirmar la clase de pistón con el proveedor.
 */

const LIFT_DOOR = Object.freeze({
  MDF_DENSITY_KG_M3: 750,      // [Probable] densidad MDF estándar (≈ 720–800 kg/m³)
  HARDWARE_KG_PER_LEAF: 0.5,   // [Suponiendo] peso aproximado de herrajes por hoja (pistones + bisagra)
  MAX_LEAF_MASS_KG: 8,         // [Suponiendo] capacidad del juego de pistones por hoja — confirmar en ficha
  MAX_LEAF_WIDTH: 900,         // ancho máximo por hoja: por encima se divide en varias hojas
  MIN_LEAF_HEIGHT: 200,        // altura útil mínima de hoja elevable
  MAX_LEAF_HEIGHT: 900,        // altura máxima de hoja fuera de catálogo estándar de pistones
  MIN_MOUNT_HEIGHT: 1400,      // cara inferior del aéreo sobre piso (mm): la hoja abierta no debe chocar con la encimera
  ALLOWED_MODULES: ['aereo'],  // esta versión: solo aéreos sin gavetas
})

/** Masa estimada de una hoja (kg): volumen × densidad + herrajes. */
function leafMassKg(width, height, thickness) {
  const volumeM3 = (width * height * thickness) / 1e9
  return volumeM3 * LIFT_DOOR.MDF_DENSITY_KG_M3 + LIFT_DOOR.HARDWARE_KG_PER_LEAF
}

/**
 * Valida una hoja elevable (dimensiones en mm).
 * @returns {{errors: string[], warnings: string[], massKg: number}}
 */
function checkLiftLeaf(leaf) {
  const errors = []
  const warnings = []
  const { width: w, height: h, thickness: t, name = 'Puerta elevable' } = leaf
  const massKg = leafMassKg(w, h, t)
  if (w > LIFT_DOOR.MAX_LEAF_WIDTH) {
    errors.push(`${name}: ancho ${w}mm supera ${LIFT_DOOR.MAX_LEAF_WIDTH}mm por hoja. Dividir en más hojas.`)
  }
  if (h < LIFT_DOOR.MIN_LEAF_HEIGHT) {
    errors.push(`${name}: altura ${h}mm por debajo del mínimo de ${LIFT_DOOR.MIN_LEAF_HEIGHT}mm para puerta elevable.`)
  }
  if (h > LIFT_DOOR.MAX_LEAF_HEIGHT) {
    errors.push(`${name}: altura ${h}mm supera ${LIFT_DOOR.MAX_LEAF_HEIGHT}mm (fuera de catálogo de pistones).`)
  }
  if (massKg > LIFT_DOOR.MAX_LEAF_MASS_KG) {
    errors.push(`${name}: masa estimada ${massKg.toFixed(1)}kg supera ${LIFT_DOOR.MAX_LEAF_MASS_KG}kg del juego de pistones. Reducir alto/ancho o dividir la hoja.`)
  } else if (massKg > LIFT_DOOR.MAX_LEAF_MASS_KG * 0.85) {
    warnings.push(`${name}: masa estimada ${massKg.toFixed(1)}kg cerca del límite (${LIFT_DOOR.MAX_LEAF_MASS_KG}kg). Confirmar clase de pistón.`)
  }
  return { errors, warnings, massKg }
}

/**
 * Valida un módulo con puertas elevables (cfg.doorType === 'lift').
 * @param {object} cfg configuración resuelta del módulo
 * @param {object[]} pieces piezas generadas
 * @returns {{errors: string[], warnings: string[]}}
 */
function checkLiftModule(cfg, pieces = []) {
  const errors = []
  const warnings = []
  if (!LIFT_DOOR.ALLOWED_MODULES.includes(cfg.moduleType)) {
    errors.push(`Puerta elevable solo permitida en módulos aéreos (módulo actual: ${cfg.moduleType}).`)
  }
  if ((cfg.numDrawers || 0) > 0) {
    errors.push(`Puerta elevable incompatible con gavetas en el mismo módulo (${cfg.numDrawers}).`)
  }
  if (cfg.mountHeight != null && cfg.mountHeight < LIFT_DOOR.MIN_MOUNT_HEIGHT) {
    errors.push(`Altura de montaje ${cfg.mountHeight}mm inferior a ${LIFT_DOOR.MIN_MOUNT_HEIGHT}mm: la hoja abierta chocaría con la encimera.`)
  }
  if (cfg.mountHeight == null) {
    warnings.push('Altura de montaje no definida: no se puede verificar la holgura de la hoja abierta.')
  }
  const leaves = pieces.filter(p => p.type === 'standard_door' && String(p.name || '').startsWith('Puerta elevable'))
  if (leaves.length === 0) {
    errors.push('Módulo con puerta elevable sin hojas generadas.')
  }
  for (const leaf of leaves) {
    const r = checkLiftLeaf({ ...leaf, thickness: leaf.thickness ?? cfg.thickness })
    errors.push(...r.errors)
    warnings.push(...r.warnings)
  }
  return { errors, warnings }
}

module.exports = { LIFT_DOOR, leafMassKg, checkLiftLeaf, checkLiftModule }
