/**
 * Orbin AI — T2 · HOLGURA DE PRATELEIRA CON LAS PUERTAS (parametros-taller, 2026-12-31).
 * Hallazgo de taller (Eduardo, Cozinha Modular Dúo 1200): «las prateleiras deben tener 2 cm menos de profundidad».
 * Regla: en todo módulo con puertas, la prateleira mide STRUCTURAL_LIMITS.SHELF_DOOR_CLEARANCE (20 mm) MENOS que
 * el vano (lateral − fondo), se asienta contra el fondo y los 20 mm quedan delante = holgura con la puerta.
 *   · Sin puertas la repisa ocupa el vano completo.
 *   · Las piezas estructurales de nicho/horno («Repisa Cierre Nicho», «Repisa Estructural Horno», «Tapa Superior
 *     Nicho Horno») NO son prateleiras ajustables y quedan fuera de la regla (declarado, no accidental).
 * Falla contra el código anterior: la repisa quedaba centrada (10 mm de aire detrás y sólo 10 mm de holgura delante).
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { STRUCTURAL_LIMITS } = require('./constants')

const CLEAR = STRUCTURAL_LIMITS.SHELF_DOOR_CLEARANCE
const STRUCTURAL_NICHE = /Cierre Nicho|Estructural Horno|Nicho Horno/
const ROUND = 0.5            // makePiece redondea posiciones a 1 mm

const shelves = (d) => d.pieces.filter(p => /^(repisa|shelf)$/.test(p.type) && !STRUCTURAL_NICHE.test(p.name))

function check(cfg, hasDoors) {
  const d = generateProject(cfg)
  const lat = d.pieces.find(p => p.type === 'lateral')
  const fondo = d.pieces.find(p => p.type === 'fondo')
  const sh = shelves(d)
  assert.ok(sh.length > 0, 'el caso debe tener prateleiras')
  const vano = lat.width - fondo.thickness
  for (const s of sh) {
    assert.equal(s.height, hasDoors ? vano - CLEAR : vano, `${s.name}: profundidad ${s.height} (vano ${vano})`)
    if (hasDoors) {
      const zFront = s.z + s.height / 2, zBack = s.z - s.height / 2
      assert.ok(Math.abs((lat.width - zFront) - CLEAR) <= ROUND, `${s.name}: holgura delante ${lat.width - zFront}, esperada ${CLEAR}`)
      assert.ok(Math.abs(zBack - fondo.thickness) <= ROUND, `${s.name}: debe asentarse contra el fondo (z trasero ${zBack}, fondo ${fondo.thickness})`)
    }
  }
}

const BASES = {
  base: { moduleType: 'base', width: 1200, height: 850, depth: 550, thickness: 18, backThickness: 6, numShelves: 2, baseboard: true, hasCountertop: true },
  standard: { moduleType: 'standard', width: 800, height: 2000, depth: 580, thickness: 18, backThickness: 6, numShelves: 3, baseboard: true },
  aereo: { moduleType: 'aereo', width: 1200, height: 700, depth: 320, thickness: 18, backThickness: 15, numShelves: 2 },
}

describe('T2 — prateleira = vano − 20 mm y asentada contra el fondo (módulos con puertas)', () => {
  for (const [name, b] of Object.entries(BASES)) for (const doorType of ['hinged', 'sliding', 'lift']) for (const thickness of [15, 18]) {
    if (doorType === 'lift' && name !== 'aereo') continue
    it(`${name} · puertas ${doorType} · T${thickness}`, () => check({ ...b, thickness, hasDoors: true, numDoors: 2, doorType }, true))
  }

  it('con gavetas + puertas: la Repisa Separadora y las Estantes siguen la misma regla', () => {
    check({ ...BASES.base, numDrawers: 2, numShelves: 1, hasDoors: true, numDoors: 2 }, true)
  })

  it('Dúo 1200 de la Galería (aéreo 1200×700×320, 2 puertas): 285 de profundidad, 20 mm de holgura', () => {
    const d = generateProject({ ...BASES.aereo, hasDoors: true, numDoors: 2 })
    for (const s of shelves(d)) assert.equal(s.height, 267)   // T4: overlay → carcasa 302, vano 287 (fondo 15), −20 holgura; antes 285 con legacy (profundidad real 338)
  })
})

describe('T2 — sin puertas la repisa ocupa el vano completo (la holgura es con la puerta, no un descuento general)', () => {
  for (const [name, b] of Object.entries(BASES)) it(name, () => check({ ...b, hasDoors: false, numDoors: 0 }, false))
})

describe('T2 — la regla es una constante de la SSOT, no un número mágico', () => {
  it('SHELF_DOOR_CLEARANCE = 20', () => assert.equal(CLEAR, 20))
})
