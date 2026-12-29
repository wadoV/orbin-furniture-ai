/**
 * Orbin AI — CANDADO · Ronda 3B · T2: la repisa tampoco desaparece en silencio en `standard` bajo
 * ─────────────────────────────────────────────────────────────────────────────
 * Hallazgo de la UX-1 (claude/AVISO_REPISA_PROPUESTA_2026-12-27.md): un `standard` de 500 mm de alto con
 * 3 cajones perdía la repisa pedida avisando SOLO «separador omitido» (SEPARATOR_OMITTED). El aviso de
 * repisa (SHELF_DROPPED_DRAWERS_FULL) existía únicamente en la rama `drawersFillFront` de `base`.
 *
 * Lo que fija este archivo (la geometría NO cambia: solo se declara el descarte):
 *   1. El caso exacto emite SHELF_DROPPED_DRAWERS_FULL (warning, requested 1, applied 0, drawers 3),
 *      localizado PT/ES/EN, y conserva SEPARATOR_OMITTED.
 *   2. El despiece es idéntico al del mismo módulo pedido sin repisa (nada se mueve).
 *   3. La misma medida con alto 720 SÍ conserva su repisa y no emite nada.
 *   4. El pre-chequeo del formulario (preflightShelves) y la conciliación de la IA leen el mismo código.
 *   5. BARRIDO: en todos los tipos de la carcasa compartida, repisa pedida ⇒ repisa construida o aviso.
 *   6. `desk` no recibe falsos avisos (su numShelves es un default ambiente, no un pedido).
 *
 * Nota del enunciado: «standard 500×720×580» reproduce con el ALTO en 500 (ancho 720) o 500×500; con
 * ancho 500 y alto 720 la repisa entra. Se cubren los tres.
 */
const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { preflightShelves } = require('./shelfPreflight')
const { bundleClientEngine } = require('./clientBundle.helper')

const CODE = 'SHELF_DROPPED_DRAWERS_FULL'
const dropped = (d) => (d.specAdjustments || []).filter(a => a.code === CODE)
const shelfPieces = (d) => d.pieces.filter(p => /^(PRAT|SEP|PRIV_SEP)/.test(String(p.id)) || /^Estante \d+/.test(p.name) || /^Repisa Separadora/.test(p.name))
const levels = (d) => new Set(d.pieces.filter(p => /^Estante \d+/.test(p.name)).map(p => p.name.match(/^Estante (\d+)/)[1])).size

let L = null
before(() => { L = bundleClientEngine('adjustmentMessages.js') })

const CASES = [
  { label: 'alto 500, ancho 720', p: { moduleType: 'standard', width: 720, height: 500, depth: 580, numDrawers: 3, numShelves: 1 } },
  { label: '500×500×580',         p: { moduleType: 'standard', width: 500, height: 500, depth: 580, numDrawers: 3, numShelves: 1 } },
]

describe('standard bajo con 3 cajones + 1 repisa: el descarte se declara', () => {
  for (const { label, p } of CASES) {
    const d = generateProject(p)

    it(`${label}: no hay repisa ni separador en el despiece y la config resuelta dice 0`, () => {
      assert.equal(d.success, true)
      assert.equal(shelfPieces(d).length, 0)
      assert.equal(d.configuration.numShelves, 0)
    })

    it(`${label}: emite UN SHELF_DROPPED_DRAWERS_FULL (warning) con los datos, y SEPARATOR_OMITTED sigue`, () => {
      const a = dropped(d)
      assert.equal(a.length, 1)
      assert.equal(a[0].severity, 'warning')
      assert.equal(a[0].field, 'numShelves')
      assert.equal(a[0].requested, 1)
      assert.equal(a[0].applied, 0)
      assert.equal(a[0].params.drawers, 3)
      assert.ok((d.specAdjustments || []).some(x => x.code === 'SEPARATOR_OMITTED'))
    })

    for (const [lang, re] of [['ES', /sin repisa: los 3 cajones/i], ['PT', /sem prateleira: as 3 gavetas/i], ['EN', /no shelf: the 3 drawers/i]]) {
      it(`${label}: texto ${lang} localizado y sin placeholders`, () => {
        const txt = L.localizeAdjustment(dropped(d)[0], lang)
        assert.match(txt, re)
        assert.doesNotMatch(txt, /[{}]/)
      })
    }

    it(`${label}: la geometría no cambia (idéntica al mismo módulo pedido sin repisa)`, () => {
      const sin = generateProject({ ...p, numShelves: 0 })
      const key = (x) => x.pieces.map(q => [q.name, q.width, q.height, q.thickness, q.x, q.y, q.z].join('|'))
      assert.deepEqual(key(d), key(sin))
      assert.equal(dropped(sin).length, 0, 'sin repisa pedida no hay nada que avisar')
    })

    it(`${label}: el pre-chequeo del formulario lo detecta con el mismo código`, () => {
      assert.deepEqual(preflightShelves(p), { requested: 1, drawers: 3 })
    })
  }

  it('control: con alto 720 y ancho 500 la repisa SÍ entra y no se emite aviso', () => {
    const d = generateProject({ moduleType: 'standard', width: 500, height: 720, depth: 580, numDrawers: 3, numShelves: 1 })
    assert.equal(levels(d), 1)
    assert.equal(dropped(d).length, 0)
    assert.equal(preflightShelves({ moduleType: 'standard', width: 500, height: 720, depth: 580, numDrawers: 3, numShelves: 1 }), null)
  })

  it('la IA no promete la repisa: el reconciliador usa el mismo aviso', () => {
    const { reconcileReplyWithDesign } = require('../ai/replyReconciler')
    const d = generateProject(CASES[0].p)
    const out = reconcileReplyWithDesign('Listo: standard con 3 cajones y 1 repisa.', d, 'ES')
    assert.match(out, /sin repisa: los 3 cajones ocupan toda la altura/i)
  })
})

describe('barrido: repisa pedida ⇒ repisa construida o aviso declarado (carcasa compartida)', () => {
  it('ninguna combinación de tipo/medida/cajones/puertas pierde la repisa en silencio', () => {
    const silent = []
    let n = 0
    for (const moduleType of ['standard', 'base', 'aereo', 'nicho', 'closet'])
      for (const width of [400, 500, 800, 1200])
        for (const height of [300, 500, 720, 900, 2400])
          for (const numDrawers of [0, 1, 2, 3, 4])
            for (const numShelves of [1, 2, 3])
              for (const hasDoors of [false, true]) {
                let d
                try { d = generateProject({ moduleType, width, height, depth: 580, numDrawers, numShelves, hasDoors }) } catch { continue }
                if (!d || !d.success) continue
                n++
                const built = levels(d)
                const a = dropped(d)
                const omitted = a.reduce((s, x) => s + x.requested, 0)
                if (built + omitted !== numShelves) {
                  silent.push(`${moduleType} ${width}×${height} cajones=${numDrawers} repisas=${numShelves} puertas=${hasDoors}: construidas ${built}, avisadas ${omitted}`)
                }
              }
    assert.ok(n > 500, `el barrido evaluó solo ${n} combinaciones`)
    assert.deepEqual(silent, [], 'repisa(s) descartada(s) sin aviso:\n' + silent.slice(0, 10).join('\n'))
  })
})

describe('desk: sin falsos avisos (numShelves es un default ambiente, no un pedido)', () => {
  it('un escritorio por defecto no emite SHELF_DROPPED_DRAWERS_FULL', () => {
    const d = generateProject({ moduleType: 'desk', width: 1200, height: 750, depth: 600 })
    assert.equal(d.success, true)
    assert.equal(dropped(d).length, 0)
  })
})
