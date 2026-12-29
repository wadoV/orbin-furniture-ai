/**
 * CANDADO — R4A·A1: una plantilla de taller con `galleryHidden` no aparece en la Galería; las demás visibles sí.
 * La bandera es solo presentación: la plantilla oculta conserva su dato, su despiece y su auditoría.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { WORKSHOP_TEMPLATES, galleryWorkshopTemplates, getWorkshopTemplate, buildWorkshopModules } from '../data/workshopTemplates.js'

const CATALOG = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'components', 'GalleryCatalog.jsx'), 'utf8')

test('galleryWorkshopTemplates excluye galleryHidden y viewerReady:false, y deja pasar al resto', () => {
  const list = [
    { id: 'a', viewerReady: true },
    { id: 'b', viewerReady: true, galleryHidden: true },
    { id: 'c', viewerReady: false },
    { id: 'd', viewerReady: true, galleryHidden: false },
  ]
  assert.deepEqual(galleryWorkshopTemplates(list).map(t => t.id), ['a', 'd'])
})

test('Gosa 02 está oculta de la Galería pero conserva su dato y su armado', () => {
  const gosa = getWorkshopTemplate('wt-ilha-solo-gosa-02')
  assert.equal(gosa.galleryHidden, true)
  assert.equal(gosa.viewerReady, true)
  assert.ok(!galleryWorkshopTemplates().some(t => t.id === gosa.id))
  assert.ok(Array.isArray(buildWorkshopModules(gosa.id)) && buildWorkshopModules(gosa.id).length > 0)
})

test('las plantillas visibles de la lista real siguen apareciendo', () => {
  const visibles = WORKSHOP_TEMPLATES.filter(t => t.viewerReady && !t.galleryHidden).map(t => t.id)
  assert.deepEqual(galleryWorkshopTemplates().map(t => t.id), visibles)
})

test('GalleryCatalog toma la lista de galleryWorkshopTemplates (no filtra solo por viewerReady)', () => {
  assert.match(CATALOG, /galleryWorkshopTemplates\(\)/)
  assert.doesNotMatch(CATALOG, /WORKSHOP_TEMPLATES\.filter\(t => t\.viewerReady\)/)
})
