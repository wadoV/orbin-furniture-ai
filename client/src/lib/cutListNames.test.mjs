/**
 * UX-1 Parte 2 · Fix 1 y Fix 3 — la lista de corte resuelve nombres y espesor AL MOSTRAR.
 * Causa raíz: la tabla de piezas de ResultPanel imprimía `p.name` (canónico del motor, mezcla ES/PT)
 * y el espesor como `${mm}mm`. Ahora: nombre por localizePieceName(name, lang) (misma tabla que el
 * árbol de capas) y espesor por formatThickness(unit).
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { localizePieceName } from '../engine/pieceNames.js'
import { formatThickness } from './formatLocale.js'

const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const CANON = ['Lateral Izquierdo','Lateral Derecho','Travesaño Trasero','Base Inferior','Fondo','Zócalo Frontal','Zócalo Trasero',
  'Frente Gaveta 1','Lateral Cajón 1','Frente/Trasera Cajón 1','Fondo Cajón 1','Frente Gaveta 3','Lateral Cajón 3','Frente/Trasera Cajón 3','Fondo Cajón 3']

const EXPECTED = {
  PT: ['Lateral Esquerda','Lateral Direita','Travessa Traseira','Base Inferior','Fundo','Rodapé Frontal','Rodapé Traseiro','Frente Gaveta 1','Lateral Gaveta 1','Frente/Traseira Gaveta 1','Fundo Gaveta 1','Frente Gaveta 3','Lateral Gaveta 3','Frente/Traseira Gaveta 3','Fundo Gaveta 3'],
  ES: ['Lateral Izquierdo','Lateral Derecho','Travesaño Trasero','Base Inferior','Fondo','Zócalo Frontal','Zócalo Trasero','Frente Cajón 1','Lateral Cajón 1','Frente/Trasera Cajón 1','Fondo Cajón 1','Frente Cajón 3','Lateral Cajón 3','Frente/Trasera Cajón 3','Fondo Cajón 3'],
  EN: ['Left Side Panel','Right Side Panel','Back Rail','Bottom Panel','Back Panel','Front Plinth','Back Plinth','Drawer Front 1','Drawer Side 1','Drawer Front/Back 1','Drawer Bottom 1','Drawer Front 3','Drawer Side 3','Drawer Front/Back 3','Drawer Bottom 3'],
}

describe('Fix 1 · nombres de la lista resueltos por idioma, sin regenerar', () => {
  for (const lang of ['PT', 'ES', 'EN']) {
    it(`el mismo módulo canónico sale 100% ${lang}`, () => {
      assert.deepEqual(CANON.map(n => localizePieceName(n, lang)), EXPECTED[lang])
    })
  }
  it('sin mezcla: ES no contiene "Gaveta" y PT no contiene "Cajón"', () => {
    assert.ok(!CANON.map(n => localizePieceName(n, 'ES')).some(n => /gaveta/i.test(n)))
    assert.ok(!CANON.map(n => localizePieceName(n, 'PT')).some(n => /caj[oó]n/i.test(n)))
  })
  it('las dos listas y sus exportaciones usan localizePieceName con el idioma activo', () => {
    const rp = src('../components/ResultPanel.jsx')
    assert.match(rp, /localizePieceName\(p\.name, lang\)/)
    assert.ok(!/\{p\.name\}/.test(rp), 'ResultPanel imprime p.name crudo')
    const cl = src('../components/CutListTable.jsx')
    assert.match(cl, /localizePieceName\(/)
    assert.ok(!/\{p\.name\}/.test(cl), 'CutListTable imprime p.name crudo')
  })
})

describe('Fix 3 · columna de espesor sigue la unidad', () => {
  it('mm/cm sin cambio, in convertido', () => {
    assert.equal(formatThickness(18, 'mm', 'PT'), '18mm')
    assert.equal(formatThickness(6, 'cm', 'ES'), '6mm')
    assert.equal(formatThickness(18, 'in', 'EN'), '0.71in')
    assert.equal(formatThickness(6, 'in', 'PT'), '0.24in')
    assert.equal(formatThickness(null, 'in', 'EN'), '—')
  })
  it('ninguna tabla imprime espesor fijo en mm', () => {
    assert.ok(!/\$\{p\.thickness\}mm/.test(src('../components/ResultPanel.jsx')))
    assert.match(src('../components/ResultPanel.jsx'), /formatThickness\(p\.thickness, unit, lang\)/)
  })
})
