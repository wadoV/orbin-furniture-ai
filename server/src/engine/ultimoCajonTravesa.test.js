// Ronda 2A · T5 (B7) — el descuento de la travesa en la altura útil del último cajón es GEOMÉTRICO (no cosmético)
// y va acompañado de aviso. Verificado SIN tocar código del motor: sólo se prueba.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const B = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, baseboard: true, baseboardHeight: 100, numShelves: 0, drawerHeight: 180 }
const boxes = (d) => d.pieces.filter(p => /^Lateral Caj[oó]n \d+$/.test(p.name))
const travs = (d) => d.pieces.filter(p => /^Travesa/.test(p.name))
// ¿algún lateral de caja ocupa el mismo espacio (Y,Z) que una travesa? (X se solapa siempre: ambas cruzan el vano)
const clashes = (d) => {
  const out = []
  for (const b of boxes(d)) for (const t of travs(d)) {
    const yo = b.y - b.height / 2 < t.y + t.height / 2 && b.y + b.height / 2 > t.y - t.height / 2
    const zo = b.z - b.width / 2 < t.z + t.thickness / 2 && b.z + b.width / 2 > t.z - t.thickness / 2
    if (yo && zo) out.push(`${b.name} × ${t.name}`)
  }
  return out
}
const clamp = (d) => (d.specAdjustments || []).filter(a => a.code === 'DRAWER_BOX_CLAMPED_TIE_RAIL')

const CEU = { ...B, numDrawers: 2, hasDoors: true, numDoors: 2, hasCountertop: true, topTieRails: true }

test('CON travesa frontal (Céu, 2 gav + 2 puertas): la caja MANDA — 133/133 (frente 173 − 40) y la caja se asienta ENTRE los travesaños (se centra en el hueco; si no cabe la corredera se acorta, ver Balcão 1200 500→450), sin recorte ni igualación (adenda T1 2026-12-31)', () => {
  const d = generateProject(CEU)
  assert.deepEqual(boxes(d).map(p => p.height), [133, 133])
  assert.deepEqual(boxes(d).map(p => p.width), [500, 500])
  assert.deepEqual(travs(d).map(p => `${p.name} ${p.width}x${p.height}`).sort(), ['Travesaño Frontal 764x70', 'Travesaño Trasero 764x70'])
  assert.equal(clamp(d).length, 0)
  assert.equal((d.specAdjustments || []).filter(a => a.code === 'DRAWER_BOX_EQUALIZED').length, 0)
  assert.deepEqual(clashes(d), [])
})
test('SIN hueco para una corredera ≥ 300 entre travesaños (fondo 340) queda el recorte declarado: la caja baja 133 → 106, se igualan y avisa (último recurso)', () => {
  const d = generateProject({ ...CEU, depth: 340 })
  assert.ok(boxes(d).every(p => p.height < 133))
  assert.equal(clamp(d).length, 1)
  assert.equal(clamp(d)[0].severity, 'warning')
  assert.equal(clamp(d)[0].params.drawer, 2)
  assert.deepEqual(clashes(d), [])
  const eq = (d.specAdjustments || []).filter(a => a.code === 'DRAWER_BOX_EQUALIZED')
  assert.equal(eq.length, 1); assert.equal(eq[0].params.drawer, 1)
})
test('SIN travesa (módulo independiente `standard`, techo de MDF): ambos cajones completos (frente 173 − 40 = 133), sin aviso — Ajuste D3: la base ya cierra siempre con travessas', () => {
  const d = generateProject({ ...CEU, moduleType: 'standard', hasCountertop: false, topTieRails: false })
  assert.deepEqual(boxes(d).map(p => p.height), [133, 133])
  assert.deepEqual(travs(d), [])
  assert.equal(clamp(d).length, 0)
})
test('la caja manda también con travesa de 100: 133/133 (se mueve la obstrucción, no la caja)', () => {
  const d = generateProject({ ...CEU, tieRailHeight: 100 })
  assert.deepEqual(boxes(d).map(p => p.height), [133, 133])
  assert.deepEqual(clashes(d), [])
})
test('dorado (3 gav a ras, sin puertas): sólo la travesa trasera, detrás de las cajas → sin recorte (cajas 153 = frente 193 − 40)', () => {
  const d = generateProject({ ...B, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop: true })
  assert.deepEqual(boxes(d).map(p => p.height), [153, 153, 153])
  assert.equal(clamp(d).length, 0)
  assert.deepEqual(clashes(d), [])
  assert.ok((d.specAdjustments || []).some(a => a.code === 'DRAWER_HEIGHT_ADJUSTED' && a.requested === 180 && a.applied === 178), 'el aviso 180→178 es DRAWER_HEIGHT_ADJUSTED (ajuste de pila), no el de travesa')
})
test('dorado + travesa frontal forzada: las 3 cajas completas (148 = frente 188 − 40) entre travesaños, sin aviso de recorte', () => {
  const d = generateProject({ ...B, numDrawers: 3, hasDoors: false, numDoors: 0, hasCountertop: true, topTieRails: true })
  assert.deepEqual(boxes(d).map(p => p.height), [148, 148, 148])
  assert.equal(clamp(d).length, 0)
  assert.deepEqual(clashes(d), [])
})
