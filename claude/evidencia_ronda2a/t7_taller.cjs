// T7 — un caso vivo por ajuste (motor real). Uso: node claude/evidencia_ronda2a/t7_taller.cjs
const { generateProject } = require('../../server/src/engine/closetEngine')
const B = { moduleType: 'standard', width: 1200, height: 2100, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numShelves: 3, numDrawers: 0, hasDoors: false, numDoors: 0 }
const plates = (d) => d.nesting.reduce((a, g) => a + (g.plates ? g.plates.length : 0), 0)
const fits = (d) => (d.specAdjustments || []).filter(a => a.code === 'PIECE_EXCEEDS_PLATE').length
console.log('— PLACA (mueble 1200×2100×580, 3 repisas)')
for (const o of [{}, { platePreset: 'br' }, { platePreset: 'us' }, { platePreset: 've' }, { platePreset: 'cl' }, { platePreset: 'custom', plateWidth: 3000, plateHeight: 1600 }]) {
  const d = generateProject({ ...B, ...o }); console.log(JSON.stringify(o), '→ placa', d.configuration.plate.width + '×' + d.configuration.plate.height, d.configuration.plate.source, '| placas usadas', plates(d), '| avisos fuera de placa', fits(d))
}
console.log('— KERF')
const K = { ...B, width: 1800, depth: 600, numShelves: 6 }
for (const k of [undefined, 0, 4, 10]) { const d = generateProject({ ...K, sawKerf: k }); console.log('kerf', k, '→', d.configuration.sawKerf, '| placas', plates(d), '| aprovechamiento', JSON.stringify(d.nesting.map(g => g.utilization ?? g.efficiency ?? null))) }
console.log('— RECUO ZÓCALO (balcão 800×720×580)')
const Z = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18', numDrawers: 3, drawerHeight: 180, baseboard: true, baseboardHeight: 100 }
for (const i of [undefined, 60, 150, 400]) { const d = generateProject({ ...Z, baseboardInset: i }); const f = d.pieces.find(p => p.name === 'Zócalo Frontal'), t = d.pieces.find(p => p.name === 'Zócalo Trasero'); const z = (p) => (p.position ? p.position.z : p.z); console.log('inset', i, '→ z frontal', z(f), 'z trasero', z(t), '|', f.notes || f.note || '') }
