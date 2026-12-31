/**
 * Orbin AI — CANDADO: la repisa no puede desaparecer en silencio (2026-12-27).
 * ─────────────────────────────────────────────────────────────────────────────
 * Bug de QA en vivo (Céu): Balcão Base 800×720×580, 3 cajones sin puertas, 1 repisa.
 * El motor omitía la repisa (los cajones ocupan el 100 % de la altura útil) pero:
 *   · el registro era 'info' con otro código y quedaba perdido en el resumen;
 *   · la propuesta de la IA seguía listando «1 estantes» y Gemini la prometía en su texto
 *     aunque el despiece final no trajera ninguna pieza «Prateleira».
 *
 * Lo que fija este archivo (la geometría NO se toca):
 *   1. El descarte queda en specAdjustments con código propio SHELF_DROPPED_DRAWERS_FULL,
 *      severidad 'warning' (tarjeta ámbar visible), localizado ES/PT/EN.
 *   2. La propuesta de la IA se construye desde el despiece FINAL, no desde el pedido, y
 *      dice explícitamente «sin repisa: los N cajones ocupan toda la altura».
 *   3. El texto libre del modelo no puede afirmar una repisa que el despiece no contiene.
 *   4. Bordes: la repisa que SÍ entra no registra nada; 3 cajones + 0 repisas no registra
 *      nada; repisa sin cajones se genera normal.
 *
 * No hay try/catch ni skips: si algo no puede ejecutarse, el test FALLA.
 */
const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')
const { generateProject } = require('./closetEngine')
const { validateDesign } = require('./validator')
const { bundleClientEngine } = require('./clientBundle.helper')

const CODE = 'SHELF_DROPPED_DRAWERS_FULL'

// Caso 1 del reporte: Balcão Base 800×720×580, 3 cajones, 1 repisa, sin puertas, MDF 18.
const BASE_3CAJ_1REP = {
  moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18,
  baseboard: true, baseboardHeight: 100, hasCountertop: true,
  numDrawers: 3, numShelves: 1, hasDoors: false, numDoors: 0,
}
const prat = (d) => d.pieces.filter(p => String(p.id).startsWith('PRAT'))
const dropped = (d) => (d.specAdjustments || []).filter(a => a.code === CODE)

let L = null
before(() => { L = bundleClientEngine('adjustmentMessages.js') })

describe('Reproducción: 800×720×580, 3 cajones + 1 repisa', () => {
  const d = generateProject(BASE_3CAJ_1REP)

  it('geometría intacta: la repisa no existe en el despiece y los cajones no cambian', () => {
    assert.equal(prat(d).length, 0)
    assert.equal(d.configuration.numShelves, 0)
    const boxes = d.pieces.filter(p => /^Lateral Cajón \d+$/.test(p.name)).map(p => p.height)
    assert.deepEqual(boxes, [153, 153, 153])
  })

  it('registra UN ajuste SHELF_DROPPED_DRAWERS_FULL, severidad warning, con los datos', () => {
    const a = dropped(d)
    assert.equal(a.length, 1, 'debe existir exactamente un registro con el código nuevo')
    assert.equal(a[0].severity, 'warning')
    assert.equal(a[0].field, 'numShelves')
    assert.equal(a[0].requested, 1)
    assert.equal(a[0].applied, 0)
    assert.equal(a[0].params.drawers, 3)
  })

  it('NO es critical: no bloquea «Guardar»', () => {
    assert.ok(dropped(d).every(x => x.severity !== 'critical'))
    assert.notEqual(validateDesign(d).status, 'RECHAZADO')
  })

  it('el código viejo (info) ya no se emite: un solo aviso, no dos', () => {
    assert.equal((d.specAdjustments || []).filter(a => a.code === 'SHELVES_OMITTED_DRAWERS_FILL').length, 0)
  })

  for (const [lang, re] of [['ES', /sin repisa/i], ['PT', /sem prateleira/i], ['EN', /no shelf/i]]) {
    it(`texto ${lang}: dice explícitamente «sin repisa» y que los 3 cajones ocupan toda la altura`, () => {
      const txt = L.localizeAdjustment(dropped(d)[0], lang)
      assert.match(txt, re)
      assert.match(txt, /\b3\b/)
      assert.doesNotMatch(txt, /[{}]/, 'sin placeholders sin resolver')
    })
  }
})

describe('IA — la propuesta se construye desde el despiece final', () => {
  const d = generateProject(BASE_3CAJ_1REP)
  const params = { ...BASE_3CAJ_1REP }

  it('buildPreviewMessage: no lista estantes y nombra «sin repisa: los 3 cajones…»', () => {
    const { buildPreviewMessage } = require('../routes/hitlPreview')
    for (const [lang, sin, listado] of [
      ['ES', /sin repisa: los 3 cajones ocupan toda la altura/i, /\d+ estantes/i],
      ['PT', /sem prateleira: as 3 gavetas ocupam toda a altura/i, /\d+ prateleiras/i],
      ['EN', /no shelf: the 3 drawers fill the full height/i, /\d+ shelves/i],
    ]) {
      const { text } = buildPreviewMessage({
        params, design: d, validation: validateDesign(d), specAdjustments: d.specAdjustments, lang,
      })
      assert.match(text, sin, `${lang}: falta la frase explícita`)
      assert.doesNotMatch(text, listado, `${lang}: la propuesta aún lista la repisa como componente`)
    }
  })

  it('reconcileReplyWithDesign: el texto de Gemini no puede prometer la repisa', () => {
    const { reconcileReplyWithDesign } = require('../ai/replyReconciler')
    const gemini = 'Listo. Armé un bajo mesada de 800x720x580 en MDF 18 con 3 cajones y 1 prateleira. Los frentes quedan al ras.'
    const out = reconcileReplyWithDesign(gemini, d, 'ES')
    const sinNota = out.replace(/sin repisa: los 3 cajones ocupan toda la altura[^.]*\./i, '')
    assert.doesNotMatch(sinNota, /prateleira|repisa|estante/i, 'Gemini sigue prometiendo una repisa ausente')
    assert.match(out, /sin repisa: los 3 cajones ocupan toda la altura/i)
    assert.match(out, /3 cajones/, 'lo que sí existe se conserva')
    assert.match(out, /frentes quedan al ras/i, 'las frases sin repisa se conservan')
  })

  it('reconcileReplyWithDesign: si el despiece SÍ tiene repisa, el texto no se toca', () => {
    const { reconcileReplyWithDesign } = require('../ai/replyReconciler')
    const ok = generateProject({ ...BASE_3CAJ_1REP, moduleType: 'standard', height: 2000, hasDoors: true, numDoors: 2, numDrawers: 2 })
    assert.equal(prat(ok).length, 1)
    const txt = 'Armario con 2 cajones y 1 repisa.'
    assert.equal(reconcileReplyWithDesign(txt, ok, 'ES'), txt)
  })
})

describe('Bordes que no pueden regresar', () => {
  it('(a) 2 cajones + 1 repisa donde la repisa SÍ entra → aparece en el despiece, sin descarte', () => {
    const d = generateProject({ ...BASE_3CAJ_1REP, moduleType: 'standard', height: 2000, hasDoors: true, numDoors: 2, numDrawers: 2 })
    assert.equal(prat(d).length, 1)
    assert.equal(dropped(d).length, 0)
  })

  it('(a2) base con 2 cajones + 2 puertas + 1 repisa → la repisa entra, sin descarte', () => {
    const d = generateProject({ ...BASE_3CAJ_1REP, numDrawers: 2, hasDoors: true, numDoors: 2 })
    assert.equal(prat(d).length, 1)
    assert.equal(dropped(d).length, 0)
  })

  it('(b) 3 cajones + 0 repisas → no se registra SHELF_DROPPED_DRAWERS_FULL', () => {
    const d = generateProject({ ...BASE_3CAJ_1REP, numShelves: 0 })
    assert.equal(dropped(d).length, 0)
  })

  it('(c) repisa sin cajones → se genera normal', () => {
    const d = generateProject({ ...BASE_3CAJ_1REP, numDrawers: 0 })
    assert.equal(prat(d).length, 1)
    assert.equal(dropped(d).length, 0)
  })
})

describe('Formulario — pre-chequeo en vivo (POST /design/preflight)', () => {
  const { preflightShelves } = require('./shelfPreflight')

  it('3 cajones + 1 repisa: avisa ANTES de generar, con el motivo y la cantidad de cajones', () => {
    assert.deepEqual(preflightShelves(BASE_3CAJ_1REP), { requested: 1, drawers: 3 })
  })

  it('los valores del formulario llegan como texto/número indistintamente', () => {
    assert.deepEqual(preflightShelves({ ...BASE_3CAJ_1REP, numDrawers: '3', numShelves: '1' }), { requested: 1, drawers: 3 })
  })

  it('la repisa que sí entra no bloquea el campo', () => {
    assert.equal(preflightShelves({ ...BASE_3CAJ_1REP, moduleType: 'standard', height: 2000, hasDoors: true, numDoors: 2, numDrawers: 2 }), null)
    assert.equal(preflightShelves({ ...BASE_3CAJ_1REP, numDrawers: 2, hasDoors: true, numDoors: 2 }), null)
  })

  it('3 cajones + 0 repisas, o repisa sin cajones: nada que avisar', () => {
    assert.equal(preflightShelves({ ...BASE_3CAJ_1REP, numShelves: 0 }), null)
    assert.equal(preflightShelves({ ...BASE_3CAJ_1REP, numDrawers: 0 }), null)
  })

  it('entrada basura nunca lanza ni bloquea el formulario', () => {
    assert.equal(preflightShelves(null), null)
    assert.equal(preflightShelves({}), null)
    assert.equal(preflightShelves('x'), null)
  })
})
