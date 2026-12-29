/**
 * Orbin AI — Generador de MUEBLE BASE CON REGRUESO ESPEJADO (ADITIVO 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Topología `moduleType: 'base_regrueso'`: mueble base de cocina/taller con
 * regrueso de 30mm en UN lado (IZQUIERDO o DERECHO), tampo de 30mm y base con
 * regrueso de borde de 40mm. Es el despiece que el taller hace a mano:
 *
 *   Cuerpo 1550 × 770 × 530 mm (15mm) + tampo 30mm adicional.
 *   · Lateral del lado CON regrueso: 770 × 524 (15mm) — visto, con tamponado.
 *     Segunda capa de 705 × 510 sobre la base (total 30mm en la parte vista).
 *   · Lateral del lado SIN regrueso: 705 × 510 (15mm), sin tamponado; arranca
 *     sobre la base (50 de zócalo + 15 de base = 65) y la puerta queda por delante.
 *   · Base: 1520 × 524 (15mm), apoyada sobre el zócalo.
 *   · Regrueso de borde de base: 1520 × 40 (2 capas de 15mm = 30mm).
 *   · Zócalo: 1520 × 50, retranqueo 460mm; frente de MDF 1520 × 50.
 *   · Lateral central: 504 × 690 (15mm), con muesca frontal para la L y
 *     travesaño trasero superior.
 *   · L frontal: travesaño 1505 × 50 + travesaño 1505 × 70 (para parafusar
 *     el tampo). Va 20mm hacia dentro del frente, a ras del lateral corto.
 *   · Fondo: 1535 × 750 × 6mm.
 *   · 4 puertas cava 45°: 376 × 672, con 3mm a los lados, 3mm abajo y 30mm
 *     arriba (el tope queda 30mm bajo el tampo, apoyado en la L).
 *   · Tampo: 1550 × 530, 2 capas de 15mm (30mm total).
 *
 * CONTRATO CON EL MOTOR
 *   Devuelve `{ pieces, config, internalDimensions }`, igual que
 *   `generateFurniture()`. El pipeline de cinta, cutList, nesting y BOM no se
 *   duplica. `generateFurniture` (núcleo protegido) queda intacto.
 *
 * REGLAS DURAS
 *   · La plantilla es de 15mm. El motor fuerza 15mm y lo declara en
 *     `specAdjustments`; no existe placa de 30mm en el catálogo: el regrueso y
 *     el tampo se resuelven con DOS capas de 15mm.
 *   · El zócalo de 50mm es válido en ESTA topología (la regla general exige
 *     ≥60mm). No se toca la constante global: el validador tiene una rama
 *     propia para este mueble.
 *   · El vano de 1520mm no es un error: el lateral central lo divide. La
 *     validación de luz máxima tampoco se aplica a esta topología.
 *   · Nada se corrige en silencio: cada ajuste viaja en `specAdjustments`.
 */

const { MATERIAL } = require('./constants')

const BASE_REGRUESO_THICKNESS = 15
const BASE_REGRUESO_BACK = 6
const BASE_REGRUESO_TAMPO = 30
const BASE_REGRUESO_EDGE = 30
// ← Rodapié visible bajo el falso regrueso de la base (el zócalo es de 50mm y la
//   regrueso de borde de 40mm tapa los 15mm superiores). Pedido de taller: 3,5cm.
const BASE_REGRUESO_PLINTH_REVEAL = 35
// ← La L frontal y el lateral corto van 20mm retrasados del frente; las puertas
//   (15mm) quedan por delante y el tope superior 30mm bajo el tampo.
const BASE_REGRUESO_FRONT_SETBACK = 20

const BASE_REGRUESO_DEFAULTS = {
  width: 1550,
  height: 770,
  depth: 530,
  thickness: BASE_REGRUESO_THICKNESS,
  backThickness: BASE_REGRUESO_BACK,
  baseboardHeight: 50,
  baseboardDepth: 460,
  tampoThickness: BASE_REGRUESO_TAMPO,
  regruesoThickness: BASE_REGRUESO_EDGE,
  regrueso_side: 'DERECHO',
  numDoors: 4,
  doorGapSide: 3,
  doorGapBottom: 3,
  doorGapTop: 30,
  baseRegruesoHeight: 40,
  frontRailHeight: 50,
  topRailHeight: 70,
  centerRailHeight: 50,
}

const REGRUESO_SIDES = ['IZQUIERDO', 'DERECHO']

/** mm → entero. Acepta string con unidad explícita; sin unidad NO infiere metros. */
function toMm(v, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v)
  if (typeof v === 'string') {
    const m = v.trim().toLowerCase().match(/^(-?\d+(?:[.,]\d+)?)\s*(mm|cm|m)?$/)
    if (m) {
      const n = parseFloat(m[1].replace(',', '.'))
      if (Number.isFinite(n)) {
        if (m[2] === 'm') return Math.round(n * 1000)
        if (m[2] === 'cm') return Math.round(n * 10)
        return Math.round(n)
      }
    }
  }
  return fallback
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n))
}

function normalizeSide(raw) {
  const s = String(raw == null ? '' : raw).trim().toUpperCase()
  if (['IZQUIERDO', 'IZQUIERDA', 'IZQ', 'LEFT', 'L'].includes(s)) return 'IZQUIERDO'
  if (['DERECHO', 'DERECHA', 'DER', 'RIGHT', 'R'].includes(s)) return 'DERECHO'
  return null
}

function piece(id, name, type, w, h, t, qty, x, y, z, grainDir, edgeBanding, notes, frontType = null) {
  return {
    id,
    name,
    type,
    width: Math.max(2, Math.round(w)),
    height: Math.max(2, Math.round(h)),
    thickness: t,
    quantity: qty,
    x: Math.round(x),
    y: Math.round(y),
    z: Math.round(z),
    // ★ EJE DEL ESPESOR para el visor 3D. `width/height/thickness` son medidas de
    //   CORTE (2D); sin esto el visor dibuja un lateral como si fuera un frente.
    //   'x' = lateral/divisorio (espesor en X, ancho en Z, alto en Y)
    //   'y' = base/tampo (espesor en Y, ancho en X, fondo en Z)
    //   'z' = puerta/fondo/travesaño/zócalo (espesor en Z)
    orientation: orientationFor(name, type),
    grainDirection: grainDir || (w >= h ? 'horizontal' : 'vertical'),
    edgeBanding: edgeBanding || { front: true },
    notes: notes || '',
    frontType,
  }
}

function orientationFor(name, type) {
  if (type === 'lateral' || type === 'divider') return 'x'
  if (type === 'piso' || type === 'bancada') return 'y'
  // La L frontal tiene dos tramos: el vertical (50mm de alto) va justo detrás
  // del plano de las puertas y el horizontal (70mm de fondo) se acuesta bajo el tampo.
  if (type === 'tie_strip' && name === 'Travesaño Superior') return 'y'
  if (type === 'regrueso') return /^Regrueso Lateral/.test(name) ? 'x' : 'z'
  return 'z'
}

/**
 * Genera el despiece del mueble base con regrueso espejado.
 * @param {object} [params] configuración (width, height, depth, regrueso_side…)
 * @returns {{ pieces:Array, config:object, internalDimensions:object }}
 */
function generateBaseRegrueso(params = {}) {
  const specAdjustments = Array.isArray(params.specAdjustments) ? [...params.specAdjustments] : []
  const pushAdjustment = (code, field, message, extra = {}) =>
    specAdjustments.push({ code, severity: 'warning', field, message, ...extra })

  const W = Math.max(100, toMm(params.width, BASE_REGRUESO_DEFAULTS.width))
  const H = Math.max(200, toMm(params.height, BASE_REGRUESO_DEFAULTS.height))
  const D = Math.max(100, toMm(params.depth, BASE_REGRUESO_DEFAULTS.depth))

  // ── Espesores: la plantilla es 15mm y el fondo 6mm. El 30mm no existe en el
  //    catálogo de placas: se resuelve con dos capas de 15mm.
  const requestedThickness = toMm(params.thickness, BASE_REGRUESO_THICKNESS)
  const T = BASE_REGRUESO_THICKNESS
  if (requestedThickness !== T) {
    pushAdjustment('NLP_VALUE_CLAMPED', 'thickness',
      `La plantilla de base con regrueso se fabrica en ${T}mm (el regrueso de 30mm son 2 capas de ${T}mm). ` +
      `Se ajustó el espesor de ${requestedThickness}mm a ${T}mm.`,
      { requested: requestedThickness, applied: T })
  }

  const requestedBack = toMm(params.backThickness, BASE_REGRUESO_BACK)
  const BT = BASE_REGRUESO_BACK
  if (requestedBack !== BT) {
    pushAdjustment('NLP_VALUE_CLAMPED', 'backThickness',
      `La plantilla usa fondo de ${BT}mm (1535 × 750). Se ajustó de ${requestedBack}mm a ${BT}mm.`,
      { requested: requestedBack, applied: BT })
  }

  const requestedTampo = toMm(params.tampoThickness, BASE_REGRUESO_TAMPO)
  if (requestedTampo !== BASE_REGRUESO_TAMPO) {
    pushAdjustment('NLP_VALUE_CLAMPED', 'tampoThickness',
      `El tampo de la plantilla es de ${BASE_REGRUESO_TAMPO}mm (2 capas de ${T}mm). ` +
      `Se ajustó de ${requestedTampo}mm a ${BASE_REGRUESO_TAMPO}mm.`,
      { requested: requestedTampo, applied: BASE_REGRUESO_TAMPO })
  }

  const requestedSide = normalizeSide(params.regrueso_side ?? params.regruesoSide)
  const regruesoSide = requestedSide || 'DERECHO'
  if (!requestedSide && (params.regrueso_side !== undefined || params.regruesoSide !== undefined)) {
    pushAdjustment('ASSUMED_DEFAULT', 'regrueso_side',
      `Lado de regrueso "${params.regrueso_side ?? params.regruesoSide}" no válido. ` +
      `Se usó DERECHO. Admitidos: IZQUIERDO, DERECHO.`,
      { assumed: 'DERECHO' })
  }

  const BH = clamp(toMm(params.baseboardHeight, BASE_REGRUESO_DEFAULTS.baseboardHeight), 40, 150)
  if (BH !== toMm(params.baseboardHeight, BASE_REGRUESO_DEFAULTS.baseboardHeight)) {
    pushAdjustment('NLP_VALUE_CLAMPED', 'baseboardHeight',
      `Zócalo ajustado a ${BH}mm (rango de la plantilla: 40–150mm).`,
      { applied: BH })
  }

  const baseboardDepth = clamp(toMm(params.baseboardDepth, BASE_REGRUESO_DEFAULTS.baseboardDepth), 100, D - 20)
  const baseRegruesoHeight = clamp(toMm(params.baseRegruesoHeight, BASE_REGRUESO_DEFAULTS.baseRegruesoHeight), 10, 200)
  const frontRailHeight = clamp(toMm(params.frontRailHeight, BASE_REGRUESO_DEFAULTS.frontRailHeight), 20, 200)
  const topRailHeight = clamp(toMm(params.topRailHeight, BASE_REGRUESO_DEFAULTS.topRailHeight), 20, 200)
  const centerRailHeight = clamp(toMm(params.centerRailHeight, BASE_REGRUESO_DEFAULTS.centerRailHeight), 20, 200)

  const requestedDoors = toMm(params.numDoors, BASE_REGRUESO_DEFAULTS.numDoors)
  const numDoors = clamp(requestedDoors, 1, 4)
  if (numDoors !== requestedDoors) {
    pushAdjustment('NLP_VALUE_CLAMPED', 'numDoors',
      `La plantilla admite de 1 a 4 puertas. Se ajustó de ${requestedDoors} a ${numDoors}.`,
      { requested: requestedDoors, applied: numDoors })
  }

  const doorGapSide = clamp(toMm(params.doorGapSide, BASE_REGRUESO_DEFAULTS.doorGapSide), 0, 20)
  const doorGapBottom = clamp(toMm(params.doorGapBottom, BASE_REGRUESO_DEFAULTS.doorGapBottom), 0, 20)
  const doorGapTop = clamp(toMm(params.doorGapTop, BASE_REGRUESO_DEFAULTS.doorGapTop), 0, 100)

  // ── Geometría derivada (las medidas del taller salen exactas con los defaults).
  const innerW = W - 2 * T
  const interiorH = H - BH - T
  const doorH = interiorH - doorGapTop - doorGapBottom
  const doorW = Math.floor((innerW - (numDoors + 1) * doorGapSide) / numDoors)

  if (innerW <= 0 || interiorH <= 0 || doorH <= 0 || doorW <= 0) {
    const err = new Error(
      `BASE_REGRUESO_INVALID: con ${W}×${H}×${D}mm y ${numDoors} puertas no hay geometría válida ` +
      `(vano ${innerW}mm, alto interior ${interiorH}mm, puerta ${doorW}×${doorH}mm).`
    )
    err.code = 'STRUCTURAL_FAIL_BAD_INPUT'
    err.statusCode = 400
    throw err
  }
  if (doorW < 100) {
    pushAdjustment('NLP_VALUE_CLAMPED', 'numDoors',
      `La hoja de ${doorW}mm es muy angosta para cava 45°. Considere menos puertas o más ancho.`,
      { applied: numDoors })
  }

  // Medidas del despiece de taller. Las profundidades 510 y 504 reproducen el
  // despiece manual; no son arbitrarias: el lateral corto va sobre la base y el
  // central se retranquea para la L frontal.
  const sideDepth = D - BT                 // 530 − 6 = 524
  // ★ Ronda 2A · Ajuste D2 (decisión del taller 2026-12-28): el lateral corto se corta a la profundidad
  //   COMPLETA de taller: D − retiro frontal = 530 − 20 = 510. El fondo de 6mm (BR-013) se aloja en la
  //   ranura de ese lateral: el solape de BT mm es la JUNTA, no una colisión (declarada en
  //   pieceFrame.invariants.test.js · DECLARED_JOINTS). Antes: D − BT − T = 509 (FIX R1, no eliminaba el solape).
  const shortSideDepth = D - BASE_REGRUESO_FRONT_SETBACK   // 530−20 = 510
  const centerDepth = D - 26               // 504
  const backW = W - T                      // 1535
  const backH = H - 20                     // 750
  const railLen = innerW - T               // 1505
  const shortSideH = interiorH             // 705
  const centerH = interiorH - T            // 690
  const baseW = innerW                     // 1520
  const baseD = sideDepth                  // 524

  // El lado con regrueso es el lateral VISTO de altura completa (770 × 524), con
  // tamponado. El lado opuesto es el lateral corto (705 × 510), sin tamponado: al
  // juntar los dos módulos ese lateral corto queda en el centro y la puerta pasa
  // por delante. La diferencia de 20mm con el tampo (530) es la que produce la
  // ilusión de tampo continuo hasta los laterales vistos.
  const fullSideIsLeft = regruesoSide === 'IZQUIERDO'
  const fullSideName = fullSideIsLeft ? 'Lateral Izquierdo' : 'Lateral Derecho'
  const shortSideName = fullSideIsLeft ? 'Lateral Derecho' : 'Lateral Izquierdo'
  const regruesoName = fullSideIsLeft ? 'Regrueso Lateral Izquierdo' : 'Regrueso Lateral Derecho'

  const fullSideX = fullSideIsLeft ? T / 2 : W - T / 2
  const shortSideX = fullSideIsLeft ? W - T / 2 : T / 2
  // La segunda capa va encolada por dentro del lateral visto.
  const regruesoX = fullSideIsLeft ? 1.5 * T : W - 1.5 * T
  // La L frontal (1505) calza en el vano entre la cara interna del regrueso y la
  // cara interna del lateral corto, no en el centro geométrico del mueble.
  const railCenterX = fullSideIsLeft ? (W + T) / 2 : (W - T) / 2

  const pieces = []
  let seq = 1
  const add = (...args) => {
    const id = 'BR-' + String(seq++).padStart(3, '0')
    pieces.push(piece(id, ...args))
  }

  // ── 1. Lateral visto con regrueso, de altura completa (lleva tamponado) ─────
  add(fullSideName, 'lateral', sideDepth, H, T, 1,
    fullSideX, H / 2, sideDepth / 2, 'vertical', { front: true },
    'Lateral visto de 15mm — lleva tamponado. Altura completa 770mm; el regrueso ' +
    'de 15mm se encola por dentro.')

  // ── 2. Lateral corto del lado opuesto (arranca sobre la base, sin tamponado) ─
  add(shortSideName, 'lateral', shortSideDepth, shortSideH, T, 1,
    shortSideX, BH + T + shortSideH / 2, BASE_REGRUESO_FRONT_SETBACK + shortSideDepth / 2, 'vertical', {},
    'Lateral corto de 15mm, SIN tamponado. Arranca sobre la base (zócalo 50 + base 15) ' +
    `y va ${BASE_REGRUESO_FRONT_SETBACK}mm retrasado del frente: la puerta queda por delante. ` +
    `Llega hasta el fondo: el fondo de ${BT}mm se aloja en la ranura de este lateral (junta declarada).`)

  // ── 3. Segunda capa del regrueso lateral (30mm total), dentro del visto ─────
  add(regruesoName, 'regrueso', shortSideDepth, shortSideH, T, 1,
    regruesoX, BH + T + shortSideH / 2, BASE_REGRUESO_FRONT_SETBACK + shortSideDepth / 2, 'vertical', { front: true },
    'Segunda capa de 15mm encolada por dentro del lateral visto — regrueso lateral ' +
    'de 30mm sobre la base.')

  // ── 4. Base sobre el zócalo ─────────────────────────────────────────────────
  add('Base Inferior', 'piso', baseW, baseD, T, 1,
    W / 2, BH + T / 2, baseD / 2, 'horizontal', { front: true },
    'Base 1520 × 524 × 15. Apoyada sobre el zócalo de 50mm.')

  // ── 5. Regrueso de borde de la base (2 capas de 15mm = 30mm) ────────────────
  // ★ R3B·T1 — DATUM del taller: el falso regrueso arranca en y = BH − 15 = PLINTH_REVEAL (35),
  //   NO sobre la base (65). Es la medida que pidió el taller: rodapié visible de 3,5cm; la banda de
  //   40mm (y 35→75) cubre los 15mm superiores del zócalo frontal, el canto de la base (50→65) y 10mm
  //   por encima. El FIX R3/R4/R5 de 2026-10 la había subido a y=65 para silenciar tres solapes del
  //   trinquete (base, zócalo frontal, puertas) y con eso el rodapié visible pasaba de 35 a 65.
  //   Los solapes con base/zócalo frontal son la propia banda encolada sobre el canto: se declaran en
  //   pieceFrame.invariants.test.js (DECLARED_JOINTS). El de las puertas (68→75 = 7mm) es la DECISIÓN
  //   de taller R5 ya registrada en KNOWN_VIOLATIONS.
  const regruesoBaseY = BASE_REGRUESO_PLINTH_REVEAL + baseRegruesoHeight / 2
  add('Regrueso Base 1', 'regrueso', baseW, baseRegruesoHeight, T, 1,
    W / 2, regruesoBaseY, T / 2, 'horizontal', { front: true },
    `Efecto regrueso de borde al frente: ${baseRegruesoHeight}mm de alto, primera capa de 15mm. ` +
    `Arranca en y=${BASE_REGRUESO_PLINTH_REVEAL}mm: deja ${BASE_REGRUESO_PLINTH_REVEAL}mm de rodapié visible.`)
  add('Regrueso Base 2', 'regrueso', baseW, baseRegruesoHeight, T, 1,
    W / 2, regruesoBaseY, 1.5 * T, 'horizontal', { front: true },
    'Efecto regrueso de borde al frente: segunda capa de 15mm (30mm total), a ras de la primera.')

  // ── 6. Zócalo: bloque de 460mm de profundidad + frente de MDF ───────────────
  add('Zócalo Frontal', 'baseboard', baseW, BH, T, 1,
    W / 2, BH / 2, T / 2, 'horizontal', { front: true },
    `Frente de MDF 1520 × 50. Zócalo retranqueado ${baseboardDepth}mm.`)
  add('Zócalo Trasero', 'baseboard', baseW, BH, T, 1,
    W / 2, BH / 2, baseboardDepth - T / 2, 'horizontal', {},
    `Cierre trasero del zócalo a ${baseboardDepth}mm del frente.`)

  // ── 7. Lateral central con muesca para la L y el travesaño trasero ──────────
  add('Lateral Central', 'divider', centerDepth, centerH, T, 1,
    W / 2, BH + T + centerH / 2, BASE_REGRUESO_FRONT_SETBACK + centerDepth / 2, 'vertical', { front: true },
    'Muesca frontal para la L de 50/70mm y muesca trasera para el travesaño superior. ' +
    `Retrocedido ${BASE_REGRUESO_FRONT_SETBACK}mm: las puertas corren por delante y la L calza en la muesca.`)

  // ── 8. L frontal: 1505 × 50 + 1505 × 70 (parafusar el tampo) ───────────────
  // ★ FIX R6: Travesaño Frontal (tramo vertical) y Travesaño Superior (tramo horizontal)
  //   compartían la esquina de 15×15mm (rango Z idéntico, Y solapado en [H-T, H]).
  //   Solución: bajar el tramo vertical T mm → queda en [H-T-frontRailHeight, H-T],
  //   dejando la franja [H-T, H] exclusivamente para el tramo horizontal.
  add('Travesaño Frontal', 'tie_strip', railLen, frontRailHeight, T, 1,
    railCenterX, H - T - frontRailHeight / 2, BASE_REGRUESO_FRONT_SETBACK + T / 2, 'horizontal', { front: true },
    `L frontal — tramo vertical de ${frontRailHeight}mm, ${BASE_REGRUESO_FRONT_SETBACK}mm hacia dentro, ` +
    'detrás del plano de puertas. ★ FIX R6: baja T mm para ceder la esquina al tramo horizontal.')
  add('Travesaño Superior', 'tie_strip', railLen, topRailHeight, T, 1,
    railCenterX, H - T / 2, BASE_REGRUESO_FRONT_SETBACK + topRailHeight / 2, 'horizontal', { front: true },
    `L frontal — tramo horizontal de ${topRailHeight}mm de fondo, a ras del frente de la L y bajo el tampo.`)

  // ── 9. Travesaño trasero superior, sólo sobre el lateral central ────────────
  add('Travesaño Trasero', 'tie_strip', centerDepth, centerRailHeight, T, 1,
    W / 2, H - centerRailHeight / 2, D - BT - T / 2, 'horizontal', {},
    'Travesaño trasero superior sobre el lateral central.')

  // ── 10. Fondo de 6mm ───────────────────────────────────────────────────────
  add('Fondo', 'fondo', backW, backH, BT, 1,
    W / 2, H / 2, D - BT / 2, 'horizontal', {},
    `Fondo 1535 × 750 × ${BT}mm, centrado en el cuerpo.`)

  // ── 11. Cuatro puertas cava 45° (3mm lados, 3mm abajo, 30mm arriba) ────────
  const totalDoorsW = numDoors * doorW + (numDoors + 1) * doorGapSide
  const startX = T + (innerW - totalDoorsW) / 2 + doorGapSide + doorW / 2
  for (let i = 0; i < numDoors; i++) {
    add(`Puerta ${i + 1}`, 'standard_door', doorW, doorH, T, 1,
      startX + i * (doorW + doorGapSide),
      BH + T + doorGapBottom + doorH / 2,
      T / 2, 'vertical', { all: true },
      `Cava 45°: ${doorGapSide}mm a los lados, ${doorGapBottom}mm abajo, ${doorGapTop}mm arriba para puxar.`,
      'standard_door')
  }

  // ── 12. Tampo de 30mm: 2 capas de 15mm ─────────────────────────────────────
  add('Tampo 1', 'bancada', W, D, T, 1,
    W / 2, H + T / 2, D / 2, 'horizontal', { all: true },
    'Tampo de 30mm — primera capa de 15mm (1550 × 530).')
  add('Tampo 2', 'bancada', W, D, T, 1,
    W / 2, H + T + T / 2, D / 2, 'horizontal', { all: true },
    'Tampo de 30mm — segunda capa de 15mm (1550 × 530).')

  const config = {
    ...params,
    moduleType: 'base_regrueso',
    width: W,
    height: H,
    depth: D,
    thickness: T,
    backThickness: BT,
    // La plantilla es MDF 15mm; si el cliente eligió otro material, se respeta.
    materialId: params.materialId || 'mdf_15',
    baseboard: true,
    baseboardHeight: BH,
    baseboardDepth,
    baseType: 'recessed',
    legHeight: 0,
    numShelves: 0,
    numDrawers: 0,
    numDividers: 1,
    hasDoors: true,
    numDoors,
    doorType: 'hinged',
    puxadorCava45: true,
    hasCountertop: false,
    hasPedestal: false,
    // La plantilla no usa extras de la carcasa genérica (LED, cabideiro, espejo,
    // encimera ni tamponado genérico): se neutralizan para que el BOM no invente
    // herrajes que el despiece no lleva.
    hasHangingRod: false,
    hasLed: false,
    tamponado: 'none',
    doorFinish: null,
    countertopMaterial: null,
    tampoThickness: BASE_REGRUESO_TAMPO,
    regruesoThickness: BASE_REGRUESO_EDGE,
    regrueso_side: regruesoSide,
    regruesoSide,
    doorGapSide,
    doorGapBottom,
    doorGapTop,
    baseRegruesoHeight,
    frontRailHeight,
    topRailHeight,
    centerRailHeight,
    // BOM: fijación de carcasa y puertas batientes; sin tiradores (puxar manual).
    fijacion: params.fijacion || 'minifix',
    handleType: params.handleType || 'standard',
    specAdjustments,
  }

  // ★ Etapa 0.C — la plantilla se modeló con el FRENTE en z = 0. Piece Frame v1 fija
  //   +Z = frente (z = D cara exterior), igual que el resto del motor y el visor.
  //   Espejo puro en Z: medidas de corte, x/y y relaciones entre piezas intactas.
  return {
    pieces: pieces.map(p => ({ ...p, z: D - p.z })),
    config,
    internalDimensions: {
      width: innerW,
      height: interiorH,
      depth: sideDepth,
      doorWidth: doorW,
      doorHeight: doorH,
    },
  }
}

module.exports = {
  generateBaseRegrueso,
  BASE_REGRUESO_DEFAULTS,
  BASE_REGRUESO_THICKNESS,
  BASE_REGRUESO_BACK,
  BASE_REGRUESO_TAMPO,
  REGRUESO_SIDES,
  normalizeSide,
}
