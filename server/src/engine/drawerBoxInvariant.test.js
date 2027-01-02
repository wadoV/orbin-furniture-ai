/**
 * Orbin AI — INVARIANTE DE CAJAS DE GAVETA (2026-12-21, QA en vivo).
 *
 * Bug: el ÚLTIMO cajón perdía 131 mm de caja (720 → 192/192/61; 2700 → 853/853/722).
 * Causa raíz: el clamp G1-G3 (commit 4535674) se aplicaba a todo `useTieRails`, también
 * en base+tampo con gavetas a ras (drawerTopFlush), donde NO existe TRAV-F; y al recortar
 * conservaba el CENTRO de la caja, así que cada mm de invasión costaba 2 mm de caja.
 *   recorte = 2·(tieH + 1 − FLUSH_GAP) − BOX_DED = 2·(70 + 1 − 3) − 5 = 131 (independiente de H).
 *
 * Invariantes:
 *   1. Por gaveta (T1 2026-12-31): caja = altura REAL del frente − 40 mm (estándar de taller,
 *      correderas laterales) ⇒ holgura = paso − caja = 2·GAP + 40 = 44, salvo ajuste registrado en
 *      specAdjustments (DRAWER_BOX_CLAMPED_TIE_RAIL). Antes (pre-T1) la caja era paso − 5 (192 con frente 193).
 *   2. Por pila (base a ras): Σ cajas + Σ holguras + juntas = altura útil − resto de redondeo
 *      (0 ≤ resto < nº de filas, por el floor del reparto).
 *   3. Ninguna caja < 80 mm (MIN_FRONT_HEIGHT) sin ajuste registrado.
 *   4. Ninguna caja invade un travesaño de amarre (solape en Y y en Z).
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { HARDWARE, DRAWER_SYSTEM } = require('./constants')

const GAP = HARDWARE.DRAWER_FRONT_GAP          // holgura vertical del frente (2)
const BOX_FRONT_DED = 40                       // T1: caja = frente − 40 (DRAWER_SYSTEM.BOX_HEIGHT_DEDUCTION)
const BOX_DED = 2 * GAP + BOX_FRONT_DED         // paso − caja = 44
const JOINT = 3                                // junta entre frentes
const FLUSH_GAP = 3                            // luz bajo el tampo (drawerTopFlush)
const MIN_BOX = 40                              // T1: mínimo de caja comercial (frente mín. 80 − 40)

const base = (o) => ({ moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18,
  backThickness: 6, numDrawers: 3, numShelves: 1, hasDoors: false, numDoors: 0,
  hasCountertop: true, baseboard: true, baseboardHeight: 100, ...o })

function drawers(d) {
  const out = []
  for (let i = 1; ; i++) {
    const f = d.pieces.find(p => p.name === `Frente Gaveta ${i}`)
    if (!f) break
    const lat = d.pieces.find(p => p.name === `Lateral Cajón ${i}`)
    const est = d.pieces.find(p => p.name === `Frente/Trasera Cajón ${i}`)
    const bot = d.pieces.find(p => p.name === `Fondo Cajón ${i}`)
    out.push({ i, f, lat, est, bot })
  }
  return out
}
const clampAdj = (d, i) => (d.specAdjustments || d.configuration?.specAdjustments || [])
  .find(a => a.code === 'DRAWER_BOX_CLAMPED_TIE_RAIL' && a.params && a.params.drawer === i)

describe('Cajas de gaveta — reproducción QA 2026-12-21', () => {
  it('base 800×720×580 MDF 18, 3 gavetas: cajas 153/153/153 = frente − 40 (pre-T1: 192/192/192; pre-2026-12-21: 192/192/61)', () => {
    const d = generateProject(base())
    assert.deepEqual(drawers(d).map(x => x.f.height), [193, 193, 193])
    assert.deepEqual(drawers(d).map(x => x.lat.height), [153, 153, 153])
    assert.deepEqual(drawers(d).map(x => x.est.height), [153, 153, 153])
    for (const x of drawers(d)) assert.equal(x.f.height - x.lat.height, BOX_FRONT_DED, `gaveta ${x.i}: la caja debe ir ${BOX_FRONT_DED} mm bajo el frente`)
  })

  it('módulo extremo 1200×2700×580 MDF 15, 3 gavetas: cajas iguales (antes 853/853/722)', () => {
    const d = generateProject(base({ width: 1200, height: 2700, thickness: 15 }))
    const b = drawers(d).map(x => x.lat.height)
    assert.equal(b.length, 3)
    assert.ok(b.every(h => h === b[0]), `cajas desiguales: ${b}`)
    assert.equal(b[0], drawers(d)[0].f.height - BOX_FRONT_DED)
  })
})

describe('INVARIANTE — Σ cajas + holguras = altura útil de la pila', () => {
  const grid = []
  for (const height of [720, 900, 2700]) for (const thickness of [15, 18, 25]) for (const n of [2, 3, 4, 5])
    grid.push({ height, thickness, numDrawers: n })
  for (const g of grid) {
    it(`base a ras H${g.height} T${g.thickness} ×${g.numDrawers}`, () => {
      const d = generateProject(base(g))
      const dr = drawers(d)
      const reduced = (d.specAdjustments || []).some(a => a.code === 'DRAWER_COUNT_REDUCED')
      if (!reduced) assert.equal(dr.length, g.numDrawers)
      const util = g.height - 100 - g.thickness - FLUSH_GAP
      let sum = 0
      for (const x of dr) {
        const pitch = x.f.height + 2 * GAP
        const holgura = pitch - x.lat.height
        if (!clampAdj(d, x.i)) assert.equal(holgura, BOX_DED, `gaveta ${x.i}: holgura ${holgura}`)
        sum += x.lat.height + holgura
      }
      sum += (dr.length - 1) * JOINT
      const resto = util - sum
      assert.ok(resto >= 0 && resto < dr.length, `útil ${util} − (cajas+holguras+juntas ${sum}) = ${resto}`)
    })
  }
})

describe('INVARIANTE — mínimo 80 y sin invasión de travesaños (barrido de tipologías)', () => {
  const CFGS = [
    base(), base({ height: 2700, thickness: 15 }),
    base({ topTieRails: true }), base({ topTieRails: true, tieRailHeight: 50 }),
    base({ drawerFrontStyle: 'cava45' }), base({ drawerFrontStyle: 'cava45', numDrawers: 4 }),
    base({ hasDoors: true, numDoors: 2, numDrawers: 1 }),
    base({ topShelf: true }),
    base({ backStyle: 'grooved' }), base({ backStyle: 'nailed' }),
    { moduleType: 'standard', width: 1000, height: 2200, depth: 600, numDrawers: 3, hasDoors: true, numDoors: 2 },
    { moduleType: 'standard', width: 900, height: 1100, depth: 500, numDrawers: 4, hasDoors: false },
  ]
  CFGS.forEach((c, k) => it(`cfg #${k} ${c.moduleType} ${c.width}×${c.height} ${c.drawerFrontStyle || ''}${c.topTieRails ? ' topTieRails' : ''}`, () => {
    const d = generateProject(c)
    const ties = d.pieces.filter(p => p.type === 'tie_strip')
    for (const x of drawers(d)) {
      if (!x.lat) continue
      const h = x.lat.height
      assert.equal(x.est.height, h, `gaveta ${x.i}: lateral ≠ testera`)
      if (h < MIN_BOX) assert.ok(clampAdj(d, x.i), `gaveta ${x.i}: caja ${h} < ${MIN_BOX} sin specAdjustment`)
      // ★ 2027-01-02: el fondo va ENCASTRADO en la ranura: su centro a INSET + WIDTH/2 (12 + 3,5) sobre la cara inferior de la caja
      //   (y redondeado a 1 mm por makePiece, además del redondeo del lateral → ±1).
      const slotY = DRAWER_SYSTEM.BOTTOM_GROOVE_INSET + DRAWER_SYSTEM.BOTTOM_GROOVE_WIDTH / 2
      assert.ok(Math.abs(x.bot.y - (x.lat.y - h / 2 + slotY)) <= 1, `gaveta ${x.i}: fondo desalineado con la ranura (${x.bot.y} vs ${x.lat.y - h / 2 + slotY})`)
      // la caja no baja del paso de su frente
      assert.ok(x.lat.y - h / 2 >= x.f.y - x.f.height / 2 - GAP - 0.5, `gaveta ${x.i}: caja bajo su frente`)
      const bTop = x.lat.y + h / 2
      const zBack = x.lat.z - x.lat.width / 2, zFront = x.lat.z + x.lat.width / 2
      for (const t of ties) {
        const yOverlap = bTop > t.y - t.height / 2 + 0.01
        const zOverlap = zFront > t.z - t.thickness / 2 && zBack < t.z + t.thickness / 2
        assert.ok(!(yOverlap && zOverlap), `gaveta ${x.i} invade ${t.id} (caja top ${bTop}, trav [${t.y - t.height / 2}, ${t.y + t.height / 2}])`)
      }
    }
  }))
})
