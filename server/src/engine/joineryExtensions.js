/**
 * Orbin AI — Advanced Joinery Extensions (ADITIVO V4.7, 2026-10-12)
 * ─────────────────────────────────────────────────────────────────────────────
 * Módulo para cálculo y validación de ensambles de madera y tolerancias CNC
 * basados en especificaciones de JointSCAD, compas_wood, Tsugite, woodworking y O-LAP.
 *
 * Funciones PURAS:
 *   - calculateMortiseAndTenon
 *   - calculateDovetailSpecs
 *   - calculateFingerJoint
 *   - validateJointFit
 */

const { joinery, cncTolerances } = require('../ai/furnitureMathSpecs')

/**
 * Calcula dimensiones de caja y espiga (Mortise and Tenon)
 * @param {number} boardThickness  Espesor de la pieza/placa (mm)
 * @param {number} [tenonProportion=0.33]  Proporción de espiga respecto al espesor
 * @returns {object}  Especificaciones de la espiga y la caja
 */
function calculateMortiseAndTenon(boardThickness, tenonProportion = 0.33) {
  const T = typeof boardThickness === 'number' && boardThickness > 0 ? boardThickness : 18
  const prop = typeof tenonProportion === 'number' && tenonProportion > 0 ? tenonProportion : 0.33

  const tenonThickness = joinery.mortiseAndTenon.tenonThickness(T, prop)
  const mortiseDepth = joinery.mortiseAndTenon.mortiseDepth(T)
  const pinRadius = joinery.mortiseAndTenon.pinRadius

  return {
    boardThickness: T,
    tenonThickness,
    mortiseDepth,
    mortiseWidth: tenonThickness,
    pinRadius,
    fitTolerance: cncTolerances.interlockingTolerance
  }
}

/**
 * Calcula especificaciones para uniones de cola de milano (Dovetail)
 * @param {number} width      Ancho de la pieza a unir (mm)
 * @param {number} thickness  Espesor de la placa (mm)
 * @param {number} [count=4]  Cantidad de pines/colas
 * @returns {object}  Especificaciones de cola de milano
 */
function calculateDovetailSpecs(width, thickness, count = 4) {
  const W = typeof width === 'number' && width > 0 ? width : 600
  const T = typeof thickness === 'number' && thickness > 0 ? thickness : 18
  const pinCount = Math.max(1, Math.floor(count || 4))

  const pinWidth = joinery.dovetail.pinWidth(W, pinCount)
  const pocketDepth = joinery.dovetail.pocketDepth(T)
  const jointTolerance = joinery.dovetail.jointTolerance

  return {
    width: W,
    thickness: T,
    count: pinCount,
    pinWidth,
    pocketDepth,
    jointTolerance,
    angleDegrees: 14 // ángulo estándar 1:4 / 14° para maderas y compuestos
  }
}

/**
 * Calcula ensamble entallado / peines (Finger Joint)
 * @param {number} width        Ancho de la unión (mm)
 * @param {number} thickness    Espesor de la pieza (mm)
 * @param {number} fingerCount  Cantidad de dientes/dedos
 * @returns {object}  Especificaciones de los dedos del ensamble
 */
function calculateFingerJoint(width, thickness, fingerCount = 5) {
  const W = typeof width === 'number' && width > 0 ? width : 600
  const T = typeof thickness === 'number' && thickness > 0 ? thickness : 18
  const count = Math.max(2, Math.floor(fingerCount || 5))

  const fingerWidth = joinery.fingerJoint.fingerWidth(W, count)
  const fingerDepth = joinery.fingerJoint.fingerDepth(T)
  const jointTolerance = joinery.fingerJoint.jointTolerance

  return {
    width: W,
    thickness: T,
    fingerCount: count,
    fingerWidth,
    fingerDepth,
    jointTolerance
  }
}

/**
 * Valida si las dimensiones y parámetros de una unión cumplen tolerancias mecánicas y de fabricación
 * @param {string} jointType     Tipo de unión ('mortise_tenon', 'dovetail', 'finger_joint', etc.)
 * @param {object} dimensions    Dimensiones ({ thickness, width, length, ... })
 * @returns {{ isValid: boolean, status: string, errors: string[], warnings: string[] }}
 */
function validateJointFit(jointType, dimensions = {}) {
  const errors = []
  const warnings = []
  const { thickness, width } = dimensions

  if (!thickness || thickness < 6) {
    errors.push(`Espesor de placa insuficiente para uniones mecánicas (${thickness || 0}mm < 6mm).`)
  }

  if (jointType === 'mortise_tenon') {
    if (thickness && thickness < 12) {
      warnings.push(`Espesor fino (${thickness}mm) para caja y espiga tradicional; considere tarugos directos.`)
    }
  } else if (jointType === 'dovetail') {
    if (width && width < 50) {
      errors.push(`Ancho insuficiente (${width}mm) para labrar colas de milano.`)
    }
  } else if (jointType === 'finger_joint') {
    if (width && width < 40) {
      errors.push(`Ancho insuficiente (${width}mm) para unión tipo peine.`)
    }
  }

  const isValid = errors.length === 0
  return {
    isValid,
    status: isValid ? 'VALIDADO' : 'RECHAZADO',
    errors,
    warnings
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// ADAPTADOR DE DESPIECE — consumo OPCIONAL de uniones (ADITIVO 2026-10-29)
// ═══════════════════════════════════════════════════════════════════════════
// Problema: `joineryType`, `dovetailCount` y `tenonProportion` ya sobreviven al
// contrato de la IA (paramContract.js) pero closetEngine.js NO los lee, así que
// el despiece nunca refleja la unión pedida. Este adaptador cierra el puente
// SIN tocar el motor y SIN alterar geometría:
//
//   · Es PURO: no muta `pieces` ni `cfg`; devuelve una nueva referencia.
//   · Es OPT-IN: si `joineryType` no viene EXPLÍCITAMENTE activo (ausente,
//     null, '', 'none', 'ninguno', 'off', false), devuelve la MISMA lista y
//     los MISMOS objetos. Cero costo y cero riesgo para los muebles estándar.
//   · Es ADITIVO: sólo agrega `piece.joinery` (+ `specs`/`adjustments`).
//     width, height, thickness, x, y, z y quantity quedan intactos.
//
// Uso (el motor no se modifica; se consume desde la capa que arma el payload):
//   const { pieces, specs } = attachJoineryToDespiece(design.pieces, cfg)
//   // o sobre la lista de corte:
//   const { pieces: cutList } = attachJoineryToDespiece(design.cutList, cfg)

// Valores que significan "no pedir unión". Comparación sobre string normalizado.
const JOINERY_OFF = new Set(['', 'none', 'ninguno', 'ninguna', 'off', 'false', 'no', '0'])

// Alias → tipo canónico. Incluye los nombres en ES/PT/EN que emite el LLM.
const JOINERY_ALIASES = {
  mortise_tenon: [
    'mortise_tenon', 'mortise-and-tenon', 'mortiseandtenon', 'mortise_&_tenon',
    'caja_y_espiga', 'caja-espiga', 'cajaespiga', 'espiga', 'tenon', 'tarugo',
    'mortise', 'cavilha',
  ],
  dovetail: [
    'dovetail', 'dovetail_joint', 'dovetail-joint', 'cola_de_milano',
    'cola-de-milano', 'colademilano', 'cola_de_andorinha', 'rabicho', 'tail',
  ],
}

// Tipos de pieza que reciben cada unión. `drawer_box` = laterales/frente/trasera
// de la caja de gaveta; el resto son paneles estructurales que se unen de canto.
const MORTISE_TENON_TARGETS = new Set([
  'lateral', 'piso', 'techo', 'divider', 'repisa', 'travesano', 'tie_strip',
])
const DOVETAIL_TARGETS = new Set(['drawer_box'])

/** Normaliza el valor crudo de `joineryType` al tipo canónico, o null. */
function normalizeJoineryType(value) {
  if (value === undefined || value === null || value === false) return null
  const raw = String(value).trim().toLowerCase()
  if (JOINERY_OFF.has(raw)) return null
  for (const [canonical, aliases] of Object.entries(JOINERY_ALIASES)) {
    if (aliases.includes(raw)) return canonical
  }
  return null
}

/**
 * Decide si el despiece debe llevar uniones. Sólo `joineryType` EXPLÍCITO activa.
 * @returns {{active:boolean, type?:string, reason:string, requested?:string}}
 */
function resolveJoineryMode(joineryType) {
  if (joineryType === undefined || joineryType === null || joineryType === false) {
    return { active: false, reason: 'not_requested' }
  }
  const raw = String(joineryType).trim().toLowerCase()
  if (JOINERY_OFF.has(raw)) return { active: false, reason: 'disabled' }
  const type = normalizeJoineryType(raw)
  if (!type) return { active: false, reason: 'unknown', requested: raw }
  return { active: true, type, reason: 'explicit', requested: raw }
}

// El adaptador acepta tanto `pieces` (width/height) como `cutList`
// (nominalWidth/nominalHeight): el despiece se publica en ambos formatos.
function pieceSpan(piece) {
  const w = Number(piece.width !== undefined ? piece.width : piece.nominalWidth)
  const h = Number(piece.height !== undefined ? piece.height : piece.nominalHeight)
  return {
    width: Number.isFinite(w) ? w : 0,
    height: Number.isFinite(h) ? h : 0,
  }
}

/**
 * Anota el despiece con la especificación de unión pedida. Función PURA.
 *
 * @param {Array}  pieces  design.pieces o design.cutList (no se muta)
 * @param {object} [cfg]   configuración del motor (lee joineryType, dovetailCount,
 *                         tenonProportion)
 * @param {object} [opts]
 * @param {string[]} [opts.targetTypes]  override de tipos de pieza a anotar
 * @returns {{active:boolean, joineryType:string|null, pieces:Array,
 *            specs:Array, adjustments:Array}}
 *
 * Contrato de no-regresión: si no está activo, `pieces` es la MISMA referencia
 * de entrada y no se clona ni un objeto. La geometría (width/height/thickness/
 * x/y/z/quantity) nunca se modifica, ni siquiera cuando está activo.
 */
function attachJoineryToDespiece(pieces, cfg = {}, opts = {}) {
  const list = Array.isArray(pieces) ? pieces : []
  const mode = resolveJoineryMode(cfg.joineryType)
  const adjustments = []

  // ── Camino inactivo: devolver todo tal cual (misma referencia) ────────────
  if (!mode.active) {
    if (mode.reason === 'unknown') {
      adjustments.push({
        code: 'JOINERY_TYPE_UNKNOWN',
        severity: 'warning',
        field: 'joineryType',
        params: { requested: mode.requested },   // ★ i18n (message intacto = fallback)
        message: `"${mode.requested}" no es un tipo de unión soportado ` +
                 `(mortise_tenon, dovetail). Se dejó el despiece sin uniones.`,
      })
    }
    return { active: false, joineryType: null, pieces, specs: [], adjustments }
  }

  // ── Camino activo: sólo AGREGAR `joinery`, jamás tocar medidas ────────────
  const targets = mode.type === 'dovetail' ? DOVETAIL_TARGETS : MORTISE_TENON_TARGETS
  const targetTypes = Array.isArray(opts.targetTypes) && opts.targetTypes.length
    ? new Set(opts.targetTypes)
    : targets

  const specs = []
  const annotated = list.map((piece) => {
    if (!piece || typeof piece !== 'object' || !targetTypes.has(piece.type)) return piece

    const span = pieceSpan(piece)
    const thickness = Number.isFinite(piece.thickness) ? piece.thickness : 18

    let spec
    let validation
    if (mode.type === 'dovetail') {
      // La unión corre a lo largo del ALTO de la caja de gaveta.
      spec = calculateDovetailSpecs(span.height, thickness, cfg.dovetailCount)
      validation = validateJointFit('dovetail', { thickness, width: span.height })
    } else {
      spec = calculateMortiseAndTenon(thickness, Number(cfg.tenonProportion))
      validation = validateJointFit('mortise_tenon', { thickness, width: span.width })
    }

    if (!validation.isValid) {
      adjustments.push({
        code: 'JOINERY_NOT_FABRICABLE',
        severity: 'warning',
        field: 'joineryType',
        pieceId: piece.id,
        params: { pieceId: piece.id, type: mode.type, errors: validation.errors.join(' ') },
        message: `La pieza ${piece.id} no admite ${mode.type}: ${validation.errors.join(' ')}`,
      })
    }

    specs.push({ pieceId: piece.id, pieceName: piece.name, pieceType: piece.type, ...spec })

    // Spread primero: preserva TODAS las medidas y metadatos originales.
    return { ...piece, joinery: { type: mode.type, ...spec, validation } }
  })

  return { active: true, joineryType: mode.type, pieces: annotated, specs, adjustments }
}

module.exports = {
  calculateMortiseAndTenon,
  calculateDovetailSpecs,
  calculateFingerJoint,
  validateJointFit,
  // ── Adaptador de despiece (ADITIVO 2026-10-29) ──
  attachJoineryToDespiece,
  resolveJoineryMode,
  normalizeJoineryType,
}
