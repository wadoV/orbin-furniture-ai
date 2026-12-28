/**
 * CANDADO — UX-1 Parte 2 · Bloque D: paridad TOTAL del catálogo PT/ES/EN.
 * Falla si falta CUALQUIER clave en un idioma (incluidas las del barrido de la Parte 2), si hay claves
 * vacías, si una plantilla pierde un {placeholder} al traducir, o si un archivo barrido usa t('clave')
 * que no existe en el catálogo.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { translations } from '../i18n.js'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const LANGS = ['PT', 'ES', 'EN']

test('paridad: PT, ES y EN tienen EXACTAMENTE las mismas claves', () => {
  const sets = Object.fromEntries(LANGS.map(l => [l, new Set(Object.keys(translations[l]))]))
  const all = new Set(LANGS.flatMap(l => [...sets[l]]))
  for (const l of LANGS) {
    const missing = [...all].filter(k => !sets[l].has(k))
    assert.deepEqual(missing, [], `${l} no tiene: ${missing.join(', ')}`)
  }
})

test('ninguna traducción está vacía', () => {
  for (const l of LANGS) {
    const empty = Object.entries(translations[l]).filter(([, v]) => typeof v === 'string' && v.trim() === '').map(([k]) => k)
    assert.deepEqual(empty, [], `${l}: valores vacíos en ${empty.join(', ')}`)
  }
})

test('los {placeholders} de cada clave son los mismos en los tres idiomas', () => {
  const ph = (s) => (String(s).match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join(',')
  const bad = []
  for (const k of Object.keys(translations.PT)) {
    const a = ph(translations.PT[k]), b = ph(translations.ES[k]), c = ph(translations.EN[k])
    if (a !== b || a !== c) bad.push(`${k}: PT[${a}] ES[${b}] EN[${c}]`)
  }
  assert.deepEqual(bad, [])
})

// Archivos barridos en la Parte 2: todo t('clave') literal debe existir en los tres idiomas.
const SWEPT = [
  'App.jsx', 'components/PricingDisplay.jsx', 'components/ResultPanel.jsx', 'components/CutListTable.jsx',
  'components/Header.jsx', 'components/GalleryCatalog.jsx', 'components/ImageToParametricPanel.jsx',
  'components/PresentationMode.jsx', 'components/UnsavedDesignModal.jsx', 'components/ProjectsPanel.jsx',
  'components/InputPanel.jsx', 'components/ChatPanel.jsx', 'components/ExportPanel.jsx', 'components/Viewer3D.jsx',
]
test('toda clave t(\'…\') de los archivos barridos existe en PT, ES y EN', () => {
  const missing = []
  for (const f of SWEPT) {
    const code = readFileSync(join(SRC, f), 'utf8')
    for (const m of code.matchAll(/\b(?:t|tr)\(\s*'([a-zA-Z0-9_]+)'\s*[,)]/g)) {
      for (const l of LANGS) if (!(m[1] in translations[l])) missing.push(`${f}: ${m[1]} (${l})`)
    }
  }
  assert.deepEqual([...new Set(missing)], [])
})

test('conteo de claves: igual en los tres idiomas y > 0 (el valor exacto va en el informe)', () => {
  const n = Object.keys(translations.PT).length
  assert.ok(n > 700)
  for (const l of LANGS) assert.equal(Object.keys(translations[l]).length, n, l)
})
