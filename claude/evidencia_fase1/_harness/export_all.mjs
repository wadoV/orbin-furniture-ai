import { createRequire } from 'module'
const req = createRequire(process.env.HOME + '/tools/package.json')
const chromium = req('@sparticuz/chromium').default || req('@sparticuz/chromium')
const puppeteer = req('puppeteer-core')
import fs from 'fs'
import http from 'http'
import path from 'path'
const HERE = path.dirname(new URL(import.meta.url).pathname)
const [lang='PT', unit='mm', variant='golden', outDir, only] = process.argv.slice(2)
fs.mkdirSync(outDir, { recursive: true })
const resp = JSON.parse(fs.readFileSync(path.join(HERE, variant + '.response.json'), 'utf8'))
const design = resp.design; const mod = { ...design, id: design.id || 'MOD-1', validation: resp.validation }
const browser = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: 1900, height: 1100 } })
const page = await browser.newPage()
const logs = []
page.on('console', m => logs.push(m.type() + ': ' + m.text()))
page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message))
await page.evaluateOnNewDocument((lang, unit, mod) => { localStorage.setItem('orbin_lang', lang); localStorage.setItem('orbin_unit', unit); window.__MODULE__ = mod }, lang, unit, mod)
const srv = http.createServer((q, r) => { if (q.url.startsWith('/b.js')) { r.setHeader('content-type','text/javascript; charset=utf-8'); r.end(fs.readFileSync(path.join(HERE,'harness.bundle.js'))) } else { r.setHeader('content-type','text/html; charset=utf-8'); r.end('<html><body style="margin:0;background:#111"><div id="root"></div><script src="/b.js"></script></body></html>') } }).listen(0)
await page.goto('http://127.0.0.1:' + srv.address().port + '/?plan=enterprise')
await new Promise(r => setTimeout(r, 4000))
const save = (name, b64) => fs.writeFileSync(path.join(outDir, name), Buffer.from(b64, 'base64'))
const clickText = async (txt, nth = 0) => page.evaluate((txt, nth) => { const bs = [...document.querySelectorAll('button')].filter(b => b.innerText.includes(txt)); if (!bs[nth]) return false; bs[nth].click(); return true }, txt, nth)
let seen = 0
const grab = async (label, ext) => {
  for (let i = 0; i < 90; i++) { // espera hasta 45s
    const n = await page.evaluate(() => window.__downloads.length)
    if (n > seen) break
    await new Promise(r => setTimeout(r, 500))
  }
  const dl = await page.evaluate((s) => window.__downloads.slice(s).map(d => ({ name: d.name, size: d.size, b64: d.b64 })), seen)
  seen += dl.length
  dl.forEach((d, i) => { const fn = `${label}${dl.length > 1 ? '_' + (i + 1) : ''}${ext || path.extname(d.name)}`; save(fn, d.b64); console.log('SAVED', fn, d.size, 'bytes (app name:', d.name + ')') })
  if (!dl.length) console.log('NO DOWNLOAD for', label)
}
const L = lang.toLowerCase()
const pfx = `${variant}_${lang}_${unit}`
// vistas capturadas (lo que recibe el plano de montaje)
for (const k of ['front', 'top', 'iso']) {
  const r = await page.evaluate((k) => { const c = window.__cap(k); return c ? { url: c.url, fx: c.fx, fy: c.fy, keys: Object.keys(c) } : null }, k)
  console.log('capture', k, r ? ('ok ' + (r.url || '').length + ' chars ' + r.keys) : 'NULL')
  if (r && r.url && r.url.startsWith('data:')) save(`captura_vista_${k}.png`, r.url.split(',')[1])
}
const steps = [
  ['plano_ejecutivo_2D', 'Plano Executivo 2D', '.pdf'], ['plano_ejecutivo_2D', 'Plano Ejecutivo 2D', '.pdf'], ['plano_ejecutivo_2D', 'Executive Plan', '.pdf'],
]
const doStep = async (label, texts, ext, nth = 0) => {
  let ok = false
  for (const t of texts) { if (await clickText(t, nth)) { ok = true; break } }
  console.log('click', label, ok)
  if (ok) await grab(`${pfx}__${label}`, ext)
}
if (!only || only.includes('plano')) {
  await doStep('plano_ejecutivo_2D', ['Plano Executivo 2D', 'Plano Ejecutivo 2D', '2D Executive Plan'], '.pdf')
  await doStep('plano_montaje', ['Plano de Montagem', 'Plano de Montaje', 'Assembly Plan'], '.pdf')
}
if (!only || only.includes('csv')) await doStep('lista_corte_CSV_panel', ['Lista de Cortes (CSV)', 'Lista de Cortes (CSV)', 'Cut List (CSV)'], '.csv')
if (!only || only.includes('etq')) await doStep('etiquetas_termicas', ['Etiquetas de Corte', 'Thermal Cut Labels'], '.pdf')
if (!only || only.includes('cad')) {
  await doStep('dxf', ['Exportar DXF', 'Exportar DXF (AutoCAD)', 'Export DXF'], '.dxf')
  await doStep('sketchup_dae', ['SketchUp'], '.dae')
  await doStep('cnc_gcode', ['Cortes CNC', 'G-code'], '.cnc')
}
if (!only || only.includes('table')) {
  // CutListTable (pantalla): CSV y PDF
  await doStep('tabla_pantalla_CSV', [' Exportar CSV', 'Exportar CSV', 'Export CSV'], '.csv')
  await doStep('tabla_pantalla_PDF', [' Exportar PDF', 'Exportar PDF', 'Export PDF'], '.pdf')
}
// pantalla: texto de la tabla y del nesting
await clickText('Otimizar Nesting') || await clickText('Optimizar Nesting') || await clickText('Nesting')
await new Promise(r => setTimeout(r, 800))
const screen = await page.evaluate(() => ({
  cutlist: document.querySelector('#cutlist-wrap')?.innerText,
  rows: [...document.querySelectorAll('#cutlist-wrap tbody tr')].map(tr => [...tr.querySelectorAll('td')].map(td => td.innerText.replace(/\s+/g, ' ').trim())),
  export: document.querySelector('#export-wrap')?.innerText,
}))
fs.writeFileSync(path.join(outDir, `${pfx}__pantalla_tabla.json`), JSON.stringify(screen, null, 1))
if (!only || only.includes('extra')) {
  for (const f of ['csv', 'obj', 'gltf']) {
    const r = await page.evaluate(async (f, m) => { try { const x = await window.__exportDesign(f, [m]); return x } catch (e) { return { error: e.message } } }, f, mod)
    if (r.error) { console.log('extra', f, 'ERROR', r.error); continue }
    const fn = `${pfx}__adapter_${f}${f === 'csv' ? '.csv' : f === 'obj' ? '.obj' : '.gltf'}`
    fs.writeFileSync(path.join(outDir, fn), (f === 'csv' ? '\uFEFF' : '') + r.text.replace(/^\uFEFF/, '')); console.log('SAVED', fn, r.text.length)
  }
}
await page.screenshot({ path: path.join(outDir, `${pfx}__pantalla.png`) })
fs.writeFileSync(path.join(outDir, `${pfx}__console.log`), logs.join('\n'))
await browser.close(); srv.close()
