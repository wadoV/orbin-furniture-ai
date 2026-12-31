/**
 * Orbin AI — Dynamic Quoting Engine v1.0
 * ────────────────────────────────────────────────────────────────
 * Motor de cotización en tiempo real. Se suscribe al estado de
 * módulos y recalcula precio total en cada actualización geométrica.
 *
 * ARQUITECTURA:
 *   modules[] → calculateQuote() → QuoteResult
 *
 * LÓGICA (Fase 3 · Ronda 3A: el precio sale del despiece):
 *   1. m² por material = área BRUTA de cada pieza generada (`mod.pieces`) × su cantidad; tapacanto = metros
 *      lineales de los bordes efectivamente canteados de cada pieza (engine/pieceCosting.js). Un módulo sin
 *      despiece (proyecto viejo) cae a la envolvente y queda declarado (`materialSource`).
 *   2. Bisagras inferidas por puertas  (tipo de módulo)
 *   3. Correderas inferidas por cajones (tipo de módulo)
 *   (Bancada: línea propia, sólo si el módulo la activa — Ronda 2A · T1)
 *   4. Matriz de Costos × cantidad + margen comercial
 */

import { MATERIALS_DB, HARDWARE_COSTS, EDGE_BANDING_COSTS, getMaterialById } from '../data/materials.js'
import { summarizePieces } from './pieceCosting.js'

// Material de fondo (Fondo HDF, 6 mm): ya es parte del catálogo de la matriz de precios.
const BACK_PANEL_LABEL = 'Fondo HDF'

// ─── LIVE PRICES STATE & FETCHING ────────────────────────────────
let LIVE_PRICES = null
let LAST_UPDATED = null
// ★ 2026-12-27 (Tarea 6 · B): la tabla de precios se resuelve UNA vez (éxito o fallo). Hasta entonces la UI
//   muestra «calculando» y no un número con la tabla de respaldo que segundos después cambia (oscilación).
let PRICES_SETTLED = false

const fetchLivePrices = async () => {
  try {
    const apiBase = import.meta.env?.VITE_API_URL || ''
    const response = await fetch(`${apiBase}/api/prices`)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    const data = await response.json()
    if (data && data.success && Array.isArray(data.prices) && data.prices.length > 0) {
      const tempPrices = {}
      data.prices.forEach(p => {
        if (p.material_code && p.price_per_m2 != null) {
          tempPrices[p.material_code] = {
            price_per_m2: Number(p.price_per_m2),
            display_name: p.display_name,
            updated_at: p.updated_at
          }
        }
      })
      LIVE_PRICES = tempPrices

      const dates = data.prices
        .map(p => p.updated_at ? new Date(p.updated_at) : null)
        .filter(d => d && !isNaN(d.getTime()))

      if (dates.length > 0) {
        const latestDate = new Date(Math.max(...dates))
        const dd = String(latestDate.getDate()).padStart(2, '0')
        const mm = String(latestDate.getMonth() + 1).padStart(2, '0')
        const yyyy = latestDate.getFullYear()
        LAST_UPDATED = `${dd}/${mm}/${yyyy}`
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('live-prices-loaded'))
      }
    }
  } catch (err) {
    console.warn('[PricingEngine] Dynamic prices failed to load, falling back silently:', err.message)
  } finally {
    PRICES_SETTLED = true
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('live-prices-settled'))
    }
  }
}

/** ¿La tabla de precios ya quedó resuelta (en vivo o respaldo)? */
export function arePricesSettled() {
  return PRICES_SETTLED
}

// Start price loading immediately on module import
fetchLivePrices()

export function getLatestPriceUpdateDate() {
  return LAST_UPDATED
}

function getMaterialCostPerM2(material) {
  if (LIVE_PRICES && LIVE_PRICES[material.id] !== undefined) {
    return LIVE_PRICES[material.id].price_per_m2
  }
  return material.costPerM2
}

// ─── MATRIZ DE COSTOS DE HERRAJES ────────────────────────────────
const HARDWARE_MATRIX = {
  hinge:        { unitCost: 3.50,  unit: 'un',  label: 'Bisagras'    },
  drawer_slide: { unitCost: 8.50,  unit: 'par', label: 'Correderas'  },
  handle:       { unitCost: 2.80,  unit: 'un',  label: 'Manijas'     },
  shelf_pin:    { unitCost: 0.30,  unit: 'un',  label: 'Pinos'       },
  back_panel:   { unitCost: 6.00,  unit: 'm²',  label: 'Fondo HDF'   },
  countertop:   { unitCost: 45.00, unit: 'm²',  label: 'Encimera'    },
  // ★ 2026-12-31 (tipologías retail · T2) — herrajes que el motor ya pedía en el BOM y salían en $0 / «sin precio».
  //   Precios de referencia (USD) a partir de listados minoristas de Brasil (BRL ÷ 5,5, redondeo a 5 centavos). Fuente y
  //   supuestos: claude/TIPOLOGIAS_RETAIL_INFORME_2026-12-31.md (adenda). Los fija el catálogo, NO el motor.
  gas_piston:   { unitCost: 2.20,  unit: 'un',  label: 'Pistón a gas'          },   // kit de 2 ≈ R$ 19–26 → R$ 12 c/u
  lift_set:     { unitCost: 2.20,  unit: 'un',  label: 'Herraje elevable'      },   // juego bisagra + soportes de elevación (referencia indirecta)
  hanging_rod:  { unitCost: 2.50,  unit: 'm',   label: 'Tubo cabideiro oval'   },   // kit 50 cm c/ soportes R$ 13,90–14,90 → ≈ R$ 14/m
  rod_support:  { unitCost: 0.75,  unit: 'un',  label: 'Soporte cabideiro'     },   // lateral R$ 3,6 · central R$ 6,2–6,5 → R$ 4
  leveler:      { unitCost: 0.90,  unit: 'un',  label: 'Nivelador de pata'     },   // M8/5-16" R$ 3,4–6,3 → R$ 5
}

// ★ 2026-12-31 (T2) — tipo de BOM del motor → clave de HARDWARE_MATRIX. Cualquier otro tipo del BOM sigue «sin precio».
const EXTRA_BOM_PRICE = {
  'Pistón a Gas':      'gas_piston',
  'Herraje Elevable':  'lift_set',
  'Cabideiro Oval':    'hanging_rod',     // por METRO: largo real de cada tubo (lengthMm; si falta, se lee de la descripción)
  'Suporte Cabideiro': 'rod_support',
  'Pe Nivelador':      'leveler',
}
/** Largo en mm de un tubo de cabideiro del BOM (campo lengthMm o «… x 579mm» de la descripción); 0 si no se puede saber. */
function rodLengthMm(h) {
  const n = Number(h && h.lengthMm)
  if (n > 0) return n
  const m = /x\s*(\d{3,5})\s*mm/i.exec(String((h && h.description) || ''))
  return m ? Number(m[1]) : 0
}
/** ¿Esta entrada del BOM tiene precio en el catálogo? (el tubo sin largo conocido NO: sigue «sin precio»). */
export function isExtraPriced(h) {
  if (!h || !EXTRA_BOM_PRICE[h.type] || !(Number(h.quantity) > 0)) return false
  return h.type === 'Cabideiro Oval' ? rodLengthMm(h) > 0 : true
}
/** Cantidad cobrable de una entrada: unidades, o metros lineales en el tubo. */
export function extraQty(h) {
  return h.type === 'Cabideiro Oval' ? (Number(h.quantity) * rodLengthMm(h)) / 1000 : Number(h.quantity)
}
/** Herrajes extra con precio de un BOM: [{type, key, qty, unit, unitPrice}] agregado por tipo (qty ya en la unidad de cobro). */
export function extraHardwareLines(bom) {
  const acc = new Map()
  for (const h of (Array.isArray(bom) ? bom : [])) {
    if (!isExtraPriced(h)) continue
    const key = EXTRA_BOM_PRICE[h.type], mat = HARDWARE_MATRIX[key]
    const cur = acc.get(h.type) || { type: h.type, key, qty: 0, unit: mat.unit, unitPrice: mat.unitCost }
    cur.qty += extraQty(h)
    acc.set(h.type, cur)
  }
  return [...acc.values()]
}

// ─── OVERHEAD Y MARGEN ────────────────────────────────────────────
// Rótulo de la línea de bancada en el desglose (ES/PT lo comparten; la UI traduce el EN).
const COUNTERTOP_LINE_LABEL = 'Bancada (externa)'
const OVERHEAD_RATE  = 0.12   // 12% costos operativos
const MARGIN_RATE    = 0.35   // 35% margen comercial
// ★ R3A (ajustes · 2) — 8,73 USD/m² sobre el ÁREA DEL DESPIECE. Ancla: calibrada para conservar la mano de obra del
//   dorado ($ 42,11) al pasar de envolvente (2,34 m² × 18) a despiece (4,82 m²); recalibrar con datos de taller en Fase 4.
const LABOR_PER_M2   = 8.73
// Módulos SIN despiece (proyectos viejos) siguen sobre envolvente: ahí la tarifa calibrada original (18 USD/m²) es la coherente.
const LABOR_PER_M2_ENVELOPE = 18.00

// ─── INFERENCIA DE HERRAJES POR TIPO DE MÓDULO ───────────────────
// Cada entrada define cuántas puertas/cajones/estantes tiene por defecto
const MODULE_HARDWARE_PROFILE = {
  // ─ COCINA — BASES ────────────────────────────────────
  'COCINA_BASE_PUERTA':        { doors: 2, drawers: 0, shelves: 1, handles: 2 },
  'COCINA_BASE_CAJONES':       { doors: 0, drawers: 3, shelves: 0, handles: 3 },
  'COCINA_FREGADERO':          { doors: 2, drawers: 0, shelves: 0, handles: 2 },
  'COCINA_TORRE':              { doors: 2, drawers: 2, shelves: 3, handles: 4 },

  // ─ COCINA — AÉREOS (wall-mounted) ────────────────────
  'COCINA_AEREO':              { doors: 2, drawers: 0, shelves: 2, handles: 2 },
  'AEREO_COCINA_PUERTAS':      { doors: 2, drawers: 0, shelves: 1, handles: 2, wallPlugs: 4 },
  'AEREO_COCINA_ABERTO':       { doors: 0, drawers: 0, shelves: 2, handles: 0, wallPlugs: 4 },
  'AEREO_COCINA_ESQUINERO':    { doors: 1, drawers: 0, shelves: 2, handles: 1, wallPlugs: 4 },

  // ─ BAÑO — BASES ──────────────────────────────────────
  'BAÑO_VANITORY':             { doors: 2, drawers: 1, shelves: 1, handles: 3 },

  // ─ BAÑO — AÉREOS ─────────────────────────────────────
  'BAÑO_AEREO':                { doors: 2, drawers: 0, shelves: 1, handles: 2, wallPlugs: 4 },
  'AEREO_BANHEIRO_ESPELHO':    { doors: 1, drawers: 0, shelves: 2, handles: 1, wallPlugs: 4 },
  'AEREO_BANHEIRO_ABERTO':     { doors: 0, drawers: 0, shelves: 3, handles: 0, wallPlugs: 4 },

  // ─ SALA — AÉREOS ─────────────────────────────────────
  'SALA_TV':                   { doors: 2, drawers: 2, shelves: 3, handles: 4 },
  'SALA_APARADOR':             { doors: 2, drawers: 0, shelves: 3, handles: 2 },
  'AEREO_SALA_TV':             { doors: 0, drawers: 0, shelves: 2, handles: 0, wallPlugs: 6 },
  'AEREO_SALA_PRATELEIRA':     { doors: 0, drawers: 0, shelves: 1, handles: 0, wallPlugs: 4 },
  'AEREO_SALA_APARADOR_ALTO':  { doors: 2, drawers: 0, shelves: 2, handles: 2, wallPlugs: 4 },

  // ─ CUARTO / DORMITÓRIO ───────────────────────────────
  'CUARTO_ROPERO':             { doors: 2, drawers: 0, shelves: 4, handles: 2 },
  'CUARTO_CAJONERA':           { doors: 0, drawers: 4, shelves: 0, handles: 4 },
  'CUARTO_ESTANTE':            { doors: 0, drawers: 0, shelves: 5, handles: 0 },
  'AEREO_DORMITORIO_CABECERA': { doors: 0, drawers: 0, shelves: 2, handles: 0, wallPlugs: 4 },

  // ─ DEFAULT (módulo desconocido) ───────────────────────
  'DEFAULT':                   { doors: 1, drawers: 0, shelves: 2, handles: 1 },
  // ★ ADITIVO F2 2026-10-29 — panel plano suelto: cero herrajes. Sin esta entrada
  //   caía en DEFAULT y cotizaba 1 puerta + 2 repisas + 1 tirador inexistentes.
  'PANEL':                     { doors: 0, drawers: 0, shelves: 0, handles: 0 },
  // ★ ADITIVO 2026-10-29 — base con regrueso: 4 puertas cava 45, sin tiradores
  //   (puxar manual) y sin repisas. Las bisagras sí se cotizan.
  'BASE_REGRUESO':             { doors: 4, drawers: 0, shelves: 0, handles: 0 },
}

/**
 * Obtiene el perfil de herrajes para un módulo dado.
 * Intenta hacer match exacto → match parcial → DEFAULT.
 */
function getHardwareProfile(moduleType = '') {
  const key = moduleType.toUpperCase().replace(/\s+/g, '_')
  if (MODULE_HARDWARE_PROFILE[key]) return MODULE_HARDWARE_PROFILE[key]

  // Match parcial: busca la primera key que contenga el tipo
  const partial = Object.keys(MODULE_HARDWARE_PROFILE).find(k =>
    key.includes(k.split('_')[0]) || k.includes(key.split('_')[0])
  )
  return MODULE_HARDWARE_PROFILE[partial] || MODULE_HARDWARE_PROFILE['DEFAULT']
}

// ─── CÁLCULO DE m² DE UN MÓDULO ──────────────────────────────────
/**
 * Calcula el área total de paneles estructurales de un módulo (m²).
 * Incluye: 2 laterales + techo + base + fondo (sin puertas, que son herraje).
 *
 * @param {Object} cfg  - configuration del módulo
 * @returns {number}    - m² totales
 */
function calcPanelAreaM2(cfg) {
  const W = (cfg.width  || 600) / 1000   // mm → m
  const H = (cfg.height || 720) / 1000
  const D = (cfg.depth  || 580) / 1000

  // ★ ADITIVO F2 2026-10-29 — un panel plano suelto es UNA cara de MDF.
  //   Sin este branch se facturaba como carcasa (2 laterales + techo + base +
  //   fondo), es decir ~3-4× el área real.
  if (cfg.moduleType === 'panel') return W * H

  const sides    = 2 * (H * D)           // 2 laterales
  const topBase  = 2 * (W * D)           // techo + base
  const back     = W * H                 // fondo
  const dividers = (cfg.dividers || 0) * (H * D)

  return sides + topBase + back + dividers
}

/**
 * Área real de las piezas de una topología que no sigue la fórmula de carcasa
 * (p. ej. base_regrueso: tampo de 2 capas, regrueso lateral, zócalo, etc.).
 * Usa el despiece como fuente autoritativa — es lo que se corta.
 */
function calcPiecesAreaM2(pieces = []) {
  if (!Array.isArray(pieces) || pieces.length === 0) return 0
  return pieces.reduce((sum, p) => {
    const w = Number(p.width) || 0
    const h = Number(p.height) || 0
    return sum + (w * h) / 1e6
  }, 0)
}

/**
 * ★ Ronda 2A · T6 (B8) — HERRAJES DESDE EL DISEÑO REAL.
 * Antes las cantidades salían de un perfil fijo por tipo de módulo (p. ej. un balcão de 3 gavetas sin puertas
 * caía en «COCINA_BASE_PUERTA»: 0 correderas, 4 pinos de una repisa inexistente, 2 manijas). Ahora, si el diseño
 * trae el BOM del motor (`mod.hardware`, generado de las piezas reales), las cantidades salen de ahí:
 *   · correderas = pares del BOM («Corredica Telescopica»: 1 par por frente de gaveta REAL)
 *   · bisagras   = unidades del BOM («Dobradica»: por hoja abatible REAL, 2/3/4 según su alto)
 *   · pinos      = pinos del BOM (4 por repisa real)
 *   · manijas    = 1 por frente real (gaveta + hoja abatible) cuando el diseño lleva tirador externo
 *                  (handleType standard/bar, sin cava 45°/CNC/interna). Push y gola no son manijas del catálogo.
 * Precios unitarios: HARDWARE_MATRIX (catálogo vigente). Sin BOM (módulos viejos) se usa el perfil estimado.
 * @returns {{hinges:number, slides:number, handles:number, shelfPins:number}|null}
 */
function hardwareFromDesign(mod, cfg) {
  const bom = Array.isArray(mod && mod.hardware) ? mod.hardware : null
  if (!bom) return null
  const sum = (type) => bom.filter(h => h && h.type === type).reduce((a, h) => a + (Number(h.quantity) || 0), 0)
  const pieces = Array.isArray(mod.pieces) ? mod.pieces : []
  const qty = (p) => Math.max(1, Number(p.quantity) || 1)
  const drawerFronts = pieces.filter(p => p.type === 'drawer_front').reduce((a, p) => a + qty(p), 0)
  const hingedLeaves = pieces.filter(p => p.type === 'standard_door' && !String(p.name || '').startsWith('Puerta elevable')).reduce((a, p) => a + qty(p), 0)
  const externalHandle = ['standard', 'bar'].includes(cfg.handleType || 'standard') && !cfg.puxadorCava45
  const drawerHandle = externalHandle && (!cfg.drawerFrontStyle || cfg.drawerFrontStyle === 'flat')
  const doorHandle = externalHandle && cfg.doorType !== 'sliding' && !cfg.puxadorCavaAereo
  return {
    hinges: sum('Dobradica'),
    slides: sum('Corredica Telescopica'),
    shelfPins: sum('Pino para Prateleira'),
    handles: (drawerHandle ? drawerFronts : 0) + (doorHandle ? hingedLeaves : 0),
    extras: extraHardwareLines(bom),   // ★ T2: pistones, herraje elevable, cabideiro, soportes, niveladores
  }
}

/**
 * Calcula el área de encimera si el módulo la tiene (m²).
 */
function calcCountertopAreaM2(cfg) {
  if (!cfg.hasCountertop) return 0
  const W = (cfg.width || 600) / 1000
  const D = (cfg.depth || 580) / 1000
  return W * D
}


// ★ Fase 3 · R3A · T1 — MATERIAL DEL DISEÑO, SIN FALLBACK (camino por despiece).
//   El precio de cada pieza es el de SU material (el del diseño: configuration.materialId). Un id ausente o que no
//   está en el catálogo NO se sustituye en silencio por MDF 18: el módulo queda sin precio de material y la
//   cotización lo declara en `warnings` (code MATERIAL_UNPRICED) y en `complete: false`.
function resolveDesignMaterial(cfg) {
  const id = cfg.materialId || cfg.material
  if (!id) return { id: null, material: null }
  const material = MATERIALS_DB.find(m => m.id === id) || null
  return { id, material }
}

/** Precio por metro lineal del tapacanto del diseño (`configuration.edgeBandingType`, por defecto 'thin' como el motor). */
function resolveEdgePricePerM(cfg) {
  const type = cfg.edgeBandingType || 'thin'
  const price = EDGE_BANDING_COSTS[type]
  return price === undefined ? { type, price: null } : { type, price }
}

// ─── MOTOR PRINCIPAL ─────────────────────────────────────────────
/**
 * Calcula la cotización completa a partir del array de módulos.
 *
 * @param {Array}  modules   - Estado actual de módulos en App.jsx
 * @param {number} [margin]  - Margen comercial override (0–1)
 * @returns {QuoteResult}
 */
export function calculateQuote(modules = [], margin = MARGIN_RATE) {
  if (!modules || modules.length === 0) {
    return createEmptyQuote()
  }

  // Acumuladores por material
  const materialMap = {}   // { materialId: { name, m2, cost } }
  let totalHinges       = 0
  let totalDrawerSlides = 0
  let totalHandles      = 0
  let totalCountertopM2 = 0
  let totalShelfPins    = 0     // ★ T6: pinos (del BOM real o 4 por repisa estimada)
  const extrasMap = new Map()   // ★ T2: tipo → { type, key, qty, unit, unitPrice } (sólo módulos con BOM real)
  let designModules = 0, estimatedModules = 0   // ★ T6: de dónde salen las cantidades de herrajes
  let totalLaborCost    = 0
  let totalEdgeMeters   = 0     // ★ R3A · T1: metros lineales de tapacanto (de los bordes canteados de cada pieza)
  let totalEdgeCost     = 0
  const edgeTypes       = new Set()
  const warnings        = []
  const moduleTrace     = []    // ★ R3A: rastro por módulo (de dónde sale cada importe)
  let piecesModules = 0, envelopeModules = 0

  modules.forEach(mod => {
    if (!mod || !mod.configuration) return

    const cfg        = mod.configuration
    const hasPieces  = Array.isArray(mod.pieces) && mod.pieces.length > 0

    // 1. Material, tapacanto y mano de obra.
    let panelM2, bodyM2, panelCost, matKey, matName, matCostPerM2, edgeM = 0, edgeCost = 0, backCostForTrace = 0
    if (hasPieces) {
      // ★ R3A · T1 — DESDE EL DESPIECE: área bruta de cada pieza × precio del material del diseño (sin fallback);
      //   tapacanto por los bordes realmente canteados de cada pieza. Lo que se cotiza es lo que se corta.
      piecesModules++
      const sum = summarizePieces(mod.pieces)
      const { id: dId, material: dMat } = resolveDesignMaterial(cfg)
      panelM2 = sum.areaM2; bodyM2 = sum.bodyAreaM2
      matKey = dId || 'sin_material'
      // Cuerpo: material del diseño (sin fallback)
      if (dMat) {
        matName = dMat.fallback; matCostPerM2 = getMaterialCostPerM2(dMat); panelCost = sum.bodyAreaM2 * matCostPerM2
      } else {
        matName = dId ? `${dId} (sin precio)` : 'Sin material'; matCostPerM2 = 0; panelCost = 0
        warnings.push({ code: 'MATERIAL_UNPRICED', moduleId: mod.id || null, materialId: dId, message: dId ? `Material "${dId}" no está en el catálogo: el módulo no suma costo de material.` : 'El diseño no declara material: el módulo no suma costo de material.' })
      }
      // ★ R3A (ajustes · 1) — piezas de fondo (6 mm): precio del material de fondo del catálogo; si falta → MATERIAL_UNPRICED.
      if (sum.backAreaM2 > 0) {
        const backPrice = HARDWARE_MATRIX.back_panel && Number.isFinite(HARDWARE_MATRIX.back_panel.unitCost) ? HARDWARE_MATRIX.back_panel.unitCost : null
        if (!materialMap.fondo_hdf) materialMap.fondo_hdf = { name: BACK_PANEL_LABEL, costPerM2: backPrice || 0, m2: 0, cost: 0 }
        materialMap.fondo_hdf.m2 += sum.backAreaM2
        if (backPrice !== null) {
          const backCost = sum.backAreaM2 * backPrice
          materialMap.fondo_hdf.cost += backCost
          backCostForTrace = backCost
        } else {
          warnings.push({ code: 'MATERIAL_UNPRICED', moduleId: mod.id || null, materialId: 'fondo', message: 'El material de fondo no tiene precio en el catálogo: las piezas de fondo no suman costo de material.' })
        }
      }
      const edgePrice = resolveEdgePricePerM(cfg)
      edgeM = sum.edgeMeters
      if (edgePrice.price === null && edgeM > 0) {
        warnings.push({ code: 'EDGE_UNPRICED', moduleId: mod.id || null, edgeBandingType: edgePrice.type, message: `Tipo de tapacanto "${edgePrice.type}" sin precio en catálogo: el módulo no suma costo de canto.` })
      } else {
        edgeCost = edgeM * (edgePrice.price || 0)
        edgeTypes.add(edgePrice.type)
      }
      totalEdgeMeters += edgeM
      totalEdgeCost   += edgeCost
    } else {
      // Sin despiece (proyecto viejo / módulo sin motor): se conserva la envolvente y se declara.
      envelopeModules++
      const materialId = cfg.material || cfg.materialId || 'mdf_18'
      const material   = getMaterialById(materialId)
      matKey = materialId; matName = material.fallback; matCostPerM2 = getMaterialCostPerM2(material)
      panelM2 = (cfg.moduleType === 'base_regrueso' && Array.isArray(mod.pieces) && mod.pieces.length)
        ? calcPiecesAreaM2(mod.pieces)
        : calcPanelAreaM2(cfg)
      panelCost = panelM2 * matCostPerM2; bodyM2 = panelM2
    }

    // Acumula por material
    if (!materialMap[matKey]) {
      materialMap[matKey] = { name: matName, costPerM2: matCostPerM2, m2: 0, cost: 0 }
    }
    materialMap[matKey].m2   += bodyM2
    materialMap[matKey].cost += panelCost

    moduleTrace.push({
      id: mod.id || null, source: hasPieces ? 'pieces' : 'envelope', materialId: matKey,
      areaM2: round2(panelM2), materialCost: round2(panelCost + backCostForTrace), edgeMeters: round2(edgeM), edgeCost: round2(edgeCost),
      laborCost: round2(panelM2 * (hasPieces ? LABOR_PER_M2 : LABOR_PER_M2_ENVELOPE)),
    })

    // 2. Herrajes — infiere por tipo de módulo
    const moduleType = (
      cfg.moduleType ||
      cfg.type       ||
      mod.type       ||
      'DEFAULT'
    )
    const profile = getHardwareProfile(moduleType)
    const fromDesign = hardwareFromDesign(mod, cfg)
    if (fromDesign) {
      // ★ Ronda 2A · T6 (B8): cantidades derivadas del diseño real (ver hardwareFromDesign).
      designModules++
      totalHinges       += fromDesign.hinges
      totalDrawerSlides += fromDesign.slides
      totalHandles      += fromDesign.handles
      totalShelfPins    += fromDesign.shelfPins
      for (const e of fromDesign.extras) {
        const cur = extrasMap.get(e.type)
        if (cur) cur.qty += e.qty
        else extrasMap.set(e.type, { ...e })
      }
    } else {
      estimatedModules++
      // ★ ADITIVO 2026-10-29 — en base_regrueso el número de hojas es variable
      //   (1–4); el perfil fijo de 4 mentiría si el usuario cambia numDoors.
      const doorCount = cfg.moduleType === 'base_regrueso'
        ? Math.max(1, Math.min(4, Number(cfg.numDoors) || 4))
        : profile.doors

      // ★ 2026-12-27 (Tarea 6 · B): herrajes coherentes con el diseño. El perfil por tipo de módulo sigue
      //   siendo la fuente de las cantidades (decisión de catálogo, sin cambiar), pero un módulo que declara
      //   NO tener puertas no cobra bisagras, y sin puertas ni gavetas no cobra manijas/tiradores.
      const noDoors   = cfg.hasDoors === false || (cfg.numDoors !== undefined && cfg.numDoors !== null && Number(cfg.numDoors) === 0)
      const noDrawers = cfg.numDrawers !== undefined && cfg.numDrawers !== null && Number(cfg.numDrawers) === 0
      totalHinges       += noDoors ? 0 : doorCount * 2   // 2 bisagras por puerta
      totalDrawerSlides += profile.drawers           // 1 par de correderas por cajón
      totalHandles      += (noDoors && noDrawers) ? 0 : profile.handles
      totalShelfPins    += profile.shelves * 4           // 4 pinos/estante
    }

    // 3. Encimera
    totalCountertopM2 += calcCountertopAreaM2(cfg)

    // 4. Mano de obra por m² de panel
    totalLaborCost += panelM2 * (hasPieces ? LABOR_PER_M2 : LABOR_PER_M2_ENVELOPE)
  })

  // ─── COSTOS DE MATERIALES ─────────────────────────────────────
  const materialCost = Object.values(materialMap)
    .reduce((sum, m) => sum + m.cost, 0)

  // ─── COSTOS DE HERRAJES ───────────────────────────────────────
  const hingesCost       = totalHinges       * HARDWARE_MATRIX.hinge.unitCost
  const slidesCost       = totalDrawerSlides * HARDWARE_MATRIX.drawer_slide.unitCost
  const handlesCost      = totalHandles      * HARDWARE_MATRIX.handle.unitCost
  const shelfPinsCost    = totalShelfPins    * HARDWARE_MATRIX.shelf_pin.unitCost
  const countertopCost   = totalCountertopM2 * HARDWARE_MATRIX.countertop.unitCost
  // ★ Ronda 2A · T1 (A3) — la bancada es una LÍNEA PROPIA («Bancada (externa)»): ya no se suma al total de
  //   herrajes ni se mezcla con el material. Sigue entrando en subtotal/overhead/margen (mismo precio final
  //   cuando el interruptor está activado); con el interruptor apagado no hay línea y no cuesta nada.
  // ★ T2: cada herraje extra se redondea a centavos una vez y el total de herrajes se suma desde esos centavos.
  const extras = [...extrasMap.values()].map(e => ({ type: e.type, key: e.key, qty: round2(e.qty), unit: e.unit, unitPrice: e.unitPrice, cost: round2(e.qty * e.unitPrice) }))
  const extrasCost = extras.reduce((a, e) => a + e.cost, 0)
  const hardwareCost     = hingesCost + slidesCost + handlesCost + shelfPinsCost + extrasCost

  // ─── SUBTOTAL + OVERHEAD ─────────────────────────────────────
  // ★ 2026-12-27 (Tarea 6 · B) — REGLA DE REDONDEO: cada componente se redondea a CENTAVOS una sola vez y
  //   los totales se suman desde esos centavos, así el desglose cuadra exacto:
  //     materiales + herrajes + mano de obra = subtotal · subtotal + overhead = costo base
  //     costo base + margen = precio final.  (Antes la UI rotulaba «Costo base» al subtotal sin overhead.)
  // materiales: suma de las filas YA redondeadas (así cuadra con lo que lista el desglose por material)
  const materialC  = round2(Object.values(materialMap).reduce((sum, m) => sum + round2(m.cost), 0))
  const hardwareC  = round2(hardwareCost)
  const countertopC = round2(countertopCost)
  const laborC     = round2(totalLaborCost)
  const edgeC      = round2(totalEdgeCost)   // ★ R3A · T1: tapacanto, línea propia
  const subtotal   = round2(materialC + edgeC + hardwareC + countertopC + laborC)
  const overheadCost = round2((materialCost + totalEdgeCost + hardwareCost + countertopCost + totalLaborCost) * OVERHEAD_RATE)
  const costBase   = round2(subtotal + overheadCost)

  // ─── PRECIO FINAL CON MARGEN ─────────────────────────────────
  const finalPrice   = round2(costBase / (1 - margin))
  const marginAmount = round2(finalPrice - costBase)

  return {
    // ── Detalle de materiales ──────────────────────────────────
    materials: Object.entries(materialMap).map(([id, m]) => ({
      id,
      name:      m.name,
      m2:        round2(m.m2),
      costPerM2: m.costPerM2,
      cost:      round2(m.cost),
    })),
    totalMaterialM2:   round2(Object.values(materialMap).reduce((s, m) => s + m.m2, 0)),
    materialTotal:     materialC,
    // ★ R3A: de dónde sale el material/canto — 'pieces' (despiece real) · 'envelope' (módulos viejos sin despiece) · 'mixed'
    materialSource:    envelopeModules === 0 ? 'pieces' : (piecesModules === 0 ? 'envelope' : 'mixed'),

    // ── Tapacanto: línea propia (metros lineales de los bordes canteados × precio/m del tipo de cinta) ──
    edgeBanding: { meters: round2(totalEdgeMeters), unit: 'm', cost: edgeC, types: [...edgeTypes] },

    // ── Herrajes ──────────────────────────────────────────────
    hardware: {
      hinges:       { qty: totalHinges,                 unit: 'un',  cost: round2(hingesCost)    },
      drawerSlides: { qty: totalDrawerSlides,            unit: 'par', cost: round2(slidesCost)   },
      handles:      { qty: totalHandles,                 unit: 'un',  cost: round2(handlesCost)  },
      shelfPins:    { qty: totalShelfPins,               unit: 'un',  cost: round2(shelfPinsCost)},
      extras,   // ★ T2: [{type, key, qty, unit, unitPrice, cost}] — ya incluidos en `total`
      total:        hardwareC,
      // ★ T6: 'design' = cantidades del BOM real · 'estimate' = perfil por tipo (módulos sin BOM) · 'mixed'
      source:       estimatedModules === 0 ? 'design' : (designModules === 0 ? 'estimate' : 'mixed'),
    },

    // ── Bancada (externa): línea propia, fuera de materiales y de herrajes ──
    countertop: { m2: round2(totalCountertopM2), unit: 'm²', cost: countertopC, label: COUNTERTOP_LINE_LABEL },

    // ── Costos finales ────────────────────────────────────────
    labor:        laborC,
    overhead:     overheadCost,
    subtotal:     subtotal,
    costBase:     costBase,
    marginRate:   margin,
    marginAmount: marginAmount,
    finalPrice:   finalPrice,

    // ── Meta ──────────────────────────────────────────────────
    modules:  moduleTrace,
    warnings,
    complete: warnings.length === 0,
    moduleCount: modules.filter(m => m && m.configuration).length,
    currency:    'USD',
    timestamp:   Date.now(),
  }
}

/** Cotización vacía para estado inicial */
function createEmptyQuote() {
  return {
    materials:       [],
    totalMaterialM2: 0,
    hardware:        { hinges: { qty:0, cost:0 }, drawerSlides: { qty:0, cost:0 }, handles: { qty:0, cost:0 }, shelfPins: { qty:0, cost:0 }, total: 0 },
    countertop:      { m2: 0, unit: 'm²', cost: 0, label: COUNTERTOP_LINE_LABEL },
    edgeBanding:     { meters: 0, unit: 'm', cost: 0, types: [] },
    materialSource:  'pieces',
    modules:         [],
    warnings:        [],
    complete:        true,
    labor:           0,
    overhead:        0,
    subtotal:        0,
    costBase:        0,
    materialTotal:   0,
    marginRate:      MARGIN_RATE,
    marginAmount:    0,
    finalPrice:      0,
    moduleCount:     0,
    currency:        'USD',
    timestamp:       Date.now(),
  }
}

function round2(n) {
  return Math.round((n || 0) * 100) / 100
}

// ─── EXPORTS ─────────────────────────────────────────────────────
export { MARGIN_RATE, OVERHEAD_RATE, LABOR_PER_M2, LABOR_PER_M2_ENVELOPE, MODULE_HARDWARE_PROFILE, HARDWARE_MATRIX, calcPiecesAreaM2 }
