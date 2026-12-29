// Ronda 2B · T6c — los consumidores del cliente leen la placa/kerf del TALLER, no la global.
import test from 'node:test'
import assert from 'node:assert/strict'
import { shopPlateOf, resolveWorkshopPlate, resolveKerf, PLATE_PRESETS } from './constants.js'
import { plateOverflow } from './plateFit.js'
import { analyzeDesign } from './designAnalyzer.js'
import { exportDesign } from './exportAdapters.js'
import { createRequire } from 'node:module'
const srv = createRequire(import.meta.url)('../../../server/src/engine/constants.js')
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

test('el espejo cliente coincide con el servidor (presets, resolución de placa y kerf)', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(PLATE_PRESETS).map(([k, v]) => [k, [v.width, v.height]])), Object.fromEntries(Object.entries(srv.PLATE_PRESETS).map(([k, v]) => [k, [v.width, v.height]])))
  for (const cfg of [{}, { platePreset: 'us' }, { platePreset: 'custom', plateWidth: 3000, plateHeight: 1500 }, { plateWidth: 100, plateHeight: 100 }, { sawKerf: 3 }, { sawKerf: 99 }]) {
    assert.deepEqual(resolveWorkshopPlate(cfg), srv.resolveWorkshopPlate(cfg))
    assert.equal(resolveKerf(cfg), srv.resolveKerf(cfg))
  }
})
test('plateOverflow usa la placa del taller cuando se la pasan', () => {
  assert.equal(plateOverflow(2600, 1500), null)                                  // default 2750×1840
  assert.equal(plateOverflow(2600, 1500, shopPlateOf({ platePreset: 'us' })), 'LONG')   // placa 2440×1220
})
test('CNC: la hoja y el kerf del encabezado son los del taller', async () => {
  const d = { ...generateProject({ moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, numDrawers: 3, hasDoors: false, numShelves: 0, platePreset: 'us', sawKerf: 3 }), id: 'M1' }
  const r = await exportDesign('cnc', [d], {})
  const txt = await r.blob.text()
  assert.match(txt, /sheet: 2440x1220 · kerf: 3/)
})
test('analyzeDesign cuenta hojas con la placa del taller (más chica ⇒ no menos hojas)', () => {
  const base = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, numDrawers: 3, hasDoors: false, numShelves: 0 }
  const a = analyzeDesign([{ ...generateProject(base), id: 'A' }]), b = analyzeDesign([{ ...generateProject({ ...base, platePreset: 'us' }), id: 'B' }])
  assert.ok(b.stats.sheetsNeeded >= a.stats.sheetsNeeded)
})
