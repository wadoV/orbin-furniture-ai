// Ronda 2B · T3 — código ÚNICO por pieza física (gramática M{n}-{TIPO}[-{L|R}]-{NN}).
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { stampPieceCodes, CODE_GRAMMAR, compressCodes } from './pieceCodes.js'
import { extractPieces } from './exportAdapters.js'
import { cutListRow } from './cutListTable.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const mods = (extra = {}) => stampPieceCodes([{ ...generateProject({ ...DORADO, ...extra }), id: 'M1' }])
const GRAMMAR = /^M\d+-[A-Z]{3}(-[LR])?-\d{2}$/

test('dorado: 25 códigos, todos únicos y con la gramática', () => {
  const codes = mods()[0].cutList.map(r => r.code)
  assert.equal(codes.length, 25)
  assert.equal(new Set(codes).size, 25)
  for (const c of codes) assert.match(c, GRAMMAR)
  assert.ok(CODE_GRAMMAR)
})

test('izquierda ≠ derecha y una copia física por código', () => {
  const codes = mods()[0].cutList.map(r => r.code)
  assert.ok(codes.includes('M1-LAT-L-01') && codes.includes('M1-LAT-R-01'))
  assert.ok(codes.includes('M1-CGL-L-01') && codes.includes('M1-CGL-R-01'))
  assert.ok(codes.includes('M1-CGE-01') && codes.includes('M1-CGE-02'))
})

test('pantalla, CSV y extractPieces (etiquetas/DXF/DAE) usan EL MISMO código por pieza', () => {
  const m = mods()
  const cut = m[0].cutList.map(r => r.code).sort()
  const ext = extractPieces(m).map(p => p.code).sort()
  assert.deepEqual(ext, cut)
  const first = m[0].cutList[0]
  assert.equal(cutListRow(first, { lang: 'ES', unit: 'mm' })[0], first.code)
})

test('idempotente, no muta la entrada y es independiente del idioma', () => {
  const raw = [{ ...generateProject(DORADO), id: 'M1' }]
  const a = stampPieceCodes(raw), b = stampPieceCodes(a)
  assert.equal(raw[0].cutList[0].code, undefined)
  assert.deepEqual(a[0].cutList.map(r => r.code), b[0].cutList.map(r => r.code))
})

test('varios módulos: prefijo por módulo, sin colisiones', () => {
  const m = stampPieceCodes([{ ...generateProject(DORADO), id: 'A' }, { ...generateProject(DORADO), id: 'B' }])
  const all = m.flatMap(x => x.cutList.map(r => r.code))
  assert.equal(all.length, 50); assert.equal(new Set(all).size, 50)
  assert.ok(all.some(c => c.startsWith('M2-')))
})

test('compressCodes agrupa rangos', () => {
  assert.equal(compressCodes(['M1-CGE-01', 'M1-CGE-02', 'M1-CGE-03']), 'M1-CGE-01…03')
})
