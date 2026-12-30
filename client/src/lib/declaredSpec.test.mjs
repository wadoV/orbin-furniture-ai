import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { declaredOf, mergeEdit } from './declaredSpec.js'

test('declaredOf prefiere lo declarado y cae a configuration en módulos viejos', () => {
  assert.deepEqual(declaredOf({ declaredSpec: { a: 1 }, configuration: { a: 2 } }), { a: 1 })
  assert.deepEqual(declaredOf({ configuration: { a: 2 } }), { a: 2 })
  assert.deepEqual(declaredOf(null), {})
})
test('mergeEdit parte de lo declarado: el estado derivado de configuration no viaja', () => {
  const mod = { declaredSpec: { numShelves: 1, backMount: 'auto' }, configuration: { numShelves: 0, backStyle: 'nailed', tamponado: 'both', topShelf: true } }
  assert.deepEqual(mergeEdit(mod, { backMount: 'ranurado' }), { numShelves: 1, backMount: 'ranurado' })
})
test('App y formulario usan lo declarado (no configuration) para editar, regenerar e hidratar', () => {
  const app = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8')
  assert.match(app, /const merged = mergeEdit\(target, newConfig\)/)
  assert.match(app, /scheduleRegen\(m\.id, declaredOf\(m\)\)/)
  assert.match(app, /currentConfig=\{currentResult && \(currentResult\.declaredSpec \|\| currentResult\.configuration\)\}/)
  assert.doesNotMatch(app, /\{ \.\.\.target\.configuration, \.\.\.newConfig \}/)
})
test('el aviso de tamponamiento se muestra junto al control backMount', () => {
  const ip = readFileSync(new URL('../components/InputPanel.jsx', import.meta.url), 'utf8')
  assert.match(ip, /BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO/)
  assert.doesNotMatch(ip, /BACK_MOUNT_TAMPONADO_ADDED/)
  assert.match(ip, /data-testid="back-mount-notice"/)
})
