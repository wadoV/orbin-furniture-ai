// Fase UX-1 · Bloque A/C — guardas de tokens visuales (solo presentación).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import config from '../../tailwind.config.js'
import { BREAKPOINTS } from '../config/breakpoints.js'

const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) }
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const SURFACES = ['#0D0D0D', '#1A1A1A', '#212121', '#2A2A2A']
const colors = config.theme.extend.colors

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(jsx|css)$/.test(n)) out.push(p)
  }
  return out
}
const SRC = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const FILES = walk(SRC)

test('text-muted cumple >=4.5:1 sobre las 4 superficies', () => {
  for (const s of SURFACES) assert.ok(ratio(colors.muted, s) >= 4.5, `${colors.muted} sobre ${s}`)
})
test('danger-fg (texto rojo) cumple >=4.5:1 sobre las 4 superficies', () => {
  for (const s of SURFACES) assert.ok(ratio(colors.danger.fg, s) >= 4.5, `${colors.danger.fg} sobre ${s}`)
})
test('el gris antiguo #6B6B6B queda solo como token subtle (no texto)', () => {
  assert.equal(colors.subtle.toUpperCase(), '#6B6B6B')
})
test('no hay clases surface-N sin generar', () => {
  const defined = new Set(Object.keys(config.theme.extend.colors.surface))
  for (const f of FILES) {
    const txt = readFileSync(f, 'utf8')
    for (const m of txt.matchAll(/\bsurface-(\d)\b/g)) assert.ok(defined.has(m[1]), `${f}: surface-${m[1]} no definido`)
  }
})
test('ningún texto atenuado con alfa que baje de 4.5:1 (muted/NN, zinc-500/600, white/<50)', () => {
  const bad = /text-muted\/\d+|text-zinc-(500|600)\b|(?<![:\w-])text-white\/(10|15|20|25|30|35|40|45)\b/
  for (const f of FILES) {
    for (const [i, line] of readFileSync(f, 'utf8').split('\n').entries()) {
      // white/10 se admite solo en iconos decorativos
      if (/text-white\/10\b/.test(line) && /<Box\b/.test(line)) continue
      if (/text-white\/20\b/.test(line) && /<X\b/.test(line)) continue
      assert.ok(!bad.test(line), `${f}:${i + 1}`)
    }
  }
})
test('breakpoints declarados en un solo lugar', () => {
  assert.deepEqual({ ...BREAKPOINTS }, { tablet: 768, desktop: 1280 })
  assert.equal(config.theme.screens.desktop, '1280px')
  assert.equal(config.theme.screens.tablet, '768px')
})
