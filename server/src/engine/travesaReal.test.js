// Ronda 2A · T4 (B6) — el campo Travessa del formulario controla la travesa REAL del módulo.
//  · base con bancada: tieRailHeight (70 por defecto) = alto de los travesaños de amarre (pieza real del despiece).
//  · drawerRailHeight/drawerPrivacyPanel sólo actúan en el escritorio (tira de cierre del pedestal); en base eran inertes.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const BASE = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6, numShelves: 0, numDrawers: 3, drawerHeight: 180, hasDoors: false, numDoors: 0, hasCountertop: true }
const trav = (d) => d.pieces.filter(p => /^Travesa/.test(p.name)).map(p => `${p.name} ${p.width}x${p.height}`)
const fondo = (d) => d.pieces.find(p => p.name === 'Fondo')

test('base + bancada: tieRailHeight mueve la travesa real (70 → 100) y el fondo se acorta lo que crece la travesa', () => {
  const a = generateProject(BASE), b = generateProject({ ...BASE, tieRailHeight: 100 })
  // ★ 2027-01-02 (T2): con bancada de piedra hay además travessa frontal de apoyo; sobre la caja superior sólo caben 43 mm
  //   (aunque se pida 100 → se declara STONE_FRONT_RAIL_REDUCED). La trasera sigue al formulario.
  assert.deepEqual(trav(a).sort(), ['Travesaño Frontal 764x43', 'Travesaño Trasero 764x70'])
  assert.deepEqual(trav(b).sort(), ['Travesaño Frontal 764x43', 'Travesaño Trasero 764x100'])
  assert.deepEqual(b.specAdjustments.filter(x => x.code === 'STONE_FRONT_RAIL_REDUCED').map(x => [x.params.requested, x.params.applied]), [[100, 43]])
  assert.equal(fondo(a).height - fondo(b).height, 30)
  // sin bancada: sólo la trasera, como antes
  assert.deepEqual(trav(generateProject({ ...BASE, hasCountertop: false })), ['Travesaño Trasero 764x70'])
})
test('base + bancada con puertas: frontal y trasero siguen el mismo alto', () => {
  const p = { ...BASE, numDrawers: 0, numShelves: 1, hasDoors: true, numDoors: 2 }
  assert.deepEqual(trav(generateProject(p)).sort(), ['Travesaño Frontal 764x70', 'Travesaño Trasero 764x70'])
  assert.deepEqual(trav(generateProject({ ...p, tieRailHeight: 90 })).sort(), ['Travesaño Frontal 764x90', 'Travesaño Trasero 764x90'])
})
test('base: drawerRailHeight y drawerPrivacyPanel NO cambian el despiece (eran inertes → la UI ya no los muestra fuera de desk)', () => {
  const sig = (d) => JSON.stringify(d.pieces.map(p => [p.name, p.width, p.height]))
  const ref = sig(generateProject(BASE))
  assert.equal(sig(generateProject({ ...BASE, drawerRailHeight: 120 })), ref)
  assert.equal(sig(generateProject({ ...BASE, drawerPrivacyPanel: false })), ref)
})
test('escritorio: drawerRailHeight SÍ mueve la tira de cierre del pedestal', () => {
  const D = { moduleType: 'desk', width: 1200, height: 750, depth: 600, thickness: 18, backThickness: 6, numDrawers: 3, hasPedestal: true, pedestalSide: 'right', drawerPrivacyPanel: true }
  const rail = (d) => d.pieces.find(p => p.name === 'Travesaño Superior')
  assert.equal(rail(generateProject({ ...D, drawerRailHeight: 50 })).height, 50)
  assert.equal(rail(generateProject({ ...D, drawerRailHeight: 120 })).height, 120)
})
