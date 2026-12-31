/**
 * Orbin AI — CANDADO de VISIBILIDAD del recorte de caja (2026-12-21).
 * ─────────────────────────────────────────────────────────────────────────────
 * La Tarea 2 registró cada recorte en specAdjustments (DRAWER_BOX_CLAMPED_TIE_RAIL),
 * pero con severidad 'info' cuando la caja final era ≥ 80 mm: tarjeta celeste genérica
 * en pantalla y ÚLTIMA en las OBSERVACIONES del plano (que tienen tope de altura).
 * QA en vivo (Céu) no lo encontró: la caja salía más chica en silencio.
 *
 * Regla que fija este archivo: TODO recorte produce un aviso de severidad 'warning'
 * (visible) con el texto localizado ES/PT/EN, sin importar la altura final; el umbral
 * de 80 mm sólo agrega la frase «bajo el mínimo». Un módulo sin recorte no emite nada.
 * La geometría no se toca: 218/152 sigue siendo 218/152.
 *
 * No hay try/catch ni skips: si algo no puede ejecutarse, el test FALLA (ver
 * clientBundle.helper.js).
 */
const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { bundleClientEngine } = require('./clientBundle.helper')

const CODE = 'DRAWER_BOX_CLAMPED_TIE_RAIL'

// Caso reproducido por Céu en la app real (Balcão Base 800×720×580, MDF 18,
// 0 prateleiras, rodapé 100, travessa activa, 2 gavetas + 2 portas Sobrepuesta).
const CASO_CEU = {
  // Adenda T1 2026-12-31: con fondo 580 la caja ya NO se recorta (se acorta la corredera 500→450 y cabe entre travesaños).
  // El recorte sólo queda cuando no hay hueco para una corredera ≥ 300: por eso este caso usa profundidad 340.
  moduleType: 'base', width: 800, height: 720, depth: 340, thickness: 18,
  numShelves: 0, baseboard: true, baseboardHeight: 100,
  numDrawers: 2, numDoors: 2, hasDoors: true, hasCountertop: true,
  topTieRails: true, drawerHeight: 240,
}
// Misma topología pero tan bajo que la caja recortada queda bajo 80 mm.
const CASO_BAJO_MINIMO = { ...CASO_CEU, height: 520 }
// Módulo sin recorte: 3 gavetas sin puertas (153/153/153 = frente 193 − 40).
const SIN_RECORTE = {
  moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18,
  numShelves: 0, baseboard: true, baseboardHeight: 100,
  numDrawers: 3, numDoors: 0, hasDoors: false, hasCountertop: true,
}

const clamps = (d) => (d.specAdjustments || []).filter(a => a.code === CODE)
const boxes = (d) => d.pieces.filter(p => /^Lateral Cajón \d+$/.test(p.name)).map(p => p.height)

let L = null     // adjustmentMessages (cliente)
let plan = null  // planGenerator (cliente)
before(() => {
  L = bundleClientEngine('adjustmentMessages.js')
  plan = bundleClientEngine('planGenerator.js')
})

describe('Recorte de caja con caja final ≥ 80 mm (caso de Céu)', () => {
  it('cajas parejas T1: frente 219 − 40 = 179 recortado por el travesaño a 152 en ambas', () => {
    assert.deepEqual(boxes(generateProject(CASO_CEU)), [152, 152])
  })

  it('el motor emite UN aviso, de la gaveta 2, severidad warning (no info)', () => {
    const c = clamps(generateProject(CASO_CEU))
    assert.equal(c.length, 1)
    assert.equal(c[0].severity, 'warning')
    assert.equal(c[0].params.drawer, 2)
    assert.equal(c[0].requested, 179)
    assert.equal(c[0].applied, 152)
    assert.equal(c[0].params.belowMin, false)
    assert.ok(c[0].applied >= 80, 'el caso debe estar por encima del umbral de 80 mm')
  })

  it('NO es critical: no bloquea «Guardar» (viabilityGate)', () => {
    assert.ok(clamps(generateProject(CASO_CEU)).every(a => a.severity !== 'critical'))
  })

  for (const lang of ['ES', 'PT', 'EN']) {
    it(`texto ${lang}: nombra la gaveta, la altura original y final y el travesaño`, () => {
      const a = clamps(generateProject(CASO_CEU))[0]
      const txt = L.localizeAdjustment(a, lang)
      assert.match(txt, /\b2\b/, 'gaveta 2')
      assert.match(txt, /179/)
      assert.match(txt, /152/)
      assert.match(txt, /70/, 'altura del travesaño')
      assert.doesNotMatch(txt, /[{}]/, 'sin placeholders sin resolver')
      assert.doesNotMatch(txt, /mínimo|mínim|minimum/i, 'sobre 80 mm no lleva la frase de mínimo')
    })
  }

  it('los tres idiomas son realmente distintos (no caen al español)', () => {
    const a = clamps(generateProject(CASO_CEU))[0]
    const [es, pt, en] = ['ES', 'PT', 'EN'].map(l => L.localizeAdjustment(a, l))
    assert.equal(new Set([es, pt, en]).size, 3)
    assert.match(pt, /caixa/)
    assert.match(en, /tie rail/)
  })

  it('el plano PDF (OBSERVACIONES) lleva el aviso localizado', () => {
    const mod = generateProject(CASO_CEU)
    // palabra que sólo existe en este aviso (no en nombres de pieza ni en otras observaciones)
    const marca = { ES: 'chocar', PT: 'bater', EN: 'rail' }
    for (const lang of ['ES', 'PT', 'EN']) {
      const svg = plan.generateModulePlanSVG(mod, { theme: 'print', lang })
      assert.ok(svg.includes(marca[lang]), `${lang}: el plano no incluye el aviso de recorte`)
    }
  })
})

describe('Recorte con la caja final bajo 80 mm (severidad mayor conservada)', () => {
  it('sigue avisando y marca belowMin', () => {
    const d = generateProject(CASO_BAJO_MINIMO)
    const c = clamps(d)
    assert.equal(c.length, 1)
    assert.ok(c[0].applied < 80)
    assert.equal(c[0].severity, 'warning')
    assert.equal(c[0].params.belowMin, true)
    assert.equal(c[0].params.minFront, 80)
  })

  for (const lang of ['ES', 'PT', 'EN']) {
    it(`texto ${lang}: agrega la frase de mínimo útil con el valor 80`, () => {
      const a = clamps(generateProject(CASO_BAJO_MINIMO))[0]
      const txt = L.localizeAdjustment(a, lang)
      assert.match(txt, /80/)
      assert.match(txt, /mínimo|minimum/i)
      assert.doesNotMatch(txt, /[{}]/)
    })
  }
})

describe('Módulo sin recorte: no muestra ningún aviso de recorte', () => {
  it('3 gavetas sin puertas: cajas 153/153/153 y cero avisos DRAWER_BOX_CLAMPED', () => {
    const d = generateProject(SIN_RECORTE)
    assert.deepEqual(boxes(d), [153, 153, 153])
    assert.equal(clamps(d).length, 0)
  })

  it('sin travesaño no hay recorte ni aviso', () => {
    const d = generateProject({ ...CASO_CEU, moduleType: 'standard', hasCountertop: false, topTieRails: false })   // ★ D3: la base ya cierra siempre con travessas; sin travesaño = módulo independiente
    assert.equal(clamps(d).length, 0)
  })

  it('el plano de un módulo sin recorte no menciona el travesaño', () => {
    const svg = plan.generateModulePlanSVG(generateProject(SIN_RECORTE), { theme: 'print', lang: 'ES' })
    assert.doesNotMatch(svg, /no chocar con el travesaño/)
  })
})
