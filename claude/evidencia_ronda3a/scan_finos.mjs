// Ronda 3A (ajustes) — qué piezas son «panel delgado» en la batería: tipo × espesor
import { CASES } from './bateria.mjs'
const seen = {}
for (const [n, b] of Object.entries(CASES)) for (const m of b()) for (const p of m.pieces) { const k = `${p.type} @${p.thickness}mm`; (seen[k] ||= new Set()).add(n.split(' ')[0]) }
for (const [k, v] of Object.entries(seen).sort()) console.log(k.padEnd(28), [...v].join(','))
