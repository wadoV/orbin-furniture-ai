/**
 * CANDADO — T5b/T5c: la búsqueda de la Galería filtra también las plantillas del taller (sin distinguir
 * mayúsculas ni acentos) y el buscador y los chips tienen área táctil >= 44 px.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { foldText, matchesQuery, filterWorkshop } from './gallerySearch.js'
import { WORKSHOP_TEMPLATES } from '../data/workshopTemplates.js'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const CATALOG = readFileSync(join(SRC, 'components/GalleryCatalog.jsx'), 'utf8')

test('foldText / matchesQuery: sin mayúsculas ni acentos; consulta vacía coincide con todo', () => {
  assert.equal(foldText('  Pórtico Router '), 'portico router')
  assert.ok(matchesQuery('Pórtico Router', 'PORTICO'))
  assert.ok(matchesQuery('Balcão Frigobar S-25', 'balcao'))
  assert.ok(matchesQuery('Balcão Frigobar S-25', ''))
  assert.ok(matchesQuery('Balcão Frigobar S-25', '   '))
  assert.ok(!matchesQuery('Balcão Frigobar S-25', 'pórtico'))
  assert.ok(matchesQuery(undefined, ''))
  assert.ok(!matchesQuery(undefined, 'x'))
})

test('filterWorkshop sobre las plantillas REALES del taller', () => {
  const entries = WORKSHOP_TEMPLATES.filter(t => t.viewerReady).map(t => ({ t }))
  assert.ok(entries.length > 0)
  assert.equal(filterWorkshop(entries, '').length, entries.length)
  const name = entries[0].t.name
  const hit = filterWorkshop(entries, name.slice(0, 4).toUpperCase())
  assert.ok(hit.some(e => e.t.id === entries[0].t.id))
  assert.equal(filterWorkshop(entries, 'zzz-no-existe').length, 0)
  for (const e of entries) assert.ok(filterWorkshop(entries, foldText(e.t.name)).some(x => x.t.id === e.t.id), e.t.id)
})

test('GalleryCatalog aplica la búsqueda a las plantillas y ajusta el estado vacío', () => {
  assert.match(CATALOG, /filterWorkshop\(workshop, search\)/)
  assert.match(CATALOG, /hasWorkshop && workshopShown\.map/)
  assert.doesNotMatch(CATALOG, /hasWorkshop && workshop\.map/)
  assert.match(CATALOG, /!\(hasWorkshop && search\.trim\(\)\)/)
})

test('buscador y chips de categoría: área táctil >= 44 px', () => {
  assert.match(CATALOG, /min-h-\[44px\] bg-surface-3\/50 px-3 py-2 rounded-xl/)
  assert.match(CATALOG, /min-h-\[44px\] px-3 py-1\.5 rounded-lg text-\[9px\]/)
  assert.match(CATALOG, /flex-1 min-h-\[44px\] bg-transparent/)
})
