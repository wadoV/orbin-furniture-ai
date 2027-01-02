/**
 * Orbin AI — 2027-01-02 · Fondo de cajón encastrado (T1) + travesaño frontal de apoyo de la piedra (T2).
 *
 * Candados NUEVOS (fallan contra el código anterior: fondo 738×500 clavado y ningún travesaño frontal bajo la piedra).
 * Regla de Eduardo: «si no entra, avisa — nunca omisión silenciosa», ES/PT/EN.
 * No hay try/catch + return: un candado que no puede correr FALLA (ver clientBundle.helper.js).
 */
const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject, drawerBottomFor, isStoneCountertop } = require('./closetEngine')
const { DRAWER_SYSTEM, STONE_SUPPORT_RAIL } = require('./constants')
const { bundleClientEngine } = require('./clientBundle.helper')

const DORADO = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, materialId: 'mdf_18',
  numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, baseboard: true, baseboardHeight: 100 }
const gen = (patch = {}) => { const d = generateProject({ ...DORADO, ...patch }); assert.equal(d.success, true); return d }
const byName = (d, re) => d.cutList.filter(r => re.test(r.name))
const codes = (d) => (d.specAdjustments || []).map(a => a.code)

let L
before(() => { L = bundleClientEngine('adjustmentMessages.js').localizeAdjustment })

describe('T1 · fondo de cajón encastrado en ranura', () => {
  it('dorado: fondo 712×474×6 (abertura 702×464 + 5 por lado, ambos ejes), ×3', () => {
    const f = byName(gen(), /^Fondo Caj/i)
    assert.equal(f.length, 3)
    for (const r of f) assert.deepEqual([r.nominalWidth, r.nominalHeight, r.thickness], [712, 474, 6])
  })
  it('fórmula = luz interior + ranura − luz, por eje: se mueve con el espesor', () => {
    const f15 = byName(gen({ thickness: 15 }), /^Fondo Caj/i)[0]
    assert.equal(f15.nominalWidth, 724)   // abertura 714 + 10
    const f = drawerBottomFor({ style: undefined, T: 18, boxOuterW: 738, boxD: 500, boxH: 153 })
    assert.deepEqual([f.slotted, f.w, f.d, f.t], [true, 712, 474, 6])
  })
  it('se DECLARA una vez por diseño, con params (ES/PT/EN) y la nota de pieza', () => {
    const d = gen()
    const adj = d.specAdjustments.filter(a => a.code === 'DRAWER_BOTTOM_SLOTTED')
    assert.equal(adj.length, 1)
    assert.equal(adj[0].severity, 'info')
    assert.ok(adj[0].message && adj[0].params.slotWidth === DRAWER_SYSTEM.BOTTOM_GROOVE_WIDTH)
    for (const lang of ['ES', 'PT', 'EN']) {
      const t = L(adj[0], lang)
      assert.ok(t && t !== adj[0].message || lang === 'ES', `${lang}: sin traducción`)
      assert.ok(/7/.test(t) && /6/.test(t) && /12/.test(t), `${lang}: faltan las medidas de la ranura en «${t}»`)
    }
    assert.ok(/ranura/i.test(byName(d, /^Fondo Caj/i)[0].notes))
  })
  it('sin gavetas no hay declaración de fondo', () => {
    assert.ok(!codes(gen({ numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1 })).includes('DRAWER_BOTTOM_SLOTTED'))
  })
  it('estructural 15 mm (carga pesada): NO se encastra, queda a huella completa y AVISA', () => {
    const d = gen({ drawerBottomStyle: 'screwed_15mm' })
    for (const r of byName(d, /^Fondo Caj/i)) assert.deepEqual([r.nominalWidth, r.nominalHeight, r.thickness], [738, 500, 15])
    const a = d.specAdjustments.find(x => x.code === 'DRAWER_BOTTOM_NOT_SLOTTED')
    assert.ok(a, 'falta el aviso: no puede quedar clavado en silencio')
    assert.equal(a.params.reason, 'screwed_15mm')
    for (const lang of ['ES', 'PT', 'EN']) assert.ok(L(a, lang).length > 20, lang)
    assert.ok(!codes(d).includes('DRAWER_BOTTOM_SLOTTED'))
  })
  it('geometría que no admite la ranura (pared fina / caja baja) → huella completa + motivo', () => {
    const thin = drawerBottomFor({ style: undefined, T: 11, boxOuterW: 738, boxD: 500, boxH: 153 })
    assert.deepEqual([thin.slotted, thin.reason, thin.w, thin.d], [false, 'thin_side', 738, 500])
    const low = drawerBottomFor({ style: undefined, T: 18, boxOuterW: 738, boxD: 500, boxH: 20 })
    assert.deepEqual([low.slotted, low.reason], [false, 'short_box'])
    for (const reason of ['thin_side', 'short_box', 'screwed_15mm']) for (const lang of ['ES', 'PT', 'EN']) {
      const t = L({ code: 'DRAWER_BOTTOM_NOT_SLOTTED', severity: 'warning', message: 'x', params: { reason, slotWidth: 7, slotDepth: 6, thickness: 6 } }, lang)
      assert.ok(t && t !== 'x' && !/\{/.test(t), `${lang}/${reason}: «${t}»`)
    }
  })
})

describe('T2 · travesaño frontal de apoyo bajo encimera de piedra', () => {
  it('con piedra: exactamente 1 Travesaño Frontal (764×43×18), estructura, en el despiece', () => {
    const d = gen({ hasCountertop: true })
    const f = byName(d, /^Travesaño Frontal$/)
    assert.equal(f.length, 1)
    assert.deepEqual([f[0].nominalWidth, f[0].nominalHeight, f[0].thickness], [764, 43, 18])
    assert.ok(/piedra/i.test(f[0].notes))
    assert.equal(d.cutList.length, 26)
    assert.equal(byName(d, /^Travesaño Trasero$/).length, 1)
  })
  it('sin bancada: NO hay travesaño frontal y el dorado sigue en 25 piezas', () => {
    const d = gen({ hasCountertop: false })
    assert.equal(byName(d, /^Travesaño Frontal$/).length, 0)
    assert.equal(d.cutList.length, 25)
    assert.ok(!codes(d).some(c => c.startsWith('STONE_FRONT_RAIL')))
  })
  it('bancada de MDF propio (countertopMaterial: mdf): NO es piedra → sin travesaño frontal de apoyo', () => {
    const d = gen({ hasCountertop: true, countertopMaterial: 'mdf' })
    assert.equal(byName(d, /^Travesaño Frontal$/).length, 0)
    assert.equal(isStoneCountertop({ moduleType: 'base', hasCountertop: true, countertopMaterial: 'mdf' }), false)
    assert.equal(isStoneCountertop({ moduleType: 'base', hasCountertop: true }), true)
    assert.equal(isStoneCountertop({ moduleType: 'aereo', hasCountertop: true }), false)
  })
  it('si no cabe el alto pedido, lo que se sacrifica se DECLARA (70 → 43) con params y ES/PT/EN', () => {
    const d = gen({ hasCountertop: true })
    const a = d.specAdjustments.find(x => x.code === 'STONE_FRONT_RAIL_REDUCED')
    assert.ok(a, 'falta el aviso de que el travesaño se achicó')
    assert.equal(a.severity, 'warning')
    assert.deepEqual([a.params.requested, a.params.applied, a.params.room], [70, 43, 43])
    const txt = ['ES', 'PT', 'EN'].map(l => L(a, l))
    for (const t of txt) assert.ok(/70/.test(t) && /43/.test(t), `falta 70 y 43 en «${t}»`)
    assert.equal(new Set(txt).size, 3, 'los tres idiomas deben ser textos distintos')
  })
  it('alto pedido que cabe entero (≤ 43): sin aviso de reducción', () => {
    const d = gen({ hasCountertop: true, tieRailHeight: 40 })
    assert.equal(byName(d, /^Travesaño Frontal$/)[0].nominalHeight, 40)
    assert.ok(!codes(d).includes('STONE_FRONT_RAIL_REDUCED'))
  })
  it('la plantilla del aviso de omisión existe en ES/PT/EN (rama defensiva)', () => {
    const a = { code: 'STONE_FRONT_RAIL_OMITTED', severity: 'warning', message: 'x', params: { requested: 70, room: 20, min: STONE_SUPPORT_RAIL.MIN_HEIGHT } }
    for (const l of ['ES', 'PT', 'EN']) { const t = L(a, l); assert.ok(t !== 'x' && /20/.test(t) && !/\{/.test(t), `${l}: «${t}»`) }
  })
  it('NUNCA en silencio: con piedra y gavetas a ras, o hay travesaño frontal o hay aviso de omisión (barrido)', () => {
    for (const height of [720, 780, 900]) for (const numDrawers of [1, 2, 3, 4, 5]) for (const thickness of [15, 18, 25]) {
      const d = generateProject({ ...DORADO, height, numDrawers, thickness, hasCountertop: true })
      if (!d.success) continue
      const has = byName(d, /^Travesaño Frontal$/).length === 1
      assert.ok(has || codes(d).includes('STONE_FRONT_RAIL_OMITTED'), `${height}/${numDrawers}/${thickness}: omisión silenciosa`)
      if (has) assert.ok(byName(d, /^Travesaño Frontal$/)[0].nominalHeight >= STONE_SUPPORT_RAIL.MIN_HEIGHT || byName(d, /^Travesaño Frontal$/)[0].nominalHeight === DORADO.tieRailHeight)
    }
  })
  it('con puertas/travesaño frontal ya previsto por la topología: no se duplica', () => {
    const d = gen({ numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1, hasCountertop: true })
    assert.ok(byName(d, /^Travesaño Frontal$/).length <= 1)
    assert.ok(!codes(d).includes('STONE_FRONT_RAIL_REDUCED'))
  })
})
