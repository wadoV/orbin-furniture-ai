// Uso: node capture_exports.mjs <outDir> [lang]  — ExportPanel + CutListTable reales; baja plano, etiquetas y BOM del dorado.
import { createRequire } from 'module'
import fs from 'fs'
import http from 'http'
import path from 'path'
const req = createRequire(process.env.HOME + '/tools/package.json')
const chromium = req('@sparticuz/chromium').default || req('@sparticuz/chromium')
const puppeteer = req('puppeteer-core')
const HERE = path.dirname(new URL(import.meta.url).pathname)
const [outDir = path.join(HERE, '..', 'raw'), lang = 'PT'] = process.argv.slice(2)
fs.mkdirSync(outDir, { recursive: true })
const resp = JSON.parse(fs.readFileSync(path.join(HERE, 'golden.response.json'), 'utf8'))
const design = resp.design; const mod = { ...design, id: design.id || 'MOD-1', validation: resp.validation }
const browser = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: 1900, height: 1100 } })
const page = await browser.newPage()
const logs = []
page.on('console', m => logs.push(m.type() + ': ' + m.text()))
page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message))
await page.evaluateOnNewDocument((lang, mod) => { localStorage.setItem('orbin_lang', lang); localStorage.setItem('orbin_unit', 'mm'); window.__MODULE__ = mod }, lang, mod)
const srv = http.createServer((q, r) => {
  if (q.url.startsWith('/app.css')) { r.setHeader('content-type', 'text/css; charset=utf-8'); r.end(fs.readFileSync(path.join(HERE, 'app.css'))) }
  else if (q.url.startsWith('/b.js')) { r.setHeader('content-type', 'text/javascript; charset=utf-8'); r.end(fs.readFileSync(path.join(HERE, 'home.bundle.js'))) }
  else { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<html><head><link rel="stylesheet" href="/app.css"></head><body style="margin:0;background:#0D0D0D"><div id="root"></div><script src="/b.js"></script></body></html>') }
}).listen(0)
await page.goto(`http://127.0.0.1:${srv.address().port}/?scene=exports&plan=enterprise`)
await new Promise(r => setTimeout(r, 6000))
const buttons = await page.evaluate(() => [...document.querySelectorAll('#export-wrap button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean))
fs.writeFileSync(path.join(outDir, `exports_${lang}_buttons.json`), JSON.stringify(buttons, null, 1))
console.log('buttons:', buttons.join(' || '))
await page.screenshot({ path: path.join(outDir, `exports_${lang}_full.png`) })
// tabla de corte real (25 piezas)
const rows = await page.evaluate(() => document.querySelectorAll('#cutlist-wrap tbody tr').length)
console.log('cutlist rows:', rows)
const el = await page.$('#cutlist-wrap'); const box = await el.boundingBox(); console.log('cutlist box', JSON.stringify(box))
await el.screenshot({ path: path.join(outDir, `cutlist_${lang}.png`) })
// descargas
let seen = 0
const clickText = async (txts) => page.evaluate((txts) => { for (const txt of txts) { const b = [...document.querySelectorAll('#export-wrap button')].find(b => b.innerText.toLowerCase().includes(txt.toLowerCase())); if (b) { b.click(); return txt } } return null }, txts)
const grab = async (label) => {
  for (let i = 0; i < 90; i++) { const n = await page.evaluate(() => window.__downloads.length); if (n > seen) break; await new Promise(r => setTimeout(r, 500)) }
  await new Promise(r => setTimeout(r, 800))
  const dl = await page.evaluate((s) => window.__downloads.slice(s).map(d => ({ name: d.name, size: d.size, b64: d.b64 })), seen)
  seen += dl.length
  dl.forEach((d, i) => { const fn = `${label}${dl.length > 1 ? '_' + (i + 1) : ''}${path.extname(d.name)}`; fs.writeFileSync(path.join(outDir, fn), Buffer.from(d.b64, 'base64')); console.log('SAVED', fn, d.size, '(app:', d.name + ')') })
  if (!dl.length) console.log('NO DOWNLOAD for', label)
}
const steps = [
  ['plano_montaje', ['Plano de Montagem', 'Plano de Montaje', 'Assembly Plan']],
  ['etiquetas', ['Etiquetas de Corte', 'Thermal Cut Labels']],
  ['bom', ['Imprimir PDF', 'Print PDF']],
]
for (const [label, txts] of steps) { const hit = await clickText(txts); console.log('click', label, hit); if (hit) await grab(`${label}_${lang}`) }
fs.writeFileSync(path.join(outDir, `exports_${lang}_console.log`), logs.join('\n'))
await browser.close(); srv.close()
