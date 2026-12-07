/**
 * Orbin AI — Piece Frame v1 · invariantes geométricos con trinquete (Etapa 0.A)
 * ─────────────────────────────────────────────────────────────────────────────
 * Spec: docs/ETAPA0_PIECE_FRAME_V1.md
 *
 * Contrato (marco LOCAL del módulo, mm, Y-up):
 *   origen = esquina izquierda · inferior · TRASERA · +X derecha · +Y arriba · +Z FRENTE
 *   x,y,z de la pieza = CENTRO de su caja · `orientation` = eje del ESPESOR.
 *   I5 (0.G): quantity > 1 ⇒ `instances` con una posición por copia física.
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
  // ★ Auditoría 2026-12-06 — casos de la matriz amplia que el arnés no cubría:
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasCountertop: true, hasDoors: true, numDoors: 2, backStyle: 'grooved' }, // 11
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasCountertop: true, hasDoors: true, numDoors: 2, thickness: 25 },        // 12
  { moduleType: 'aereo', width: 800, height: 700, depth: 350, hasDoors: true, numDoors: 2, puxadorCavaAereo: true },                 // 13
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, numDividers: 1, numShelves: 3 },                                    // 14
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasCountertop: true, numDividers: 1, numShelves: 3 },                    // 15
  { moduleType: 'standard', width: 900, height: 2200, depth: 580, ovenPanel: true, hasDoors: true, numDoors: 1 },                     // 16
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasCountertop: true, numDrawers: 4, drawerLayout: 'horizontal' },        // 17
  { moduleType: 'base', width: 800, height: 720, depth: 580, hasCountertop: true, numDrawers: 2 },                                     // 18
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

// Uniones DECLARADAS por el propio generador (no son choques). Cada entrada cita la nota
// de la pieza que la declara. Sólo se admiten con la interpenetración medida.
const DECLARED_JOINTS = [
  // baseRegrueso.js · Lateral Central: "Muesca frontal para la L de 50/70mm y muesca
  // trasera para el travesaño superior".
  { a: 'Lateral Central', b: 'Travesaño Frontal', maxMinOverlap: 15 + EPS, why: 'muesca frontal (L)' },
  { a: 'Lateral Central', b: 'Travesaño Trasero', maxMinOverlap: 15 + EPS, why: 'muesca trasera' },
]
function isDeclaredJoint(cfg, A, B) {
  if (cfg.moduleType !== 'base_regrueso') return false
  const names = [A.p.name, B.p.name]
  return DECLARED_JOINTS.some(j => names.includes(j.a) && names.includes(j.b) &&
    Math.min(...overlapExtents(A.b, B.b)) <= j.maxMinOverlap)
}

// Plano frontal de la puerta según el método de montaje (closetEngine: doorStyle).
//   overlay (default de 'base'): la puerta está DENTRO de D → cara exterior en z = D.
//   legacy  (default del resto):  D es la CARCASA y la puerta va sobrepuesta por delante
//   → cara exterior en z = D + T. Semántica histórica declarada (Piece Frame v1 §1.1).
function doorFrontPlane(cfg, door) {
  const style = (cfg.doorStyle && cfg.doorStyle !== 'auto') ? cfg.doorStyle
    : (cfg.moduleType === 'base' ? 'overlay' : 'legacy')
  const legacy = style === 'legacy' && !['base_regrueso', 'desk', 'panel'].includes(cfg.moduleType)
  return cfg.depth + (legacy ? door.thickness : 0)
}

function collectViolations() {
  const out = []
  MATRIX.forEach((params, ci) => {
    const r = generateProject(params)
    assert.equal(r.success, true, `caso ${ci} (${params.moduleType}) no generó: ${r.error || ''}`)
    const D = r.configuration.depth
    const sliding = r.configuration.doorType === 'sliding'
    // Etapa 0.G: cada copia física (`instances`) se mide por separado.
    const boxes = r.pieces.flatMap(p => (Array.isArray(p.instances) && p.instances.length)
      ? p.instances.map((inst, k) => ({ p: { ...p, ...inst, id: `${p.id}#${k + 1}` }, b: aabb({ ...p, ...inst }) }))
      : [{ p, b: aabb(p) }])
    for (const { p, b } of boxes) {
      if (!['x', 'y', 'z'].includes(p.orientation)) out.push(`${ci}|I1|${p.id}`)
      if (!p.id.includes('#') && (p.quantity || 1) > 1 &&
          !(Array.isArray(p.instances) && p.instances.length === p.quantity)) out.push(`${ci}|I5|${p.id}`)
      if (!b) continue
      const frontPlane = p.type === 'standard_door' ? doorFrontPlane(r.configuration, p) : D
      if ((p.type === 'standard_door' || p.type === 'drawer_front') && !sliding && Math.abs(b.max[2] - frontPlane) > EPS) {
        out.push(`${ci}|I3|${p.id}`)
      }
      if (p.type === 'fondo' && !(p.z < D / 2)) out.push(`${ci}|I4|${p.id}`)
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i], B = boxes[j]
        if (!A.b || !B.b) continue
        if (A.p.drawerGroupId && A.p.drawerGroupId === B.p.drawerGroupId) continue
        if (overlapsAllAxes(A.b, B.b) && !isGrooveJoint(r.configuration, A, B) && !isDeclaredJoint(r.configuration, A, B)) {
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
// T2 (correr) 32→31 · T3a (estantes dentro de gavetas cava45) →25 · T4/T1 (uniones declaradas
// y plano frontal legacy) →15. Lo que queda son DECISIONES de taller: docs/ETAPA0 §8.
const KNOWN_VIOLATIONS = new Set([
  '10|I2|BR-002|BR-013', // DECISIÓN taller R1: lateral corto 510 + retiro 20 = 530 pisa el fondo de 6mm (el central sí usa 504 = 530−20−6)
  '10|I2|BR-003|BR-006', // DECISIÓN taller R2: esquina regrueso lateral × regrueso de base (sin descuento de capa)
  '10|I2|BR-003|BR-013', // DECISIÓN taller R1: regrueso lateral 510 + retiro 20 pisa el fondo
  '10|I2|BR-004|BR-005', // DECISIÓN taller R3: base 524 desde el frente ocupa los 30mm del falso regrueso de base
  '10|I2|BR-004|BR-006', // DECISIÓN taller R3: idem capa 2
  '10|I2|BR-005|BR-007', // DECISIÓN taller R4: zócalo frontal y 1ª capa de regrueso en el mismo plano (15mm en Y)
  '10|I2|BR-005|BR-014', // DECISIÓN taller R5: puerta arranca en 68 (base+3) y el regrueso de base llega a 75 → 7mm
  '10|I2|BR-005|BR-015', // DECISIÓN taller R5
  '10|I2|BR-005|BR-016', // DECISIÓN taller R5
  '10|I2|BR-005|BR-017', // DECISIÓN taller R5
  '10|I2|BR-006|BR-009', // DECISIÓN taller R2: esquina regrueso de base × lateral central
  '10|I2|BR-010|BR-011', // DECISIÓN taller R6: L frontal 50/70 — los dos tramos comparten la esquina de 15×15
  '2|I2|GAV-FF-009|TRAV-GAV-021', // DECISIÓN taller G1: frente 158 + luz 30 + travesaño 50 no caben en la celda de 195 (cava45)
  '2|I2|GAV-FF-013|TRAV-GAV-022', // DECISIÓN taller G1
  '2|I2|GAV-EST-019#2|TRAV-F-003', // DECISIÓN taller G2: caja 187 (> frente 158) invade la franja del travesaño frontal
  '2|I2|GAV-LAT-018#1|TRAV-F-003', // DECISIÓN taller G2
  '2|I2|GAV-LAT-018#2|TRAV-F-003', // DECISIÓN taller G2
  '13|I2|BASE-004|TAMPON-INF-AERO-009', // triage (previo): tapa inferior del aéreo cava en y = T/2, mismo lugar que el piso (¿va debajo, y∈[−T,0]?)
  '14|I2|DIV-014|FUNDO-005', // triage (previo): lateral central de profundidad D−BT centrado en D/2 → pisa 3mm el fondo (debe arrancar en BT)
  '15|I2|DIV-015|PORTA-016', // triage (previo): lateral central de base llega a z 568 > CD 562 → entra en la puerta sobrepuesta
  '15|I2|DIV-015|PORTA-017', // triage (previo): idem
  '15|I2|DIV-015|TRAV-B-004', // triage (previo): lateral central sin muesca para el travesaño trasero (y hasta 702, travesaños 650–720)
  '15|I2|DIV-015|TRAV-F-003', // triage (previo): idem travesaño frontal
  '16|I2|TAMPO-003|TAPA-HORNO-010', // triage (previo): tapa superior del nicho de horno en el mismo lugar que el techo
  '17|I2|DIV-GAV-026|PORTA-029', // triage (previo): montante de gavetas llega a z 568 > CD → entra en la puerta
  '17|I2|DIV-GAV-026|PRAT-028', // triage (previo): estante de ancho completo atraviesa el montante de gavetas
  '17|I2|DIV-GAV-027|PORTA-030', // triage (previo): idem montante 2 × puerta
  '17|I2|DIV-GAV-027|PRAT-028', // triage (previo): idem montante 2 × estante
  '17|I2|GAV-EST-023#2|TRAV-F-003', // DECISIÓN taller G3: caja de la gaveta superior (baseMixed) cruza la franja del travesaño frontal
  '17|I2|GAV-LAT-022#1|TRAV-F-003', // DECISIÓN taller G3
  '17|I2|GAV-LAT-022#2|TRAV-F-003', // DECISIÓN taller G3
  '18|I2|GAV-EST-015#2|TRAV-F-003', // DECISIÓN taller G3: caja superior y hasta 715, travesaño frontal 650–720 → al abrir chocaría
  '18|I2|GAV-LAT-014#1|TRAV-F-003', // DECISIÓN taller G3
  '18|I2|GAV-LAT-014#2|TRAV-F-003', // DECISIÓN taller G3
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
