// Ronda «Verdad de planes» · T2 (D1) — BOM COMPLETO: todo el herraje del diseño, lo sin precio marcado y FUERA del total.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { stampPieceCodes } from './pieceCodes.js'
import { bomData, bomRows, bomCsv } from './bomExport.js'
import { calculateQuote } from './PricingEngine.js'
import { translations } from '../i18n.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const mk = (extra) => stampPieceCodes([{ ...generateProject({ ...DORADO, ...extra }), id: 'M1' }])
const t = (k) => translations.ES[k] ?? k
const dorado = mk({ hasCountertop: true })

test('dorado: el total de herrajes NO cambia ($33,90) y las líneas con precio son las mismas', () => {
  const b = bomData(dorado)
  assert.equal(b.total, 33.9)
  assert.equal(b.total, calculateQuote(dorado).hardware.total)
  assert.deepEqual(b.lines.map(l => [l.key, l.qty]), [['drawerSlides', 3], ['handles', 3]])
  assert.equal(b.sumOfLines, b.total)
})

test('dorado: el herraje sin precio (confirmat) APARECE marcado «sin precio» y no entra al total', () => {
  const b = bomData(dorado)
  const conf = b.unpriced.find(u => u.type === 'Parafuso Confirmat')
  assert.ok(conf && conf.qty > 0, 'el confirmat que pide el motor debe estar en el BOM')
  const r = bomRows(dorado, { lang: 'ES', t })
  const row = r.rows.find(x => x[0].startsWith('Parafuso Confirmat'))
  assert.ok(row, 'fila del confirmat')
  assert.equal(row[3], 'sin precio'); assert.equal(row[4], 'sin precio')
  assert.match(r.totalText, /33,90/)
  assert.equal(b.total, 33.9, 'el ítem sin precio no suma')
})

test('la bancada y el canto ABS no son herraje: no aparecen; las 3 manijas/correderas con precio no se duplican', () => {
  const names = bomRows(dorado, { lang: 'ES', t }).rows.map(r => r[0])
  assert.ok(!names.some(n => /Bancada|Canto ABS|Usinagem/.test(n)), names.join(' | '))
  assert.equal(names.filter(n => /Corredera/.test(n)).length, 1)
})

test('diseño con herraje sin precio (push + aéreo con riel oculto): aparece marcado en vez de desaparecer', () => {
  const push = mk({ handleType: 'push', hasCountertop: false })
  const p = bomData(push)
  assert.ok(p.unpriced.some(u => u.type === 'Tip-On Push' && u.qty === 3), 'Tip-On Push ×3 (3 frentes)')
  const csv = bomCsv(push, { lang: 'ES', t })
  assert.match(csv, /Tip-On Push[^\n]*"sin precio","sin precio"/)
  assert.match(csv, /FUERA del total/)
  const aereo = stampPieceCodes([{ ...generateProject({ moduleType: 'aereo', width: 800, height: 700, depth: 350, thickness: 18, materialId: 'mdf_18', numShelves: 1, numDrawers: 0, hasDoors: true, numDoors: 2, doorType: 'hinged' }), id: 'A1' }])
  const a = bomData(aereo)
  assert.ok(a.unpriced.some(u => u.type === 'Riel Oculto Cabfix'), 'riel de suspensión del aéreo')
  assert.ok(a.unpriced.some(u => u.type === 'Taco + Tirafondo'))
  assert.equal(a.total, calculateQuote(aereo).hardware.total)
})

test('puxador de barra: lo cuenta la línea de manijas con precio, NO se repite como «sin precio»', () => {
  const bar = mk({ handleType: 'bar', hasCountertop: false })
  const b = bomData(bar)
  assert.ok(!b.unpriced.some(u => u.type === 'Puxador Barra'))
  assert.equal(b.lines.find(l => l.key === 'handles').qty, 3)
})

test('aviso de ítems sin precio en los 3 idiomas; la suma de las líneas con precio = total', () => {
  for (const L of ['PT', 'ES', 'EN']) {
    assert.ok(translations[L].bom_unpriced && translations[L].bom_unpriced_note, L)
  }
  for (const m of [dorado, mk({ handleType: 'push' })]) {
    const b = bomData(m)
    assert.equal(b.sumOfLines, b.total)
  }
})
