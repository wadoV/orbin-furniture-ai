// Fase 5 · T3 — candado de VERSIÓN: una sola cifra en paquetes, lockfiles, servidor y UI.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { APP_VERSION } from '../config/version.js'
import { translations } from '../i18n.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const json = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))
const text = (rel) => readFileSync(join(ROOT, rel), 'utf8')

test('la versión de la beta es 0.9.0-beta', () => { assert.equal(APP_VERSION, '0.9.0-beta') })

test('package.json (raíz, client, server) y sus lockfiles declaran la misma versión que la UI', () => {
  for (const f of ['package.json', 'client/package.json', 'server/package.json']) assert.equal(json(f).version, APP_VERSION, f)
  for (const f of ['package-lock.json', 'client/package-lock.json', 'server/package-lock.json']) {
    const lock = json(f)
    assert.equal(lock.version, APP_VERSION, `${f} (raíz)`)
    assert.equal(lock.packages[''].version, APP_VERSION, `${f} (packages[""])`)
  }
})

test('el servidor reporta la versión de su package.json (no una cifra fija)', () => {
  const idx = text('server/src/index.js')
  assert.match(idx, /version:\s*require\('\.\.\/package\.json'\)\.version/)
  assert.ok(!/version:\s*'3\.0\.0'/.test(idx))
})

test('la UI muestra la versión: pie de bienvenida, pie del PDF de la lista y nota de la beta', () => {
  assert.match(text('client/src/components/WelcomeScreen.jsx'), /v\{APP_VERSION\}/)
  assert.match(text('client/src/components/CutListTable.jsx'), /v\$\{APP_VERSION\}/)
  assert.ok(!/v2\.2/.test(text('client/src/components/WelcomeScreen.jsx') + text('client/src/components/CutListTable.jsx')), 'quedó la versión vieja v2.2')
  assert.match(text('client/src/components/BetaNoteModal.jsx'), /replace\('\{v\}', APP_VERSION\)/)
  for (const l of ['PT', 'ES', 'EN']) assert.ok(translations[l].beta_note_version.includes('{v}'))
})
