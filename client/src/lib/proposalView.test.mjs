/**
 * Tarea 3 (2026-12-27) — la propuesta de la IA pendiente de confirmar NO es parte del diseño.
 * Reproducción: App.jsx hacía `shownResult = volatileOverlay || currentResult`, así que el despiece
 * (lista de cortes, totales) mostraba las piezas de la propuesta (frentes 766×190) como si ya
 * estuvieran en el diseño. La vista del diseño confirmado sólo puede depender de `modules`.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getConfirmedView, isUnconfirmedProposal } from './proposalView.js'

const mod = (id, n) => ({
  id, type: 'base',
  configuration: { width: 800, thickness: 18 },
  pieces: Array.from({ length: n }, (_, i) => ({ id: `${id}-P${i}`, width: 760, height: 193 })),
})
const confirmed = [mod('M1', 19), mod('M2', 7)]
const proposal = { ...mod('PROPUESTA', 19), configuration: { width: 800, thickness: 15 } }

test('sin confirmar: la vista del diseño es idéntica con o sin propuesta (piezas, totales, contador)', () => {
  const sin = getConfirmedView({ modules: confirmed, selectedModuleId: 'M1', proposal: null })
  const con = getConfirmedView({ modules: confirmed, selectedModuleId: 'M1', proposal })
  assert.deepEqual(con, sin)
  assert.equal(con.moduleCount, 2, 'el contador sólo cuenta módulos confirmados')
  assert.equal(con.pieceCount, 26)
  assert.equal(con.shownResult.id, 'M1', 'el despiece muestra el módulo confirmado, no la propuesta')
})

test('sin módulo seleccionado y con propuesta: el despiece queda vacío (no se muestra la propuesta)', () => {
  const v = getConfirmedView({ modules: [], selectedModuleId: null, proposal })
  assert.equal(v.shownResult, undefined)
  assert.equal(v.moduleCount, 0)
  assert.equal(v.pieceCount, 0)
})

test('la propuesta se reconoce como no confirmada mientras no esté en modules', () => {
  assert.equal(isUnconfirmedProposal(proposal, confirmed), true)
  assert.equal(isUnconfirmedProposal(null, confirmed), false)
})

test('al confirmar (la propuesta entra a modules) pasa a ser parte del diseño', () => {
  const after = [...confirmed, proposal]
  const v = getConfirmedView({ modules: after, selectedModuleId: 'PROPUESTA', proposal: null })
  assert.equal(v.moduleCount, 3)
  assert.equal(v.pieceCount, 45)
  assert.equal(v.shownResult.id, 'PROPUESTA')
  assert.equal(isUnconfirmedProposal(proposal, after), false)
})

test('entrada basura nunca lanza', () => {
  assert.deepEqual(getConfirmedView({}), { modules: [], moduleCount: 0, pieceCount: 0, shownResult: undefined })
  assert.equal(isUnconfirmedProposal(undefined, undefined), false)
})
