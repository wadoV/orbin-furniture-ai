// Ronda 2A · corrección C1/C3 — el plan de travessas del cliente (aviso del formulario + visor 3D) coincide con el despiece del motor.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { tieRailPlan } from './tieRailPlan.js'
import { DEFAULTS } from './formState.js'
const { generateProject } = createRequire(import.meta.url)('../../../server/src/engine/closetEngine.js')
const { completeSpec } = createRequire(import.meta.url)('../../../server/src/engine/specCompletion.js')

const BASE = { ...DEFAULTS, moduleType: 'base', width: 800, height: 720, depth: 580, numShelves: 0, numDrawers: 3, hasDoors: false, numDoors: 0 }
const CASES = {
  'dorado (3 gavetas, sin puertas)': {},
  'dorado con bancada (piedra): travessa frontal de apoyo': { hasCountertop: true },
  'dorado con bancada de MDF: sin frontal de apoyo': { hasCountertop: true, countertopMaterial: 'mdf' },
  'dorado con bancada + travessa explícita 100 (frontal cae a 43)': { hasCountertop: true, tieRailHeight: 100 },
  'dorado con bancada + travessa explícita 40 (cabe entera)': { hasCountertop: true, tieRailHeight: 40 },
  'base 2 puertas': { numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1 },
  'base 2 puertas con bancada': { numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1, hasCountertop: true },
  'gavetas + puertas': { numDrawers: 2, hasDoors: true, numDoors: 2 },
  'travessa explícita 50': { tieRailHeight: 50 },
  'travessa explícita 90 con puertas': { tieRailHeight: 90, numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1 },
  'gavetas cava45': { drawerFrontStyle: 'cava45' },
  'standard (independiente)': { moduleType: 'standard', numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1 },
  'aéreo': { moduleType: 'aereo', numDrawers: 0, hasDoors: true, numDoors: 2, numShelves: 1, height: 700, depth: 350 },
}

for (const [name, patch] of Object.entries(CASES)) {
  test(`plan de travessas = despiece del motor — ${name}`, () => {
    const params = { ...BASE, ...patch }
    const d = generateProject(completeSpec(params))
    const ties = d.pieces.filter(p => p.type === 'tie_strip' && /^Travesaño (Frontal|Trasero)$/.test(p.name))
    const plan = tieRailPlan(params)
    assert.equal(plan.count, ties.length, 'cantidad de travessas')
    if (ties.length) {
      // ★ 2027-01-02: la trasera sigue el alto del plan; la FRONTAL es `frontHeight` (con piedra y gavetas a ras es más baja: 43).
      assert.ok(ties.filter(p => p.name === 'Travesaño Trasero').every(p => p.height === plan.height), `alto trasera ${plan.height} vs ${ties.map(p => p.height)}`)
      assert.ok(ties.filter(p => p.name === 'Travesaño Frontal').every(p => p.height === plan.frontHeight), `alto frontal ${plan.frontHeight} vs ${ties.map(p => p.height)}`)
      assert.equal(ties.some(p => p.name === 'Travesaño Frontal' && /piedra/i.test(p.notes)), plan.stoneFront)
      assert.equal(ties.some(p => p.name === 'Travesaño Frontal'), plan.front)
      assert.equal(d.pieces.filter(p => p.type === 'techo').length, 0)
    }
  })
}

test('el aviso del formulario, el visor y el panel de costos ya no leen la topología vieja', () => {
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  const input = read('../components/InputPanel.jsx'), viewer = read('../components/Viewer3D.jsx'), result = read('../components/ResultPanel.jsx')
  assert.ok(!input.includes('no_countertop_info'), 'el aviso fijo «2 travessas de 100mm» no debe seguir')
  assert.ok(input.includes('tieRailPlan(params)'))
  assert.ok(viewer.includes('tieRailPlan(cfg)'))
  assert.ok(!/vizTieRails\s*=\s*\(cfg\.moduleType === 'base' && cfg\.hasCountertop/.test(viewer), 'el visor no depende de hasCountertop')
  assert.ok(result.includes("data-testid=\"resumo-bancada-externa\""))
})
