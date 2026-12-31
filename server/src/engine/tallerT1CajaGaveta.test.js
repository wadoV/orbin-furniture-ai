/**
 * Orbin AI — T1 · ALTURA DE CAJA DE GAVETA (parametros-taller, 2026-12-31).
 * Hallazgo de taller (Eduardo, revisión de Galería): la caja de la gaveta quedaba a la altura del
 * frente (dorado: frente 193 / caja 192; Balcão Cozinha Pia 1200 Pro). Estándar de taller verificado:
 * la caja va 40–60 mm más baja que el frente (40 con correderas laterales).
 *
 * Reglas que fija este archivo:
 *   R1. caja = altura REAL del frente − DRAWER_SYSTEM.BOX_HEIGHT_DEDUCTION (40), en TODO módulo con gavetas.
 *   R2. regla PAREJA: gavetas de igual frente ⇒ cajas de igual altura (misma tira de tablero), incluso si
 *       una de ellas topa con el travesaño frontal (antes 172/106 en el Balcão 1200).
 *   R3. toda desviación de R1 está DECLARADA en specAdjustments (CLAMPED en la que topa, EQUALIZED en las
 *       que se igualan): nada ocurre en silencio.
 * Fallan contra el código anterior (caja = paso − 5).
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { DRAWER_SYSTEM } = require('./constants')

const DED = DRAWER_SYSTEM.BOX_HEIGHT_DEDUCTION

const drawers = (d) => {
  const out = []
  for (let i = 1; ; i++) {
    const f = d.pieces.find(p => p.name === `Frente Gaveta ${i}`)
    if (!f) break
    out.push({ i, f, lat: d.pieces.find(p => p.name.replace('ó', 'o') === `Lateral Cajon ${i}`), est: d.pieces.find(p => p.name.replace('ó', 'o') === `Frente/Trasera Cajon ${i}`) })   // el escritorio emite «Cajon» sin tilde
  }
  return out
}
const adj = (d, code) => (d.specAdjustments || []).filter(a => a.code === code)

const BALCAO_1200 = {   // «Balcão Cozinha 1200» de la Galería (2 gavetas + 2 puertas, tampo)
  moduleType: 'base', width: 1200, height: 850, depth: 550, thickness: 18, backThickness: 6,
  baseboard: true, baseboardHeight: 100, numDrawers: 2, numShelves: 0, hasDoors: true, numDoors: 2,
  hasCountertop: true, drawerHeight: 180, doorGap: 3,
}
const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numDrawers: 3, numShelves: 1, hasDoors: false, numDoors: 0, hasCountertop: true, baseboard: true, baseboardHeight: 100 }

describe('T1 · R1 — caja = frente − 40 en todo módulo con gavetas', () => {
  const CFGS = {
    'dorado base 3 gav a ras': DORADO,
    'base 4 gav': { ...DORADO, numDrawers: 4, height: 900 },
    'base T15': { ...DORADO, thickness: 15 },
    'standard cómoda 4 gav': { moduleType: 'standard', width: 600, height: 900, depth: 560, thickness: 18, numDrawers: 4, hasDoors: false },
    'standard con puertas': { moduleType: 'standard', width: 1000, height: 2200, depth: 600, numDrawers: 3, hasDoors: true, numDoors: 2 },
    'escritorio con pedestal': { moduleType: 'desk', width: 1200, height: 750, depth: 600, thickness: 18, pedestalWidth: 400, numDrawers: 3 },
    'balcão 1200 (Galería)': BALCAO_1200,
  }
  for (const [name, cfg] of Object.entries(CFGS)) {
    it(name, () => {
      const dr = drawers(generateProject(cfg))
      assert.ok(dr.length >= 2, 'el caso debe tener gavetas')
      for (const x of dr) {
        assert.ok(x.lat && x.est, `gaveta ${x.i}: sin caja`)
        assert.ok(x.f.height - x.lat.height >= DED, `gaveta ${x.i}: caja ${x.lat.height} a menos de ${DED} mm bajo el frente ${x.f.height}`)
        assert.equal(x.est.height, x.lat.height, `gaveta ${x.i}: lateral ≠ testera`)
      }
    })
  }

  it('dorado exacto: frente 193 → caja 153 (antes 192)', () => {
    const dr = drawers(generateProject(DORADO))
    assert.deepEqual(dr.map(x => [x.f.height, x.lat.height]), [[193, 153], [193, 153], [193, 153]])
  })
})

describe('T1 · R2 — regla pareja: dos gavetas de igual frente, cajas iguales', () => {
  it('Balcão Cozinha 1200: ambas cajas iguales (antes 172/106)', () => {
    const d = generateProject(BALCAO_1200)
    const dr = drawers(d)
    assert.equal(dr[0].f.height, dr[1].f.height, 'precondición: frentes iguales')
    assert.equal(dr[0].lat.height, dr[1].lat.height, `cajas desiguales: ${dr.map(x => x.lat.height)}`)
    assert.ok(dr[0].lat.height <= dr[0].f.height - DED)
  })

  it('el barrido de alturas/espesores/cantidades nunca deja cajas desiguales con frentes iguales', () => {
    for (const height of [720, 850, 900]) for (const thickness of [15, 18]) for (const n of [2, 3, 4])
      for (const tie of [false, true]) {
        const d = generateProject({ ...BALCAO_1200, height, thickness, numDrawers: n, topTieRails: tie })
        const dr = drawers(d)
        const byFront = {}
        for (const x of dr) (byFront[x.f.height] ||= new Set()).add(x.lat.height)
        for (const [fh, hs] of Object.entries(byFront)) assert.equal(hs.size, 1, `H${height} T${thickness} ×${n} tie=${tie}: frente ${fh} con cajas ${[...hs]}`)
      }
  })
})

describe('T1 · R3 — toda desviación queda declarada', () => {
  it('la gaveta que topa con el travesaño avisa (warning) y la que se iguala avisa (info)', () => {
    const d = generateProject(BALCAO_1200)
    const dr = drawers(d)
    const natural = dr[0].f.height - DED
    if (dr[0].lat.height < natural) {
      assert.ok(adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL').length >= 1, 'recorte sin declarar')
      const declared = new Set([...adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL'), ...adj(d, 'DRAWER_BOX_EQUALIZED')].map(a => a.params.drawer))
      for (const x of dr) assert.ok(declared.has(x.i), `gaveta ${x.i}: caja reducida (${natural}→${x.lat.height}) sin aviso`)
      for (const a of adj(d, 'DRAWER_BOX_EQUALIZED')) assert.equal(a.severity, 'info')
      for (const a of adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL')) assert.equal(a.severity, 'warning')
    }
  })

  it('sin travesaño que choque no hay aviso de recorte ni de igualación', () => {
    const d = generateProject(DORADO)
    assert.equal(adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL').length, 0)
    assert.equal(adj(d, 'DRAWER_BOX_EQUALIZED').length, 0)
  })
})
