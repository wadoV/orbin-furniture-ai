// Fase 1 · R1 — documentos de taller: tipos localizados, códigos estables, material único, unidad, tabla única.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { betaStamp } from './betaStamp.js'
import { pieceTypeLabel, makeLabelCoder, LABEL_PREFIX, labelPrefixOf, materialLabel, scaleText, dimNum, unitName, unitDeclaration, criteriaLine, edgeSpec } from './shopDocs.js'
import { cutListHeaders, cutListRow, cutListCSV } from './cutListTable.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')

const GOLDEN = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const types = (d) => [...new Set(d.cutList.map(p => p.type))]

test('F-04: ningún tipo del motor se imprime crudo en PT/ES/EN', () => {
  const cases = [GOLDEN, { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, hasDoors: true, numDoors: 2, numShelves: 2 }, { moduleType: 'base_regrueso' }, { moduleType: 'desk', width: 1200, height: 750, depth: 600, numDrawers: 3 }]
  for (const c of cases) for (const type of types(generateProject(c))) for (const lang of ['PT', 'ES', 'EN']) {
    const l = pieceTypeLabel(type, lang)
    assert.ok(l && l !== type && !/_/.test(l), `${type}/${lang} → ${l}`)
  }
})

test('F-06: códigos por tipo, iguales en los 3 idiomas, sin colisiones entre tipos', () => {
  const byPrefix = {}
  for (const [type, pre] of Object.entries(LABEL_PREFIX)) (byPrefix[pre] ||= []).push(type)
  const syn = new Set([['divider', 'divisor'].join(), ['shelf', 'repisa', 'estante'].join(), ['standard_door', 'door'].join(), ['piso', 'base'].join()])
  for (const [pre, ts] of Object.entries(byPrefix)) if (ts.length > 1) assert.ok(syn.has(ts.join()), `colisión ${pre}: ${ts}`)
  assert.notEqual(labelPrefixOf('baseboard'), labelPrefixOf('drawer_front'))
  const d = generateProject(GOLDEN)
  const codes = (() => { const c = makeLabelCoder(); return d.cutList.map(p => c('M1', p.type)) })()
  assert.equal(new Set(codes).size, codes.length, 'códigos únicos')
})

test('A2/F-03: el motor emite el material del diseño y ninguna salida cae a MDP', () => {
  const d = generateProject(GOLDEN)
  assert.equal(d.configuration.materialId, 'mdf_18')
  assert.equal(materialLabel(d.configuration, 18, 'mm'), 'MDF 18 mm')
  assert.equal(materialLabel({}, 18, 'mm'), '—')
})

test('F-05: unidad elegida en tabla/CSV y declarada', () => {
  assert.equal(dimNum(25.4, 'in'), 1)
  assert.equal(unitName('cm'), 'cm')
  assert.match(unitDeclaration('ES', 'mm'), /mm/)
  const d = generateProject(GOLDEN)
  const csv = cutListCSV(d.cutList, { lang: 'ES', unit: 'in' })
  assert.match(csv.split('\n')[2], /\(in\)/)   // Fase 5 · T2: fila 0 = estampa, 1 = criterio, 2 = cabeceras
})

test('A1/F-02: la tabla principal es el BRUTO y el neto va aparte; la 1.ª fila declara el criterio', () => {
  const d = generateProject(GOLDEN)
  const lat = d.cutList.find(p => p.type === 'lateral')
  const row = cutListRow(lat, { lang: 'ES', unit: 'mm' })
  assert.equal(row[3], lat.nominalWidth); assert.equal(row[4], lat.nominalHeight)
  assert.match(row[5], new RegExp(`${lat.cutWidth} × ${lat.cutHeight}`))
  assert.equal(cutListHeaders('ES', 'mm').length, row.length)
  const csvRows = cutListCSV(d.cutList, { lang: 'ES', unit: 'mm' }).split('\n')
  assert.equal(csvRows[0], `"${betaStamp('ES')}"`)          // Fase 5 · T2: 1.ª fila = estampa de versión de prueba
  assert.equal(csvRows[1], `"${criteriaLine('ES')}"`)         // el criterio declarado pasa a la 2.ª fila
  assert.equal(d.cutList.length, 25)
})

test('F-17: escala real sin redondear; sin dato → «sin escala»', () => {
  assert.equal(scaleText(7.6, 'ES'), '1:7.6')
  assert.equal(scaleText(8, 'ES'), '1:8')
  assert.match(scaleText(null, 'ES'), /sin escala/i)
})

test('canto por borde nombra los bordes y el espesor', () => {
  assert.match(edgeSpec({ front: true }, 0.5, 'mm', 'ES'), /F · 0\.5 mm/)
  assert.match(edgeSpec(null, 0.5, 'mm', 'ES'), /sin canto/i)
})
