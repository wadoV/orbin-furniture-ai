/**
 * Orbin AI — Piece Frame v1 · invariantes geométricos con trinquete (Etapa 0.A)
 * ─────────────────────────────────────────────────────────────────────────────
 * Spec: docs/ETAPA0_PIECE_FRAME_V1.md
 *
 * Contrato (marco LOCAL del módulo, mm, Y-up):
 *   origen = esquina izquierda · inferior · TRASERA · +X derecha · +Y arriba · +Z FRENTE
 *   x,y,z de la pieza = CENTRO de su caja · `orientation` = eje del ESPESOR.
 *
 * Trinquete: KNOWN_VIOLATIONS lista las violaciones existentes. Una violación NUEVA
 * falla; una entrada que ya no se observa TAMBIÉN falla (obliga a borrarla). La lista
 * sólo puede achicarse — cada tarea de la Etapa 0 elimina las suyas.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const EPS = 0.5

const MATRIX = [
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, hasDoors: true, numDoors: 2 },
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasDoors: true, numDoors: 2, hasCountertop: true },
  { moduleType: 'base', width: 800, height: 720, depth: 580, numDrawers: 3, hasDoors: false, hasCountertop: true, drawerFrontStyle: 'cava45' },
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasDoors: true, numDoors: 2, puxadorCava45: true },
  { moduleType: 'aereo', width: 800, height: 700, depth: 350, hasDoors: true, numDoors: 2 },
  { moduleType: 'standard', width: 1800, height: 2200, depth: 600, hasDoors: true, doorType: 'sliding', slidingDoorSheets: 2 },
  { moduleType: 'desk', width: 1200, height: 750, depth: 600 },
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, backStyle: 'grooved' },
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, backStyle: 'nailed' },
  { moduleType: 'panel', width: 600, height: 400, thickness: 18 },
  { moduleType: 'base_regrueso' },
]

function dims(p) {
  switch (p.orientation) {
    case 'x': return [p.thickness, p.height, p.width]
    case 'y': return [p.width, p.thickness, p.height]
    case 'z': return [p.width, p.height, p.thickness]
    default: return null
  }
}

function aabb(p) {
  const d = dims(p)
  if (!d) return null
  const c = [p.x, p.y, p.z]
  return { min: c.map((v, i) => v - d[i] / 2), max: c.map((v, i) => v + d[i] / 2) }
}

function overlapExtents(a, b) {
  return [0, 1, 2].map(i => Math.min(a.max[i], b.max[i]) - Math.max(a.min[i], b.min[i]))
}

function overlapsAllAxes(a, b) {
  return overlapExtents(a, b).every(ov => ov > EPS)
}

// Unión DECLARADA: fondo ranurado — entra `grooveDepth` (default 8, mismo que el motor)
// en laterales/techo/base. Esa interpenetración es la ranura, no un choque.
const GROOVE_DEFAULT = 8
function isGrooveJoint(cfg, A, B) {
  if (cfg.backStyle !== 'grooved') return false
  if (A.p.type !== 'fondo' && B.p.type !== 'fondo') return false
  const gd = cfg.grooveDepth || GROOVE_DEFAULT
  return Math.min(...overlapExtents(A.b, B.b)) <= gd + EPS
}

function collectViolations() {
  const out = []
  MATRIX.forEach((params, ci) => {
    const r = generateProject(params)
    assert.equal(r.success, true, `caso ${ci} (${params.moduleType}) no generó: ${r.error || ''}`)
    const D = r.configuration.depth
    const sliding = r.configuration.doorType === 'sliding'
    const boxes = r.pieces.map(p => ({ p, b: aabb(p) }))
    for (const { p, b } of boxes) {
      if (!['x', 'y', 'z'].includes(p.orientation)) out.push(`${ci}|I1|${p.id}`)
      if (!b) continue
      if ((p.type === 'standard_door' || p.type === 'drawer_front') && !sliding && Math.abs(b.max[2] - D) > EPS) {
        out.push(`${ci}|I3|${p.id}`)
      }
      if (p.type === 'fondo' && !(p.z < D / 2)) out.push(`${ci}|I4|${p.id}`)
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i], B = boxes[j]
        if (!A.b || !B.b) continue
        if (A.p.drawerGroupId && A.p.drawerGroupId === B.p.drawerGroupId) continue
        if (overlapsAllAxes(A.b, B.b) && !isGrooveJoint(r.configuration, A, B)) {
          const [a, b] = [A.p.id, B.p.id].sort()
          out.push(`${ci}|I2|${a}|${b}`)
        }
      }
    }
  })
  return [...new Set(out)].sort()
}

// Violaciones conocidas (2026-12-06). Sólo pueden BORRARSE.
// 0.A: 130 (111 por falta de orientation). 0.B: orientation declarada → I1 = 0 y quedan
// VISIBLES las que la heurística ocultaba (piezas sin orientation no se medían) → 64.
// 0.C: fondo/travesaños/base_regrueso al marco +Z = frente → 32. Quedan sólo `triage:`
// (geometría real a revisar con el taller, NO errores de marco).
const KNOWN_VIOLATIONS = new Set([
  '0|I3|PORTA-018', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '0|I3|PORTA-019', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '10|I2|BR-002|BR-013', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-003|BR-006', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-003|BR-013', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-004|BR-005', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-004|BR-006', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-005|BR-007', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-005|BR-014', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-005|BR-015', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-005|BR-016', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-005|BR-017', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-006|BR-009', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-009|BR-010', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-009|BR-012', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '10|I2|BR-010|BR-011', // triage: plantilla base_regrueso (geometría de taller, no marco)
  '2|I2|GAV-EST-019|PRAT-024', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-EST-019|PRIV_SEP-023', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-FF-009|TRAV-GAV-021', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-FF-013|TRAV-GAV-022', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-FF-017|PRAT-024', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-FF-017|PRIV_SEP-023', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-LAT-018|PRAT-024', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-LAT-018|PRIV_SEP-023', // triage: geometría interna gavetas cava45 / repisa de privacidad
  '2|I2|GAV-LAT-018|TRAV-F-003', // triage: caja de la gaveta superior invade la franja del travesaño frontal (antes chocaba TRAV-B, mal ubicado, con el frente)
  '4|I3|PORTA-007', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '4|I3|PORTA-008', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '5|I2|PORTA-CORRER-009|PORTA-CORRER-010', // triage: puertas de correr en el mismo plano Z (falta offset de riel)
  '7|I3|PORTA-009', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '7|I3|PORTA-010', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '8|I3|PORTA-009', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
  '8|I3|PORTA-010', // triage: semántica de D — doorStyle legacy/aéreo: D = carcasa, la puerta sobrepuesta sale T por delante
])

describe('Piece Frame v1 — invariantes geométricos (trinquete)', () => {
  const observed = collectViolations()

  it('no aparecen violaciones nuevas', () => {
    const fresh = observed.filter(v => !KNOWN_VIOLATIONS.has(v))
    assert.deepEqual(fresh, [], 'violación(es) NUEVA(s):\n' + fresh.join('\n'))
  })

  it('no quedan entradas obsoletas en KNOWN_VIOLATIONS', () => {
    const obs = new Set(observed)
    const stale = [...KNOWN_VIOLATIONS].filter(v => !obs.has(v))
    assert.deepEqual(stale, [], 'remove fixed violation(s):\n' + stale.join('\n'))
  })
})

module.exports = { collectViolations, MATRIX }
