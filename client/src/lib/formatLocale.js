/**
 * Orbin AI — Formatos por IDIOMA ELEGIDO (UX-1 Parte 2 · Bloque B). SOLO PRESENTACIÓN.
 *
 * Una única fuente para fechas, horas, números y moneda: leen el idioma ACTIVO de la app
 * (PT / ES / EN), nunca el del sistema operativo ni un 'pt-BR' fijo.
 *
 * Nada de acá toca la SSOT (mm) ni el cálculo de precios: solo cómo se muestra un valor ya calculado.
 */

export const SUPPORTED_LANGS = ['PT', 'ES', 'EN']

// Locale BCP-47 por idioma de la app. ES = Hispanoamérica (coma decimal, como el caso dorado «180,71»).
export const LOCALE_BY_LANG = { PT: 'pt-BR', ES: 'es-CL', EN: 'en-US' }

/** 'pt-BR' / 'es' / 'EN' / undefined → 'PT' | 'ES' | 'EN' (fallback PT). */
export function normalizeLang(lang) {
  const k = String(lang || '').toUpperCase().slice(0, 2)
  return SUPPORTED_LANGS.includes(k) ? k : 'PT'
}

export function localeOf(lang) {
  return LOCALE_BY_LANG[normalizeLang(lang)]
}

// Fechas/horas: es-ES escribe 28/12/2026 y reloj de 24 h (es-CL usa guiones y «a. m.»); los NÚMEROS siguen en es-CL.
export const DATE_LOCALE_BY_LANG = { PT: 'pt-BR', ES: 'es-ES', EN: 'en-US' }
const dateLocaleOf = (lang) => DATE_LOCALE_BY_LANG[normalizeLang(lang)]

/**
 * Idioma inicial de la PRIMERA visita a partir de `navigator.language(s)`:
 * pt-* → PT, es-* → ES, en-* → EN, cualquier otro → PT.
 * @param {{language?:string, languages?:readonly string[]}} [nav]
 */
export function detectLangFromNavigator(nav) {
  const raw = String((nav && ((nav.languages && nav.languages[0]) || nav.language)) || '').toLowerCase()
  if (raw.startsWith('pt')) return 'PT'
  if (raw.startsWith('es')) return 'ES'
  if (raw.startsWith('en')) return 'EN'
  return 'PT'
}

/**
 * Idioma inicial de la app. La preferencia guardada (`orbin_lang`) SIEMPRE gana a la autodetección;
 * sin preferencia (o con un valor que no es PT/ES/EN) sale de `navigator.language`.
 * @param {{getItem:(k:string)=>string|null}|null} storage
 * @param {{language?:string, languages?:readonly string[]}} [nav]
 */
export function resolveInitialLang(storage, nav) {
  let saved = null
  try { saved = storage ? storage.getItem('orbin_lang') : null } catch { saved = null }
  if (saved && SUPPORTED_LANGS.includes(saved)) return saved
  return detectLangFromNavigator(nav)
}

const asDate = (d) => (d instanceof Date ? d : new Date(d ?? Date.now()))

/** 28/12/2026 (PT/ES) · 12/28/2026 (EN) */
export function formatDate(d, lang) {
  return asDate(d).toLocaleDateString(dateLocaleOf(lang), { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Fecha + hora corta en el idioma elegido. */
export function formatDateTime(d, lang) {
  return asDate(d).toLocaleString(dateLocaleOf(lang), {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function formatTime(d, lang) {
  return asDate(d).toLocaleTimeString(dateLocaleOf(lang), { hour: '2-digit', minute: '2-digit' })
}

/** Número con separadores del idioma elegido. Sin `opts` conserva el redondeo de `toLocaleString()` (máx. 3 decimales). */
export function formatNumber(n, lang, opts) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return String(n)
  return n.toLocaleString(localeOf(lang), opts)
}

/**
 * Moneda con el separador decimal del idioma elegido. La MONEDA no cambia con el idioma (el motor cotiza en USD):
 * cambia cómo se escribe. PT → «$ 180,71» · ES → «$180,71» · EN → «$180.71».
 */
export function formatMoney(value, lang, { currency = 'USD', decimals = 2 } = {}) {
  try {
    return new Intl.NumberFormat(localeOf(lang), {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    }).format(value)
  } catch {
    return `${currency} ${Number(value).toFixed(decimals)}`
  }
}

/**
 * Espesor de pieza para mostrar. mm/cm → «18mm» (sin cambios: el espesor siempre se leyó en mm);
 * in → «0,71in» (2 decimales, locale del idioma). Los nombres comerciales de material («MDF 18mm») NO pasan por acá.
 */
export function formatThickness(mm, unit, lang) {
  if (mm == null) return '—'
  if (unit === 'in') return `${(Math.round((mm / 25.4) * 100) / 100).toFixed(2)}in`
  return `${mm}mm`
}
