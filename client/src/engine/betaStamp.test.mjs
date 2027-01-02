// Fase 5 · T2 — ESTAMPA «VERSIÓN DE PRUEBA — verificar medidas antes de cortar» en CADA documento que Orbin genera,
// en el idioma del documento, sin alterar medidas, totales ni el dorado. T5 — el dorado declara 0 puertas: ningún
// documento puede traer una pieza de puerta (la «puerta fantasma» 798×253 se registró el 2026-12-21).
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { stampPieceCodes } from './pieceCodes.js'
import { extractPieces, exportDesign } from './exportAdapters.js'
import { generateFactoryCutlist } from './CutlistGenerator.js'
import { cutListCSV } from './cutListTable.js'
import { buildEtiquetasDoc } from './labelsPdf.js'
import { bomCsv, bomPdfDoc, bomData } from './bomExport.js'
import { generateModulePlanSVG, generateConjuntoPlanSVG, generateCutlistSheetsSVG } from './planGenerator.js'
import { calculateQuote } from './PricingEngine.js'
import { betaStamp, betaStampAscii } from './betaStamp.js'
import { translations } from '../i18n.js'

const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = (rel) => readFileSync(join(SRC, rel), 'utf8')
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const mods = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: true }), id: 'M1' }])
const sinBancada = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: false }), id: 'M1' }])
const SNAPSHOT = JSON.stringify(mods)
const LANGS = ['PT', 'ES', 'EN']
const STAMPS = { ES: 'VERSIÓN DE PRUEBA — verificar medidas antes de cortar', PT: 'VERSÃO DE TESTE — verificar medidas antes de cortar', EN: 'TEST VERSION — verify measurements before cutting' }
const tFor = (l) => (k) => translations[l][k] ?? k
const textOf = async (r) => (r.blob ? await r.blob.text() : r)
const stampsIn = (txt, lang) => txt.split(STAMPS[lang]).length - 1

test('la estampa existe en PT/ES/EN con el texto exacto y la versión ASCII sale sin acentos ni raya', () => {
  for (const l of LANGS) assert.equal(betaStamp(l), STAMPS[l])
  assert.equal(betaStampAscii('ES'), 'VERSION DE PRUEBA - verificar medidas antes de cortar')
  assert.equal(betaStampAscii('PT'), 'VERSAO DE TESTE - verificar medidas antes de cortar')
  assert.equal(betaStampAscii('EN'), 'TEST VERSION - verify measurements before cutting')
  // la nota «qué es esta beta» cita el mismo aviso que se imprime
  for (const l of LANGS) assert.ok(translations[l].beta_note_verify.includes('«' + STAMPS[l].split(' — ')[0] + '»'), l)
})

test('CSV de despiece (fábrica): 1.ª fila = estampa, medidas y cantidades intactas', async () => {
  for (const l of LANGS) {
    const csv = await (generateFactoryCutlist(extractPieces(mods), { lang: l, unit: 'mm' }).blob).text()
    const lines = csv.replace(/^\uFEFF/, '').split('\n').filter(Boolean)
    assert.equal(lines[0], `"${STAMPS[l]}"`, l)
    assert.equal(stampsIn(csv, l), 1)
    const qty = lines.slice(3).reduce((a, ln) => a + Number(ln.split(',').find((c, i) => i === 1 || (i > 0 && /^\d+$/.test(c))) || 0), 0)
    assert.equal(qty, 26, `${l}: el despiece del dorado con bancada de piedra suma 26 piezas (25 + travesaño frontal de apoyo, 2027-01-02)`)
  }
})

test('CSV de la tabla (pantalla/panel): 1.ª fila = estampa; 25 filas de pieza', () => {
  const d = generateProject({ ...DORADO, hasCountertop: true })
  for (const l of LANGS) {
    const rows = cutListCSV(d.cutList, { lang: l, unit: 'mm' }).split('\n')
    assert.equal(rows[0], `"${STAMPS[l]}"`)
    assert.equal(rows.length, 3 + d.cutList.length)
  }
})

test('etiquetas térmicas: la estampa está en CADA etiqueta (26 páginas) en cada idioma', () => {
  for (const l of LANGS) {
    const doc = buildEtiquetasDoc({ pieces: extractPieces(mods), lang: l, t: tFor(l), logo: null })
    assert.equal(doc.getNumberOfPages(), 26)
    const pdf = doc.output()
    const tail = STAMPS[l].split(' — ')[1]
    assert.equal(pdf.split(tail).length - 1, 26, `${l}: una estampa por etiqueta`)
  }
})

test('BOM: CSV con estampa en la 1.ª fila; PDF con estampa en cada página; total y líneas intactos', async () => {
  const before = bomData(mods)
  for (const l of LANGS) {
    const csv = bomCsv(mods, { lang: l, t: tFor(l) })
    assert.equal(csv.replace(/^\uFEFF/, '').split('\n')[0], `"${STAMPS[l]}"`)
    const doc = await bomPdfDoc(mods, { lang: l, t: tFor(l) })
    const tail = STAMPS[l].split(' — ')[1]
    assert.equal(doc.output().split(tail).length - 1, doc.getNumberOfPages())
  }
  assert.deepEqual(bomData(mods), before)
  assert.equal(before.total, 33.9)
})

test('planos y folha de corte (SVG): la estampa va en cada hoja, dentro del marco, en el idioma del documento', () => {
  for (const l of LANGS) {
    const sheets = [generateModulePlanSVG(mods[0], { lang: l, theme: 'print' }), generateConjuntoPlanSVG(mods, { lang: l, theme: 'print' }), ...generateCutlistSheetsSVG(mods, { lang: l, theme: 'print' })]
    assert.ok(sheets.length >= 3, 'plano + conjunto + al menos una folha')
    for (const svg of sheets) {
      assert.equal(stampsIn(svg, l), 1, `${l}: una estampa por hoja`)
      const m = svg.match(/<text x="(\d+)" y="(\d+)" font-size="(\d+)"[^>]*data-beta-stamp="1"/)
      assert.ok(m, 'estampa marcada')
      assert.ok(+m[1] >= 16 && +m[2] <= 724, 'dentro del marco 16..984 × 16..724')
      assert.ok(+m[1] + STAMPS[l].length * +m[3] * 0.62 < 984, `${l}: el texto cabe en el ancho de la hoja`)
    }
  }
})

test('DXF: comentario 999 inicial + TEXT visible en la capa del cajetín; el archivo sigue siendo un DXF completo', async () => {
  for (const l of LANGS) {
    const dxf = await textOf(await exportDesign('dxf', mods, { plan: 'enterprise', docLang: l }))
    const a = betaStampAscii(l)
    assert.ok(dxf.startsWith(`999\n${a}\n0\nSECTION\n`), 'comentario al inicio')
    assert.ok(dxf.includes(`0\nTEXT\n8\nORBIN-TITULO\n`) && dxf.includes(`\n1\n${a}\n`), 'TEXT visible en ORBIN-TITULO')
    assert.ok(dxf.endsWith('0\nENDSEC\n0\nEOF\n'))
    assert.equal((dxf.match(/\n2\n(HEADER|TABLES|BLOCKS|ENTITIES)\n/g) || []).length, 4)
    assert.equal((dxf.match(/0\nSECTION\n/g) || []).length, (dxf.match(/0\nENDSEC\n/g) || []).length)
  }
})

test('DAE: comentario XML tras la declaración + <comments> del asset; sin «--» dentro del comentario', async () => {
  for (const l of LANGS) {
    const dae = await textOf(await exportDesign('dae', mods, { plan: 'enterprise', docLang: l }))
    assert.ok(dae.startsWith(`<?xml version="1.0" encoding="utf-8"?>\n<!-- ${STAMPS[l]} -->\n<COLLADA`))
    assert.ok(!STAMPS[l].includes('--'))
    assert.ok(dae.includes(`<comments>${STAMPS[l]} · `))
  }
})

test('OBJ, glTF y G-code: estampa en la cabecera (comentario / metadatos), archivo íntegro', async () => {
  for (const l of LANGS) {
    const obj = await textOf(await exportDesign('obj', mods, { plan: 'enterprise', docLang: l }))
    assert.equal(obj.split('\n')[0], `# ${betaStampAscii(l)}`)
    assert.match(obj, /\no M1__/)
    const gltf = JSON.parse(await textOf(await exportDesign('gltf', mods, { plan: 'enterprise', docLang: l })))
    assert.equal(gltf.asset.extras.stamp, STAMPS[l])
    assert.ok(gltf.meshes.length > 0 && gltf.asset.version === '2.0')
    const cnc = await textOf(await exportDesign('cnc', mods, { plan: 'enterprise', docLang: l }))
    assert.equal(cnc.split('\n')[0], `; ${betaStampAscii(l)}`)
    assert.ok(cnc.includes('\nG21\nG90\n') && cnc.trimEnd().endsWith('M30'))
  }
})

test('adaptador CSV (exportDesign): estampa en la 1.ª fila con docLang', async () => {
  for (const l of LANGS) {
    const csv = (await textOf(await exportDesign('csv', mods, { plan: 'enterprise', docLang: l, lang: l }))).replace(/^\uFEFF/, '')
    assert.equal(csv.split('\n')[0], `"${STAMPS[l]}"`)
  }
})

test('estampar NO altera medidas, totales ni el dorado: módulos intactos, $242,25 sin bancada / $280,62 con bancada de piedra, 25 / 26 piezas', async () => {
  for (const f of ['dxf', 'dae', 'obj', 'gltf', 'cnc', 'csv']) await exportDesign(f, mods, { plan: 'enterprise', docLang: 'ES' })
  assert.equal(JSON.stringify(mods), SNAPSHOT, 'los exportadores no mutan el diseño')
  assert.equal(calculateQuote(sinBancada).finalPrice, 242.25)
  assert.equal(calculateQuote(mods).finalPrice, 280.62)   // PENDIENTE de re-ratificación (fondo encastrado + travesaño frontal)
  assert.equal(extractPieces(mods).length, 26)
})

// ── Guardia: ninguna superficie que genere un documento puede quedar sin estampa ────────────────────────────────────
test('guardia de superficies: todo archivo que genera un documento importa la estampa (o está exento con motivo)', () => {
  const MUST = {
    'engine/CutlistGenerator.js': 'CSV de despiece', 'engine/cutListTable.js': 'CSV de la tabla', 'engine/labelsPdf.js': 'etiquetas',
    'engine/bomExport.js': 'BOM CSV/PDF', 'engine/planGenerator.js': 'planos/folha SVG', 'engine/exportAdapters.js': 'DXF/DAE/OBJ/glTF/CNC (meta)',
    'components/ExportPanel.jsx': 'plano ejecutivo 2D + CSV del panel', 'components/CutListTable.jsx': 'PDF de la lista',
    'components/Viewer3D.jsx': 'ficha técnica PNG + captura',
  }
  for (const [f, what] of Object.entries(MUST)) assert.match(src(f), /betaStamp/, `${f} (${what}) no usa la estampa`)
  // Escaneo: cualquier archivo NUEVO que cree jsPDF/Blob/descargas debe estar en MUST o en EXENTOS.
  const EXENTOS = {
    'App.jsx': 'JSON del proyecto: archivo de datos (schema orbin.project/v1) que se vuelve a importar; no es un documento para taller',
    'lib/companyLogo.js': 'lee el logo que sube el usuario; no genera documento',
    'engine/cadDxf.js': 'su estampa llega por exportMeta (exportAdapters.js)', 'engine/cadDae.js': 'su estampa llega por exportMeta (exportAdapters.js)',
  }
  const walk = (dir, out = []) => { for (const n of requireFs().readdirSync(dir)) { const p = join(dir, n); if (requireFs().statSync(p).isDirectory()) { if (n !== 'node_modules') walk(p, out) } else if (/\.(jsx?)$/.test(n) && !/\.test\./.test(n)) out.push(p) } return out }
  const bad = []
  for (const p of walk(SRC)) {
    const rel = p.slice(SRC.length + 1).split('\\').join('/')
    const code = readFileSync(p, 'utf8')
    if (/new jsPDF\(|new Blob\(|createObjectURL/.test(code) && !(rel in MUST) && !(rel in EXENTOS)) bad.push(rel)
  }
  assert.deepEqual(bad, [], 'archivos que generan documentos sin estampa ni exención: ' + bad.join(', '))
  for (const [f, why] of Object.entries(EXENTOS)) { assert.ok(why.length > 20); src(f) }
})
const requireFs = () => createRequire(import.meta.url)('node:fs')

// ── T5 · puerta fantasma ───────────────────────────────────────────────────────────────────────────────────────────
test('T5 · el dorado declara 0 puertas: ninguna pieza de puerta (ni 798×253) en ningún documento', async () => {
  const DOOR = /puerta|porta\b|portas|door|hoja de puerta|folha de porta/i
  const cfg = mods[0].configuration || {}
  assert.ok(!cfg.hasDoors && !(cfg.numDoors > 0), 'el diseño dorado no tiene puertas declaradas')
  const pieces = extractPieces(mods)
  assert.equal(pieces.length, 26)
  assert.deepEqual(pieces.filter(p => /door/i.test(String(p.type)) || /door/i.test(String(p.rawType)) || DOOR.test(p.name)).map(p => p.name), [])
  assert.deepEqual(pieces.filter(p => (p.w === 798 && p.h === 253) || (p.w === 253 && p.h === 798)).map(p => p.name), [], 'puerta fantasma 798×253')
  for (const l of LANGS) {
    const docs = {
      csv: await generateFactoryCutlist(pieces, { lang: l, unit: 'mm' }).blob.text(),
      tabla: cutListCSV(mods[0].cutList, { lang: l, unit: 'mm' }),
      bom: bomCsv(mods, { lang: l, t: tFor(l) }),
      folha: generateCutlistSheetsSVG(mods, { lang: l, theme: 'print' }).join('\n'),
      plano: generateModulePlanSVG(mods[0], { lang: l, theme: 'print' }),
      etiquetas: buildEtiquetasDoc({ pieces, lang: l, t: tFor(l), logo: null }).output(),
      dxf: await textOf(await exportDesign('dxf', mods, { plan: 'enterprise', docLang: l })),
      dae: await textOf(await exportDesign('dae', mods, { plan: 'enterprise', docLang: l })),
    }
    for (const [k, txt] of Object.entries(docs)) {
      const clean = txt.split(STAMPS[l]).join('')
      assert.ok(!/\b798\b[^\n]{0,12}\b253\b|\b253\b[^\n]{0,12}\b798\b/.test(clean.replace(/x|×|"/g, ' ')), `${l}/${k}: aparece 798×253`)
      if (['csv', 'tabla', 'folha', 'plano'].includes(k)) assert.ok(!DOOR.test(clean.replace(/hardware|Hardware/g, '')), `${l}/${k}: aparece una pieza de puerta`)
    }
    assert.ok(!/-PTA-|\bPTA\b/.test(docs.dxf + docs.dae), `${l}: código de puerta (PTA) en DXF/DAE`)
  }
  const b = bomData(mods)
  assert.deepEqual(b.lines.map(x => x.key), ['drawerSlides', 'handles'], 'sin bisagras en el BOM')
})
