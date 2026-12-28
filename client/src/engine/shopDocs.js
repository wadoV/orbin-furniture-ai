/**
 * Orbin AI — Utilidades COMPARTIDAS de los documentos de taller (Fase 1 · Ronda 1).
 * ─────────────────────────────────────────────────────────────────────────────
 * Un solo lugar para lo que antes cada documento resolvía por su cuenta y por eso se
 * desacordaban (auditoría Fase 1, 2026-12-28):
 *   · criterio de medida (BRUTO declarado en el papel)                       → A1/F-02
 *   · material único del diseño, sin fallback propio                          → A2/F-03
 *   · tipo de pieza / veta / canto LOCALIZADOS (mismo catálogo que pantalla)  → F-04
 *   · unidad elegida (mm/cm/in) aplicada igual que en pantalla                → F-05
 *   · código de etiqueta estable por TIPO (no por el nombre traducido)        → F-06
 *   · escala impresa real, sin redondeo                                       → F-17
 *
 * PURO: sin DOM ni React (se prueba con node --test). El catálogo es `translations` de i18n.js.
 */
import { translations } from '../i18n.js'
import { MATERIALS_DB } from '../data/materials.js'

const LANGS = ['PT', 'ES', 'EN']
export const normDocLang = (lang) => {
  const k = String(lang || '').trim().toUpperCase().split(/[-_]/)[0]
  return LANGS.includes(k) ? k : 'PT'
}
/** Texto del catálogo i18n (PT es el respaldo; nunca devuelve undefined). */
export const dt = (lang, key) => {
  const L = normDocLang(lang)
  return (translations[L] && translations[L][key]) || (translations.PT && translations.PT[key]) || key
}

// ── Tipo de pieza → clave del catálogo (misma fuente que la lista de pantalla) ──────────────────
const TYPE_KEY = {
  drawer_front: 'drawer_front_label',   // claves que la pantalla ya usaba
  standard_door: 'standard_door_label',
  bancada: 'bancada_label',
  door: 'ptype_door',
  lateral: 'ptype_lateral', tie_strip: 'ptype_tie_strip', piso: 'ptype_piso', base: 'ptype_piso',
  techo: 'ptype_techo', fondo: 'ptype_fondo', baseboard: 'ptype_baseboard',
  drawer_box: 'ptype_drawer_box', drawer_bottom: 'ptype_drawer_bottom',
  structural: 'ptype_structural',
  shelf: 'ptype_shelf', repisa: 'ptype_shelf', estante: 'ptype_shelf',
  divider: 'ptype_divider', divisor: 'ptype_divider',
  tamponado: 'ptype_tamponado', regrueso: 'ptype_regrueso',
  countertop: 'ptype_countertop', panel: 'ptype_panel',
}
/** Tipos que sabemos traducir (lo usa el test de cobertura contra los tipos que emite el motor). */
export const knownPieceTypes = () => Object.keys(TYPE_KEY)
/** Etiqueta localizada del tipo de pieza. Un tipo desconocido sale como «Pieza», nunca como token crudo. */
export function pieceTypeLabel(type, lang) {
  return dt(lang, TYPE_KEY[type] || 'ptype_other')
}

/** Veta localizada: horizontal/vertical/none (antes salían como token del motor). */
export function grainText(g, lang) {
  if (g === 'horizontal' || g === 'vertical') return dt(lang, `grain_${g}`)
  if (g === 'none') return dt(lang, 'grain_none')
  return g || '—'
}

/**
 * Letras de canto por borde — IGUALES a las de la pantalla (F frente · V verso · T tope · B base ·
 * E izq · D der). `all` sale localizado («Todos»/«All»), antes quedaba «All» en los tres idiomas.
 */
export function edgeLetters(eb, lang) {
  if (!eb || typeof eb !== 'object') return '—'
  if (eb.all) return dt(lang, 'cl_edge_all')
  const sides = []
  if (eb.front) sides.push('F')
  if (eb.back) sides.push('V')
  if (eb.top) sides.push('T')
  if (eb.bottom) sides.push('B')
  if (eb.left) sides.push('E')
  if (eb.right) sides.push('D')
  return sides.join('+') || '—'
}

// ── Unidad (misma conversión que PreferencesContext.mmToDisplay; acá sin React) ─────────────────
export const MM_PER_INCH = 25.4
/** mm → número de visualización (mm: idéntico; cm: /10; in: /25,4 a 2 decimales). Igual que la pantalla. */
export function dimNum(mm, unit) {
  if (typeof mm !== 'number' || !Number.isFinite(mm)) return mm
  if (unit === 'cm') return mm / 10
  if (unit === 'in') return Math.round((mm / MM_PER_INCH) * 100) / 100
  return mm
}
export const unitName = (unit) => (unit === 'cm' || unit === 'in' ? unit : 'mm')
/** «579.5 mm» / «22.81 in»: valor + unidad, para etiquetas y planos. */
export const dimWithUnit = (mm, unit) => `${dimNum(mm, unit)} ${unitName(unit)}`

/** Canto de una pieza «por borde»: «F+T · 0.5 mm» (o «sin canto»). */
export function edgeSpec(eb, edgeT, unit, lang) {
  const letters = edgeLetters(eb, lang)
  if (letters === '—') return dt(lang, 'doc_edge_none')
  const t = Number(edgeT) > 0 ? Number(edgeT) : null
  return t == null ? letters : `${letters} · ${dimWithUnit(t, unit)}`
}

// ── Criterio de medida y unidad declarados en cada documento ─────────────────────────────────────
export const criteriaLine = (lang) => dt(lang, 'doc_criteria_gross')
export const unitDeclaration = (lang, unit = 'mm') => `${dt(lang, 'doc_unit_label')}: ${unitName(unit)}`

// ── Material ÚNICO del diseño (A2/F-03) ──────────────────────────────────────────────────────────
const THICKNESS_SUFFIX = /\s*\d+([.,]\d+)?\s*mm$/i
/**
 * Material del diseño: lo que EMITE el motor (`configuration.materialId`/`materialName`).
 * Sin fallback a 'MDP': si el diseño no trae material se imprime «—» (honesto), no un valor inventado.
 * `family` es el nombre sin espesor («MDF»), porque el espesor es de cada pieza (6 mm del fondo ≠ 18 mm).
 */
export function materialInfo(cfg) {
  const c = cfg || {}
  const id = (typeof c.materialId === 'string' && c.materialId) || (typeof c.material === 'string' && c.material) || null
  const entry = id ? MATERIALS_DB.find(m => m.id === id) : null
  const fromCatalog = entry ? String(entry.fallback || entry.id).replace(THICKNESS_SUFFIX, '') : null
  const family = (typeof c.materialName === 'string' && c.materialName) || fromCatalog || null
  return { id, family }
}
/** «MDF 18 mm» para una pieza de ese espesor (con la unidad elegida). Sin material → «—». */
export function materialLabel(cfg, thicknessMM, unit = 'mm') {
  const { family } = materialInfo(cfg)
  if (!family) return '—'
  return Number(thicknessMM) > 0 ? `${family} ${dimWithUnit(Number(thicknessMM), unit)}` : family
}

// ── Códigos de etiqueta ESTABLES (F-06) ──────────────────────────────────────────────────────────
// Se derivan del TIPO de pieza del motor desde esta tabla fija, no del nombre traducido: el mismo
// diseño da los mismos códigos en PT, ES y EN. Un prefijo por significado: ninguno se comparte entre
// tipos distintos (antes `FFR` era rodapié y frente de gaveta a la vez). Sólo son sinónimos los tipos
// que son la misma pieza (divider/divisor, shelf/repisa/estante, door/standard_door).
export const LABEL_PREFIX = {
  lateral: 'LAT', divider: 'DIV', divisor: 'DIV', tie_strip: 'TRA',
  piso: 'PIS', base: 'PIS', techo: 'TET', fondo: 'FND', baseboard: 'ZOC',
  drawer_front: 'FGV', drawer_box: 'CGV', drawer_bottom: 'FCG',
  shelf: 'EST', repisa: 'EST', estante: 'EST',
  standard_door: 'PTA', door: 'PTA',
  bancada: 'BNC', regrueso: 'REG', tamponado: 'TMP', countertop: 'TPO', panel: 'PNL',
}
export const labelPrefixOf = (type) => LABEL_PREFIX[type] || 'PZA'
/**
 * Generador de códigos: `coder(moduleId, type)` → «MOD-LAT-01». Índice por OCURRENCIA dentro del
 * (módulo, tipo): la 2.ª pieza de tipo `lateral` es «-02» sea cual sea el idioma o el nombre.
 */
export function makeLabelCoder() {
  const count = {}
  return (moduleId, type) => {
    const prefix = labelPrefixOf(type)
    const mod = String(moduleId || 'MOD').toUpperCase()
    const key = `${mod}|${prefix}`
    count[key] = (count[key] || 0) + 1
    return `${mod}-${prefix}-${String(count[key]).padStart(2, '0')}`
  }
}

// ── Escala impresa REAL (F-17) ───────────────────────────────────────────────────────────────────
/** «1:7.6» — la razón calculada con un decimal; sin redondear a entero. Sin dato → «sin escala». */
export function scaleText(ratio, lang) {
  if (!(Number(ratio) > 0) || !Number.isFinite(Number(ratio))) return dt(lang, 'doc_scale_none')
  const r = Math.round(Number(ratio) * 10) / 10
  return `1:${Number.isInteger(r) ? r : r.toFixed(1)}`
}
