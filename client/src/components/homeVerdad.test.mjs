// Home «verdad»: el home no promete lo que Orbin no hace hoy (ronda home-multimedia-real · T1).
// Candado de texto: LandingPage.jsx, SeoMeta.jsx (ruta '/') e index.html no pueden volver a traer los reclamos retirados.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(fileURLToPath(import.meta.url))
const read = (p) => readFileSync(join(HERE, p), 'utf8')
const LANDING = read('LandingPage.jsx')
const SEO = read('SeoMeta.jsx')
const INDEX = read('../../index.html')

// Reclamos retirados porque el producto no los respalda (ver claude/HOME_MULTIMEDIA_INFORME_2026-12-30.md · tabla T1).
const BANNED = [
  [/30 segundos|30 seconds|em 30 seg|en 30 seg/i, 'tiempo «30 segundos» sin medición'],
  [/tempo real|tiempo real|real-time|real time/i, 'colaboración / precios «en tiempo real»'],
  [/KD Max|R\$\s?8\.000/i, 'precios de la competencia sin fuente'],
  [/youtube\.com/i, 'CTA de demo apuntando a YouTube (no existe el video)'],
  [/link seguro|secure link|link único|unique link/i, 'link «seguro»/«único» (la sala no lleva token ni auth de socket)'],
  [/aprovar direto|aprobar el proyecto|approve the project|visualizar e aprovar|ver y aprobar|visualize and approve/i, 'aprobación del cliente (no existe)'],
  [/acesso antecipado|acceso anticipado|early access/i, 'programa de acceso anticipado (el parámetro ?ea= no lo lee nada)'],
  [/principais máquinas|principales máquinas|main CNC machines/i, 'compatibilidad con «las principales máquinas CNC»'],
  [/precisão industrial|precisión industrial|industrial precision/i, 'precisión industrial (cada exportación pide verificar medidas)'],
  [/30 dias|30 días|30 days/i, 'promo «por 30 días» (el código no vence)'],
]
// Los comentarios de código pueden nombrar el flag V2; el candado mira solo el texto que ve el usuario.
const visible = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '')

for (const [name, src] of [['LandingPage.jsx', visible(LANDING)], ['SeoMeta.jsx (ruta /)', SEO.slice(SEO.indexOf("'/': {"), SEO.indexOf("'/blog/"))], ['index.html', INDEX.replace(/<!--[\s\S]*?-->/g, '')]]) {
  test(`T1 · ${name} no trae reclamos sin respaldo`, () => {
    for (const [re, why] of BANNED) assert.doesNotMatch(src, re, `${name}: ${why}`)
  })
}

test('T1 · el CTA secundario del hero apunta a #pricing (ancla que existe) y la sala/galería quedó descrita como beta', () => {
  assert.match(LANDING, /href="#pricing"/)
  assert.match(LANDING, /id="pricing"/)
  assert.match(LANDING, /Recurso em beta/)
  assert.match(LANDING, /Versão beta: confira as medidas antes de cortar/)
})

// ── T3: candado de assets — el home solo referencia imágenes reales que existen, y los mockups retirados no vuelven ──
import { existsSync } from 'node:fs'
const PUBLIC = new URL('../../public/', import.meta.url)
const REMOVED = ['orbin_day2_cutlist_mockup.png', 'orbin_day3_collab_mockup.png', 'orbin_chat_3d_render.png', 'og-image-placeholder.png', 'nanobanana.png']
test('home: cada imagen local referenciada existe en client/public', () => {
  const refs = [...LANDING.matchAll(/src="(\/[^"]+\.(?:png|webp|jpe?g|svg))"/g)].map((m) => m[1])
  assert.ok(refs.length >= 4, 'se esperan al menos los 4 huecos de imagen')
  for (const r of refs) assert.ok(existsSync(new URL(r.slice(1), PUBLIC)), `falta client/public${r}`)
})
test('home: mockups de promesa retirados (ni archivo ni referencia)', () => {
  for (const f of REMOVED) {
    assert.ok(!existsSync(new URL(f, PUBLIC)), `${f} no debe existir en client/public`)
    for (const [n, src] of [['LandingPage.jsx', LANDING], ['SeoMeta.jsx', SEO], ['index.html', INDEX]]) assert.ok(!src.includes(f), `${n} referencia ${f}`)
  }
})
test('home: las imágenes del home tienen alt descriptivo y ninguna promete lo que no existe', () => {
  const alts = [...LANDING.matchAll(/<img [^>]*alt="([^"]*)"/g)].map((m) => m[1])
  for (const a of alts) assert.doesNotMatch(a, /tempo real|tiempo real|real-time|AI Vision/i)
})
