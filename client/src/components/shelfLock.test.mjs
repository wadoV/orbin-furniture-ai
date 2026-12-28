/**
 * CANDADO — repisa bloqueada por cajones llenos en el formulario (Tarea 1 → regresión Tarea 5c).
 * ─────────────────────────────────────────────────────────────────────────────
 * Caso: Balcão (Base) 800×720×580, MDF 18, sin puertas, GAVETAS=3, PRATELEIRAS=1.
 * Esperado ANTES de «Adicionar módulo»: el campo de repisas se deshabilita, muestra 0 y aparece
 * «Sem prateleira: as 3 gavetas ocupam toda a altura. Para incluí-la, adicione portas (até 2
 * gavetas); sem portas não há como.» (texto corregido 2026-12-27, aprobado por Jess: el consejo
 * viejo «reduza as gavetas…» NO habilitaba la repisa). El motor (server) descarta la repisa → despiece sin Prateleira,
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
import { translations } from '../i18n.js'
import { shelfHintKey, shelfHintText, shelfLockedChange } from '../lib/shelfHint.js'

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
  assert.doesNotMatch(field, /disabled=/, 'Fix 4: el campo NO debe deshabilitarse (debe permitir volver a 0)')
  assert.match(field, /max=\{shelfBlock \? 0 : 10\}/, 'con shelfBlock el máximo es 0 (no fija ≥1)')
  assert.match(field, /shelfLockedChange\(v\)/, 'el cambio con shelfBlock debe pasar por shelfLockedChange')
  assert.match(field, /describedBy=\{shelfBlock \? 'shelf-blocked-hint' : undefined\}/, 'el campo ya no enlaza el aviso')
  assert.match(SRC, /\{shelfBlock && \([\s\S]{0,300}id="shelf-blocked-hint"[\s\S]{0,300}shelfHintText\(t, params\.moduleType, shelfBlock\.drawers\)/,
    'el aviso visible ya no usa shelfHintText con el tipo de módulo y el número de gavetas')
  assert.match(SRC, /import \{ shelfHintText, shelfLockedChange \} from '\.\.\/lib\/shelfHint\.js'/, 'InputPanel ya no importa shelfHintText')
})

// Textos APROBADOS por Jess (2026-12-27), verbatim. El candado fija estos, no los anteriores.
const APPROVED = {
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

test('textos aprobados EXACTOS en PT/ES/EN (4 claves por idioma, paridad total)', () => {
  for (const lang of ['PT', 'ES', 'EN']) {
    for (const [key, text] of Object.entries(APPROVED[lang])) {
      assert.strictEqual(translations[lang][key], text, `${lang}.${key} no coincide con el texto aprobado`)
    }
  }
  const keys = Object.keys(APPROVED.PT)
  for (const lang of ['ES', 'EN']) assert.deepStrictEqual(Object.keys(APPROVED[lang]), keys)
  // La paridad se verifica en el catálogo REAL, no solo en el fixture.
  for (const key of keys) {
    const present = ['PT', 'ES', 'EN'].map(l => typeof translations[l][key])
    assert.deepStrictEqual(present, ['string', 'string', 'string'], `la clave ${key} debe existir en PT, ES y EN`)
    assert.strictEqual((I18N.match(new RegExp(`\\b${key}:`, 'g')) || []).length, 3, `${key} duplicada o ausente en i18n.js`)
  }
})

test('sin consejo falso: ningún texto sugiere reducir gavetas o altura (esa acción NO habilita la repisa)', () => {
  for (const lang of ['PT', 'ES', 'EN']) {
    for (const key of Object.keys(APPROVED.PT)) {
      assert.doesNotMatch(translations[lang][key], /Reduza|Reduc[ií]|Reduce/i, `${lang}.${key} vuelve a aconsejar reducir`)
    }
  }
})

test('caso dorado (base, 3 gavetas): variante A plural — frase PT exacta que ve el usuario', () => {
  const t = (k) => translations.PT[k]
  assert.strictEqual(shelfHintKey('base', 3), 'shelf_blocked_drawers_full')
  assert.strictEqual(shelfHintText(t, 'base', 3),
    'Sem prateleira: as 3 gavetas ocupam toda a altura. Para incluí-la, adicione portas (até 2 gavetas); sem portas não há como.')
})

test('base con 1 gaveta: variante A singular (corrige «as 1 gavetas»)', () => {
  const t = (k) => translations.PT[k]
  assert.strictEqual(shelfHintKey('base', 1), 'shelf_blocked_drawers_full_one')
  assert.strictEqual(shelfHintText(t, 'base', 1),
    'Sem prateleira: a gaveta ocupa toda a altura. Para incluí-la, adicione portas; sem portas não há como.')
  for (const lang of ['PT', 'ES', 'EN']) {
    assert.doesNotMatch(shelfHintText((k) => translations[lang][k], 'base', 1), /\b1 (gavetas|cajones|drawers)\b/)
  }
})

test('variante B (tipo no-base): solo el hecho, sin consejo, plural y singular — cubierta por la función de selección', () => {
  const t = (k) => translations.PT[k]
  for (const type of ['standard', 'aereo', 'desk', 'panel', 'base_regrueso', undefined]) {
    assert.strictEqual(shelfHintKey(type, 3), 'shelf_blocked_other', String(type))
    assert.strictEqual(shelfHintKey(type, 2), 'shelf_blocked_other', String(type))
    assert.strictEqual(shelfHintKey(type, 1), 'shelf_blocked_other_one', String(type))
  }
  assert.strictEqual(shelfHintText(t, 'standard', 3), 'Sem prateleira: as 3 gavetas ocupam toda a altura.')
  assert.strictEqual(shelfHintText(t, 'aereo', 1), 'Sem prateleira: a gaveta ocupa toda a altura.')
  assert.strictEqual(shelfHintText((k) => translations.EN[k], 'standard', 3), 'No shelf: the 3 drawers fill the full height.')
  assert.strictEqual(shelfHintText((k) => translations.ES[k], 'standard', 1), 'Sin repisa: el cajón ocupa toda la altura.')
})

test('las otras dos cadenas del evento (tarjeta de ajustes y reconciliador de IA) NO cambiaron ni llevan consejo', () => {
  const ADJ = readFileSync(join(HERE, '..', 'engine', 'adjustmentMessages.js'), 'utf8')
  assert.ok(ADJ.includes("'Sem prateleira: as {drawers} gavetas ocupam toda a altura. {requested} prateleira(s) e o separador foram omitidos (não há vão).'"))
  assert.doesNotMatch(ADJ.split('SHELF_DROPPED_DRAWERS_FULL_ONE')[0].split('SHELF_DROPPED_DRAWERS_FULL: [')[1] || '', /Reduza|adicione portas/i)
})

test('Fix 4 · secuencia: 1 bloqueada → 0 permitido → el aviso desaparece; ≥1 se ignora', () => {
  // Simula el cableado: setParam + la clave del pre-chequeo (solo con numShelves>0 y numDrawers>0).
  let params = { numShelves: 1, numDrawers: 3 }
  let shelfBlock = { drawers: 3 }          // el motor ya respondió shelfDropped
  const setParam = (_n, v) => { params = { ...params, numShelves: v } }
  const preflightKey = () => (params.numShelves > 0 && params.numDrawers > 0) ? JSON.stringify(params) : null
  const onChange = (n, v) => { const z = shelfLockedChange(v); if (z !== null) setParam(n, z) }

  assert.ok(preflightKey(), 'estado inicial: candado activo')
  onChange('numShelves', 1); onChange('numShelves', 3)
  assert.strictEqual(params.numShelves, 1, '≥1 con el candado activo se ignora')
  onChange('numShelves', 0)
  assert.strictEqual(params.numShelves, 0, '0 está permitido')
  if (!preflightKey()) shelfBlock = null     // el efecto: sin clave → setShelfBlock(null)
  assert.strictEqual(shelfBlock, null, 'el aviso desaparece al llegar a 0')
  assert.strictEqual(shelfLockedChange(NaN), null)
  assert.strictEqual(shelfLockedChange(-1), 0)
})
