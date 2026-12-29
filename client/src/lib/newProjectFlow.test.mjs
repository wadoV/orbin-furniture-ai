/**
 * CANDADO — T5a: "Novo Projeto" sin confirm() nativo; cableado a UnsavedDesignModal.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { requestNewProject, resolveNewProject } from './newProjectFlow.js'

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const APP = readFileSync(join(SRC, 'App.jsx'), 'utf8')

const spy = (saveResult) => {
  const calls = { save: 0, reset: 0 }
  return { calls, io: {
    save: async () => { calls.save++; if (saveResult instanceof Error) throw saveResult; return saveResult },
    reset: () => { calls.reset++ },
  } }
}

test('lienzo vacío → reinicia directo; con módulos → pregunta', () => {
  assert.equal(requestNewProject({ moduleCount: 0 }), 'reset')
  assert.equal(requestNewProject({ moduleCount: 1 }), 'ask')
  assert.equal(requestNewProject({ moduleCount: 7 }), 'ask')
})

test('cancelar: no guarda, no reinicia, cierra el modal', async () => {
  const { calls, io } = spy({ ok: true })
  const r = await resolveNewProject('cancel', io)
  assert.deepEqual(r, { close: true, error: null, reset: false })
  assert.deepEqual(calls, { save: 0, reset: 0 })
})

test('descartar: reinicia sin guardar', async () => {
  const { calls, io } = spy({ ok: true })
  const r = await resolveNewProject('discard', io)
  assert.equal(r.reset, true); assert.equal(r.close, true)
  assert.deepEqual(calls, { save: 0, reset: 1 })
})

test('guardar OK: guarda y DESPUÉS reinicia', async () => {
  const { calls, io } = spy({ ok: true })
  const r = await resolveNewProject('save', io)
  assert.equal(r.reset, true); assert.equal(r.close, true)
  assert.deepEqual(calls, { save: 1, reset: 1 })
})

test('guardar FALLA (resultado o excepción): NO reinicia, el modal sigue abierto con el error', async () => {
  for (const res of [{ ok: false, error: 'Servidor caído' }, new Error('boom'), { ok: false, error: null }]) {
    const { calls, io } = spy(res)
    const r = await resolveNewProject('save', io)
    assert.equal(r.close, false)
    assert.equal(r.reset, false)
    assert.ok(r.error)
    assert.deepEqual(calls, { save: 1, reset: 0 })
  }
})

test('opción desconocida se trata como cancelar (nunca borra)', async () => {
  const { calls, io } = spy({ ok: true })
  const r = await resolveNewProject('???', io)
  assert.equal(r.reset, false)
  assert.equal(calls.reset, 0)
})

test('App: sin window.confirm; modal montado; guardar devuelve {ok}', () => {
  assert.doesNotMatch(APP, /window\.confirm\s*\(/)
  assert.match(APP, /import UnsavedDesignModal from/)
  assert.match(APP, /<UnsavedDesignModal[\s\S]*?onSave=\{\(\) => handleNewProjectChoice\('save'\)\}[\s\S]*?onDiscard=[\s\S]*?onCancel=/)
  assert.match(APP, /return \{ ok: true \}/)
  assert.match(APP, /resolveNewProject\(choice, \{ save: handleSaveProject, reset: resetProject \}\)/)
})
