/**
 * Orbin AI — NLP → Parametric Param Contract  (ADITIVO, 2026-07-20)
 * ─────────────────────────────────────────────────────────────────────────────
 * SSOT del "handshake" entre el LLM y closetEngine.js.
 *
 * Problema que resuelve:
 *   El LLM devolvía llaves libres (hasHangingArea, hasLED, W/H/D, "2.4m", strings
 *   en campos numéricos). El motor sólo lee un set FIJO de llaves → los extras se
 *   ignoraban en silencio y los faltantes caían a DEFAULTS sin avisar al cliente.
 *
 * Este módulo NO reescribe el orquestador: es una capa de saneamiento que se
 * aplica DESPUÉS del LLM y ANTES del motor.
 *   1. ENGINE_PARAM_KEYS  → whitelist exacta (derivada de closetEngine.js).
 *   2. KEY_ALIASES        → mapea lo que el LLM tiende a inventar a la llave real.
 *   3. coerceEngineParams → coacciona tipos, aplica defaults comerciales de
 *      marcenaria y REGISTRA cada supuesto en specAdjustments (nunca en silencio).
 *   4. PARAM_CONTRACT_PROMPT → el mismo contrato en texto, inyectado al system prompt.
 */

// ★ AUDIT-FIX 2026-12-21: set cerrado de espesores desde la SSOT (sin dependencias → sin ciclos).
const { MATERIAL, AEREO } = require('../engine/constants')
// ★ 2026-12-27 (Tarea 3): la plantilla del aviso de espesor vive en el reconciliador (única fuente).
const { thicknessAdjustmentPhrase } = require('./replyReconciler')

// ─── 1. Whitelist: llaves REALMENTE leídas por closetEngine.js ────────────────
const ENGINE_PARAM_KEYS = [
  'moduleType', 'width', 'height', 'depth', 'thickness', 'backThickness',
  'numShelves', 'numDrawers', 'numDividers', 'numDoors',
  'hasDoors', 'doorType', 'doorStyle', 'doorFinish',
  'drawerHeight', 'drawerLayout', 'drawerColumns',
  'baseboard', 'baseboardHeight', 'baseType', 'legHeight',
  'hasCountertop', 'countertopMaterial', 'topStyle', 'backStyle', 'backMount', 'alturaTraviesaCava', 'slidingDoorSheets', 'puxadorCava45',
  'hasHangingRod', 'hasLed', 'nicheHeight', 'tamponado', 'tamponadoThickness', 'frontMolding', 'panelVista', 'fijacion', 'grooveDepth',  'pedestalWidth', 'hasPedestal', 'puxadorCava45', 'pedestalSide', 'drawerPrivacyPanel', 'drawerRailHeight',
  'handleType', 'edgeBandingType', 'materialBody', 'materialFront',
  'mountHeight', 'type',
  // ★ ADITIVO 2026-10-12 — carpintería avanzada. Estas llaves YA las leía closetEngine
  //   (o las lee desde hoy) pero NO estaban acá, así que el contrato las descartaba en
  //   silencio ("llaves fuera de contrato") y el LLM nunca podía pedir una cava.
  'drawerFrontStyle', 'puxadorCavaAereo', 'tamponadoInferior', 'cavaOverhang',
  'ovenPanel', 'ovenNicheHeight', 'topTieRails', 'tieRailHeight', 'slidingSheetOverlap',
  // ★ ADITIVO V4.7 (Joinery & Uniones avanzadas)
  'joineryType', 'dovetailCount', 'tenonProportion',
  // ★ ADITIVO V4.7 (Stacking Matrix: direct vs suspended)
  'stackingMode', 'gapAboveBase',
  // ★ ADITIVO 2026-10-13 — Sistema maestro de gavetas (Padrão Brasil)
  'drawerDistributionMode', 'drawerFrontHeights', 'drawerStackAlignment', 'drawerBottomStyle',
  'drawerColumnIndex', 'divideDrawers', 'cavaCncWidth', 'cavaCncDepth',
  // ★ ADITIVO F2 2026-10-29 — panel plano suelto (moduleType:'panel').
  'panelEdgeSides',
  // ★ ADITIVO 2026-10-29 — mueble base con regrueso espejado (plantilla de taller).
  //   Sin estas llaves, la ruta IA descartaba el lado del regrueso y las holguras
  //   de puerta en silencio (el mismo bug que F2 corrigió para el panel).
  'regrueso_side', 'tampoThickness', 'regruesoThickness',
  'doorGapSide', 'doorGapBottom', 'doorGapTop',
  'platePreset', 'plateWidth', 'plateHeight', 'sawKerf', 'baseboardInset',   // ★ Ronda 2A · T7 (B1/B2/B3)
  'doorGap',   // ★ Ronda 2A · T3: holgura por hoja de puerta (mm), default 3
  'baseRegruesoHeight', 'frontRailHeight', 'topRailHeight', 'centerRailHeight',
  'baseboardDepth',
]

// ─── 2. Alias → llave canónica del motor ─────────────────────────────────────
const KEY_ALIASES = {
  // dimensiones abreviadas
  W: 'width', w: 'width', largura: 'width', ancho: 'width',
  H: 'height', h: 'height', altura: 'height', alto: 'height',
  D: 'depth', d: 'depth', profundidade: 'depth', fondo: 'depth', profundidad: 'depth',
  // divergencias históricas prompt ↔ motor
  hasHangingArea: 'hasHangingRod',
  hangingRod: 'hasHangingRod',
  hasLED: 'hasLed',
  led: 'hasLed',
  hasMirror: '__mirror__',        // se traduce a doorFinish:'mirror' abajo
  topShelf: '__topShelf__',       // el motor lo deriva; se conserva sólo como señal
  shelves: 'numShelves',
  drawers: 'numDrawers',
  doors: 'numDoors',
  dividers: 'numDividers',
  material: 'materialFront',
  // ★ ADITIVO 2026-10-12 — nombres con los que el briefing/LLM suele referirse a lo mismo
  hasCava45: 'puxadorCava45',
  cava45: 'puxadorCava45',
  doorOverlapBottom: 'puxadorCavaAereo',
  ovenFalseDoor: 'ovenPanel',
  falseDoor: 'ovenPanel',
  // ★ ADITIVO 2026-10-12 (módulo de horno) — sinónimos de "puerta falsa" y "zócalo" que emite el LLM
  hasFalseDoor: 'ovenPanel',
  blindFront: 'ovenPanel',
  frenteCiego: 'ovenPanel',
  puertaFalsa: 'ovenPanel',
  plinthHeight: 'baseboardHeight',
  zocaloHeight: 'baseboardHeight',
  // ★ ADITIVO 2026-10-13 — Sistema maestro de gavetas
  gavetasCava: 'drawerFrontStyle',
  drawerStyle: 'drawerFrontStyle',
  estiloFrente: 'drawerFrontStyle',
  distribucionGavetas: 'drawerDistributionMode',
  alturasGavetas: 'drawerFrontHeights',
  alineacionGavetas: 'drawerStackAlignment',
  fondoGaveta: 'drawerBottomStyle',
  // ★ ADITIVO F2 2026-10-29 — canto del panel plano suelto.
  edgeSides: 'panelEdgeSides',
  ladosCanto: 'panelEdgeSides',
  cantos: 'panelEdgeSides',
  // ★ ADITIVO 2026-10-29 — alias del regrueso espejado. El LLM suele emitir
  //   camelCase; sin estos alias el contrato los descartaba y el lado/tampo se
  //   perdían antes de llegar al motor.
  regruesoSide: 'regrueso_side',
  ladoRegrueso: 'regrueso_side',
  ladoDelRegrueso: 'regrueso_side',
  regruesoTampoThickness: 'tampoThickness',
  tampoRegrueso: 'tampoThickness',
}

// ★ ADITIVO 2026-10-12 — tipologías de horno que el LLM emite como moduleType/type/subType.
//   No existen en el enum del motor: antes caían a 'standard' (clóset) y el horno se perdía.
const OVEN_TYPES = ['oven', 'oven_cavity', 'oven_module', 'horno', 'forno', 'modulo_horno', 'nicho_horno']

// ─── Enums cerrados ──────────────────────────────────────────────────────────
const ENUMS = {
  moduleType: ['standard', 'base', 'aereo', 'desk', 'panel', 'base_regrueso'],
  doorType: ['hinged', 'sliding', 'none'],
  drawerLayout: ['vertical', 'horizontal', 'left', 'right'],
  drawerFrontStyle: ['flat', 'cava_cnc', 'cava45', 'internal'],
  handleType: ['standard', 'gola', 'push'],
  edgeBandingType: ['thin', 'thick'],
  baseType: ['recessed', 'legs', 'none'],
  backMount: ['auto', 'sobrepuesto', 'ranurado', 'tamponamiento'],   // ★ Ronda 2B · T4 (D4)
  stackingMode: ['direct', 'suspended'],
  // ★ ADITIVO 2026-10-13 — Sistema maestro de gavetas
  drawerDistributionMode: ['equal', 'custom', 'kitchen_standard', 'closet_bottom'],
  drawerStackAlignment: ['auto', 'top', 'bottom'],
  drawerBottomStyle: ['grooved_6mm', 'screwed_15mm'],
}

// ─── Defaults comerciales de marcenaria (usados SOLO ante ausencia) ──────────
// Fuente: rules/parametric_constraints.md + práctica comercial BR/LatAm.
const COMMERCIAL_DEFAULTS = {
  standard: { width: 2000, height: 2200, depth: 580 },
  base:     { width: 1200, height: 900,  depth: 580 },
  aereo:    { width: 1200, height: 700,  depth: 350 },
  desk:     { width: 1400, height: 750,  depth: 600 },
  // ★ ADITIVO F2: panel plano. `depth` = espesor (se sobrescribe con thickness real).
  panel:    { width: 600,  height: 400,  depth: 18 },
  // ★ ADITIVO 2026-10-29 — plantilla de taller: 1550 × 770 × 530 (cuerpo) + tampo 30.
  base_regrueso: { width: 1550, height: 770, depth: 530 },
}

const RANGES = {
  width:  [100, 6000],
  height: [200, 3500],
  depth:  [100, 1000],
  // ★ AUDIT-FIX 2026-12-21: el rango solo acota el parseo; el valor final se ajusta al
  //   SET CERRADO MATERIAL.THICKNESS_ALLOWED en 2.d-bis (con aviso, nunca en silencio).
  // ★ 2026-12-27: derivado del set de la SSOT (antes: literal [15, 25]) — una sola definición.
  thickness: [Math.min(...MATERIAL.THICKNESS_ALLOWED), Math.max(...MATERIAL.THICKNESS_ALLOWED)],
  backThickness: [3, 18],
  numShelves: [0, 20],
  numDrawers: [0, 12],
  numDividers: [0, 8],
  numDoors: [0, 8],
  drawerHeight: [80, 400],
  baseboardHeight: [0, 300],
  nicheHeight: [0, 1500],
  drawerRailHeight: [50, 300],
  // ★ ADITIVO 2026-07-26: mountHeight estaba en ENGINE_PARAM_KEYS (pasaba el whitelist)
  //   pero NO acá → era el ÚNICO numérico del contrato sin clamp ni warning. Combinado
  //   con su ausencia en DIMENSION_KEYS, "colgalo a 1.5" llegaba al motor como 1.5 mm
  //   (aéreo a ras de piso) sin emitir un solo NLP_VALUE_CLAMPED. Fallo silencioso.
  //   Piso 0 (no AEREO.MIN_MOUNT_HEIGHT=400) a propósito: 0 es el valor semántico de
  //   "apoyado en el piso" y es lo que devuelve el motor para base/desk/standard.
  //   Este contrato valida FORMA; el SENTIDO (un aéreo colgado a 300mm es absurdo) lo
  //   valida structural_validator. Mezclar ambos hace ilegibles los mensajes de error.
  mountHeight: [0, 2400],
  slidingDoorSheets: [1, 4],
  alturaTraviesaCava: [0, 200],
  // ★ ADITIVO 2026-10-12. NO están en DIMENSION_KEYS a propósito: son mm chicos y
  //   toNumberMM leería "15" como 15 metros (inferencia "2.4" → 2400) → 15000 → clamp 100.
  cavaOverhang: [0, 100],
  ovenNicheHeight: [300, 1200],
  tieRailHeight: [30, 200],
  slidingSheetOverlap: [0, 300],
  dovetailCount: [1, 20],
  gapAboveBase: [0, 1200],
}

const BOOL_KEYS = ['hasDoors', 'hasCountertop', 'hasHangingRod', 'hasLed', 'baseboard', 'drawerPrivacyPanel', 'hasPedestal', 'puxadorCava45',
                   'puxadorCavaAereo', 'tamponadoInferior', 'ovenPanel', 'topTieRails']
const NUM_KEYS = Object.keys(RANGES)

// Sólo estas llaves son MEDIDAS: admiten unidad y la inferencia "2.4" → 2400mm.
// Los contadores (numDrawers, numDoors…) NUNCA se escalan: "4" es 4, no 4000.
// ★ 2026-07-26: mountHeight ES una medida (altura de instalación piso → borde inferior),
//   no un contador → habilita "1.5" → 1500 mm. Sin esto el LLM que responde "1.5" para
//   "colgalo a metro y medio" producía un aéreo a 1.5 mm del piso.
const DIMENSION_KEYS = ['width', 'height', 'depth', 'thickness', 'backThickness',
                        'drawerHeight', 'baseboardHeight', 'nicheHeight', 'drawerRailHeight',
                        'mountHeight']

function toNumberMM(v, isDimension = false) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v !== 'string') return null
  const s = v.trim().toLowerCase().replace(',', '.')
  const m = s.match(/^(-?\d+(?:\.\d+)?)\s*(mm|cm|m)?$/)
  if (!m) return null
  const n = parseFloat(m[1])
  if (!Number.isFinite(n)) return null
  if (!isDimension) return Math.round(n)                       // contador puro
  if (m[2] === 'm') return Math.round(n * 1000)
  if (m[2] === 'cm') return Math.round(n * 10)
  if (!m[2] && n > 0 && n < 100) return Math.round(n * 1000)   // "2.4" → 2400mm
  return Math.round(n)
}

// ★ 2026-12-27 (Tarea 3): el espesor es una medida CHICA en mm. Un string sin unidad ("18", "12") es
//   mm, nunca metros: con la inferencia "2.4" → 2400 de toNumberMM, "18" valía 18000 → se clampaba a 25
//   (un espesor válido terminaba en otro) y "12" también → 25 en vez de 15. Con unidad explícita
//   ("18mm", "1.8cm") se respeta.
function parseThicknessMM(v) {
  if (typeof v === 'string' && /^-?\d+(?:[.,]\d+)?\s*(mm|cm|m)$/i.test(v.trim())) return toNumberMM(v, true)
  return toNumberMM(v, false)
}

/**
 * Valida un espesor contra el SET CERRADO de la SSOT (MATERIAL.THICKNESS_ALLOWED).
 * @returns {null | { applied: number, adjustment: object }} null si ya es fabricable.
 *   El ajuste usa el código NLP_VALUE_CLAMPED (mismo de siempre) + `reason` y `params`
 *   para que el chat lo muestre en el idioma de la interfaz.
 */
function checkThickness(requested) {
  const allowed = [...MATERIAL.THICKNESS_ALLOWED].sort((a, b) => a - b)
  if (allowed.includes(requested)) return null
  const min = allowed[0], max = allowed[allowed.length - 1]
  let applied = allowed[0]
  for (const t of allowed) if (Math.abs(t - requested) < Math.abs(applied - requested)) applied = t
  const adjustment = {
    code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: 'thickness',
    reason: (requested < min || requested > max) ? 'THICKNESS_OUT_OF_RANGE' : 'THICKNESS_NOT_COMMERCIAL',
    params: { requested, applied, min, max, allowed },
  }
  adjustment.message = thicknessAdjustmentPhrase(adjustment, 'ES')
  return { applied, adjustment }
}

/**
 * Aplica el set cerrado a `params.thickness` registrando el ajuste. Se usa también en la ruta de
 * respaldo (parser regex) del orquestador, que no pasa por coerceEngineParams.
 */
function enforceThicknessSet(params, specAdjustments) {
  if (!params || typeof params !== 'object' || typeof params.thickness !== 'number') return params
  const chk = checkThickness(params.thickness)
  if (chk) { specAdjustments.push(chk.adjustment); params.thickness = chk.applied }
  return params
}

function toBool(v) {
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v !== 0
  if (typeof v === 'string') return /^(true|si|sí|sim|yes|1)$/i.test(v.trim())
  return null
}

/**
 * Sanea la salida cruda del LLM → params estrictos para closetEngine.generateProject.
 * @param {object} raw            objeto de params emitido por el modelo
 * @param {object} [opts]
 * @param {Array}  [opts.specAdjustments]  array preexistente al que anexar supuestos
 * @returns {{ params: object, specAdjustments: Array, dropped: string[] }}
 */
function coerceEngineParams(raw, opts = {}) {
  const specAdjustments = Array.isArray(opts.specAdjustments) ? [...opts.specAdjustments] : []
  const dropped = []
  const out = {}
  const src = (raw && typeof raw === 'object') ? (raw.params && typeof raw.params === 'object' ? raw.params : raw) : {}

  // 2.a — normalizar llaves vía alias
  const norm = {}
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined || v === null || v === '') continue
    const key = KEY_ALIASES[k] || k
    if (key === '__mirror__') { if (toBool(v)) norm.doorFinish = 'mirror'; continue }
    if (key === '__topShelf__') continue                       // derivado por el motor
    if (!ENGINE_PARAM_KEYS.includes(key)) { dropped.push(k); continue }
    norm[key] = v
  }

  // 2.b — moduleType primero (define los defaults comerciales del resto)
  let moduleType = typeof norm.moduleType === 'string' ? norm.moduleType.toLowerCase().trim() : null
  const typeMap = { kitchen_low: 'base', kitchen_high: 'aereo', kitchen_island: 'base', closet: 'standard' }
  // ★ ADITIVO 2026-10-12: horno declarado como tipología → base + ovenPanel (no clóset).
  const _lc = (v) => (typeof v === 'string' ? v.toLowerCase().trim() : '')
  const ovenDeclared = [norm.moduleType, norm.type, src.subType, src.subtype, src.moduleSubType].some(v => OVEN_TYPES.includes(_lc(v)))
  if (OVEN_TYPES.includes(moduleType)) moduleType = 'base'
  if (!moduleType && OVEN_TYPES.includes(_lc(norm.type))) moduleType = 'base'
  if (!moduleType && typeof norm.type === 'string') moduleType = typeMap[norm.type.toLowerCase()] || null
  if (!ENUMS.moduleType.includes(moduleType)) moduleType = 'standard'
  out.moduleType = moduleType
  const cd = COMMERCIAL_DEFAULTS[moduleType] || COMMERCIAL_DEFAULTS.standard

  // 2.c — numéricos
  for (const k of NUM_KEYS) {
    if (norm[k] === undefined) continue
    let n = k === 'thickness' ? parseThicknessMM(norm[k]) : toNumberMM(norm[k], DIMENSION_KEYS.includes(k))
    // ★ 2026-07-26 — mountHeight en METROS crudos. toNumberMM sólo aplica la inferencia
    //   "1.5" → 1500 a STRINGS sin unidad; un número JS crudo pasa tal cual (y está bien
    //   así: `thickness: 18` no puede volverse 18000). Para el resto de medidas el clamp
    //   inferior atrapa la basura (width 1.5 → 100 con warning), pero mountHeight admite
    //   0 legítimo, así que 1.5 pasaría silencioso → aéreo a 1.5 mm del piso.
    //   Dominio DISJUNTO: ninguna altura de instalación real cae entre 0 y 10 mm, así que
    //   interpretar ese tramo como metros es seguro y no colisiona con el 0 = "apoyado".
    // ★ ADITIVO 2026-10-12 — zócalo en CENTÍMETROS crudos ("rodapié de 12cm" → 12). Ningún zócalo
    //   real mide 3–29 mm, así que ese tramo se lee como cm (12 → 120mm). Dominio disjunto.
    if (k === 'baseboardHeight' && n !== null && n >= 3 && n < 30) {
      specAdjustments.push({
        code: 'NLP_UNIT_INFERRED', severity: 'warning', field: k,
        message: `"baseboardHeight" recibido como ${n}. Se interpretó como ${Math.round(n * 10)}mm (${n}cm).`,
      })
      n = Math.round(n * 10)
    }
    if (k === 'mountHeight' && n !== null && n > 0 && n < 10) {
      const asMM = Math.round(n * 1000)
      specAdjustments.push({
        code: 'NLP_UNIT_INFERRED', severity: 'warning', field: k,
        message: `"mountHeight" recibido como ${n} (metros). Se interpretó como ${asMM}mm.`,
      })
      n = asMM
    }
    if (n === null) {
      specAdjustments.push({
        code: 'NLP_VALUE_UNPARSEABLE', severity: 'warning', field: k,
        message: `No se pudo interpretar "${norm[k]}" para "${k}". Se ignoró el valor.`,
      })
      continue
    }
    // ★ 2026-12-27: el espesor NO se acota acá — se valida UNA vez contra el set cerrado en 2.d-bis
    //   (un solo ajuste, con el valor pedido original y el aviso en lenguaje claro).
    if (k === 'thickness') { out[k] = n; continue }
    const [lo, hi] = RANGES[k]
    const clamped = Math.max(lo, Math.min(hi, n))
    if (clamped !== n) {
      specAdjustments.push({
        code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: k,
        message: `"${k}" solicitado en ${n}mm está fuera del rango fabricable (${lo}–${hi}mm). Se ajustó a ${clamped}mm.`,
      })
    }
    out[k] = clamped
  }

  // 2.d — REGLA DURA: NO alucinar dimensiones. Ausencia → default comercial + log.
  for (const dim of ['width', 'height', 'depth']) {
    // ★ ADITIVO F2: en un panel plano la profundidad no se pide ni se asume:
    //   se deriva del espesor (2.i). Evita un ASSUMED_DEFAULT sin sentido.
    if (out.moduleType === 'panel' && dim === 'depth') continue
    if (out[dim] === undefined) {
      out[dim] = cd[dim]
      specAdjustments.push({
        code: 'ASSUMED_DEFAULT', severity: 'info', field: dim,
        message: `No especificaste ${({ width: 'el ancho', height: 'la altura', depth: 'la profundidad' })[dim]}. ` +
                 `Se aplicó el estándar comercial de marcenaria: ${cd[dim]}mm. Podés cambiarlo cuando quieras.`,
        assumed: cd[dim],
      })
    }
  }
  if (out.thickness === undefined) out.thickness = 18
  // ★ AUDIT-FIX 2026-12-21: un aéreo se cuelga — su altura de instalación explícita va en
  //   [AEREO.MIN_MOUNT_HEIGHT, AEREO.MAX_MOUNT_HEIGHT]. El piso 0 de RANGES solo vale para
  //   módulos apoyados. null/undefined se respeta (el motor resuelve el default 1450).
  if (out.moduleType === 'aereo' && typeof out.mountHeight === 'number') {
    const mhClamped = Math.min(AEREO.MAX_MOUNT_HEIGHT, Math.max(AEREO.MIN_MOUNT_HEIGHT, out.mountHeight))
    if (mhClamped !== out.mountHeight) {
      specAdjustments.push({
        code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: 'mountHeight',
        message: `"mountHeight" de un aéreo solicitado en ${out.mountHeight}mm está fuera del rango ` +
                 `(${AEREO.MIN_MOUNT_HEIGHT}–${AEREO.MAX_MOUNT_HEIGHT}mm). Se ajustó a ${mhClamped}mm.`,
      })
      out.mountHeight = mhClamped
    }
  }
  // 2.d-bis — ★ AUDIT-FIX 2026-12-21: espesor de carcasa = SET CERRADO {15, 18, 25}.
  //   Un 20 entre 15 y 25 pasaba el rango numérico y el motor lo rechazaba más tarde
  //   con un error crudo. Se ajusta al comercial más cercano y queda registrado.
  //   ★ 2026-12-27 (Tarea 3): fuente única checkThickness() → 12 → 15, 30 → 25 (fuera de rango) y
  //   20 → 18 (no comercial) producen UN ajuste con {requested, applied, min, max, allowed}.
  enforceThicknessSet(out, specAdjustments)
  if (out.backThickness === undefined) out.backThickness = 6

  // 2.e — booleanos
  for (const k of BOOL_KEYS) {
    if (norm[k] === undefined) continue
    const b = toBool(norm[k])
    if (b !== null) out[k] = b
  }

  // ★ ADITIVO 2026-10-12: tipología de horno sin flag explícito → ovenPanel (un ovenPanel explícito manda).
  if (ovenDeclared && out.ovenPanel === undefined) out.ovenPanel = true

  // 2.f — enums
  for (const [k, allowed] of Object.entries(ENUMS)) {
    if (k === 'moduleType' || norm[k] === undefined) continue
    const v = String(norm[k]).toLowerCase().trim()
    if (allowed.includes(v)) out[k] = v
    else {
      dropped.push(k)
      specAdjustments.push({
        code: 'NLP_ENUM_INVALID', severity: 'warning', field: k,
        message: `Valor "${norm[k]}" no válido para "${k}". Valores admitidos: ${allowed.join(', ')}. Se usó el default del motor.`,
      })
    }
  }

  // 2.g — strings libres que el motor sí lee
  for (const k of ['doorStyle', 'doorFinish', 'topStyle', 'backStyle', 'alturaTraviesaCava', 'slidingDoorSheets', 'puxadorCava45', 'tamponado',
                   'materialBody', 'materialFront', 'countertopMaterial', 'joineryType', 'platePreset']) {
    if (typeof norm[k] === 'string' && norm[k].trim()) out[k] = norm[k].trim()
  }
  if (norm.tenonProportion !== undefined) {
    const tp = parseFloat(norm.tenonProportion)
    if (Number.isFinite(tp) && tp > 0 && tp < 1) out.tenonProportion = tp
  }
  if (norm.drawerColumns !== undefined) {
    const c = Math.floor(Number(norm.drawerColumns))
    if (c >= 2 && c <= 4) out.drawerColumns = c
  }

  // ─── 2.g-bis — LLAVES DE PASO QUE EL MOTOR SÍ LEE (FIX 2026-10-29) ─────────
  // ★ BUG CORREGIDO: estas llaves estaban en ENGINE_PARAM_KEYS (pasaban el
  //   whitelist y por lo tanto NO entraban en `dropped`), pero ningún tramo
  //   anterior las copiaba de `norm` a `out`. Resultado: se perdían en silencio
  //   —exactamente el fallo que este contrato existe para impedir— y la ruta de
  //   la IA producía un mueble distinto al de la ruta del navegador, que no pasa
  //   por acá (normalizeDesignParams hace spread de `raw`).
  //
  //   NO se agregan a RANGES/DIMENSION_KEYS a propósito: son milímetros CHICOS
  //   (grooveDepth 6, cavaCncDepth 35). La inferencia "2.4" → 2400mm de
  //   toNumberMM los convertiría en 8000 / 35000. Por eso se coaccionan con
  //   `isDimension=false` salvo cuando la unidad está EXPLÍCITA ("15cm").
  //
  //   Tipo y rangos leídos de closetEngine.js y client/src/components/InputPanel.jsx.

  // Convertidor para medidas chicas: respeta unidad explícita, pero NUNCA aplica
  // la inferencia metro de los strings sin unidad ("8" es 8mm, no 8000).
  const toSmallMM = (v) => {
    if (typeof v === 'string' && /^-?\d+(?:[.,]\d+)?\s*(mm|cm|m)$/i.test(v.trim())) {
      return toNumberMM(v, true)
    }
    return toNumberMM(v, false)
  }
  const pushAdjustment = (code, field, message) =>
    specAdjustments.push({ code, severity: 'warning', field, message })

  // (a) Numéricos con rango fabricable acotado. Clamp + aviso, igual que 2.c.
  const PASS_THROUGH_RANGES = {
    cavaCncWidth:       [40, 400],   // rebajo CNC del frente (UI 80–250, default 140)
    cavaCncDepth:       [5, 100],    // profundidad del rebajo (UI 20–50, default 35)
    legHeight:          [50, 300],   // patas regulables (UI 50–300, default 100)
    grooveDepth:        [3, 20],     // ranura del fondo (default 6 = HARDWARE.BACK_GROOVE_DEPTH)
    pedestalWidth:      [200, 1200], // gavetero de escritorio (default 400; motor acota a W)
    tamponadoThickness: [3, 30],     // espesor del tapatornillos (default T)
    // ★ ADITIVO 2026-10-29 — plantilla base_regrueso. Son mm CHICOS: no deben
    //   pasar por la inferencia "2.4" → 2400 de toNumberMM.
    tampoThickness:     [15, 60],    // tampo 30 = 2 capas de 15
    regruesoThickness:  [15, 60],    // regrueso 30 = 2 capas de 15
    plateWidth:         [300, 4000],
    plateHeight:        [300, 4000],
    sawKerf:            [0, 10],
    baseboardInset:     [0, 300],
    doorGap:            [0, 10],     // holgura por hoja de puerta (default 3mm)
    doorGapSide:        [0, 20],     // 3mm por lado
    doorGapBottom:      [0, 20],     // 3mm abajo
    doorGapTop:         [0, 100],    // 30mm arriba (puxar)
    baseRegruesoHeight: [10, 200],   // 40mm de borde
    frontRailHeight:    [20, 200],   // 50mm (L vertical)
    topRailHeight:      [20, 200],   // 70mm (L horizontal)
    centerRailHeight:   [20, 200],   // 50mm (travesaño trasero sobre el central)
    baseboardDepth:     [100, 1000], // 460mm de retranqueo
  }
  for (const [k, [lo, hi]] of Object.entries(PASS_THROUGH_RANGES)) {
    if (norm[k] === undefined) continue
    const n = toSmallMM(norm[k])
    if (n === null) {
      pushAdjustment('NLP_VALUE_UNPARSEABLE', k,
        `No se pudo interpretar "${norm[k]}" para "${k}". Se ignoró el valor.`)
      continue
    }
    const clamped = Math.max(lo, Math.min(hi, n))
    if (clamped !== n) {
      pushAdjustment('NLP_VALUE_CLAMPED', k,
        `"${k}" solicitado en ${n}mm está fuera del rango fabricable (${lo}–${hi}mm). Se ajustó a ${clamped}mm.`)
    }
    out[k] = clamped
  }

  // (b) Enums cerrados que el motor valida pero que no están en ENUMS global.
  //     `pedestalSide` admite 'center' porque el motor lo resuelve a 'right'.
  const PASS_THROUGH_ENUMS = {
    panelVista:   ['ninguno', 'uno', 'ambos'],        // PANEL_VISTA.MODES
    fijacion:     ['minifix', 'espiga', 'tornillo_visto'], // PANEL_VISTA.FIJACIONES
    pedestalSide: ['left', 'right', 'center'],        // motor: 'left' | resto → 'right'
    // ★ ADITIVO 2026-10-29 — lado del regrueso. Se normaliza a MAYÚSCULAS en 2.j.
    regrueso_side: ['izquierdo', 'derecho'],
  }
  for (const [k, allowed] of Object.entries(PASS_THROUGH_ENUMS)) {
    if (norm[k] === undefined) continue
    const v = String(norm[k]).toLowerCase().trim()
    if (allowed.includes(v)) out[k] = v
    else {
      dropped.push(k)
      pushAdjustment('NLP_ENUM_INVALID', k,
        `Valor "${norm[k]}" no válido para "${k}". Valores admitidos: ${allowed.join(', ')}. Se usó el default del motor.`)
    }
  }

  // (c) Flags booleanos REALES del motor (no medidas): closetEngine usa
  //     `cfg.frontMolding ? 20 : 0` y `cfg.divideDrawers` como toggle.
  for (const k of ['frontMolding', 'divideDrawers']) {
    if (norm[k] === undefined) continue
    const b = toBool(norm[k])
    if (b !== null) out[k] = b
  }

  // (d) Índice 0-based de la columna que lleva gavetas (UI: "Col 1..n").
  if (norm.drawerColumnIndex !== undefined) {
    const idx = toSmallMM(norm.drawerColumnIndex)
    if (idx === null || idx < 0 || idx > 8) {
      dropped.push('drawerColumnIndex')
      pushAdjustment('NLP_VALUE_UNPARSEABLE', 'drawerColumnIndex',
        `"drawerColumnIndex" debe ser un entero entre 0 y 8. Se ignoró "${norm.drawerColumnIndex}".`)
    } else out.drawerColumnIndex = idx
  }

  // (e) Alturas asimétricas de frentes: array mixto de mm y 'rest'.
  //     Ej: [150, 150, 'rest'] → dos frentes de 150mm y el resto al último.
  //     Se clampa cada medida; si un elemento no es interpretable se descarta el
  //     array completo (recortarlo correría los índices y desalinearía 'rest').
  if (norm.drawerFrontHeights !== undefined) {
    const arr = Array.isArray(norm.drawerFrontHeights) ? norm.drawerFrontHeights : null
    if (!arr || arr.length === 0 || arr.length > 12) {
      dropped.push('drawerFrontHeights')
      pushAdjustment('NLP_VALUE_UNPARSEABLE', 'drawerFrontHeights',
        `"drawerFrontHeights" debe ser un array de 1 a 12 alturas (mm o 'rest'). Se ignoró el valor.`)
    } else {
      const heights = []
      let valid = true
      for (const item of arr) {
        if (typeof item === 'string' && item.trim().toLowerCase() === 'rest') {
          heights.push('rest')
          continue
        }
        const n = toSmallMM(item)
        if (n === null) { valid = false; break }
        const clamped = Math.max(80, Math.min(400, n)) // MIN_FRONT_HEIGHT .. drawerHeight máx
        if (clamped !== n) {
          pushAdjustment('NLP_VALUE_CLAMPED', 'drawerFrontHeights',
            `Altura de frente ${n}mm fuera del rango fabricable (80–400mm). Se ajustó a ${clamped}mm.`)
        }
        heights.push(clamped)
      }
      if (valid) out.drawerFrontHeights = heights
      else {
        dropped.push('drawerFrontHeights')
        pushAdjustment('NLP_VALUE_UNPARSEABLE', 'drawerFrontHeights',
          `"drawerFrontHeights" contiene un elemento no interpretable. Se ignoró el array completo.`)
      }
    }
  }

  // 2.h — coherencia estructural mínima (evita JSON válido pero absurdo)
  // ★ ADITIVO F2: un panel plano no tiene puertas/gavetas; no se le aplica la
  //   coherencia de carcasa (evita ASSUMED_DEFAULT de numDoors que luego se anula).
  if (out.moduleType !== 'panel') {
    if (out.numDoors > 0 && out.hasDoors === undefined) out.hasDoors = true
    if (out.hasDoors === true && !out.numDoors) {
      out.numDoors = out.width > 600 ? 2 : 1
      specAdjustments.push({
        code: 'ASSUMED_DEFAULT', severity: 'info', field: 'numDoors',
        message: `Pediste puertas sin indicar cuántas. Con ${out.width}mm de ancho se asignaron ${out.numDoors} hoja(s).`,
        assumed: out.numDoors,
      })
    }
    if (out.hasDoors === false) { out.numDoors = 0; out.doorType = 'none' }
    // ★ ADITIVO 2026-10-12 — si numDoors=0 (explícito o inferido) y hasDoors no se forzó,
    //   sincronizar: el módulo no tiene puertas. Evita que el auto-fit de gavetas use la
    //   rama "mixta" (budget 83%) en un gavetero puro.
    if (out.numDoors === 0 && out.hasDoors === undefined) out.hasDoors = false
    if (out.numDrawers > 0 && !out.drawerLayout) out.drawerLayout = 'vertical'
  }

  // ─── 2.i — PANEL PLANO SUELTO (ADITIVO F2 2026-10-29) ─────────────────────
  // Se aplica al FINAL a propósito: un panel no hereda puertas/gavetas/zócalo de
  // los defaults comerciales ni de un LLM confundido. La topología manda.
  if (out.moduleType === 'panel') {
    const allowedThickness = [15, 18, 25]
    if (!allowedThickness.includes(out.thickness)) {
      let nearest = allowedThickness[0]
      for (const t of allowedThickness) {
        if (Math.abs(t - out.thickness) < Math.abs(nearest - out.thickness)) nearest = t
      }
      specAdjustments.push({
        code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: 'thickness',
        message: `Un panel plano solo se fabrica en ${allowedThickness.join(', ')}mm. ` +
                 `Se ajustó el espesor de ${out.thickness}mm a ${nearest}mm.`,
      })
      out.thickness = nearest
    }
    // Profundidad no aplica a una pieza plana: se fija al espesor.
    out.depth = out.thickness
    out.backThickness = 0
    out.numShelves = 0
    out.numDrawers = 0
    out.numDividers = 0
    out.numDoors = 0
    out.hasDoors = false
    out.doorType = 'none'
    out.baseboard = false
    out.baseboardHeight = 0
    out.hasCountertop = false
    out.hasPedestal = false
    delete out.drawerLayout

    // Canto configurable: 0 (interno) · 1 (un borde visto) · 4 (perímetro).
    if (norm.panelEdgeSides !== undefined) {
      const sides = toNumberMM(norm.panelEdgeSides, false)
      if (sides !== null && [0, 1, 4].includes(sides)) out.panelEdgeSides = sides
      else {
        dropped.push('panelEdgeSides')
        specAdjustments.push({
          code: 'NLP_ENUM_INVALID', severity: 'warning', field: 'panelEdgeSides',
          message: `Valor "${norm.panelEdgeSides}" no válido para "panelEdgeSides". Admitidos: 0, 1, 4. Se usó 0 (sin canto).`,
        })
      }
    }
  }

  // ─── 2.j — MUEBLE BASE CON REGRUESO ESPEJADO (ADITIVO 2026-10-29) ──────────
  // Plantilla de taller: cuerpo 1550×770×530, tampo 30, regrueso lateral 30,
  // 4 puertas cava 45 con holguras 3/3/30 y fondo 6mm. La topología manda:
  // neutraliza estantes/gavetas/encimera y fija los valores de la plantilla.
  if (out.moduleType === 'base_regrueso') {
    if (out.thickness !== 15) {
      // Si el cliente NO pidió espesor, el 18 es el default del contrato, no una
      // decisión suya: se aplica 15 en silencio (la topología lo exige). Sólo se
      // avisa cuando pidió explícitamente otro espesor.
      if (norm.thickness !== undefined) {
        specAdjustments.push({
          code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: 'thickness',
          message: `La plantilla de base con regrueso se fabrica en 15mm (el regrueso de 30mm son 2 capas). ` +
                   `Se ajustó de ${out.thickness}mm a 15mm.`,
        })
      }
      out.thickness = 15
    }
    if (out.backThickness !== 6) {
      specAdjustments.push({
        code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: 'backThickness',
        message: `La plantilla usa fondo de 6mm (1535 × 750). Se ajustó de ${out.backThickness}mm a 6mm.`,
      })
      out.backThickness = 6
    }

    if (out.baseboardHeight === undefined) {
      out.baseboardHeight = 50
      specAdjustments.push({
        code: 'ASSUMED_DEFAULT', severity: 'info', field: 'baseboardHeight',
        message: 'La plantilla usa zócalo de 50mm (válido para esta topología). Se aplicó 50mm.',
        assumed: 50,
      })
    }

    if (out.numDoors === undefined) {
      out.numDoors = 4
      specAdjustments.push({
        code: 'ASSUMED_DEFAULT', severity: 'info', field: 'numDoors',
        message: 'La plantilla usa 4 puertas cava 45°. Se aplicaron 4 hojas.',
        assumed: 4,
      })
    }
    out.numDoors = Math.max(1, Math.min(4, out.numDoors))

    if (out.regrueso_side === undefined) {
      out.regrueso_side = 'DERECHO'
      specAdjustments.push({
        code: 'ASSUMED_DEFAULT', severity: 'info', field: 'regrueso_side',
        message: 'No se indicó el lado del regrueso. Se usó DERECHO.',
        assumed: 'DERECHO',
      })
    } else {
      out.regrueso_side = String(out.regrueso_side).toUpperCase()
      if (!['IZQUIERDO', 'DERECHO'].includes(out.regrueso_side)) out.regrueso_side = 'DERECHO'
    }

    // Valores de la plantilla (todos en mm). Si el LLM no los pide, se aplican
    // los del taller; si pide otro tampo/regrueso, se ajusta y se declara.
    const template = {
      tampoThickness: 30, regruesoThickness: 30,
      doorGapSide: 3, doorGapBottom: 3, doorGapTop: 30,
      baseRegruesoHeight: 40, frontRailHeight: 50, topRailHeight: 70,
      centerRailHeight: 50, baseboardDepth: 460,
    }
    for (const [k, v] of Object.entries(template)) {
      if (out[k] === undefined) out[k] = v
      else if (out[k] !== v && (k === 'tampoThickness' || k === 'regruesoThickness')) {
        specAdjustments.push({
          code: 'NLP_VALUE_CLAMPED', severity: 'warning', field: k,
          message: `La plantilla usa ${k} = ${v}mm (2 capas de 15mm). Se ajustó de ${out[k]}mm a ${v}mm.`,
        })
        out[k] = v
      }
    }

    // La topología manda sobre cualquier herencia de carcasa.
    out.baseboard = true
    out.baseType = 'recessed'
    out.legHeight = 0
    out.numShelves = 0
    out.numDrawers = 0
    out.numDividers = 1
    out.hasDoors = true
    out.doorType = 'hinged'
    out.puxadorCava45 = true
    out.hasCountertop = false
    out.hasPedestal = false
    delete out.drawerLayout
  }

  return { params: out, specAdjustments, dropped }
}

/**
 * Valida la forma de la respuesta del orquestador antes de enviarla al cliente.
 * No lanza: devuelve el veredicto para que la ruta decida.
 */
function validateOrchestratorResponse(res) {
  const errors = []
  if (!res || typeof res !== 'object') return { ok: false, errors: ['Respuesta vacía o no-objeto.'] }
  if (typeof res.message !== 'string' || !res.message.trim()) errors.push('Falta "message" de texto.')
  if (res.params !== null && res.params !== undefined && typeof res.params !== 'object') errors.push('"params" debe ser objeto o null.')
  if (res.params && typeof res.params === 'object') {
    for (const dim of ['width', 'height', 'depth']) {
      const v = res.params[dim]
      if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)) {
        errors.push(`"params.${dim}" debe ser un número positivo en mm.`)
      }
    }
  }
  return { ok: errors.length === 0, errors }
}

// ─── 4. El contrato, en texto, para inyectar en el system prompt ─────────────
const PARAM_CONTRACT_PROMPT = `
════════════════════════════════════════════════════════════════════════
CONTRATO DE EXTRACCIÓN DE DATOS (PRIORIDAD MÁXIMA — ANULA CUALQUIER OTRA REGLA)
════════════════════════════════════════════════════════════════════════
Actuás como EXTRACTOR DE DATOS A JSON. No sos un diseñador creativo.

R1. LLAVES EXACTAS. Usá EXCLUSIVAMENTE estas llaves dentro de "params". Cualquier
    llave fuera de esta lista SE DESCARTA y el dato se pierde:
    ${ENGINE_PARAM_KEYS.join(', ')}
    Prohibido: W, H, D, largura, hasHangingArea, hasLED, topShelf, o llaves inventadas.
    Colgador de ropa = "hasHangingRod" (NO "hasHangingArea"). LED = "hasLed" (NO "hasLED").

R2. TIPOS ESTRICTOS. Todas las medidas son NÚMEROS enteros en MILÍMETROS, sin unidad
    y sin comillas. "2.4m" → 2400. "60cm" → 600. Nunca "2400mm" ni "2.4".
    Los booleanos son true/false literales, nunca "si"/"sim"/"yes".

R3. ENUMS CERRADOS:
    moduleType: standard | base | aereo | desk | panel | base_regrueso
    doorType: hinged | sliding | none
    drawerLayout: vertical | horizontal | left | right
    handleType: standard | gola | push
    regrueso_side: IZQUIERDO | DERECHO   (sólo moduleType base_regrueso)

    "panel" = pieza plana suelta (ancho × alto × espesor, sin carcasa).
    "base_regrueso" = plantilla de taller: cuerpo 1550×770×530, tampo 30mm,
    regrueso lateral de 30mm en un lado, 4 puertas cava 45 con holguras 3/3/30
    y fondo de 6mm. Si el cliente describe este mueble, usá esa tipología y
    "regrueso_side"; no la modeles como "base" genérica.

R4. PROHIBIDO ALUCINAR DIMENSIONES. Si el cliente no dio una medida, NO la inventes
    "para que quede lindo". Aplicá el estándar comercial de marcenaria y DECLARÁ el
    supuesto en "specAdjustments":
      standard/closet → H:2200, D:580   ·   base → H:900, D:580
      aereo           → H:700,  D:350   ·   desk → H:750, D:600
    El ancho (width) es el dato MENOS asumible: si falta y el pedido es vago
    ("un closet grande"), NO devuelvas "params" — preguntá el ancho y el alto.

R5. TRANSPARENCIA. Todo valor no dicho por el cliente viaja en "specAdjustments":
    "specAdjustments": [
      { "code": "ASSUMED_DEFAULT", "severity": "info", "field": "depth",
        "message": "No indicaste profundidad; usé 580mm, el estándar de closet." }
    ]
    Si el cliente especificó TODO, devolvé "specAdjustments": [].

R6. CERO INVENCIÓN DE INTENCIÓN. Si el cliente no mencionó puertas, no agregues
    puertas. Si no mencionó cajones, numDrawers es 0. Extraés lo dicho, no lo imaginado.

R7. CARPINTERÍA AVANZADA (flags opcionales; omitilos si el cliente no los pidió):
    · "cava 45°" en mueble bajo/gavetas → puxadorCava45:true (gavetas: drawerFrontStyle:"cava45").
      NO calcules luces ni descuentos: el motor aplica solos los 30mm bajo el tampo y la traviesa.
    · aéreo sin tirador con puertas que bajan → puxadorCavaAereo:true. tamponadoInferior:true si
      lleva tamponado abajo (voladizo 15mm), false si no (30mm). NO calcules alturas de puerta.
    · módulo de horno con puerta falsa y repisa → ovenPanel:true (hasDoors:true, numShelves:0).
    · travesaños superiores de amarre en vez de techo macizo → topTieRails:true.
    · "sin rodapié" → baseboard:false. Rodapié de N cm → baseboardHeight en mm.
    · Nicho abierto → moduleType:"aereo", hasDoors:false, baseboard:false, numShelves:0.
════════════════════════════════════════════════════════════════════════
`

module.exports = {
  ENGINE_PARAM_KEYS,
  KEY_ALIASES,
  COMMERCIAL_DEFAULTS,
  // ★ 2026-07-26: expuesto para que nlParser.resolveDimension consulte ESTOS rangos y
  //   no una copia propia. Este archivo es la fuente de verdad de qué es fabricable.
  RANGES,
  enforceThicknessSet,
  coerceEngineParams,
  validateOrchestratorResponse,
  PARAM_CONTRACT_PROMPT,
}
