/**
 * Ronda 3B · T3 — workshopTemplates.js lee la PLACA DEL TALLER (la misma fuente que el resto del cliente).
 * Antes: su encabezado citaba el estándar 2750×1840 de plateFit.js y las notas fijaban «2750 mm» a mano.
 * Fija: (1) sin configuración de taller nada cambia; (2) con placa de taller la auditoría y las notas la
 * siguen; (3) la GEOMETRÍA de las plantillas (cotas del despiece) no cambia; (4) el cableado Galería→auditoría.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  WORKSHOP_TEMPLATES, auditWorkshopTemplate, minSegmentsForLength, workshopTemplateRules,
} from '../data/workshopTemplates.js'
import { shopPlateOf } from './constants.js'

const tpl = (id) => WORKSHOP_TEMPLATES.find(t => t.id === id)
const portico = tpl('wt-portico-router')
const gosa = tpl('wt-ilha-solo-gosa-02')
const exceeds = (a) => a.findings.filter(f => f.code === 'PIECE_EXCEEDS_PLATE')
const src = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8')

const CUSTOM_3000 = { platePreset: 'custom', plateWidth: 3000, plateHeight: 1850 }
const US = { platePreset: 'us' }   // 2440 × 1220

test('sin configuración de taller: placa SSOT 2750×1840 y resultados de siempre', () => {
  assert.deepEqual([shopPlateOf(null).width, shopPlateOf(null).height], [2750, 1840])
  const a = auditWorkshopTemplate(portico)
  assert.deepEqual(exceeds(a).map(f => f.text), [
    'Travesaño / larguero 2855: 2855 mm > 2750 mm → mínimo 2 tramos con empalme.',
    'Travesaño / larguero 3005: 3005 mm > 2750 mm → mínimo 2 tramos con empalme.',
  ])
  assert.deepEqual(auditWorkshopTemplate(portico, { platePreset: 'material', plateWidth: 2750, plateHeight: 1840 }), a,
    'el preset «material» del formulario (sin override) equivale a no pasar nada')
  assert.equal(minSegmentsForLength(2855), 2)
  assert.equal(minSegmentsForLength(2750), 1)
  assert.equal(minSegmentsForLength(null), null)
})

test('placa personalizada 3000: el pórtico de 2855 deja de exceder y el de 3005 sigue exigiendo empalme', () => {
  const a = auditWorkshopTemplate(portico, CUSTOM_3000)
  const ex = exceeds(a)
  assert.equal(ex.length, 1)
  assert.match(ex[0].text, /3005 mm > 3000 mm → mínimo 2 tramos/)
  assert.equal(minSegmentsForLength(2855, CUSTOM_3000), 1)
  assert.equal(minSegmentsForLength(3005, CUSTOM_3000), 2)
})

test('preset US 2440×1220: el despiece literal de Gosa 02 pasa a exceder la placa (zócalo corrido 2700)', () => {
  const base = exceeds(auditWorkshopTemplate(gosa))
  const us = exceeds(auditWorkshopTemplate(gosa, US))
  assert.equal(base.length, 0, 'con la placa estándar ninguna pieza de Gosa 02 excede')
  assert.ok(us.some(f => /ZOC-FR/.test(f.text) && /2440 × 1220/.test(f.text)), us.map(f => f.text).join('\n'))
  assert.ok(us.length > 0)
})

test('las notas de plantilla siguen a la placa configurada (nada de «2750» a mano)', () => {
  const rule = (t, code, cfg) => workshopTemplateRules(t, cfg).find(r => r.code === code).text
  const isla = tpl('wt-isla-tampo-duplo')
  assert.match(rule(isla, 'TOP_CONTINUOUS'), /supera 2750 mm requiere empalme/)         // default
  assert.match(rule(isla, 'TOP_CONTINUOUS', CUSTOM_3000), /supera 3000 mm requiere empalme/)
  assert.match(rule(isla, 'TOP_CONTINUOUS', US), /supera 2440 mm requiere empalme/)
  assert.match(rule(portico, 'PLATE_SPLICE_STEPPED', CUSTOM_3000), /Piezas > 3000 mm/)
  for (const t of WORKSHOP_TEMPLATES) {
    for (const r of workshopTemplateRules(t, CUSTOM_3000)) {
      assert.doesNotMatch(r.text, /2750|\{plate/, `${t.id}/${r.code} deja un largo fijo o un placeholder sin resolver`)
    }
  }
})

test('la geometría de las plantillas no cambia (huella del despiece de Gosa 02)', () => {
  const area = gosa.cutList.reduce((s, p) => s + p.a * p.b * p.qty, 0)
  const qty = gosa.cutList.reduce((s, p) => s + p.qty, 0)
  assert.deepEqual([gosa.cutList.length, qty, area], [25, 47, 14279956])
  const zoc = gosa.cutList.find(p => p.ref === 'ZOC-FR')
  assert.deepEqual([zoc.a, zoc.b, zoc.qty], [120, 2700, 2])
})

test('fuente única: workshopTemplates ya no importa la placa global y la Galería pasa la del taller', () => {
  const wt = src('../data/workshopTemplates.js')
  assert.doesNotMatch(wt, /PLATE_LONG_MM|PLATE_SHORT_MM/)
  assert.match(wt, /import \{ shopPlateOf \} from '\.\.\/engine\/constants\.js'/)
  const gal = src('../components/GalleryCatalog.jsx')
  assert.match(gal, /auditWorkshopTemplate\(t, shopCfg\)/)
  assert.match(src('../App.jsx'), /<GalleryCatalog[\s\S]{0,400}shopCfg=\{formParams\}/)
})
