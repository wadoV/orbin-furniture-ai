// Ronda 2B · T5 — genera el DXF y el DAE del DORADO con los exportadores REALES del cliente.
// Uso: node claude/evidencia_ronda2b/gen_cad.mjs   → escribe dorado.dxf / dorado.dae en esta carpeta.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..')
const { generateProject } = createRequire(import.meta.url)(path.join(root, 'server/src/engine/closetEngine.js'))
const { exportDesign } = await import(path.join(root, 'client/src/engine/exportAdapters.js'))
const { stampPieceCodes } = await import(path.join(root, 'client/src/engine/pieceCodes.js'))
export const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, materialId: 'mdf_18', numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false }
const d = generateProject(DORADO)
const opts = { projectName: 'Dorado Balcao Base 800x720x580', companyName: 'Marcenaria Demo', clientName: 'Ceu', lang: 'ES' }
for (const f of ['dxf', 'dae']) {
  const r = await exportDesign(f, [d], opts)
  writeFileSync(path.join(here, `dorado.${f}`), await r.blob.text())
  console.log(f, JSON.stringify(r.metadata).slice(0, 220))
}
writeFileSync(path.join(here, 'dorado.cutlist.json'), JSON.stringify(stampPieceCodes([d])[0].cutList, null, 1))
