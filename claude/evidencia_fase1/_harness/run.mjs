import { createRequire } from 'module'
const req = createRequire(process.env.HOME + '/tools/package.json')
const chromium = req('@sparticuz/chromium').default || req('@sparticuz/chromium')
const puppeteer = req('puppeteer-core')
import fs from 'fs'
import http from 'http'
import path from 'path'
const HERE = path.dirname(new URL(import.meta.url).pathname)
const lang = process.argv[2] || 'PT', unit = process.argv[3] || 'mm', variant = process.argv[4] || 'golden', outDir = process.argv[5] || path.join(HERE,'..','out_'+lang+'_'+unit+'_'+variant)
fs.mkdirSync(outDir, { recursive: true })
const resp = JSON.parse(fs.readFileSync(path.join(HERE, variant + '.response.json'), 'utf8'))
const design = resp.design; const mod = { ...design, id: design.id || 'MOD-1', validation: resp.validation }
const browser = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell', defaultViewport: { width: 1900, height: 1100 } })
const page = await browser.newPage()
const logs = []
page.on('console', m => logs.push(m.type() + ': ' + m.text()))
page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message))
await page.evaluateOnNewDocument((lang, unit, mod) => {
  localStorage.setItem('orbin_lang', lang); localStorage.setItem('orbin_unit', unit)
  window.__MODULE__ = mod
}, lang, unit, mod)
const srv = http.createServer((q, r) => { if (q.url.startsWith('/b.js')) { r.setHeader('content-type','text/javascript; charset=utf-8'); r.end(fs.readFileSync(path.join(HERE,'harness.bundle.js'))) } else { r.setHeader('content-type','text/html; charset=utf-8'); r.end('<html><body style="margin:0;background:#111"><div id="root"></div><script src="/b.js"></script></body></html>') } }).listen(0)
const port = srv.address().port
await page.goto('http://127.0.0.1:' + port + '/?plan=' + (process.env.PLAN||'enterprise'))
await new Promise(r => setTimeout(r, 4000))
fs.writeFileSync(path.join(outDir, '_console.log'), logs.join('\n'))
await page.screenshot({ path: path.join(outDir, '_harness.png') })
console.log('capReady', await page.evaluate(() => !!window.__capReady))
console.log(logs.slice(0, 15).join('\n'))
console.log('buttons', await page.evaluate(() => [...document.querySelectorAll('button')].map(b => b.innerText.replace(/\s+/g,' ').slice(0,60)).filter(Boolean).join(' || ')))
await browser.close(); srv.close()
