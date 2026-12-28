'use strict'
// ── Nombre por defecto del proyecto (UX-1 P2 · Bloque A) ──────────────────────
// Criterio: el CLIENTE siempre manda `label` ya traducido desde su catálogo (clave
// `project_default_name`). Este fallback solo cubre clientes que no lo mandan; elige el
// idioma así: 1) `lang` del body (idioma elegido en la app) → 2) Accept-Language →
// 3) PT (default de la app). Plantillas y locale de fecha deben coincidir con el catálogo
// del cliente (lo verifica defaultProjectName.test.js). El servidor no traduce nada más.
const DEFAULT_PROJECT_NAME = {
  PT: { tpl: 'Projeto Modular {date}', locale: 'pt-BR' },
  ES: { tpl: 'Proyecto Modular {date}', locale: 'es-ES' },
  EN: { tpl: 'Modular Project {date}', locale: 'en-US' },
}
function resolveProjectLang(lang, acceptLanguage) {
  const norm = (v) => String(v || '').trim().toUpperCase().split(/[-_,;]/)[0]
  const a = norm(lang)
  if (DEFAULT_PROJECT_NAME[a]) return a
  const b = norm(acceptLanguage)
  if (DEFAULT_PROJECT_NAME[b]) return b
  return 'PT'
}
function defaultProjectName(lang, acceptLanguage, now = new Date()) {
  const L = resolveProjectLang(lang, acceptLanguage)
  const { tpl, locale } = DEFAULT_PROJECT_NAME[L]
  const date = now.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
  return tpl.replace('{date}', date)
}
module.exports = { DEFAULT_PROJECT_NAME, resolveProjectLang, defaultProjectName }
