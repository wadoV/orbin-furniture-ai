'use strict'
// Adenda T1 (2026-12-31, decisión de Céu como marceneiro): la CAJA MANDA, se mueve la OBSTRUCCIÓN.
// cada caja = frente − 40; el travesaño frontal deja de recortarla (la caja se asienta entre travesaños; si hace falta se
// acorta la corredera comercial). Igualar hacia abajo sólo si no hay hueco físico (≥ 300), con aviso.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')

const BALCAO = { moduleType: 'base', width: 1200, height: 850, depth: 550, thickness: 18, backThickness: 6, hasCountertop: true, baseboard: true, baseboardHeight: 100, numDrawers: 2, numShelves: 0, hasDoors: true, numDoors: 2 }
const lat = d => d.pieces.filter(p => /^Lateral Caj[oó]n \d+$/.test(p.name))
const fr = d => d.pieces.filter(p => /^Frente Gaveta \d+$/.test(p.name))
const trav = d => d.pieces.filter(p => /^Travesa/.test(p.name))
const adj = (d, c) => (d.specAdjustments || []).filter(a => a.code === c)
const clash = d => lat(d).some(b => trav(d).some(t =>
  b.y - b.height / 2 < t.y + t.height / 2 && b.y + b.height / 2 > t.y - t.height / 2 &&
  b.z - b.width / 2 < t.z + t.thickness / 2 && b.z + b.width / 2 > t.z - t.thickness / 2))

describe('Adenda T1 — la caja manda', () => {
  it('Balcão Cozinha 1200: cajas 133/133 (frente 173 − 40), no 106/106', () => {
    const d = generateProject(BALCAO)
    assert.deepEqual(lat(d).map(p => p.height), [133, 133])
    assert.deepEqual(fr(d).map(p => p.height), [173, 173])
  })
  it('se mueve la obstrucción: misma profundidad en ambas cajas, sin choque con el travesaño y sin recorte ni igualación', () => {
    const d = generateProject(BALCAO)
    assert.equal(new Set(lat(d).map(p => p.width)).size, 1, 'cajas con corredera distinta')
    assert.equal(clash(d), false)
    assert.equal(adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL').length, 0)
    assert.equal(adj(d, 'DRAWER_BOX_EQUALIZED').length, 0)
  })
  it('barrido altura × espesor × cantidad × travesaño: caja = frente − 40, sin choque, sin recorte', () => {
    for (const height of [720, 850, 900]) for (const thickness of [15, 18]) for (const n of [2, 3]) for (const tie of [false, true]) {
      const d = generateProject({ ...BALCAO, height, thickness, numDrawers: n, topTieRails: tie })
      const L = lat(d), F = fr(d)
      assert.equal(L.length, n)
      L.forEach((b, i) => assert.equal(b.height, F[i].height - 40, `H${height} T${thickness} ×${n} tie=${tie} caja ${i + 1}`))
      assert.equal(clash(d), false, `choque H${height} T${thickness} ×${n} tie=${tie}`)
      assert.equal(adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL').length, 0)
    }
  })
  it('último recurso: sin hueco para una corredera ≥ 300 entre travesaños (fondo 340) se iguala hacia abajo CON aviso', () => {
    const d = generateProject({ ...BALCAO, width: 800, height: 720, depth: 340, topTieRails: true, drawerHeight: 240 })
    assert.ok(adj(d, 'DRAWER_BOX_CLAMPED_TIE_RAIL').length >= 1)
    assert.equal(clash(d), false)
  })
  it('el dorado no cambia: 153/153/153 (frente 193 − 40)', () => {
    const d = generateProject({ moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, hasCountertop: true, baseboard: true, baseboardHeight: 100 })
    assert.deepEqual(lat(d).map(p => p.height), [153, 153, 153])
    assert.equal(d.pieces.length, 20)   // 19 + la travessa frontal de apoyo de la piedra (T2 2027-01-02; este dorado lleva hasCountertop)
  })
})
