/**
 * CANDADO — UX-1 micro-fixes R2 · Punto 2: el estado vacío nunca pasa bajo un riel del visor.
 * Geometrías reales medidas en Chrome (coordenadas relativas al visor).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { emptyStatePadX, emptyStateShiftY, railExtent } from './emptyStateLayout.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const VIEWER = readFileSync(join(HERE, '..', 'components', 'Viewer3D.jsx'), 'utf8')

test('riel izquierdo de 1 columna + riel de zoom caben a un costado: padding simétrico, sin desplazamiento', () => {
  // 585 px: visor 561; izq 17–73; zoom 488–544
  const { padX, blocked } = emptyStatePadX({ width: 561, rails: [{ l: 17, r: 73, t: 77, b: 522 }, { l: 488, r: 544, t: 339, b: 450 }] })
  assert.equal(padX, railExtent({ l: 17, r: 73 }, 561, 6))
  assert.deepEqual(blocked, [])
  assert.ok(561 - 2 * padX >= 168, 'el texto conserva ≥168 px de ancho')
})

test('360 px con riel izquierdo de 2 columnas: el zoom se esquiva al costado; el izquierdo, en vertical', () => {
  const rails = [{ l: 17, r: 123, t: 77, b: 422 }, { l: 263, r: 319, t: 209, b: 320 }]
  const { padX, blocked } = emptyStatePadX({ width: 336, rails })
  assert.ok(336 - 2 * padX >= 168 - 0.01)
  assert.equal(blocked.length, 1, 'sólo el riel izquierdo no cabe a un costado')
  const { shift, fits } = emptyStateShiftY({ height: 688, blockTop: 250, blockH: 120, blocked })
  assert.ok(fits)
  assert.ok(250 + shift >= 422 + 12 - 0.01, 'el bloque queda debajo del riel izquierdo')
  assert.ok(250 + shift + 120 <= 688 - 88 + 0.01, 'y encima de la píldora inferior')
})

test('sin hueco vertical: no se mueve (el visor entonces prueba compacto)', () => {
  const r = emptyStateShiftY({ height: 528, blockTop: 180, blockH: 170, blocked: [{ t: 77, b: 296 }] })
  assert.equal(r.fits, false)
  assert.equal(r.shift, 0)
})

test('riel que no toca la banda del bloque: no hay desplazamiento', () => {
  assert.deepEqual(emptyStateShiftY({ height: 700, blockTop: 300, blockH: 100, blocked: [{ t: 77, b: 200 }] }), { shift: 0, fits: true })
})

test('el estado vacío del visor usa estos helpers, mide ambos rieles y envuelve el texto', () => {
  assert.ok(/from '\.\.\/lib\/emptyStateLayout\.js'/.test(VIEWER))
  assert.ok(/data-testid="zoom-rail"/.test(VIEWER) && /data-testid="left-rail"/.test(VIEWER))
  assert.ok(/data-testid="empty-state"/.test(VIEWER) && /data-testid="empty-state-content"/.test(VIEWER))
  assert.ok(/emptyStatePadX\(/.test(VIEWER) && /emptyStateShiftY\(/.test(VIEWER))
})
