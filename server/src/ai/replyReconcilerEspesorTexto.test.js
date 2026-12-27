/**
 * Orbin AI — Tarea 3b: la prosa narrativa de la propuesta también se reconcilia con el espesor ajustado (2026-12-27)
 * ─────────────────────────────────────────────────────────────────────────────
 * REPRODUCCIÓN (aceptación en vivo de Céu): pedido «MDF 30» → geometría 25 y aviso correctos, PERO la prosa seguía
 * diciendo «estruturado com MDF reforçado de 30 mm» y «essa espessura especial». Sólo el reconciliador de texto.
 */
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { reconcileThicknessInReply, thicknessAdjustmentPhrase } = require('./replyReconciler')

const adj = (requested, applied, reason = 'THICKNESS_OUT_OF_RANGE') => [{
  code: 'NLP_VALUE_CLAMPED', field: 'thickness', reason,
  params: { requested, applied, min: 15, max: 25, allowed: [15, 18, 25] },
}]
const count = (s, sub) => s.split(sub).length - 1

describe('Tarea 3b — prosa narrativa y espesor ajustado', () => {
  it('1. PT: «MDF reforçado de 30 mm» + «essa espessura especial» (prosa real de Céu) → 25 mm, sin 30 mm, un solo aviso', () => {
    const src = 'Bajo mesada de cozinha 800x720x580 estruturado com MDF reforçado de 30 mm e 2 gavetas. ' +
      'Como você especificou essa espessura especial, a estrutura está robusta e pronta para uso.'
    const out = reconcileThicknessInReply(src, adj(30, 25), 25, 'PT')
    const phrase = thicknessAdjustmentPhrase(adj(30, 25)[0], 'PT', 25)
    assert.equal(count(out, phrase), 1, 'aviso exactamente una vez')
    const prose = out.replace(phrase, '')
    assert.ok(!/30\s*mm/i.test(prose), `no debe quedar 30 mm afirmado: ${prose}`)
    assert.ok(/MDF de 25 mm/.test(prose), `debe afirmar 25 mm: ${prose}`)
    assert.ok(!/reforçado/i.test(prose) && !/espessura especial/i.test(prose), `sin virtud atada al valor pedido: ${prose}`)
    assert.ok(/a estrutura está robusta e pronta para uso/i.test(prose), 'el resto de la frase se conserva')
    assert.equal(reconcileThicknessInReply(out, adj(30, 25), 25, 'PT'), out, 'idempotente')
  })

  it('2. ES: «MDF reforzado de 30 mm» + «esa espesor especial» → 25 mm, un solo aviso', () => {
    const src = 'Mueble bajo encimera construido en MDF reforzado de 30 mm con 2 cajones. ' +
      'Como especificaste ese espesor especial, la estructura queda robusta.'
    const out = reconcileThicknessInReply(src, adj(30, 25), 25, 'ES')
    const phrase = thicknessAdjustmentPhrase(adj(30, 25)[0], 'ES', 25)
    assert.equal(count(out, phrase), 1)
    const prose = out.replace(phrase, '')
    assert.ok(!/30\s*mm/i.test(prose), prose)
    assert.ok(/MDF de 25 mm/.test(prose), prose)
    assert.ok(!/reforzado/i.test(prose) && !/espesor especial/i.test(prose), prose)
    assert.ok(/la estructura queda robusta/i.test(prose))
  })

  it('2b. EN: «reinforced MDF of 30 mm», «thickness of 30 mm», «30 mm thick»', () => {
    const src = 'Built from reinforced MDF of 30 mm. The panels have a thickness of 30 mm and are 30 mm thick overall.'
    const out = reconcileThicknessInReply(src, adj(30, 25), 25, 'EN')
    const prose = out.replace(thicknessAdjustmentPhrase(adj(30, 25)[0], 'EN', 25), '')
    assert.ok(!/30\s*mm/i.test(prose), prose)
    assert.ok(/MDF of 25 mm/.test(prose) && /thickness of 25 mm/.test(prose) && /25 mm thick/.test(prose), prose)
  })

  it('2c. variantes: «MDF 30 mm», «espessura de 30 mm», «espesor total de 30 mm», «30 mm de MDF»', () => {
    for (const s of ['em MDF 30 mm', 'com espessura de 30 mm', 'con espesor total de 30 mm', 'de 30 mm de MDF', 'de 30mm MDF']) {
      const out = reconcileThicknessInReply(`Estrutura ${s}.`, adj(30, 25), 25, 'PT')
      const prose = out.split('\n\n')[0]
      assert.ok(!/30\s*mm/i.test(prose), `${s} → ${prose}`)
      assert.ok(/25\s*mm/.test(prose), `${s} → ${prose}`)
    }
  })

  it('3. PT: «MDF de 12 mm» en prosa + ajuste 12→15 sigue corregido', () => {
    const adj12 = adj(12, 15)
    const out = reconcileThicknessInReply('Como você especificou MDF de 12 mm, a estrutura é leve.', adj12, 15, 'PT')
    assert.ok(out.startsWith('Como você especificou MDF de 15 mm, a estrutura é leve.'), out)
    assert.equal(count(out, thicknessAdjustmentPhrase(adj12[0], 'PT', 15)), 1)
  })

  it('4. sin ajuste (MDF 18): el texto no cambia en absoluto', () => {
    const src = 'Estruturado com MDF reforçado de 18 mm. Como você especificou essa espessura especial, está robusto.'
    assert.equal(reconcileThicknessInReply(src, [], 18, 'PT'), src)
    assert.equal(reconcileThicknessInReply(src, [{ code: 'NLP_VALUE_CLAMPED', field: 'width', reason: 'X', params: {} }], 18, 'PT'), src)
  })

  it('5. otras medidas con el mismo número quedan intactas con el ajuste activo', () => {
    const src = 'Mide 800 mm de largura, 30 cm de profundidade e 30 mm de folga no fundo; 30 gavetas? não: 2 gavetas por R$ 30. ' +
      'Estruturado com MDF reforçado de 30 mm.'
    const out = reconcileThicknessInReply(src, adj(30, 25), 25, 'PT')
    for (const keep of ['800 mm de largura', '30 cm de profundidade', '30 mm de folga', '30 gavetas', 'R$ 30']) {
      assert.ok(out.includes(keep), `debe conservar «${keep}»: ${out}`)
    }
    assert.ok(out.includes('MDF de 25 mm'))
  })
})
