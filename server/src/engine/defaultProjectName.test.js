/**
 * Orbin AI — Nombre por defecto del proyecto (UX-1 Parte 2 · Bloque A).
 * El servidor NO traduce: este fallback solo existe para clientes que no mandan `label`.
 * Criterio de idioma: body.lang → Accept-Language → PT. Para que no diverja del cliente,
 * plantilla y locale de fecha se comparan CONTRA el catálogo/formatter del cliente.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { getEsbuild, CLIENT_ROOT } = require('./clientBundle.helper')
const { DEFAULT_PROJECT_NAME, resolveProjectLang, defaultProjectName } = require('../utils/defaultProjectName')
const fs = require('node:fs')

function loadClient() {
  const out = getEsbuild().buildSync({
    stdin: { resolveDir: path.join(CLIENT_ROOT, 'src'), loader: 'js', contents: "export { translations } from './i18n.js'; export { DATE_LOCALE_BY_LANG, formatDate } from './lib/formatLocale.js'" },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', jsx: 'automatic',
    nodePaths: [path.join(CLIENT_ROOT, 'node_modules')],
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', out.outputFiles[0].text)(mod, mod.exports, require)
  return mod.exports
}

describe('nombre por defecto del proyecto (servidor)', () => {
  const C = loadClient()
  it('plantilla y locale de fecha coinciden con el catálogo y el formateador del cliente (PT/ES/EN)', () => {
    for (const L of ['PT', 'ES', 'EN']) {
      assert.equal(DEFAULT_PROJECT_NAME[L].tpl, C.translations[L].project_default_name, `${L}: plantilla distinta del catálogo`)
      assert.equal(DEFAULT_PROJECT_NAME[L].locale, C.DATE_LOCALE_BY_LANG[L], `${L}: locale de fecha distinto del cliente`)
    }
  })
  it('misma fecha, mismo texto que el cliente para una fecha fija', () => {
    const d = new Date(2026, 11, 28, 9, 6)
    for (const L of ['PT', 'ES', 'EN']) {
      const client = C.translations[L].project_default_name.replace('{date}', C.formatDate(d, L))
      assert.equal(defaultProjectName(L, undefined, d), client)
    }
  })
  it('criterio: body.lang gana; luego Accept-Language; default PT', () => {
    assert.equal(resolveProjectLang('EN', 'es-AR'), 'EN')
    assert.equal(resolveProjectLang(undefined, 'es-AR,es;q=0.9'), 'ES')
    assert.equal(resolveProjectLang('xx', 'fr-FR'), 'PT')
    assert.equal(resolveProjectLang(undefined, undefined), 'PT')
    assert.equal(resolveProjectLang('pt-BR'), 'PT')
  })
  it('la ruta usa el helper y ya no tiene el literal «Proyecto Modular»', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'routes', 'projects.js'), 'utf8')
    assert.ok(!/Proyecto Modular/.test(src), 'quedó el literal en routes/projects.js')
    assert.ok(/defaultProjectName\(lang,/.test(src), 'la ruta no llama al helper con el idioma del body')
  })
})
