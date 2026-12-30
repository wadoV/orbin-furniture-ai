// Ronda «Verdad de planes» · T4 — compuertas CAD en la capa de capacidades del plan (fuente única).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PLANS, planAllows, assertExportAllowed, PlanGateError, EXPORT_CAPABILITY } from '../config/planCapabilities.js'
import { exportDesign } from './exportAdapters.js'

const MODS = [{ id: 'M1', configuration: { width: 600, height: 720, depth: 580, thickness: 18 },
  pieces: [{ id: 'P1', name: 'Lateral', type: 'lateral', width: 580, height: 720, thickness: 18, quantity: 1, x: 0, y: 360, z: 290 }] }]

test('matriz: DXF y SketchUp/DAE — free NO, pro SÍ, enterprise SÍ (cuenta del dueño todo abierto)', () => {
  for (const cap of ['exportDXF', 'exportDAE']) {
    assert.equal(planAllows('free', cap), false, `free ${cap}`)
    assert.equal(planAllows('pro', cap), true, `pro ${cap}`)
    assert.equal(planAllows('enterprise', cap), true, `enterprise ${cap}`)
  }
  assert.equal(planAllows(undefined, 'exportDXF'), false, 'sin plan = free (fail-closed)')
  assert.equal(planAllows('plan-inventado', 'exportDAE'), false, 'plan desconocido = free')
  assert.equal(planAllows('ENTERPRISE', 'exportDXF'), true)
})

test('el BOM se mantiene en Industrial (D2): sólo enterprise; etiquetas/CNC igual', () => {
  assert.deepEqual(['free', 'pro', 'enterprise'].map(p => PLANS[p].exportBOM), [false, false, true])
  assert.deepEqual(['free', 'pro', 'enterprise'].map(p => PLANS[p].exportCNC), [false, false, true])
})

test('assertExportAllowed: bloquea dxf/dae/skp a free con código PLAN_REQUIRED; deja pasar a pro y a formatos no gobernados', () => {
  for (const f of ['dxf', 'dae', 'skp']) {
    assert.throws(() => assertExportAllowed(f, 'free'), (e) => e instanceof PlanGateError && e.code === 'PLAN_REQUIRED' && e.requiredPlan === 'pro')
    assert.throws(() => assertExportAllowed(f, undefined), PlanGateError)
    assert.doesNotThrow(() => assertExportAllowed(f, 'pro'))
    assert.doesNotThrow(() => assertExportAllowed(f, 'enterprise'))
  }
  for (const f of ['obj', 'gltf', 'csv', 'cnc']) assert.doesNotThrow(() => assertExportAllowed(f, 'free'), `${f} no lo gobierna esta compuerta`)
  assert.deepEqual(Object.keys(EXPORT_CAPABILITY).sort(), ['dae', 'dxf', 'skp'])
})

test('exportDesign (motor de exportación): free o sin plan → rechaza DXF y DAE/SKP; pro → exporta', async () => {
  for (const f of ['dxf', 'dae', 'skp']) {
    await assert.rejects(exportDesign(f, MODS, { plan: 'free' }), (e) => e.code === 'PLAN_REQUIRED')
    await assert.rejects(exportDesign(f, MODS), (e) => e.code === 'PLAN_REQUIRED', `${f} sin plan`)
    const r = await exportDesign(f, MODS, { plan: 'pro' })
    assert.ok(r.blob && r.filename)
  }
  const obj = await exportDesign('obj', MODS, { plan: 'free' })
  assert.ok(obj.blob, 'OBJ no se gobierna en esta ronda')
})

test('UI y contexto leen la MISMA capa: UserContext deriva canExportDXF/DAE de PLANS; ExportPanel bloquea y pasa el plan', () => {
  const uc = readFileSync(new URL('../context/UserContext.jsx', import.meta.url), 'utf8')
  assert.match(uc, /from '\.\.\/config\/planCapabilities\.js'/)
  assert.match(uc, /canExportDXF\s*=\s*planConfig\.exportDXF/)
  assert.match(uc, /canExportDAE\s*=\s*planConfig\.exportDAE/)
  assert.doesNotMatch(uc, /export const PLANS = \{/, 'PLANS ya no se define en el contexto: una sola fuente')
  const ep = readFileSync(new URL('../components/ExportPanel.jsx', import.meta.url), 'utf8')
  assert.match(ep, /canExportDXF \? \(/)
  assert.match(ep, /canExportDAE \? \(/)
  assert.match(ep, /exportDesign\(fmtId, modules, \{ plan, docLang: lang \}\)/)
})
