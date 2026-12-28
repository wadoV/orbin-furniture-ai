/**
 * CANDADO — UX-1 Parte 2 · Bloque D: anti-textos-fijos. ALCANCE HONESTO (no es un escáner general de JSX):
 *  1. El nombre por defecto «Proyecto Modular …» NO reaparece en sus 3 archivos originales
 *     (ProjectsPanel, App, server/routes/projects.js) y tampoco `toLocale*String()` sin locale en el cliente.
 *  2. Las etiquetas fijas del desglose de costos (PricingDisplay) no reaparecen.
 *  3. Archivos BARRIDOS: se buscan nodos de texto JSX (`>texto<`) y atributos visibles
 *     (title/aria-label/placeholder/alt/label="…") con letras. Todo lo que quede tiene que estar en la lista
 *     de EXCEPCIONES de abajo, con motivo. Un texto visible nuevo fuera del catálogo hace FALLAR el test; una
 *     excepción que ya no existe también falla (la lista no se pudre).
 *  Lo que NO cubre: cadenas dentro de template literals/props JS (`label: '…'`), textos armados en funciones,
 *  archivos fuera de la lista SWEPT. Para esos queda la regla de revisión + el test de paridad.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = join(SRC, '..', '..')
const read = (rel) => readFileSync(join(SRC, rel), 'utf8')

test('1a. nombre por defecto «Proyecto Modular» fuera de ProjectsPanel, App y routes/projects.js', () => {
  for (const f of [join(SRC, 'components/ProjectsPanel.jsx'), join(SRC, 'App.jsx'), join(ROOT, 'server/src/routes/projects.js')]) {
    assert.ok(!/Proyecto Modular/.test(readFileSync(f, 'utf8')), `reapareció «Proyecto Modular» en ${f}`)
  }
  assert.ok(/t\('project_default_name'\)/.test(read('components/ProjectsPanel.jsx')), 'ProjectsPanel debe usar el catálogo')
  assert.ok(/t\('project_label_modules'\)/.test(read('App.jsx')), 'App debe usar el catálogo para la etiqueta de guardado')
})

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) { if (n !== 'node_modules') walk(p, out) }
    else if (/\.(jsx?|mjs)$/.test(n) && !/\.test\./.test(n)) out.push(p)
  }
  return out
}

test('1b. ningún toLocale*String() sin locale en el cliente (todo pasa por lib/formatLocale)', () => {
  const bad = []
  for (const f of walk(SRC)) {
    const code = readFileSync(f, 'utf8')
    if (f.endsWith('formatLocale.js')) continue
    for (const m of code.matchAll(/\.toLocale(?:Date|Time)?String\(\s*\)/g)) bad.push(`${f.replace(SRC, '')}: ${m[0]}`)
  }
  assert.deepEqual(bad, [])
})

test('1c. ExportPanel ya no fija \'pt-BR\' para la fecha', () => {
  assert.ok(!/toLocaleDateString\('pt-BR'/.test(read('components/ExportPanel.jsx')))
})

test('2. etiquetas fijas del desglose de costos no reaparecen en PricingDisplay', () => {
  const code = read('components/PricingDisplay.jsx').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')   // sin comentarios
  for (const lit of ['Materiales', 'Herrajes', 'Bisagras', 'Correderas', 'Manijas', 'Total herrajes', 'Mano de obra',
    'Overhead (12%)', 'Costo base', 'Margen (', 'PRECIO VENTA', 'Encimera incluida', 'Preços atualizados', 'calculando…', 'móds', 'pç']) {
    assert.ok(!code.includes(lit), `reapareció la etiqueta fija «${lit}» en PricingDisplay`)
  }
  assert.ok(/formatMoney\(/.test(code), 'PricingDisplay debe formatear la moneda con el idioma elegido')
})

const L = 'A-Za-zÀ-ÿ'
function scan(code) {
  const out = []
  // sin comentarios (bloque y de línea) para no leer texto de documentación
  const src = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  // nodos de texto JSX, también multilínea: >texto<  (se excluyen = & | ( ) ; ? para no confundir con operadores JS)
  for (const m of src.matchAll(new RegExp(`>([^<>{}=&|();?]*[${L}]{3,}[^<>{}=&|();?]*)<`, 'g'))) out.push(m[1].replace(/\s+/g, ' ').trim())
  for (const m of src.matchAll(new RegExp(`\\b(?:title|aria-label|placeholder|alt|label)="([^"{}]*[${L}]{3,}[^"{}]*)"`, 'g'))) out.push(m[1])
  return out
}

// Excepciones declaradas, con motivo.
const ALLOWED = {
  'App.jsx': {
    'Error en el Motor Visual': 'ErrorBoundary es un class component: no puede usar el hook de idioma',
    'Reiniciar Aplicación': 'ErrorBoundary es un class component: no puede usar el hook de idioma',
  },
  'components/PresentationMode.jsx': { 'ORBIN SHOWROOM': 'nombre de marca' },
  'components/Header.jsx': { 'Orbin': 'nombre de marca', 'Furniture Engine': 'tagline de marca' },
  'components/ExportPanel.jsx': {
    'PRO CAD': 'nombre de plan', 'Ent': 'abreviatura del plan Enterprise', 'Ent.': 'abreviatura del plan Enterprise',
    'CNC': 'sigla técnica', '.PDF': 'extensión de archivo', '.CSV': 'extensión de archivo', '.DXF': 'extensión de archivo', '.DAE': 'extensión de archivo',
  },
}
const SWEPT = [
  'App.jsx', 'components/PricingDisplay.jsx', 'components/ResultPanel.jsx', 'components/CutListTable.jsx',
  'components/Header.jsx', 'components/GalleryCatalog.jsx', 'components/ImageToParametricPanel.jsx',
  'components/PresentationMode.jsx', 'components/UnsavedDesignModal.jsx', 'components/ProjectsPanel.jsx', 'components/ChatPanel.jsx',
  'components/ExportPanel.jsx', 'components/ValidationReport.jsx','components/DesignHealthPanel.jsx','components/CarpentryAdvisor.jsx','components/LayerTree.jsx','components/Viewer3D.jsx','components/InputPanel.jsx','components/DisabledReason.jsx','components/MemoryPanel.jsx','components/ConnectionBanner.jsx','components/UpgradePrompt.jsx',
]
test('3. archivos barridos: ningún texto visible fuera del catálogo (salvo excepciones con motivo)', () => {
  const problems = []
  for (const f of SWEPT) {
    const found = new Set(scan(read(f)))
    const allowed = ALLOWED[f] || {}
    for (const lit of found) if (!(lit in allowed)) problems.push(`${f}: texto fijo nuevo «${lit}» — pasalo al catálogo (PT/ES/EN) o declaralo con motivo`)
    for (const lit of Object.keys(allowed)) if (!found.has(lit)) problems.push(`${f}: la excepción «${lit}» ya no existe — quitala de la lista`)
  }
  assert.deepEqual(problems, [])
})

// UX-1 P2 fixes · Fix 2 — ternarios de DOS ramas («isPT ? portugués : español») dejan el español a los usuarios EN.
test('4. sin ternarios de dos idiomas en componentes (isPT ? a : b deja EN con español)', () => {
  const files = [...walk(join(SRC, 'components')), join(SRC, 'App.jsx')].filter(f => /\.jsx$/.test(f))
  const re = /(?<!:\s*)(?:isPT|isES|lang\s*===\s*'(?:PT|ES)')\s*\?\s*(?:'[^'\n]*'|"[^"\n]*")\s*:\s*(?:'|")/g
  const bad = []
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(re)) bad.push(`${f.split('src')[1]}: ${m[0].slice(0, 70)}`)
  assert.deepEqual(bad, [], 'usá el catálogo (t(...)) o un ternario de TRES ramas PT/ES/EN')
})
test('4b. «Ocultar Listas» fijo no vuelve', () => {
  assert.ok(!/'Ocultar Listas'|'Ver Listas'/.test(read('App.jsx')))
})
