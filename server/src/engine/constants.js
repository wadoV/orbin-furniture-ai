/**
 * Orbin AI — Material & Hardware Constants
 * Source: rules/parametric_constraints.md
 * ★ SINGLE SOURCE OF TRUTH — generador (closetEngine.js) y validador (validator.js)
 *   leen ESTE archivo. No debe existir una segunda definición de MATERIAL en el motor.
 */

const MATERIAL = {
  THICKNESS_STANDARD: 18,
  THICKNESS_THIN: 15,
  THICKNESS_BACK: 6,
  // ★ RULES 2026-07-22 (diccionario paramétrico industrial):
  //   Espesores de carcasa admitidos. Decisión explícita: se incluye 25 porque es
  //   feature Pro del cliente (mdf_25) y la topología desk usa tampo de 25mm —
  //   el {15,18} literal del diccionario habría matado ambos. Fuera de esta
  //   lista el motor LANZA (basura tipo 12/30/NaN nunca llega al despiece).
  THICKNESS_ALLOWED: [15, 18, 25],
  // Fondo por tipología: aéreo = fondo ESTRUCTURAL atornillado (transmite la
  //   carga al riel de pared) — mínimo 15mm. Muebles de piso = fondo ranurado 3–6mm.
  BACK_AEREO_STRUCTURAL: 15,
  BACK_GROOVED_MIN: 3,
  BACK_GROOVED_MAX: 6,
  // ★ AUDIT-FIX 2026-12-21 (SSOT §2). Placa DEFAULT: solo se usa si el material no
  //   declara su propio `sheetSize` (ver resolvePlate). 1840 = regla dura CLAUDE.md.
  //   NO se subió a 1850: los catálogos cargados no son uniformes (Duratex 1840,
  //   Arauco 1830, Guararapes/Berneck/Eucatex 1850) y 1850 dejaría pasar piezas
  //   que no se cortan en placa Duratex/Arauco.
  PLATE_WIDTH: 2750,   // CAMPO: confirmar placa del proveedor real de Palhoça
  PLATE_HEIGHT: 1840,  // CAMPO: confirmar placa del proveedor real de Palhoça
  SAW_KERF: 4,         // CAMPO: kerf de la hoja real del taller (rules §4: 4mm por pasada)
  NESTING_MARGIN: 10,  // refilado por lado (rules §4: 10mm en el perímetro)
}

// ★ AUDIT-FIX 2026-12-21 — placa efectiva para nesting/validación.
//   Acepta el `sheetSize` de catálogo ({ width: corto, height: largo }) en cualquier
//   orientación; sin él (o inválido) cae al default de la SSOT.
function resolvePlate(sheetSize) {
  const w = Number(sheetSize && sheetSize.width), h = Number(sheetSize && sheetSize.height)
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    return { width: Math.max(w, h), height: Math.min(w, h), source: 'material' }
  }
  return { width: MATERIAL.PLATE_WIDTH, height: MATERIAL.PLATE_HEIGHT, source: 'default' }
}

// ★ Ronda 2A · T7 (B1) — PLACA POR TALLER. Presets de tamaño comercial (largo × corto, mm).
//   [Suponiendo] medidas nominales de mercado; el taller con otra placa usa 'custom'.
//   'br' = nominal corriente del mercado brasileño 2750×1850 (Ajuste D5, 2026-12-28). OJO: ya NO coincide con el default SSOT 2750×1840 (que rige sin preset).
const PLATE_PRESETS = {
  br: { width: 2750, height: 1850, label: 'Brasil 2750×1850' },
  us: { width: 2440, height: 1220, label: 'EE.UU. 4×8 ft (2440×1220)' },
  ve: { width: 2440, height: 1830, label: 'Venezuela 2440×1830' },
  cl: { width: 2440, height: 1520, label: 'Chile 2440×1520' },
}
const PLATE_LIMITS = { min: 300, max: 4000 }
const KERF_LIMITS = { min: 0, max: 10 }
const INSET_LIMITS = { min: 0, max: 300 }

// Placa de taller de un diseño, o null si el diseño no declara ninguna (⇒ vale la del material / default).
// Prioridad: custom (plateWidth+plateHeight) > preset (platePreset) > null.
function resolveWorkshopPlate(cfg) {
  if (!cfg) return null
  const w = Number(cfg.plateWidth), h = Number(cfg.plateHeight)
  if (cfg.platePreset === 'custom' || (!cfg.platePreset && cfg.plateWidth != null && cfg.plateHeight != null)) {
    if (Number.isFinite(w) && Number.isFinite(h) && w >= PLATE_LIMITS.min && h >= PLATE_LIMITS.min && w <= PLATE_LIMITS.max && h <= PLATE_LIMITS.max) {
      return { width: Math.max(w, h), height: Math.min(w, h) }
    }
    return null
  }
  const pr = PLATE_PRESETS[cfg.platePreset]
  return pr ? { width: pr.width, height: pr.height } : null
}

// Kerf de sierra del taller (mm): acepta 0–10; fuera de rango / inválido ⇒ default SSOT.
function resolveKerf(cfg) {
  const k = Number(cfg && cfg.sawKerf)
  return (cfg && cfg.sawKerf != null && cfg.sawKerf !== '' && Number.isFinite(k) && k >= KERF_LIMITS.min && k <= KERF_LIMITS.max) ? k : MATERIAL.SAW_KERF
}

const EDGE_BANDING = {
  THIN_PVC: 0.45,
  THICK_PVC: 2.0,
  ABS: 2.0,
  // ★ 2026-10-17 — espesor de cinta PARAMÉTRICO. El despiece descuenta, por cada lado
  //   canteado, el espesor real de la cinta (la canteadora automática pega y refila a
  //   ras: el tablero se corta ese tanto más chico). DEFAULT_MM = lo que usa el taller
  //   de referencia (0,5). Rango aceptado: 0,1–5 mm (cubre 0,45 / 1 / 2 / 3).
  DEFAULT_MM: 0.5,
  MIN_MM: 0.1,
  MAX_MM: 5,
}

const HARDWARE = {
  // ── Corrediças telescópicas ──────────────────────────────────────────────
  DRAWER_SLIDE_PER_SIDE: 13,   // usado por validator.js (folga por lado)
  DRAWER_SLIDE_TOTAL: 26,      // usado por validator.js (13mm × 2 lados)
  SLIDE_CLEARANCE: 13,         // alias usado por closetEngine.js (= DRAWER_SLIDE_PER_SIDE)
  // ★ 2026-07-20 (auditoría estructural): longitudes comerciales de corredera
  //   telescópica (mm). NO existe herraje por debajo de 250mm: si el fondo útil
  //   no alcanza 250, la gaveta NO es fabricable (no se debe emitir caja).
  // ★ RULES 2026-07-22: catálogo comercial real de correderas telescópicas (+270,
  //   medida estándar de catálogo que faltaba).
  SLIDE_LENGTHS: [250, 270, 300, 350, 400, 450, 500, 550, 600],
  SLIDE_LENGTH_MIN: 250,
  DRAWER_BOX_REAR_GAP: 20,     // holgura histórica (legacy, ver DRAWER_REAR_CLEARANCE)
  // ★ RULES 2026-07-22 — despeje de profundidad PRECISO (sustituye al 20 mágico):
  //   despeje = T(frente) + fondoEfectivo(Tb + ranura si grooved) + holgura trasera 10.
  //   El modelo viejo (D − Tb − 20) IGNORABA el frente: caja 550 + fondo 6 + holgura +
  //   frente 18 = 584 > 580 → la caja pisaba 4mm el frente. Interferencia real.
  DRAWER_REAR_CLEARANCE: 10,
  // ── Fondos ranurados ─────────────────────────────────────────────────────
  BACK_GROOVE_DEPTH: 6,
  BACK_GROOVE_FROM_EDGE: 20,
  // ── Estantes ─────────────────────────────────────────────────────────────
  SHELF_CLEARANCE_PER_SIDE: 1,
  SHELF_FRONT_SETBACK: 5,
  // ── Gavetas (frente) ─────────────────────────────────────────────────────
  DRAWER_FRONT_GAP_PERIMETER: 2, // folga perimetral total (validator / referencia)
  DRAWER_FRONT_GAP: 2,           // folga por lado del frente de gaveta (usado por closetEngine.js)
  // ── Puertas ──────────────────────────────────────────────────────────────
  DOOR_GAP_W_TOTAL: 5,         // folga horizontal TOTAL del vano de puerta (referencia)
  DOOR_GAP_W: 2.5,             // folga por HOJA de puerta (usado por closetEngine.js) — NO es el total
  DOOR_GAP_H: 4,               // folga vertical de puerta (compartida engine/validator)
  // ── Otros ────────────────────────────────────────────────────────────────
  RECESO_TECNICO: 50,          // receso técnico del motor (actualmente sin uso, conservado)
}

const STRUCTURAL_LIMITS = {
  MAX_SHELF_SPAN: 900,
  // ★ T2 2026-12-31 (hallazgo de taller): en todo módulo con puertas, la prateleira mide 20 mm MENOS de
  //   profundidad que el vano (fondo → cara trasera de la lateral) y se asienta contra el fondo: esos 20 mm
  //   quedan DELANTE, como holgura con la puerta. Sin puertas la repisa ocupa el vano completo.
  SHELF_DOOR_CLEARANCE: 20,
  // ★ T3 2026-12-31 (hallazgo de taller, Nordica): las travessas frontales de 50 mm que cierran entre gavetas (en lugar de
  //   repisas intermedias) van REGULADAS 20 mm hacia atrás del plano de los frentes de gaveta.
  DRAWER_RAIL_SETBACK: 20,
  // ★ AUDIT-FIX 2026-12-21: mínimo estructural de ancho interno, ÚNICO para motor y validador
  //   (el motor rechazaba en 50 y el validador en 100).
  MIN_INTERNAL_WIDTH: 100,
  MAX_MODULE_HEIGHT: 2600,
  BASEBOARD_MIN_HEIGHT: 60,
  BASEBOARD_MAX_HEIGHT: 150,
  // ★ 2026-07-20: `BASEBOARD_SETBACK_MIN/MAX` eliminados — declarados y NUNCA
  //   consumidos (mismo patrón que SLIDE_GAP). El recuo vive ahora en BASEBOARD.INSET,
  //   que sí es la fuente única que lee el motor.
  DRAWER_TOP_CLEARANCE: 16,
  DRAWER_BACK_CLEARANCE: 50,
  // ★ 2026-10-15: ancho máximo de UNA caja de gaveta sobre corredera telescópica comercial.
  //   >1000 se desaconseja (flecha/alabeo del frente); >1200 no existe herraje que lo soporte.
  DRAWER_BOX_WIDTH_WARN: 1000,
  DRAWER_BOX_WIDTH_MAX: 1200,
}

// ── RODAPIÉ / ZÓCALO (sóculo) — SSOT universal de mueble de piso ─────────────
// ★ 2026-07-20. Referencias de marcenaria confirmadas:
//   · Altura del sóculo: 100–150mm (estándar BR). Toe kick US: 3.5–4" ≈ 89–100mm.
//     → DEFAULT_HEIGHT 100mm cae en el consenso de ambos mercados.
//   · Recuo (inset): estándar BR 10–15 CM = 100–150mm. Mínimo ergonómico US 3" = 76mm;
//     por debajo de eso el toe kick deja de cumplir su función (el pie no entra).
//     → INSET 100mm. El motor usaba 50mm, por DEBAJO del piso ergonómico.
//   · Espesor: el del propio carcasa (T) — no se define aquí a propósito.
// SEMÁNTICA DE ALTURA (decisión 2026-07-20): H es la altura TOTAL e INCLUYE el
//   rodapié → structuralHeight = H − BH. Pedir 870mm devuelve un mueble de 870mm.
//   El rodapié consume espacio interior, NO se suma a H. Cero regresión.
// ── PANEL VISTA / FIJACIÓN (2026-07-22, diccionario paramétrico) ─────────────
// SEPARACIÓN ORTOGONAL: `panelVista` es GEOMETRÍA (tapatornillos interiores de
// 15mm que reducen el ancho neto Nw de las piezas horizontales); `fijacion` es
// HERRAJE (minifix/espiga/tornillo visto) y NUNCA altera Nw. El vano interior
// Vw = W − 2T es geometría pura y no depende de ninguno de los dos.
const PANEL_VISTA = {
  THICKNESS: 15,               // espesor del panel vista (diccionario: 30mm ambos / 15mm uno)
  MODES: ['ninguno', 'uno', 'ambos'],
  FIJACIONES: ['minifix', 'espiga', 'tornillo_visto'],
}

const BASEBOARD = {
  DEFAULT_HEIGHT: 100,      // altura por defecto del zócalo (mm)
  INSET: 100,               // recuo frontal/trasero desde la cara del mueble (mm)
  INSET_ERGONOMIC_MIN: 76,  // 3" — por debajo el toe kick no funciona (referencia)
  MIN_HEIGHT: 60,
  MAX_HEIGHT: 150,
  // Holgura mínima entre zócalo frontal y trasero. Si el fondo no da para
  // 2×INSET + esto, el recuo se reduce (ver clampInset en closetEngine.js):
  // sin este guard, en muebles poco profundos el zócalo frontal quedaba DETRÁS
  // del trasero (geometría invertida).
  MIN_INNER_GAP: 50,
}

// AEREO: Wall-mounted cabinet constraints (ABNT ergonomic guidelines). All values in mm.
// NEW in Orbin v4.7
const AEREO = {
  KITCHEN_MOUNT_HEIGHT: 1450,
  KITCHEN_MIN_CLEARANCE_ABOVE_COUNTER: 450,
  BATHROOM_MOUNT_HEIGHT: 1000,
  LIVING_MOUNT_HEIGHT: 1200,
  BEDROOM_HEADBOARD_HEIGHT: 800,
  MIN_MOUNT_HEIGHT: 400,
  MAX_MOUNT_HEIGHT: 2400,
  KITCHEN_HEIGHT_MIN: 300,
  KITCHEN_HEIGHT_MAX: 800,
  KITCHEN_DEPTH_STANDARD: 320,
  KITCHEN_DEPTH_MIN: 250,
  KITCHEN_DEPTH_MAX: 400,
  BATHROOM_DEPTH_MAX: 180,
  LIVING_DEPTH_STANDARD: 300,
  LIVING_DEPTH_MAX: 450,
  WALL_PLUG_MIN: 2,
  WALL_PLUG_SPACING_MIN: 400,
  WALL_PLUG_RATED_LOAD_KG: 40,
  WALL_PLUG_DRYWALL_LOAD_KG: 15,
  HIDDEN_RAIL_WEIGHT_THRESHOLD_KG: 15,
  BACK_PANEL_REQUIRED: true,
  PLUG_SPACING_PER_MM: 600,
}

// ── GAVETAS: SISTEMA MAESTRO (PADRÃO BRASIL 2026-10-13) ────────────────────────
// Constantes industriales para el sistema blindado de gavetas.
const DRAWER_SYSTEM = {
  // Holgura de correderas telescópicas (ya existe en HARDWARE, pero centralizado aquí también)
  HARDWARE_CLEARANCE_PER_SIDE: 13,  // mm (13mm × 2 = 26mm total)
  HARDWARE_CLEARANCE_TOTAL: 26,     // mm netos

  // Profundidades comerciales de caja (snap al paso inferior más cercano)
  BOX_DEPTH_STEPS: [250, 300, 350, 400, 450, 500, 550],

  // Holgura mínima entre caja y fondo del mueble
  BOX_REAR_CLEARANCE_MIN: 50,       // mm

  // Holgura perimetral en frentes (junta/luz limpia entre frentes)
  FRONT_GAP_PER_SIDE: 1.5,          // mm (3mm de junta neta entre frentes)

  // Construcción de fondos de gaveta
  // ★ 2027-01-02 (Eduardo, revisión de taller del dorado): el fondo ya NO va clavado por debajo a huella
  //   completa — va ENCASTRADO EN RANURA por defecto (estilo 'grooved_6mm'). Una sola fuente para la
  //   ranura: estas constantes reemplazan los valores previos sin consumidor (inset 10 / depth 8).
  //     medida del fondo = luz interior + BOTTOM_GROOVE_DEPTH − BOTTOM_GROOVE_CLEARANCE, POR LADO, en los 2 ejes
  //     dorado: luz 702×464 → 702 + 2·6 − 2·1 = 712 · 464 + 2·6 − 2·1 = 474
  BOTTOM_GROOVE_THICKNESS: 6,       // mm (fondo ranurado default)
  BOTTOM_GROOVE_WIDTH: 7,           // mm (ancho de la ranura; el fondo de 6 juega 1 mm)
  BOTTOM_GROOVE_INSET: 12,          // mm (borde inferior del lateral/testera → borde inferior de la ranura)
  BOTTOM_GROOVE_DEPTH: 6,           // mm (entrada de ranura en laterales/testeras)
  BOTTOM_GROOVE_CLEARANCE: 1,       // mm de holgura por lado dentro de la ranura
  BOTTOM_GROOVE_MIN_WALL: 6,        // mm de pared que debe quedar tras la ranura (espesor − profundidad ≥ esto)
  BOTTOM_SCREWED_THICKNESS: 15,     // mm (fondo estructural atornillado — NO admite ranura de 7 mm)

  // Cava 45° en gavetas
  CAVA_GRIP_CLEARANCE: 30,          // mm (luz libre de agarre)
  CAVA_BACK_RAIL_MIN_HEIGHT: 50,    // mm (travesaño vertical de respaldo mínimo)

  // Cava CNC (gavetas internas embutidas)
  CNC_POCKET_WIDTH: 140,            // mm (rebajo central en U)
  CNC_POCKET_DEPTH: 35,             // mm
  CNC_POCKET_RADIUS: 20,            // mm (R de las esquinas)

  // Retranqueos para gavetas internas tras puertas
  SETBACK_HINGED_DOORS: 20,         // mm (puertas batientes)
  SETBACK_SLIDING_DOORS: 80,        // mm (puertas de correr riel doble)

  // Altura mínima de frente viable
  MIN_FRONT_HEIGHT: 80,             // mm

  // Altura de caja = frente - 40mm (snap a herraje comercial)
  BOX_HEIGHT_DEDUCTION: 40,         // mm
}

// ── TRAVESSA FRONTAL DE APOYO PARA ENCIMERA DE PIEDRA (2027-01-02, Eduardo) ──────────────────────────────
// Un balcão con bancada de piedra/porcelanato (externa: hasCountertop && countertopMaterial !== 'mdf') apoya la
// piedra sobre laterales + travessas. Con las gavetas a ras del tampo no había travessa frontal y la piedra
// apoyaría sobre los frentes → el motor agrega una travessa frontal de apoyo. Alto = tieH (70) si cabe sobre la
// caja superior; si no, el que quepa (nunca menos que MIN_HEIGHT) y el recorte se DECLARA; si ni eso, se omite
// con aviso. NUNCA en silencio.
const STONE_SUPPORT_RAIL = {
  CLEARANCE_ABOVE_BOX: 1,   // mm entre la cara superior de la caja y la travessa (misma luz que la regla H − tieH − 1)
  MIN_HEIGHT: 30,           // mm — alto mínimo útil de la travessa de apoyo (criterio provisional: a ratificar por el taller)
}

// ── ALINEACIÓN DE GAVETAS POR TIPOLOGÍA ────────────────────────────────────────
const DRAWER_STACK_ALIGNMENT = {
  // Cocinas/Base: gavetas arriba, pegadas a la encimera
  base: 'top',
  // Clósets/Roperos: gavetas abajo
  standard: 'bottom',
  // Escritorios: confinadas al pedestal
  desk: 'pedestal',
  // Aéreos: no aplica (sin gavetas típicamente)
  aereo: 'bottom',
}

const DEFAULTS = {
  type: 'closet',
  width: 2400,
  height: 2400,
  depth: 600,
  thickness: 18,
  backThickness: 6,
  numShelves: 2,
  numDrawers: 0,
  drawerHeight: 180,
  hasDoors: false,
  doorType: 'none',
  edgeBandingType: 'thin',
  baseboard: true,
  baseboardHeight: 100,
  numDividers: 0,
  materialBody: 'oak_light',
  materialFront: 'oak_light',
  handleType: 'standard',
  hasCountertop: false,
  countertopMaterial: 'none',
  hasLED: false,
  // ★ 2026-07-26: era el literal 1400 (y AEREO.KITCHEN_MOUNT_HEIGHT decía 1450 → GET
  //   /defaults servía un número y el motor generaba con otro). Ahora `null` = NO
  //   ESPECIFICADO, igual que closetEngine.DEFAULTS.
  //   NO poner acá el 1450: este objeto siembra el resultado de nlParser y de
  //   GET /defaults para TODOS los tipos → un ropero heredaría altura de instalación
  //   1450 y el plano de conjunto lo dibujaría FLOTANDO. El 1450 es exclusivo del
  //   auto-default del aéreo (closetEngine, bloque INVARIANTE).
  mountHeight: null,
  drawerPrivacyPanel: true,
  drawerRailHeight: 50,
  // ★ ADITIVO 2026-10-13 — Sistema maestro de gavetas
  drawerFrontStyle: 'flat',
  drawerDistributionMode: 'equal',
  drawerFrontHeights: null,         // Array mixto de enteros y 'rest', null = equal
  drawerStackAlignment: 'auto',     // 'auto' | 'top' | 'bottom'
  drawerBottomStyle: 'grooved_6mm', // 'grooved_6mm' | 'screwed_15mm'
}


// ★ ADITIVO 2026-12-06 — Etapa 0 · Piece Frame v1 (docs/ETAPA0_PIECE_FRAME_V1.md)
//   Marco LOCAL del módulo (mm, Y-up): origen = esquina izquierda·inferior·TRASERA,
//   +X derecha · +Y arriba · +Z FRENTE (z = D es la cara exterior de puertas/frentes).
//   `orientation` = eje del ESPESOR: 'x' → (th, height, width) · 'y' → (width, th, height)
//   · 'z' → (width, height, th). Valores = lo que exportAdapters.pieceToBox YA deducía
//   por tipo (cero cambio geométrico); lo nuevo es que el motor lo DECLARA.
const ENGINE_VERSION = '4.6.0'
const PIECE_FRAME_VERSION = 'piece-frame/1'
const ORIENTATION_BY_TYPE = Object.freeze({
  lateral: 'x', divider: 'x', divisor: 'x', tamponado: 'x',
  piso: 'y', base: 'y', techo: 'y', shelf: 'y', repisa: 'y', estante: 'y',
  bancada: 'y', tampo: 'y', countertop: 'y', cubierta: 'y', drawer_bottom: 'y',
  fondo: 'z', standard_door: 'z', door: 'z', sliding_door: 'z', drawer_front: 'z',
  baseboard: 'z', tie_strip: 'z', travesano: 'z', panel: 'z',
  // ★ Auditoría 2026-12-06: tapa inferior del aéreo cava = ACOSTADA (762×310×18, y = T/2).
  //   Con 'z' los exports la dibujaban como pared de 310mm atravesando el piso.
  tampon_bottom: 'y',
  // drawer_box es ambiguo (lateral 'x' / frente-trasera 'z'): lo declara cada llamada.
})

module.exports = { resolvePlate, resolveWorkshopPlate, resolveKerf, PLATE_PRESETS, PLATE_LIMITS, KERF_LIMITS, INSET_LIMITS, MATERIAL, EDGE_BANDING, HARDWARE, STRUCTURAL_LIMITS, BASEBOARD, PANEL_VISTA, DEFAULTS, AEREO, DRAWER_SYSTEM, STONE_SUPPORT_RAIL, DRAWER_STACK_ALIGNMENT,
  ENGINE_VERSION, PIECE_FRAME_VERSION, ORIENTATION_BY_TYPE }
