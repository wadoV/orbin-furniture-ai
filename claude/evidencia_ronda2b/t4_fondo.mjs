// Ronda 2B · T4 — borde y medida del fondo según el montaje elegido (dorado, 3 gavetas, 800×720×580).
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const { generateProject } = createRequire(import.meta.url)(path.join(root, 'server/src/engine/closetEngine.js'))
const B = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0 }
for (const m of ['auto', 'sobrepuesto', 'ranurado', 'tamponamiento']) {
  const d = generateProject({ ...B, backMount: m }), f = d.pieces.find(p => p.type === 'fondo')
  console.log(m.padEnd(14), 'piezas', String(d.cutList.length).padStart(2), '· fondo', `${f.width}x${f.height}x${f.thickness}`, '· canto', JSON.stringify(f.edgeBanding), '· backStyle', d.configuration.backStyle ?? '(auto)', '· tamponado', d.configuration.tamponado)
}
