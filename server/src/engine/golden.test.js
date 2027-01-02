/**
 * Orbin AI — CASO DORADO (★ AUDIT-FIX 2026-12-21). Cálculo a mano: ./GOLDEN_CASE.md
 *
 * Módulo base de cocina 800×720×580, MDF 18, fondo 6, 3 gavetas, tampo, zócalo 100.
 * Si un cambio rompe este archivo, se corrige el MOTOR, no el papel (salvo error
 * demostrado en el papel, documentado en GOLDEN_CASE.md).
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject, estimateNesting } = require('./closetEngine')
const { validateDesign } = require('./validator')
const { MATERIAL, HARDWARE, BASEBOARD, DRAWER_SYSTEM, STONE_SUPPORT_RAIL } = require('./constants')
const { bundleClientEngine } = require('./clientBundle.helper')

const GOLDEN = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numDrawers: 3, numShelves: 0, /* T3: el caso dorado nunca llevó repisa (se descartaba en silencio); con T3 una repisa pedida en gavetas daría una travessa */ hasDoors: false, numDoors: 0, hasCountertop: true,
  baseboard: true, baseboardHeight: 100 }
const W = 800, H = 720, D = 580, T = 18, BH = 100
const Vw = W - 2 * T                                    // 764

const d = generateProject(GOLDEN)                                   // CON bancada (piedra/porcelanato externa): hasCountertop:true
const dSin = generateProject({ ...GOLDEN, hasCountertop: false })   // SIN bancada
const byName = (n) => d.pieces.filter(p => p.name === n)
const one = (n) => { const a = byName(n); assert.equal(a.length, 1, n); return a[0] }
const dims = (p) => [p.width, p.height]

describe('CASO DORADO — base 800×720×580 · 3 gavetas', () => {
  it('genera y valida', () => {
    assert.equal(d.success, true)
    assert.equal(validateDesign(d).status, 'VALIDADO')
  })

  it('SSOT: placa 2750×1840, kerf 4, margen 10', () => {
    assert.deepEqual([MATERIAL.PLATE_WIDTH, MATERIAL.PLATE_HEIGHT, MATERIAL.SAW_KERF, MATERIAL.NESTING_MARGIN], [2750, 1840, 4, 10])
  })

  it('SIN bancada: 19 piezas (25 filas de despiece), sin travessa frontal — T2 no cambia el dorado sin piedra', () => {
    assert.equal(dSin.pieces.length, 19)
    assert.equal(dSin.cutList.length, 25)
    assert.equal(dSin.pieces.filter(p => p.name === 'Travesaño Frontal').length, 0)
  })

  it('CON bancada de piedra: 20 piezas (26 filas) = las 19 + la travessa frontal de apoyo (T2 2027-01-02)', () => {
    assert.equal(d.pieces.length, 20)
    assert.equal(d.cutList.length, 26)
    const sinFront = d.pieces.filter(p => p.name !== 'Travesaño Frontal').map(p => `${p.id}|${p.name}|${p.width}x${p.height}x${p.thickness}`)
    assert.deepEqual(sinFront.map(x => x.split('|').slice(1).join('|')), dSin.pieces.map(p => `${p.name}|${p.width}x${p.height}x${p.thickness}`),
      'salvo la travessa frontal, las piezas son las mismas que sin bancada')
  })

  it('travessa frontal de apoyo: pieza de estructura 764 × 43 (sobre la caja superior quedan 43 mm, no caben los 70), declarada con aviso', () => {
    const f = one('Travesaño Frontal')
    assert.equal(f.type, 'tie_strip')
    assert.deepEqual([f.width, f.height, f.thickness], [Vw, 43, T])
    assert.ok(Math.abs(f.y + f.height / 2 - H) <= 0.5, 'arriba al ras de la cara inferior de la piedra (±0,5 por el redondeo de centros de makePiece)')
    const top3 = Math.max(...d.pieces.filter(p => p.type === 'drawer_box').map(p => p.y + p.height / 2))
    assert.ok(f.y - f.height / 2 - top3 >= STONE_SUPPORT_RAIL.CLEARANCE_ABOVE_BOX - 1, 'sin invadir la caja superior')
    const adj = d.specAdjustments.filter(a => a.code === 'STONE_FRONT_RAIL_REDUCED')
    assert.equal(adj.length, 1)
    assert.deepEqual([adj[0].params.requested, adj[0].params.applied, adj[0].severity], [70, 43, 'warning'])
  })

  it('laterales al suelo D×H', () => {
    assert.deepEqual(dims(one('Lateral Izquierdo')), [D, H])
    assert.deepEqual(dims(one('Lateral Derecho')), [D, H])
  })

  it('base interna Vw×D sobre el zócalo; travesaño trasero Vw×70 (sin techo)', () => {
    const b = one('Base Inferior')
    assert.deepEqual(dims(b), [Vw, D])
    assert.equal(b.y, BH + T / 2)
    assert.deepEqual(dims(one('Travesaño Trasero')), [Vw, 70])
    assert.equal(d.pieces.filter(p => p.type === 'techo').length, 0)
  })

  it('fondo clavado embutido: Vw × (H − BH − T − 70)', () => {
    assert.deepEqual(dims(one('Fondo')), [Vw, H - BH - T - 70])
  })

  it('zócalos Vw×100 con retranqueo BASEBOARD.INSET', () => {
    const f = one('Zócalo Frontal'), r = one('Zócalo Trasero')
    assert.deepEqual(dims(f), [Vw, BH]); assert.deepEqual(dims(r), [Vw, BH])
    assert.equal(D - T / 2 - f.z, BASEBOARD.INSET)
    assert.equal(r.z - T / 2, BASEBOARD.INSET)
  })

  it('frentes: (Vw − 4) × (⌊593/3⌋ − 4) = 760 × 193', () => {
    const fr = d.pieces.filter(p => p.type === 'drawer_front')
    assert.equal(fr.length, 3)
    for (const p of fr) assert.deepEqual(dims(p), [760, 193])
  })

  it('cajas: ancho 738, testeras 702, largo = corredera 500; FONDO ENCASTRADO EN RANURA 712 × 474 (luz 702×464 + 2·6 − 2·1)', () => {
    assert.equal(d.drawerBox.outerWidth, Vw - HARDWARE.DRAWER_SLIDE_TOTAL)
    for (const i of [1, 2, 3]) {
      assert.equal(one(`Lateral Cajón ${i}`).width, 500)
      assert.equal(one(`Frente/Trasera Cajón ${i}`).width, 738 - 2 * T)
      assert.deepEqual(dims(one(`Fondo Cajón ${i}`)), [712, 474])   // antes 738 × 500 (clavado por debajo, a huella completa)
    }
    for (const i of [1, 2]) assert.equal(one(`Lateral Cajón ${i}`).height, 153)   // T1: frente 193 − 40
  })

  it('cajón 3: caja 153 = frente 193 − 40, igual que 1 y 2 (T1 2026-12-31; antes 192 = pitch − 5; antes 61 por el clamp G1-G3)', () => {
    for (const i of [1, 2, 3]) {
      assert.equal(one(`Lateral Cajón ${i}`).height, 153)
      assert.equal(one(`Frente/Trasera Cajón ${i}`).height, 153)
      assert.equal(one(`Frente Gaveta ${i}`).height - one(`Lateral Cajón ${i}`).height, 40, 'la caja va 40 mm bajo el frente')
      assert.equal(one(`Fondo Cajón ${i}`).thickness, 6)
    }
    // sin TRAV-F (gavetas a ras del tampo) no hay recorte que registrar
    assert.equal((d.specAdjustments || []).filter(a => a.code === 'DRAWER_BOX_CLAMPED_TIE_RAIL').length, 0)
  })

  it('T1 · fondo de cajón encastrado: constantes en la SSOT y medida = luz interior + ranura − holgura, por lado, en ambos ejes', () => {
    const DS = DRAWER_SYSTEM
    assert.deepEqual([DS.BOTTOM_GROOVE_WIDTH, DS.BOTTOM_GROOVE_DEPTH, DS.BOTTOM_GROOVE_INSET, DS.BOTTOM_GROOVE_CLEARANCE, DS.BOTTOM_GROOVE_THICKNESS], [7, 6, 12, 1, 6])
    for (const i of [1, 2, 3]) {
      const luzX = one(`Frente/Trasera Cajón ${i}`).width            // 702
      const luzZ = one(`Lateral Cajón ${i}`).width - 2 * T           // 464
      const f = one(`Fondo Cajón ${i}`)
      assert.deepEqual([luzX, luzZ], [702, 464])
      assert.equal(f.width, luzX + 2 * DS.BOTTOM_GROOVE_DEPTH - 2 * DS.BOTTOM_GROOVE_CLEARANCE)
      assert.equal(f.height, luzZ + 2 * DS.BOTTOM_GROOVE_DEPTH - 2 * DS.BOTTOM_GROOVE_CLEARANCE)
      assert.equal(f.thickness, 6)
      // el fondo queda dentro de la ranura: su cara inferior a 12 mm + 0,5 de juego del borde inferior de la caja (±1 por redondeo de makePiece)
      const boxBottom = one(`Lateral Cajón ${i}`).y - one(`Lateral Cajón ${i}`).height / 2
      assert.ok(Math.abs((f.y - f.thickness / 2) - (boxBottom + DS.BOTTOM_GROOVE_INSET + 0.5)) <= 1)
      assert.match(f.notes, /encastrado en ranura 7×6/)
    }
    const adj = d.specAdjustments.filter(a => a.code === 'DRAWER_BOTTOM_SLOTTED')
    assert.equal(adj.length, 1, 'la construcción se declara UNA vez por diseño')
    assert.equal(adj[0].severity, 'info')
    assert.equal(d.specAdjustments.filter(a => a.code === 'DRAWER_BOTTOM_NOT_SLOTTED').length, 0)
  })

  it('medidas validadas: interno 764, fondo del mueble 764×532 de 6', () => {
    assert.equal(Vw, 764)
    const f = one('Fondo')
    assert.deepEqual([f.width, f.height, f.thickness], [764, 532, 6])
  })

  it('neto de corte: default 0,5 → 759×192; ABS 2,0 → 756×189', () => {
    const fr = (x) => x.cutList.find(r => r.name === 'Frente Gaveta 1')
    assert.deepEqual([fr(d).cutWidth, fr(d).cutHeight], [759, 192])
    const abs = generateProject({ ...GOLDEN, edgeBandingType: 'thick' })
    assert.deepEqual([fr(abs).cutWidth, fr(abs).cutHeight], [756, 189])
  })

  it('BOM: 3 pares de correderas 500, 0 bisagras, 20 confirmat (16 + 4 de la travessa frontal de apoyo)', () => {
    const h = (t) => d.hardware.find(x => x.type === t)
    assert.deepEqual([h('Corredica Telescopica').quantity, h('Corredica Telescopica').unit], [3, 'par'])
    assert.match(h('Corredica Telescopica').description, /500mm/)
    assert.equal(h('Dobradica'), undefined)
    assert.equal(h('Parafuso Confirmat').quantity, 20)
    assert.equal(dSin.hardware.find(x => x.type === 'Parafuso Confirmat').quantity, 16, 'sin bancada no se mueve')
  })

  it('nesting: 1 placa de 18 + 1 de 6 sobre área útil (2750−20)×(1840−20)', () => {
    const n = Object.fromEntries(d.nesting.map(g => [g.thickness, g]))
    assert.equal(n[18].plateCount, 1); assert.equal(n[6].plateCount, 1)
    assert.equal(n[18].totalPlateArea, 2730 * 1820)
  })

  it('nesting usa la placa del material cuando viene (catálogo 1850×2750)', () => {
    const g = estimateNesting(d.cutList, { width: 1850, height: 2750 }).find(x => x.thickness === 18)
    assert.equal(g.totalPlateArea, 2730 * 1830)
  })

  it('variante ranurada: fondo Vw + 2×6 = 776', () => {
    const g = generateProject({ ...GOLDEN, backStyle: 'grooved' })
    assert.equal(g.pieces.find(p => p.type === 'fondo').width, Vw + 2 * HARDWARE.BACK_GROOVE_DEPTH)
    assert.equal(g.pieces.find(p => p.type === 'fondo').width, 776)
  })

  it('paridad servidor ↔ CSV del cliente (mismas medidas netas)', async () => {
    const EA = await bundleClientEngine('exportAdapters.js')
    const CG = await bundleClientEngine('CutlistGenerator.js')
    const key = (a, b) => [Math.max(a, b), Math.min(a, b)].map(v => (Math.round(v * 10) / 10).toFixed(1)).join('x')
    const server = d.cutList.map(r => key(r.cutWidth, r.cutHeight)).sort()
    const out = CG.generateFactoryCutlist(EA.extractPieces([d]), { edgeThickness: d.configuration.edgeBandThickness })
    const lines = (await out.blob.text()).replace(/^\uFEFF/, '').trim().split('\n').slice(2)
    const client = []
    for (const line of lines) {
      const cols = line.match(/("[^"]*"|[^,]+)/g)
      for (let i = 0; i < Number(cols[1]); i++) client.push(key(Number(cols[4]), Number(cols[5])))
    }
    assert.deepEqual(client.sort(), server)
  })
})
