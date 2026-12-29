/**
 * Plural por clave (T5d). Mecanismo ÚNICO del catálogo: para una cantidad n se busca `<key>_one` cuando n === 1
 * y `<key>` (forma general) en cualquier otro caso (0, 2, 3…). Regla deliberadamente simple y explícita:
 * Intl.PluralRules da "one" para 0 en pt-BR ("0 porta"), que en un taller se lee mal.
 * Si falta `_one` en el idioma, se usa la forma general (nunca se pierde el texto).
 */
export function pluralKey(dict, key, n) {
  const k1 = `${key}_one`
  return Number(n) === 1 && dict && k1 in dict ? k1 : key
}

/** Resuelve la plantilla plural y sustituye {n} (y cualquier otra variable de `vars`). */
export function pluralText(dict, key, n, vars = {}) {
  const raw = dict?.[pluralKey(dict, key, n)] ?? key
  const all = { n, ...vars }
  return String(raw).replace(/\{([a-zA-Z0-9_]+)\}/g, (m, name) => (name in all ? String(all[name]) : m))
}
