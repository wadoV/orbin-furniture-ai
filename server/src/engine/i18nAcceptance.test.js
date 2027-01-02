/**
 * Orbin AI — ACEPTACIÓN POR IDIOMA CON RENDER (UX-1 Parte 2 · Bloque D).
 *
 * Renderiza de verdad (react-dom/server, el mismo componente de producción) el caso dorado
 * en PT, ES y EN, con la API simulada: los módulos salen del MOTOR (generateProject, sin red)
 * y los precios usan la tabla estática (el fetch a /api/prices falla en silencio, como offline).
 *
 * Qué fija:
 *  · El caso dorado en mm es IDÉNTICO en los tres idiomas: 25 piezas y $233,94 ([T1 2026-12-31: $233,94 — PENDIENTE de re-ratificación de Eduardo; las cajas bajan de 192 a 153 mm y cambia el precio] (RATIFICADO 2026-12-29 con cajas de 192: precio desde el despiece con fondos a «Fondo HDF» y mano de obra 8,73 USD/m²; antes $180,71 de envolvente; el número no depende
 *    del idioma ni de la unidad de visualización; solo cambia cómo se ESCRIBE).
 *  · Etiquetas del desglose de costos siguen al idioma (nada de «Materiales» en modo PT).
 *  · El aviso de repisa conserva VERBATIM los textos aprobados por Jess.
 *  · Totales formateados según el locale del idioma elegido.
 *  · Las pulgadas son solo presentación: 25,4 mm = 1 in exacto, el motor sigue en mm.
 *
 * Un test que no puede ejecutarse FALLA (clientBundle.helper lanza con instrucción de arreglo).
 */
const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { getEsbuild, CLIENT_ROOT } = require('./clientBundle.helper')
const { generateProject } = require('./closetEngine')

const GOLDEN = { moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numDrawers: 3, numShelves: 0, /* T3: idem golden.test.js */ hasDoors: false, numDoors: 0, hasCountertop: true,
  baseboard: true, baseboardHeight: 100 }

// Textos aprobados por Jess (vuelta anterior) — NO se editan acá: si cambian, es una decisión de producto.
const SHELF_APPROVED = {
  PT: {
    shelf_blocked_drawers_full: 'Sem prateleira: as {n} gavetas ocupam toda a altura. Para incluí-la, adicione portas (até 2 gavetas); sem portas não há como.',
    shelf_blocked_drawers_full_one: 'Sem prateleira: a gaveta ocupa toda a altura. Para incluí-la, adicione portas; sem portas não há como.',
    shelf_blocked_other: 'Sem prateleira: as {n} gavetas ocupam toda a altura.',
    shelf_blocked_other_one: 'Sem prateleira: a gaveta ocupa toda a altura.',
  },
  ES: {
    shelf_blocked_drawers_full: 'Sin repisa: los {n} cajones ocupan toda la altura. Para incluirla, agregá puertas (hasta 2 cajones); sin puertas no hay forma.',
    shelf_blocked_drawers_full_one: 'Sin repisa: el cajón ocupa toda la altura. Para incluirla, agregá puertas; sin puertas no hay forma.',
    shelf_blocked_other: 'Sin repisa: los {n} cajones ocupan toda la altura.',
    shelf_blocked_other_one: 'Sin repisa: el cajón ocupa toda la altura.',
  },
  EN: {
    shelf_blocked_drawers_full: "No shelf: the {n} drawers fill the full height. To fit one, add doors (up to 2 drawers); without doors it can't be done.",
    shelf_blocked_drawers_full_one: "No shelf: the drawer fills the full height. To fit one, add doors; without doors it can't be done.",
    shelf_blocked_other: 'No shelf: the {n} drawers fill the full height.',
    shelf_blocked_other_one: 'No shelf: the drawer fills the full height.',
  },
}

let H   // harness compilado (exports del cliente)
const store = {}
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v) },
  removeItem: (k) => { delete store[k] },
}

function loadHarness() {
  const esbuild = getEsbuild()
  const out = esbuild.buildSync({
    stdin: {
      resolveDir: path.join(CLIENT_ROOT, 'src'),
      loader: 'jsx',
      contents: `
        import React from 'react'
        import { renderToStaticMarkup } from 'react-dom/server'
        import PricingDisplay from './components/PricingDisplay.jsx'
        import { PreferencesProvider } from './context/PreferencesContext.jsx'
        import { computeDesignTotals } from './lib/designTotals.js'
        import { translations } from './i18n.js'
        import { shelfHintText } from './lib/shelfHint.js'
        import { formatMoney } from './lib/formatLocale.js'
        import { mmToDisplay, displayToMm } from './context/PreferencesContext.jsx'
        export function renderPricing(modules, totals) {
          return renderToStaticMarkup(
            React.createElement(PreferencesProvider, null,
              React.createElement(PricingDisplay, { modules, totals, defaultExpanded: true })))
        }
        export { computeDesignTotals, translations, shelfHintText, formatMoney, mmToDisplay, displayToMm }
      `,
    },
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent', jsx: 'automatic',
    nodePaths: [path.join(CLIENT_ROOT, 'node_modules')],
    define: { 'import.meta.env': '{}', 'import.meta.env.VITE_DEMO_MODE': '"false"' },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', out.outputFiles[0].text)(mod, mod.exports, require)
  return mod.exports
}

const strip = (html) => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')
const nbsp = (s) => s.replace(/\u00a0/g, ' ')

describe('ACEPTACIÓN POR IDIOMA — caso dorado con render', () => {
  let design, totals
  before(() => {
    H = loadHarness()
    design = generateProject(GOLDEN)
    assert.equal(design.success, true)
    // La app envuelve el diseño en un módulo con sus piezas (como el visor)
    const mod = { id: 'M1', configuration: design.configuration || GOLDEN, pieces: design.pieces, cutList: design.pieces }
    totals = H.computeDesignTotals([mod])
    globalThis.__mod = mod
  })

  // 2027-01-02 (fondo encastrado + travesaño frontal de apoyo de la piedra) — PENDIENTE de re-ratificación de Eduardo:
  //   antes 25 piezas / $233,94 (ratificado 2026-12-29, re-estampado 2026-12-31) → ahora 26 piezas / $233,92.
  it('caso dorado en mm: 26 piezas y $233,92 (2027-01-02, PENDIENTE de re-ratificación) — independiente del idioma', () => {
    assert.equal(totals.pieceCount, 26)
    assert.equal(totals.total.toFixed(2), '233.92')
  })

  for (const lang of ['PT', 'ES', 'EN']) {
    it(`[${lang}] render: total formateado según el idioma y etiquetas del desglose en ${lang}`, () => {
      store.orbin_lang = lang
      store.orbin_unit = 'mm'
      const html = nbsp(strip(H.renderPricing([globalThis.__mod], totals)))
      const T = H.translations[lang]
      // total según locale del idioma elegido
      const expectedTotal = { PT: '$ 233,92', ES: '$233,92', EN: '$233.92' }[lang]
      assert.ok(html.includes(expectedTotal), `${lang}: falta el total «${expectedTotal}» en: ${html.slice(0, 400)}`)
      // contador de piezas con la etiqueta del idioma
      assert.ok(html.includes(`26 ${T.pd_pieces_short}`), `${lang}: contador «26 ${T.pd_pieces_short}»`)
      // etiquetas del desglose = catálogo del idioma
      for (const k of ['pd_materials', 'pd_hardware', 'pd_labor', 'pd_base_cost', 'pd_sale_price', 'pd_hardware_total']) {
        assert.ok(html.includes(T[k]), `${lang}: falta «${T[k]}» (${k})`)
      }
      assert.ok(html.includes(`${T.pd_overhead}`), `${lang}: falta ${T.pd_overhead}`)
      assert.ok(html.includes(T.pd_margin), `${lang}: falta ${T.pd_margin}`)
    })

    it(`[${lang}] el desglose NO mezcla idiomas (ninguna etiqueta de otro idioma)`, () => {
      store.orbin_lang = lang
      const html = nbsp(strip(H.renderPricing([globalThis.__mod], totals)))
      const keys = ['pd_materials', 'pd_hardware', 'pd_labor', 'pd_base_cost', 'pd_sale_price', 'pd_hardware_total', 'pd_overhead']
      for (const other of ['PT', 'ES', 'EN'].filter(l => l !== lang)) {
        for (const k of keys) {
          const foreign = H.translations[other][k]
          if (foreign === H.translations[lang][k]) continue          // misma palabra en ambos idiomas
          if (H.translations[lang][k].includes(foreign)) continue    // contenida (p. ej. «Total herrajes»)
          assert.ok(!html.includes(foreign), `${lang}: aparece «${foreign}» (${other}.${k})`)
        }
      }
    })

    it(`[${lang}] aviso de repisa: textos aprobados por Jess VERBATIM (4 variantes)`, () => {
      const T = H.translations[lang]
      for (const [k, approved] of Object.entries(SHELF_APPROVED[lang])) {
        assert.equal(T[k], approved, `${lang}.${k} cambió respecto del texto aprobado`)
      }
      const t = (k) => T[k]
      assert.equal(H.shelfHintText(t, 'base', 3), SHELF_APPROVED[lang].shelf_blocked_drawers_full.replace('{n}', '3'))
      assert.equal(H.shelfHintText(t, 'base', 1), SHELF_APPROVED[lang].shelf_blocked_drawers_full_one)
      assert.equal(H.shelfHintText(t, 'standard', 3), SHELF_APPROVED[lang].shelf_blocked_other.replace('{n}', '3'))
      assert.equal(H.shelfHintText(t, 'standard', 1), SHELF_APPROVED[lang].shelf_blocked_other_one)
    })
  }

  it('el total es el MISMO número con cualquier unidad de visualización (mm / cm / in)', () => {
    for (const unit of ['mm', 'cm', 'in']) {
      store.orbin_lang = 'PT'; store.orbin_unit = unit
      const html = nbsp(strip(H.renderPricing([globalThis.__mod], totals)))
      assert.ok(html.includes('$ 233,92'), `unidad ${unit}: el total cambió`)
    }
  })

  it('pulgadas: 25,4 mm = 1 in exacto, visualización con 2 decimales; entrada → mm', () => {
    assert.equal(H.mmToDisplay(25.4, 'in'), 1)
    assert.equal(H.mmToDisplay(800, 'in'), 31.5)
    assert.equal(H.mmToDisplay(720, 'in'), 28.35)
    assert.equal(H.displayToMm(1, 'in'), 25)          // entero en mm, como cm (el motor trabaja en mm enteros)
    assert.equal(H.displayToMm(31.5, 'in'), 800)
    assert.equal(H.mmToDisplay(800, 'mm'), 800)       // mm: EXACTAMENTE como hoy
  })
})
