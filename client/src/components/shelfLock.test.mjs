/**
 * CANDADO — repisa bloqueada por cajones llenos en el formulario (Tarea 1 → regresión Tarea 5c).
 * ─────────────────────────────────────────────────────────────────────────────
 * Caso: Balcão (Base) 800×720×580, MDF 18, sin puertas, GAVETAS=3, PRATELEIRAS=1.
 * Esperado ANTES de «Adicionar módulo»: el campo de repisas se deshabilita, muestra 0 y aparece
 * «Sem prateleira: as 3 gavetas ocupam toda a altura. Reduza as gavetas ou a altura do módulo
 * para incluir a prateleira.» El motor (server) descarta la repisa → despiece sin Prateleira,
 * cajas de 192 (lo fija server/src/engine/shelfDroppedDrawersFull.test.js).
 *
 * Tarea 5c (2026-12-27): el candado «dejó de dispararse» en vivo. Causa real: el formulario se
 * reseteaba en silencio a Padrão (Closet) al cambiar de pestaña (InputPanel se desmontaba y se
 * rehidrataba desde formSeed) → en un Closet de 720 los cajones se achican y la repisa SÍ entra,
 * así que el pre-chequeo respondía bien a lo que recibía. Esa causa la corrige la Tarea 5b
 * (estado elevado a App). Este archivo fija el CABLEADO del candado para que ningún cambio
 * del formulario (como la Tarea 5-A) lo desconecte en silencio.
 *
 * Es un test ESTÁTICO sobre el código fuente, igual que drawerToggle.test.mjs: montar React en
 * jsdom no corre en este CI, y un candado que no puede ejecutarse miente diciendo "pass".
 * Si un patrón deja de matchear, el test FALLA (sin try/catch ni skips).
 */
import assert from 'node:assert'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC = readFileSync(join(HERE, 'InputPanel.jsx'), 'utf8')
const I18N = readFileSync(join(HERE, '..', 'i18n.js'), 'utf8')
const API = readFileSync(join(HERE, '..', 'api', 'client.js'), 'utf8')

const keyDecl = (SRC.match(/const\s+preflightKey\s*=([\s\S]{0,300}?)\n\s*\n?\s*useEffect/) || [])[1] || ''

test('el pre-chequeo se activa con cajones + repisas en Base (y no lo apaga el tipo base ni las puertas)', () => {
  assert.ok(keyDecl, 'no se encontró la declaración de preflightKey en InputPanel.jsx')
  assert.match(keyDecl, /params\.numShelves\s*>\s*0/, 'el pre-chequeo ya no se condiciona a numShelves > 0')
  assert.match(keyDecl, /params\.numDrawers\s*>\s*0/, 'el pre-chequeo ya no se condiciona a numDrawers > 0')
  // Solo estas topologías lo excluyen. Base / Closet / Aéreo, con o sin puertas, deben consultarlo.
  const excluded = [...keyDecl.matchAll(/!\s*(is[A-Z]\w*)/g)].map(m => m[1]).sort()
  assert.deepStrictEqual(excluded, ['isDesk', 'isPanel', 'isRegrueso'],
    'cambió la lista de tipos excluidos del pre-chequeo: ' + excluded.join(', '))
  assert.doesNotMatch(keyDecl, /isBase|hasDoors|materialId|thickness/,
    'el pre-chequeo no debe depender del tipo Base, las puertas, el material ni el espesor')
  // La clave lleva TODO el formulario: el motor real decide con los mismos params que el submit.
  assert.match(keyDecl, /JSON\.stringify\(params\)/, 'el pre-chequeo ya no envía los params completos del formulario')
})

test('el efecto consulta POST /design/preflight y se re-ejecuta cuando cambia la clave', () => {
  assert.match(SRC, /api\.preflightDesign\(JSON\.parse\(preflightKey\)\)/, 'el efecto ya no llama a api.preflightDesign con la clave')
  assert.match(SRC, /setShelfBlock\(r && r\.shelfDropped \? r\.shelfDropped : null\)/, 'el resultado shelfDropped ya no alimenta shelfBlock')
  assert.match(SRC, /\}, \[preflightKey\]\)/, 'las dependencias del efecto ya no son [preflightKey]')
  assert.match(API, /preflightDesign:\s*\(params\)\s*=>\s*request\('POST',\s*'\/design\/preflight',\s*\{\s*params\s*\}\)/,
    'el cliente API ya no apunta a POST /design/preflight')
})

test('con shelfBlock el campo de repisas se deshabilita, muestra 0 y enlaza el aviso', () => {
  const field = (SRC.match(/<FIELD[^>]*name="numShelves"[\s\S]{0,400}?\/>/) || [])[0] || ''
  assert.ok(field, 'no se encontró el FIELD numShelves')
  assert.match(field, /value=\{shelfBlock \? 0 : params\.numShelves\}/, 'el campo ya no vuelve a 0 con shelfBlock')
  assert.match(field, /disabled=\{!!shelfBlock\}/, 'el campo ya no se deshabilita con shelfBlock')
  assert.match(field, /describedBy=\{shelfBlock \? 'shelf-blocked-hint' : undefined\}/, 'el campo ya no enlaza el aviso')
  assert.match(SRC, /\{shelfBlock && \([\s\S]{0,300}id="shelf-blocked-hint"[\s\S]{0,300}t\('shelf_blocked_drawers_full'\)\.replace\('\{n\}', String\(shelfBlock\.drawers\)\)/,
    'el aviso visible ya no usa shelf_blocked_drawers_full con el número de gavetas')
})

test('texto PT exacto del aviso (aceptación de Céu) y presencia en ES/EN', () => {
  const pt = 'Sem prateleira: as {n} gavetas ocupam toda a altura. Reduza as gavetas ou a altura do módulo para incluir a prateleira.'
  assert.ok(I18N.includes(`shelf_blocked_drawers_full: '${pt}'`), 'cambió el texto PT del aviso')
  assert.strictEqual(pt.replace('{n}', '3'),
    'Sem prateleira: as 3 gavetas ocupam toda a altura. Reduza as gavetas ou a altura do módulo para incluir a prateleira.')
  assert.strictEqual((I18N.match(/shelf_blocked_drawers_full:/g) || []).length, 3, 'la clave debe existir en PT, ES y EN')
})
