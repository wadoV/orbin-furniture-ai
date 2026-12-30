const { chromium } = require('/opt/npm-tools/node_modules/playwright')
const sizes = [[1124,631],[1366,768],[1280,720],[1093,631],[900,700]]
;(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] })
  for (const [w,h] of sizes) {
    const p = await b.newPage({ viewport: { width: w, height: h } })
    await p.goto('http://localhost:4173/app', { waitUntil: 'networkidle' }).catch(()=>{})
    await p.waitForSelector('[data-testid="empty-state-content"]', { timeout: 15000 }).catch(()=>{})
    await p.waitForTimeout(800)
    const r = await p.evaluate(() => {
      const q = s => document.querySelector(s), c = e => e && (r => ({ l: r.left, r: r.right, cx: (r.left + r.right) / 2, w: r.width }))(e.getBoundingClientRect())
      const root = q('.orbin-viewer-root')
      return { card: c(q('[data-testid="viewer-card"]')), root: c(root), content: c(q('[data-testid="empty-state-content"]')), aside: c(q('aside')), emptyBox: c(q('[data-testid="empty-state"]')) }
    })
    if (!r.content) { console.log(w+'x'+h, 'SIN estado vacío', JSON.stringify(r)); await p.screenshot({path:`/tmp/t8/m_${w}.png`}); await p.close(); continue }
    const d = r.content.cx - r.root.cx
    console.log(`${w}x${h}  visor x=${r.root.l.toFixed(0)}–${r.root.r.toFixed(0)} (cx ${r.root.cx.toFixed(1)})  bloque cx ${r.content.cx.toFixed(1)}  Δ=${d.toFixed(1)} px  | centro ventana ${w/2}  | aside ${r.aside ? r.aside.l.toFixed(0)+'–'+r.aside.r.toFixed(0) : '-'}`)
    await p.screenshot({ path: `/tmp/t8/m_${w}.png` })
    await p.close()
  }
  await b.close()
})()
