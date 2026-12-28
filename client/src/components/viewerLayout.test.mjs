/**
 * CANDADO — UX-1 micro-fixes (presentación): layout del visor y orden de la pestaña Projetos.
 * Test ESTÁTICO sobre el código fuente (como shelfLock/drawerToggle): montar React en jsdom no corre
 * en este CI. Si un patrón deja de matchear, FALLA (sin try/catch ni skips).
 *
 *  · Fix 4: en tablet el panel es un cajón `fixed` de N px; el visor debe ceder EXACTAMENTE esos N px
 *    (margen izquierdo) mientras el cajón está abierto, y volver a 0 en desktop (columna del grid).
 *    Sin esto el visor queda debajo del cajón y su contenido se centra contra la ventana.
 *  · Fix 1: la pestaña Projetos pone el contenedor de «Projetos Salvos» al final (order-last).
 *  · Fix 2: la tarjeta de pieza usa pieceCardLift (área segura) y no cambia de contenido.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const APP = readFileSync(join(HERE, '..', 'App.jsx'), 'utf8')
const VIEWER = readFileSync(join(HERE, 'Viewer3D.jsx'), 'utf8')

test('Fix 4: el visor cede al cajón el mismo ancho que el cajón (380 px) y vuelve a 0 en desktop', () => {
  const asideW = APP.match(/aria-label="Panel de trabajo"[\s\S]{0,900}?tablet:w-\[(\d+)px\]/)
  assert.ok(asideW, 'no se encontró el ancho del cajón (tablet:w-[Npx])')
  const m = APP.match(/mobileView === 'panel' \? '([^']*)' : 'block'/)
  assert.ok(m, 'no se encontró la clase condicional de la columna del visor')
  assert.ok(m[1].includes(`tablet:ml-[${asideW[1]}px]`), `la columna del visor debe llevar tablet:ml-[${asideW[1]}px] con el cajón abierto`)
  assert.ok(m[1].includes('desktop:ml-0'), 'en desktop el margen debe volver a 0 (el grid ya reserva la columna)')
})

test('Fix 4: estado vacío, píldora y canvas se posicionan contra el contenedor del visor, no contra la ventana', () => {
  assert.ok(/orbin-viewer-root relative/.test(VIEWER), 'la raíz del visor debe ser `relative`')
  assert.ok(/\{\/\* Empty state \*\/\}\s*\{isEmpty && isReady && \(\s*<div className="absolute inset-0 flex flex-col items-center justify-center/.test(VIEWER), 'estado vacío: absolute inset-0 centrado en el contenedor')
  assert.ok(/absolute bottom-6 left-1\/2 -translate-x-1\/2 flex items-center gap-3 bg-black\/60/.test(VIEWER), 'píldora inferior centrada en el contenedor')
  assert.ok(/new ResizeObserver/.test(VIEWER), 'el canvas debe re-encuadrarse al cambiar el tamaño del contenedor')
  // ningún overlay del visor debe usar `fixed` para centrarse (excepto el modal de pantalla completa existente)
  const fixedUses = [...VIEWER.matchAll(/className="[^"]*\bfixed\b[^"]*"/g)].map(x => x[0])
  assert.ok(fixedUses.every(c => c.includes('inset-0 z-50')), `overlay con position:fixed inesperado: ${fixedUses.join(' | ')}`)
})

test('Fix 1: en Projetos el contenedor de «Projetos Salvos» va al final (resultados primero)', () => {
  assert.ok(/id=\{'panel-' \+ activeTab\} className=\{activeTab === 'projects' \? 'order-last' : undefined\}/.test(APP))
  assert.ok(/className=\{?[`"'][^`"']*\bflex-col\b[^`"']*(tablet|desktop):/.test(APP.split('<aside')[1].slice(0, 900)), 'el aside debe ser flex-col para que order-last aplique')
})

test('Fix 2: la tarjeta de pieza usa el área segura y conserva su contenido (nombre + W/H/D)', () => {
  assert.ok(/import \{ pieceCardLift \} from '\.\.\/lib\/pieceCardPlacement\.js'/.test(VIEWER))
  assert.ok(/data-testid="piece-card"/.test(VIEWER) && /ref=\{pieceCardRef\}/.test(VIEWER))
  assert.ok(/translateY\(-\$\{cardLift\}px\)/.test(VIEWER))
  for (const l of ["'W'", "'H'", "'D'"]) assert.ok(VIEWER.includes(`{ l: ${l}`), `falta la celda ${l}`)
})
