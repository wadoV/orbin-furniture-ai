// Uso: node capture.mjs <scene> <outDir> [lang] [w] [h]   (scene: design | exports | gallery)
import { createRequire } from 'module'
import fs from 'fs'
import http from 'http'
import path from 'path'
const req = createRequire(process.env.HOME + '/tools/package.json')
const chromium = req('@sparticuz/chromium').default || req('@sparticuz/chromium')
const puppeteer = req('puppeteer-core')
const HERE = path.dirname(new URL(import.meta.url).pathname)
const [scene = 'design', outDir = path.join(HERE, '..', 'raw'), lang = 'PT', W = '1600', H = '1200'] = process.argv.slice(2)
fs.mkdirSync(outDir, { recursive: true })
const resp = JSON.parse(fs.readFileSync(path.join(HERE, 'golden.response.json'), 'utf8'))
const design = resp.design; const mod = { ...design, id: design.id || 'MOD-1', validation: resp.validation }
const browser = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: +W, height: +H } })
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
await page.goto(`http://127.0.0.1:${srv.address().port}/?scene=${scene}&plan=enterprise`)
await new Promise(r => setTimeout(r, 6000))
await page.screenshot({ path: path.join(outDir, `${scene}_${lang}_full.png`) })
fs.writeFileSync(path.join(outDir, `${scene}_${lang}_console.log`), logs.join('\n'))
console.log('capReady', await page.evaluate(() => !!window.__capReady), '| console lines', logs.length)
console.log(logs.filter(l => /error/i.test(l)).slice(0, 8).join('\n'))
await browser.close(); srv.close()
