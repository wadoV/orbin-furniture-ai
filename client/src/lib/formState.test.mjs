import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, hydrateForm, markDirty } from './formState.js'

// Fixture real (motor, 2026-12-27): 800×720, 3 cajones + 1 repisa, drawerHeight pedido 180 → configuration devuelve 145.
const serverCfg = { moduleType: 'standard', width: 800, height: 720, depth: 580, thickness: 18, drawerHeight: 145, numDrawers: 3, numShelves: 1 }

test('B2: generación originada en el formulario NO pisa ALTURA POR GAVETA (180 sigue 180)', async (t) => {
  const prev = { ...DEFAULTS, drawerHeight: 180, numDrawers: 3 }
  assert.equal(hydrateForm(prev, serverCfg, { dirty: new Set(), fromForm: true }), prev)
  assert.equal(hydrateForm(prev, serverCfg, { dirty: new Set(['drawerHeight']), fromForm: true }).drawerHeight, 180)
})

test('B3: campos sucios (profundidad, puertas) sobreviven a una hidratación no originada en el formulario', () => {
  const dirty = new Set(); markDirty(dirty, 'depth'); markDirty(dirty, { numDoors: 4 })
  const prev = { ...DEFAULTS, depth: 500, numDoors: 4 }
  const out = hydrateForm(prev, { ...serverCfg, depth: 580, numDoors: 2, width: 1000 }, { dirty })
  assert.equal(out.depth, 500)
  assert.equal(out.numDoors, 4)
  assert.equal(out.width, 1000)          // no sucio → refleja el módulo (comportamiento previo)
})

test('regla: sin sucio y sin origen formulario, hidrata como antes (caso borde documentado)', () => {
  assert.equal(hydrateForm({ ...DEFAULTS }, serverCfg, { dirty: new Set() }).drawerHeight, 145)
})

test('B4: carga explícita de proyecto aplica todo, incluso campos sucios', () => {
  const dirty = new Set(['drawerHeight'])
  const out = hydrateForm({ ...DEFAULTS, drawerHeight: 180 }, serverCfg, { dirty, explicit: true, fromForm: true })
  assert.equal(out.drawerHeight, 145)
  assert.equal(out.width, 800)
})

test('espesor+material se protegen como par (Tarea 5-A)', () => {
  const dirty = new Set(['thickness'])
  const prev = { ...DEFAULTS, thickness: 15, materialId: 'mdf_15' }
  const out = hydrateForm(prev, { thickness: 18, materialId: 'mdf_18' }, { dirty })
  assert.equal(out.thickness, 15)
  assert.equal(out.materialId, 'mdf_15')
})

test('materialId se deriva del espesor si la config no lo trae y nada está sucio', () => {
  assert.equal(hydrateForm({ ...DEFAULTS }, { thickness: 25 }, { dirty: new Set() }).materialId, 'mdf_25')
})

test('solo hidrata claves del formulario (no contamina con campos internos)', () => {
  const out = hydrateForm({ ...DEFAULTS }, { width: 700, specAdjustments: [1], _autoCols: 2 }, { dirty: new Set() })
  assert.equal(out.width, 700)
  assert.equal('specAdjustments' in out, false)
  assert.equal('_autoCols' in out, false)
})

test('DEFAULTS conserva los valores de apertura', () => {
  assert.equal(DEFAULTS.drawerHeight, 180); assert.equal(DEFAULTS.thickness, 18); assert.equal(DEFAULTS.materialId, 'mdf_18')
})
