// Ronda 2A · T2 (A4) — el fondo de 6 mm lleva canto SOLO si va sobrepuesto en los laterales Y el mueble no
// tiene tamponamiento. El dato vive en el motor (piece.edgeBanding); pantalla, CSV, etiqueta y folha lo leen de ahí.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cutListRow } from './cutListTable.js'
import { edgeSpec } from './shopDocs.js'
import { extractPieces } from './exportAdapters.js'
import { __folhaEdgeLabel } from './planGenerator.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0 }

function docsOf(params) {
  const d = generateProject(params)
  const mod = { ...d, id: 'M1' }
  const fondoCut = d.cutList.find(p => p.type === 'fondo')
  const fondoPiece = d.pieces.find(p => p.type === 'fondo')
  const labelPiece = extractPieces([mod]).find(p => p.rawType === 'fondo')
  return {
    d, fondoPiece,
    pantalla_csv: cutListRow(fondoCut, { lang: 'ES', unit: 'mm' }).slice(-1)[0],
    etiqueta: edgeSpec(labelPiece.edgeBanding, labelPiece.edgeT, 'mm', 'ES'),
    folha: __folhaEdgeLabel(fondoPiece, 'ES'),
    cutList: fondoCut,
  }
}

for (const lang of ['ES']) {
  test('dorado (fondo embutido entre laterales, sin backStyle): SIN canto en motor, pantalla/CSV, etiqueta y folha', () => {
    const r = docsOf({ ...DORADO, hasCountertop: true })
    assert.deepEqual(r.fondoPiece.edgeBanding, {})
    assert.equal(r.pantalla_csv, '—')
    assert.equal(r.etiqueta, 'sin canto')
    assert.equal(r.folha, 'sin canto')
    assert.equal(r.cutList.cutWidth, r.cutList.nominalWidth)   // medida limpia, sin descuento de canto
  })

  test('fondo ranurado: SIN canto en los cuatro documentos', () => {
    const r = docsOf({ ...DORADO, hasCountertop: true, backStyle: 'grooved' })
    assert.deepEqual(r.fondoPiece.edgeBanding, {})
    assert.equal(r.pantalla_csv, '—'); assert.equal(r.etiqueta, 'sin canto'); assert.equal(r.folha, 'sin canto')
  })

  test('fondo SOBREPUESTO sin tamponado: CON canto (4 lados) y los cuatro documentos coinciden', () => {
    const r = docsOf({ ...DORADO, hasCountertop: true, backStyle: 'nailed' })
    assert.deepEqual(r.fondoPiece.edgeBanding, { all: true })
    assert.notEqual(r.pantalla_csv, '—')
    assert.match(r.etiqueta, /^Todos|^Todas|^All/i)
    assert.equal(r.folha, 'con canto · 4 lados')
    assert.ok(r.cutList.cutWidth < r.cutList.nominalWidth)    // el canto descuenta medida de corte
  })

  test('fondo sobrepuesto CON tamponado: SIN canto', () => {
    const r = docsOf({ ...DORADO, hasCountertop: true, backStyle: 'nailed', tamponado: 'left' })
    assert.deepEqual(r.fondoPiece.edgeBanding, {})
    assert.equal(r.pantalla_csv, '—'); assert.equal(r.etiqueta, 'sin canto'); assert.equal(r.folha, 'sin canto')
  })
}
