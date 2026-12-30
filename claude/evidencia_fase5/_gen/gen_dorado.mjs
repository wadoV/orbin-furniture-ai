// Fase 5 · T5 — complementa la pasada de exportación del dorado con los documentos que el harness de Chromium no descarga
// (BOM CSV/PDF, DXF, DAE, SVG de plano/folha de corte) y emite el chequeo de «puerta fantasma».
// Uso (desde la raíz del repo, con client/node_modules instalado):  node claude/evidencia_fase5/_gen/gen_dorado.mjs PT
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../../..'), OUT = resolve(HERE, '..')
const C = (p) => import(resolve(ROOT, 'client/src', p))
const lang = (process.argv[2] || 'PT').toUpperCase()
const { stampPieceCodes } = await C('engine/pieceCodes.js')
const { exportDesign, extractPieces } = await C('engine/exportAdapters.js')
const { bomCsv, bomPdfDoc, bomData } = await C('engine/bomExport.js')
const { generateModulePlanSVG, generateCutlistSheetsSVG } = await C('engine/planGenerator.js')
const { translations } = await C('i18n.js')
const resp = JSON.parse(readFileSync(resolve(ROOT, 'claude/evidencia_fase1/_harness/golden.response.json'), 'utf8'))
const mods = stampPieceCodes([{ ...resp.design, id: 'M1', validation: resp.validation }])
const t = (k) => translations[lang][k] ?? k
const text = async (r) => (r.blob ? await r.blob.text() : r)
writeFileSync(resolve(OUT, 'bom.csv'), bomCsv(mods, { lang, t }))
writeFileSync(resolve(OUT, 'bom.pdf'), Buffer.from((await bomPdfDoc(mods, { lang, t })).output('arraybuffer')))
writeFileSync(resolve(OUT, 'modelo.dxf'), await text(await exportDesign('dxf', mods, { plan: 'enterprise', docLang: lang })))
writeFileSync(resolve(OUT, 'modelo.dae'), await text(await exportDesign('dae', mods, { plan: 'enterprise', docLang: lang })))
writeFileSync(resolve(OUT, 'plano_modulo.svg'), generateModulePlanSVG(mods[0], { lang, theme: 'print' }))
generateCutlistSheetsSVG(mods, { lang, theme: 'print' }).forEach((s, i) => writeFileSync(resolve(OUT, `folha_de_corte_${i + 1}.svg`), s))
const pieces = extractPieces(mods)
console.log(JSON.stringify({ lang, piezas: pieces.length, puertas: pieces.filter(p => /door|porta|puerta/i.test(`${p.type} ${p.name}`)).length,
  p798x253: pieces.filter(p => (p.w === 798 && p.h === 253) || (p.w === 253 && p.h === 798)).length, bomLines: bomData(mods).lines.map(l => l.key) }))
