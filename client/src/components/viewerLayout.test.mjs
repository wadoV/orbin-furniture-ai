/**
 * CANDADO — UX-1 micro-fixes (presentación): layout del visor y orden de la pestaña Projetos.
 * Test ESTÁTICO sobre el código fuente (como shelfLock/drawerToggle): montar React en jsdom no corre
 * en este CI. Si un patrón deja de matchear, FALLA (sin try/catch ni skips).
 *
 *  · Fix 4: en tablet el panel es un cajón `fixed` de N px; el visor debe ceder EXACTAMENTE esos N px
 *    (margen izquierdo) mientras el cajón está abierto, y volver a 0 en desktop (columna del grid).
 *    Sin esto el visor queda debajo del cajón y su contenido se centra contra la ventana.
 *  · Fix 1 (R2): la pestaña Projetos pone «Projetos Salvos» al final en el ORDEN DEL DOM (sin depender de CSS order).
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
  const asideW = APP.match(/aria-label=\{t\('app_panel_aria'\)\}[\s\S]{0,900}?tablet:w-\[(\d+)px\]/)
  assert.ok(asideW, 'no se encontró el ancho del cajón (tablet:w-[Npx])')
  const m = APP.match(/mobileView === 'panel' \? '([^']*)' : 'block'/)
  assert.ok(m, 'no se encontró la clase condicional de la columna del visor')
  assert.ok(m[1].includes(`tablet:ml-[${asideW[1]}px]`), `la columna del visor debe llevar tablet:ml-[${asideW[1]}px] con el cajón abierto`)
  assert.ok(m[1].includes('desktop:ml-0'), 'en desktop el margen debe volver a 0 (el grid ya reserva la columna)')
})

test('Fix 4: estado vacío, píldora y canvas se posicionan contra el contenedor del visor, no contra la ventana', () => {
  assert.ok(/orbin-viewer-root relative/.test(VIEWER), 'la raíz del visor debe ser `relative`')
  // R2 · Punto 2: el estado vacío sigue siendo `absolute inset-0` centrado en el contenedor, ahora con ref + testid
  //   para colocarse en el área libre entre rieles (ver emptyStateLayout.test.mjs).
  assert.ok(/\{\/\* Empty state[^*]*\*\/\}\s*\{isEmpty && isReady && \(\s*<div ref=\{emptyRef\} data-testid="empty-state" className="absolute inset-0 flex flex-col items-center justify-center/.test(VIEWER), 'estado vacío: absolute inset-0 centrado en el contenedor')
  assert.ok(/absolute bottom-6 left-1\/2 -translate-x-1\/2 flex items-center gap-3 bg-black\/60/.test(VIEWER), 'píldora inferior centrada en el contenedor')
  assert.ok(/new ResizeObserver/.test(VIEWER), 'el canvas debe re-encuadrarse al cambiar el tamaño del contenedor')
  // ningún overlay del visor debe usar `fixed` para centrarse (excepto el modal de pantalla completa existente)
  const fixedUses = [...VIEWER.matchAll(/className="[^"]*\bfixed\b[^"]*"/g)].map(x => x[0])
  assert.ok(fixedUses.every(c => c.includes('inset-0 z-50')), `overlay con position:fixed inesperado: ${fixedUses.join(' | ')}`)
})

test('Fix 1 (R2): en Projetos «Projetos Salvos» va DESPUÉS de los resultados en el ORDEN DEL DOM (no por CSS order)', () => {
  const aside = APP.slice(APP.indexOf("<aside aria-label={t('app_panel_aria')}"), APP.indexOf('</aside>'))
  const iFirst  = aside.indexOf("{activeTab !== 'projects' && tabPanel}")
  const iAdvisor = aside.indexOf('<CarpentryAdvisor')
  const iExport = aside.indexOf('<ExportPanel')
  const iLayers = aside.indexOf('<LayerTree')
  const iHealth = aside.indexOf('<DesignHealthPanel')
  const iMemory = aside.indexOf('<MemoryPanel')
  const iLast   = aside.indexOf("{activeTab === 'projects' && tabPanel}")
  assert.ok(iFirst >= 0 && iLast >= 0, 'el panel de pestaña debe colocarse según la pestaña (tabPanel)')
  assert.ok(iFirst < iAdvisor && iAdvisor < iExport && iExport < iLayers && iLayers < iHealth && iHealth < iMemory && iMemory < iLast,
    'orden de DOM esperado: [pestaña ≠ Projetos] · asesor · exportación · árbol · salud · memoria/resumen · [Projetos Salvos]')
  assert.ok(!/order-last/.test(APP), 'el orden no debe depender de la utilidad CSS order-last')
  assert.equal((APP.match(/<ProjectsPanel\b/g) || []).length, 1, 'ProjectsPanel debe existir una sola vez (sin duplicar el componente)')
  assert.equal((APP.match(/const tabPanel = \(/g) || []).length, 1, 'el contenido de pestañas se define una sola vez')
})

test('Fix 2: la tarjeta de pieza usa el área segura y conserva su contenido (nombre + W/H/D)', () => {
  assert.ok(/import \{ pieceCardLift \} from '\.\.\/lib\/pieceCardPlacement\.js'/.test(VIEWER))
  assert.ok(/data-testid="piece-card"/.test(VIEWER) && /ref=\{pieceCardRef\}/.test(VIEWER))
  assert.ok(/translateY\(-\$\{cardLift\}px\)/.test(VIEWER))
  for (const l of ["'W'", "'H'", "'D'"]) assert.ok(VIEWER.includes(`{ l: ${l}`), `falta la celda ${l}`)
})

// ─── Bloque E (UX-1 Parte 2): el panel de posición no puede quedar bajo el riel de zoom ─────────────
test('Bloque E: panel de posición fuera del riel de zoom (a su izquierda; apilado encima si el visor es estrecho)', () => {
  const panel = VIEWER.match(/data-testid="transform-panel" className=\{`([^`]*)`\}/)
  assert.ok(panel, 'el panel de posición debe llevar data-testid="transform-panel" y className en template')
  // visor ancho: margen derecho = ancho del riel (right-4 + ~54 px) + aire → NO right-4 a secas
  assert.ok(/right-\[5\.25rem\]/.test(panel[1]), 'visor ancho: el panel va a la izquierda del riel (right-[5.25rem])')
  // visor estrecho: misma columna derecha, el riel se apila encima
  assert.ok(/'right-4 max-w-\[calc\(100%-2rem\)\]'/.test(panel[1]), 'visor estrecho: panel en right-4')
  const rail = VIEWER.match(/data-testid="zoom-rail" className=\{`([^`]*)`\}/)
  assert.ok(rail, 'el riel debe seguir con data-testid="zoom-rail"')
  assert.ok(/narrowViewer && transformInfo && typeof onUpdateTransform === 'function' \? 'bottom-\[15\.25rem\] flex-row'/.test(rail[1]), 'visor estrecho + panel visible: riel horizontal encima del panel')
  assert.ok(/'top-1\/2 -translate-y-1\/2 flex-col'/.test(rail[1]), 'sin panel o visor ancho: el riel conserva su posición original (centrado, vertical)')
  assert.ok(/const VIEWER_NARROW_PX = 440/.test(VIEWER) && /setNarrowViewer\(el\.getBoundingClientRect\(\)\.width < VIEWER_NARROW_PX\)/.test(VIEWER), 'el umbral de visor estrecho se mide sobre el ancho del propio visor')
  // solo presentación: el contenido y la edición del panel no cambian
  for (const l of ["'Posição (mm)'", "'Position (mm)'", "'Posición (mm)'"]) assert.ok(VIEWER.includes(l), `falta el título ${l}`)
  assert.ok(/onBlur=\{\(\) => commit\(axis\)\}/.test(VIEWER) && /e\.key === 'Enter'/.test(VIEWER), 'la edición X/Y/Z (blur/Enter) sigue igual')
})
