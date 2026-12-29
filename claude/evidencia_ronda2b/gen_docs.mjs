// Ronda 2B · T1/T2/T3 — genera con los módulos REALES: etiquetas (logo de prueba y sin logo), BOM CSV+PDF del dorado.
// Uso: node claude/evidencia_ronda2b/gen_docs.mjs
import { createRequire } from 'node:module'
import { writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..')
const req = createRequire(import.meta.url)
const { generateProject } = req(path.join(root, 'server/src/engine/closetEngine.js'))
const imp = (p) => import(path.join(root, 'client/src', p))
const { stampPieceCodes } = await imp('engine/pieceCodes.js')
const { extractPieces } = await imp('engine/exportAdapters.js')
const { buildEtiquetasDoc } = await imp('engine/labelsPdf.js')
const { bomCsv, bomPdfDoc, bomRows } = await imp('engine/bomExport.js')
const { translations } = await imp('i18n.js')
const { DORADO } = await import('./gen_cad.mjs')
const LANG = 'ES'
const t = (k) => translations[LANG][k] ?? k
const mods = stampPieceCodes([{ ...generateProject({ ...DORADO, hasCountertop: true }), id: 'M1', name: 'Balcao Base 800' }])
const png = readFileSync(path.join(here, 'logo_prueba.png'))
const logo = { dataUrl: 'data:image/png;base64,' + png.toString('base64'), w: 240, h: 160 }
const pieces = extractPieces(mods)
writeFileSync(path.join(here, 'etiquetas_dorado_con_logo.pdf'), Buffer.from(buildEtiquetasDoc({ pieces, company: 'Marcenaria Demo', lang: LANG, t, logo }).output('arraybuffer')))
writeFileSync(path.join(here, 'etiquetas_dorado_sin_logo.pdf'), Buffer.from(buildEtiquetasDoc({ pieces, company: 'Marcenaria Demo', lang: LANG, t, logo: null }).output('arraybuffer')))
writeFileSync(path.join(here, 'bom_dorado.csv'), bomCsv(mods, { lang: LANG, t }))
writeFileSync(path.join(here, 'bom_dorado.pdf'), Buffer.from((await bomPdfDoc(mods, { lang: LANG, t, company: 'Marcenaria Demo', project: 'Balcao Base 800' })).output('arraybuffer')))
const b = bomRows(mods, { lang: LANG, t })
console.log('piezas etiquetas:', pieces.length, '· BOM líneas:', b.rows.length, '· total', b.totalText, '· suma líneas', b.sumOfLines, '· fuente', b.source)
console.log(pieces.map(p => p.code).join(' '))

// ── Folha de corte (SVG por página) con la columna CÓDIGO
const { generateCutlistSheetsSVG } = await imp('engine/planGenerator.js')
const sheets = generateCutlistSheetsSVG(mods, { lang: LANG, theme: 'print' })
sheets.forEach((svg, i) => writeFileSync(path.join(here, `folha_dorado_${i + 1}.svg`), svg))
console.log('folha páginas:', sheets.length)
