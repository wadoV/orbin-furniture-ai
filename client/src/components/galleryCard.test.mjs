// UX-1 Parte 3 — candado de la tarjeta única de la Galería (solo presentación).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { translations } from '../i18n.js'

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const CATALOG = read('./GalleryCatalog.jsx')
const CARD = read('./GalleryCard.jsx')

test('la Galería usa una sola tarjeta (GalleryCard) para modelos y plantillas de taller', () => {
  assert.match(CATALOG, /import GalleryCard from '\.\/GalleryCard\.jsx'/)
  assert.equal((CATALOG.match(/<GalleryCard\b/g) || []).length, 2, 'una para taller y una para diseños viables')
})
test('sin colores fuera de la paleta de la casa (sky/rose/emerald/…) en tarjeta ni galería', () => {
  const off = /\b(?:bg|text|border|stroke|fill)-(?:sky|rose|emerald|teal|cyan|indigo|violet|purple|pink|lime|green|red|blue)-\d{2,3}/
  for (const [n, src] of [['GalleryCatalog', CATALOG], ['GalleryCard', CARD]]) assert.ok(!off.test(src), `${n} usa un color fuera de la paleta`)
})
test('acciones de la tarjeta con área táctil >=44 px', () => {
  assert.match(CARD, /\[&>button\]:min-h-\[44px\]/)
})
test('texto de la tarjeta: claves gal_card_* y gal_*_named existen en PT/ES/EN con sus placeholders', () => {
  const keys = [...new Set([...CATALOG.matchAll(/(?:tr|tn)\('(gal_[a-z_]+|cat_[a-z_]+)'[,)]/g)].map(m => m[1]))]
  assert.ok(keys.includes('gal_card_drawers') && keys.includes('gal_delete_named'))
  for (const l of ['PT', 'ES', 'EN']) for (const k of keys) assert.equal(typeof translations[l][k], 'string', `${l}.${k}`)
  for (const l of ['PT', 'ES', 'EN']) {
    for (const k of ['gal_card_modules', 'gal_card_pieces', 'gal_card_notes', 'gal_card_drawers', 'gal_card_doors']) assert.ok(translations[l][k].includes('{n}'), `${l}.${k}`)
    for (const k of ['gal_confirm_delete_named', 'gal_delete_named']) assert.ok(translations[l][k].includes('{name}'), `${l}.${k}`)
  }
})
test('la miniatura conserva la proporción: escala única en x e y y svg con meet', () => {
  assert.match(CARD, /preserveAspectRatio="xMidYMid meet"/)
  assert.match(CARD, /const rw = W \* k, rh = H \* k/)
})

test('la píldora de tipo usa las claves del selector de módulo (no el código crudo) y existen en PT/ES/EN', async () => {
  const { MODULE_TYPE_KEYS } = await import('../data/galleryCategories.js')
  assert.match(CATALOG, /MODULE_TYPE_KEYS\[d\.module_type\]/)
  const form = read('./InputPanel.jsx')
  for (const [code, key] of Object.entries(MODULE_TYPE_KEYS)) {
    assert.ok(form.includes(`t('${key}'`), `el formulario usa la clave ${key} (${code})`)
    for (const l of ['PT', 'ES', 'EN']) assert.equal(typeof translations[l][key], 'string', `${l}.${key}`)
  }
})
test('Fix 2: pie y estados de la galería salen del catálogo (sin español fijo)', () => {
  assert.ok(!/plantilla\{|Aún no hay|Sin resultados para este filtro|No pudimos/.test(CATALOG))
  for (const k of ['gal_count', 'gal_count_one', 'gal_empty_none', 'gal_empty_filter', 'gal_load_error', 'gal_delete_error'])
    for (const l of ['PT', 'ES', 'EN']) assert.equal(typeof translations[l][k], 'string', `${l}.${k}`)
  assert.match(translations.PT.gal_count, /modelos/)
})
test('Fix 4: escudo «verificado» en ámbar de la casa; Fix 1: notas guiadas por datos, sin casos por nombre/ID', () => {
  assert.match(CARD, /ShieldCheck[^>]*text-primary/)
  assert.ok(!/text-success/.test(CARD))
  assert.match(CARD, /notes\.length > 0/)
  assert.ok(!/Ilha|wt-ilha|workshop|taller/i.test(CARD), 'GalleryCard no conoce plantillas concretas')
})
