// Fase 4 · Ronda 4A · T1+T2 — respaldo (solo lectura) + chequeo de salud con el motor REAL.
// Uso (desde client/):  node ../claude/evidencia_r4a/saneamiento.mjs backup|audit
//  backup → lee viable_designs (Supabase, clave de server/.env, nunca impresa) y escribe el JSON de respaldo FUERA del commit.
//  audit  → lee el respaldo + semillas del cliente + plantillas de taller y escribe claude/evidencia_r4a/salud.json
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { calculateQuote } from '../../client/src/engine/PricingEngine.js'
import { getInitialSeeds } from '../../client/src/data/seedViableDesigns.js'
import { WORKSHOP_TEMPLATES, auditWorkshopTemplate, buildWorkshopModules } from '../../client/src/data/workshopTemplates.js'
const require = createRequire(import.meta.url)
const { generateProject } = require('../../server/src/engine/closetEngine.js')
const { validateDesign } = require('../../server/src/engine/validator.js')

const BK_DIR = new URL('../../server/data/approved_projects/_r4a_backups_2026-12-29/', import.meta.url)
const BK = new URL('viable_designs_supabase.json', BK_DIR)
const mode = process.argv[2]

if (mode === 'backup') {
  const env = Object.fromEntries(readFileSync(new URL('../../server/.env', import.meta.url), 'utf8').split(/\r?\n/).map(l => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^["']|["']$/g, '')]))
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/viable_designs?select=*&order=created_at.asc', { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY } })
  if (!r.ok) { console.error('HTTP', r.status); process.exit(1) }
  const rows = await r.json()
  mkdirSync(BK_DIR, { recursive: true })
  const body = JSON.stringify({ table: 'viable_designs', exportedAt: new Date().toISOString(), count: rows.length, rows }, null, 2)
  writeFileSync(BK, body)
  const back = JSON.parse(readFileSync(BK, 'utf8'))
  const ok = back.count === rows.length && back.rows.length === rows.length && rows.every((x, i) => x.id === back.rows[i].id && JSON.stringify(x) === JSON.stringify(back.rows[i]))
  console.log(JSON.stringify({ count: rows.length, bytes: body.length, sha256: createHash('sha256').update(body).digest('hex'), roundtripOk: ok }))
  process.exit(ok ? 0 : 1)
}

// ───────── geometría (misma lógica que pieceFrame.invariants.test.js) ─────────
const EPS = 0.5
const dims = p => ({ x: [p.thickness, p.height, p.width], y: [p.width, p.thickness, p.height], z: [p.width, p.height, p.thickness] }[p.orientation] || null)
const aabb = p => { const d = dims(p); if (!d) return null; const c = [p.x, p.y, p.z]; return { min: c.map((v, i) => v - d[i] / 2), max: c.map((v, i) => v + d[i] / 2) } }
const ov = (a, b) => [0, 1, 2].map(i => Math.min(a.max[i], b.max[i]) - Math.max(a.min[i], b.min[i]))
const DECLARED = [['Lateral Central', 'Travesaño Frontal', 15.5], ['Lateral Central', 'Travesaño Trasero', 15.5], ['Lateral Izquierdo', 'Fondo', 6.5], ['Lateral Derecho', 'Fondo', 6.5], ['Regrueso Lateral Izquierdo', 'Fondo', 6.5], ['Regrueso Lateral Derecho', 'Fondo', 6.5]]
// Solapes de base_regrueso DECLARADOS como decisión de taller (KNOWN_VIOLATIONS, caso 10 de pieceFrame.invariants.test.js)
const KNOWN_BR = new Set(['BR-003|BR-006', 'BR-004|BR-005', 'BR-004|BR-006', 'BR-005|BR-007', 'BR-005|BR-014', 'BR-005|BR-015', 'BR-005|BR-016', 'BR-005|BR-017', 'BR-006|BR-009'])
const doorPlane = (cfg, d) => { const s = (cfg.doorStyle && cfg.doorStyle !== 'auto') ? cfg.doorStyle : (cfg.moduleType === 'base' ? 'overlay' : 'legacy'); return cfg.depth + ((s === 'legacy' && !['base_regrueso', 'desk', 'panel'].includes(cfg.moduleType)) ? d.thickness : 0) }

function geometry(r) {
  const cfg = r.configuration, D = cfg.depth, W = cfg.width, H = cfg.height
  const sliding = cfg.doorType === 'sliding'
  const hard = [], declared = []
  const boxes = r.pieces.flatMap(p => (Array.isArray(p.instances) && p.instances.length) ? p.instances.map((i, k) => ({ p: { ...p, ...i, id: `${p.id}#${k + 1}` }, b: aabb({ ...p, ...i }) })) : [{ p, b: aabb(p) }])
  for (const { p, b } of boxes) {
    for (const k of ['width', 'height', 'thickness']) if (!(Number.isFinite(p[k]) && p[k] > 0)) hard.push(`medida imposible: ${p.id} ${k}=${p[k]}`)
    if (!['x', 'y', 'z'].includes(p.orientation)) hard.push(`I1 sin orientation: ${p.id}`)
    if (!b) continue
    const fp = p.type === 'standard_door' ? doorPlane(cfg, p) : D
    if ((p.type === 'standard_door' || p.type === 'drawer_front') && !sliding && Math.abs(b.max[2] - fp) > EPS) hard.push(`I3 frente fuera de plano: ${p.id}`)
    if (p.type === 'fondo' && !(p.z < D / 2)) hard.push(`I4 fondo no atrás: ${p.id}`)
    // envolvente (cota general del módulo): tolerancia = espesor de puerta/tampo por delante o por encima
    const tol = 40
    if (cfg.moduleType !== 'desk' && !(sliding && /door/.test(p.type)) && (b.min[0] < -tol || b.max[0] > W + tol || b.min[1] < -tol || b.max[1] > H + tol || b.min[2] < -tol || b.max[2] > D + tol)) {
      hard.push(`fuera de envolvente: ${p.id} ${p.name} [x ${b.min[0].toFixed(0)}..${b.max[0].toFixed(0)} y ${b.min[1].toFixed(0)}..${b.max[1].toFixed(0)} z ${b.min[2].toFixed(0)}..${b.max[2].toFixed(0)}] vs ${W}×${H}×${D}`)
    }
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const A = boxes[i], B = boxes[j]; if (!A.b || !B.b) continue
    if (A.p.drawerGroupId && A.p.drawerGroupId === B.p.drawerGroupId) continue
    const e = ov(A.b, B.b); if (!e.every(x => x > EPS)) continue
    const m = Math.min(...e)
    if (cfg.backStyle === 'grooved' && (A.p.type === 'fondo' || B.p.type === 'fondo') && m <= (cfg.grooveDepth || 8) + EPS) continue
    if (cfg.moduleType === 'base_regrueso' && DECLARED.some(([a, b, mx]) => [A.p.name, B.p.name].includes(a) && [A.p.name, B.p.name].includes(b) && m <= mx)) continue
    const key = [A.p.id, B.p.id].sort().join('|')
    const names = [A.p.name, B.p.name]
    if (cfg.drawerFrontStyle === 'cava45' && names.some(n => /^Frente Gaveta/.test(n)) && names.some(n => /^Travesaño Gavetas/.test(n))) { declared.push(`G1 cava45 (decisión de taller) ${key}`); continue }
    const msg = `solape ${key} (${A.p.name} × ${B.p.name}, mín ${m.toFixed(1)} mm)`
    if (cfg.moduleType === 'base_regrueso' && KNOWN_BR.has(key)) declared.push(msg); else hard.push(msg)
  }
  return { hard, declared }
}

// ───────── lo guardado vs lo declarado ─────────
const SPEC_KEYS = ['width', 'height', 'depth', 'numShelves', 'numDrawers', 'numDoors', 'numDividers', 'thickness', 'hasDoors', 'hasCountertop']
const sig = p => `${p.name}|${p.type}|${Math.round(p.width)}x${Math.round(p.height)}x${p.thickness}|q${p.quantity || 1}`
function stored(cfg, r, snap) {
  const f = [], soft = []
  const adj = JSON.stringify(r.specAdjustments || [])
  const noDoors = cfg.hasDoors === false || cfg.doorType === 'none'
  for (const k of SPEC_KEYS) {
    if (cfg[k] === undefined || cfg[k] === null) continue
    if (noDoors && k === 'numDoors') continue   // numDoors es ruido cuando no hay puertas
    const got = r.configuration[k]
    if (got !== undefined && JSON.stringify(got) !== JSON.stringify(cfg[k]) && !adj.includes(k)) f.push(`descarte silencioso: ${k} pedido=${JSON.stringify(cfg[k])} construido=${JSON.stringify(got)} sin specAdjustment`)
  }
  if (r.declaredSpec) for (const k of SPEC_KEYS) if (cfg[k] !== undefined && r.declaredSpec[k] !== undefined && JSON.stringify(r.declaredSpec[k]) !== JSON.stringify(cfg[k])) f.push(`declaredSpec.${k}=${JSON.stringify(r.declaredSpec[k])} ≠ guardado ${JSON.stringify(cfg[k])}`)
  const sp = snap?.design?.pieces
  if (Array.isArray(sp)) {
    // estructura: nombre|tipo|cantidad (¿falta o sobra una pieza?) · dimensión: misma pieza con otra medida
    const key = p => `${p.name}|${p.type}|q${p.quantity || 1}`
    const grp = arr => arr.reduce((m, p) => ((m[key(p)] ||= []).push(p), m), {})
    const A = grp(sp), B = grp(r.pieces), struct = [], big = [], small = []
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const a = A[k] || [], b = B[k] || []
      if (a.length !== b.length) { struct.push(`${k}: guardado ${a.length} / motor actual ${b.length}`); continue }
      a.forEach((pa, i) => { const pb = b[i]; const d = Math.max(Math.abs(pa.width - pb.width), Math.abs(pa.height - pb.height), Math.abs(pa.thickness - pb.thickness)); if (d > 2) big.push(`${pa.name}: ${Math.round(pa.width)}×${Math.round(pa.height)} → ${Math.round(pb.width)}×${Math.round(pb.height)}`); else if (d > 0) small.push(pa.name) })
    }
    if (struct.length) f.push(`snapshot≠motor actual — piezas que faltan/sobran (${struct.length}): ${struct.slice(0, 4).join(' · ')}`)
    if (big.length) f.push(`snapshot≠motor actual — medidas que cambian >2 mm (${big.length}): ${big.slice(0, 4).join(' · ')}`)
    if (small.length) soft.push(`${small.length} pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte)`)
  } else soft.push('sin snapshot guardado: solo se verifica pedido vs construido')
  if (snap?.design?.declaredSpec) for (const k of SPEC_KEYS) if (cfg[k] !== undefined && snap.design.declaredSpec[k] !== undefined && JSON.stringify(snap.design.declaredSpec[k]) !== JSON.stringify(cfg[k])) f.push(`snapshot.declaredSpec.${k} ≠ parametric_json`)
  return { f, soft }
}

function checkParametric({ id, name, origin, set, cfg, snap }) {
  const out = { id, name, set, origin, c: {}, fails: [], notes: [] }
  let r
  try { r = generateProject(cfg) } catch (e) { out.c[1] = false; out.fails.push(`C1 motor lanzó: ${e.message}`); return out }
  if (!r || !r.success) { out.c[1] = false; out.fails.push(`C1 motor no generó: ${r?.error || ''}`); return out }
  const v = validateDesign(r)
  const crit = (r.specAdjustments || []).filter(a => a && a.severity === 'critical')
  const e1 = [...(v.errors || []).map(String), ...crit.map(a => `ajuste crítico: ${a.message || a.code}`)]
  out.c[1] = e1.length === 0 && v.status === 'VALIDADO'
  if (!out.c[1]) out.fails.push(`C1 validador ${v.status}: ${e1.slice(0, 3).join(' · ')}`)
  const g = geometry(r); out.c[2] = g.hard.length === 0
  if (!out.c[2]) out.fails.push(`C2 ${g.hard.length} violación(es): ${g.hard.slice(0, 3).join(' · ')}`)
  if (g.declared.length) out.notes.push(`${g.declared.length} solape(s) DECLARADOS como decisión de taller (KNOWN_VIOLATIONS): ${g.declared[0]}…`)
  let q
  try { q = calculateQuote([{ ...r, id: 'M1' }]) } catch (e) { q = { complete: false, warnings: [{ code: 'THROW', message: e.message }] } }
  out.c[3] = q.complete === true && (q.warnings || []).length === 0 && q.materialSource !== 'envelope'
  if (!out.c[3]) out.fails.push(`C3 cotización incompleta: ${(q.warnings || []).map(w => w.code + (w.materialId ? ':' + w.materialId : '')).join(',') || 'materialSource=' + JSON.stringify(q.materialSource)}`)
  out.price = q.finalPrice
  const s = stored(cfg, r, snap); out.c[4] = s.f.length === 0
  if (!out.c[4]) out.fails.push(`C4 ${s.f.slice(0, 3).join(' · ')}`)
  out.notes.push(...s.soft)
  return out
}

const results = []
if (mode === 'audit') {
  const bk = JSON.parse(readFileSync(BK, 'utf8'))
  for (const row of bk.rows) results.push(checkParametric({ id: row.id, name: row.design_name, origin: `Supabase viable_designs · ${row.created_at.slice(0, 10)} · ${row.engine_version}`, set: 'demo', cfg: row.parametric_json || {}, snap: row.snapshot_json }))
  for (const s of getInitialSeeds()) results.push(checkParametric({ id: s.id, name: s.nombre, origin: 'semilla en código (seedViableDesigns.js)', set: 'demo', cfg: s.parametric_json || {}, snap: null }))
  const shop = {}
  for (const t of WORKSHOP_TEMPLATES) {
    const o = { id: t.id, name: t.name, set: 'demo', origin: `plantilla de taller en código (workshopTemplates.js) · viewerReady=${!!t.viewerReady} · engineReady=${!!t.engineReady}`, c: {}, fails: [], notes: [] }
    let mods = null
    try { mods = buildWorkshopModules(t.id) } catch (e) { o.fails.push('C1 buildWorkshopModules lanzó: ' + e.message) }
    o.c[1] = !!mods; if (!mods && !o.fails.length) o.fails.push(`C1 no carga: ${t.viewerReady ? 'sin layout' : 'viewerReady=false (no se arma en el visor)'}${t.engineReadyReason ? ' — ' + t.engineReadyReason : ''}`)
    const au = auditWorkshopTemplate(t, {}); const errs = au.findings.filter(f => f.level === 'error')
    o.c[2] = errs.length === 0; if (errs.length) o.fails.push(`C2 auditoría de taller: ${errs.slice(0, 3).map(f => f.code + ' ' + f.text).join(' · ')}`)
    if (mods) { const q = calculateQuote(mods); o.c[3] = q.complete === true && (q.warnings || []).length === 0; if (!o.c[3]) o.fails.push(`C3 cotización incompleta: ${(q.warnings || []).map(w => w.code).join(',')}`) } else { o.c[3] = false; o.fails.push('C3 no cotizable (no se arma el módulo)') }
    o.c[4] = !!(mods) && errs.every(f => f.code !== 'MISSING_DIMENSIONS'); if (!o.c[4]) o.fails.push('C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece')
    results.push(o)
  }
  const sano = r => Object.values(r.c).every(Boolean)
  results.forEach(r => { r.verdict = sano(r) ? 'SANO' : 'NO SANO' })
  writeFileSync(new URL('./salud.json', import.meta.url), JSON.stringify({ generatedAt: new Date().toISOString(), total: results.length, sano: results.filter(r => r.verdict === 'SANO').length, results }, null, 2))
  for (const r of results) console.log(`${r.verdict === 'SANO' ? 'OK ' : 'XX '} [${r.origin.split(' ·')[0].slice(0, 18)}] ${r.name}${r.price != null ? ' · $' + r.price.toFixed(2) : ''}`, r.fails.map(f => '\n      ' + f).join(''), r.notes.map(n => '\n      nota: ' + n).join(''))
  console.log(`\nTotal ${results.length} · SANO ${results.filter(r => r.verdict === 'SANO').length} · NO SANO ${results.filter(r => r.verdict !== 'SANO').length}`)
}

// ───────── T3 · borrado real de las filas NO SANAS de Supabase (solo ids presentes en el respaldo verificado) ─────────
if (mode === 'delete') {
  const bk = JSON.parse(readFileSync(BK, 'utf8')); const inBk = new Set(bk.rows.map(r => r.id))
  const salud = JSON.parse(readFileSync(new URL('./salud.json', import.meta.url), 'utf8'))
  const ids = salud.results.filter(r => r.verdict === 'NO SANO' && inBk.has(r.id)).map(r => r.id)
  console.log('a eliminar:', ids.length, process.argv.includes('--yes') ? '(--yes)' : '(simulacro; usá --yes)')
  if (!process.argv.includes('--yes')) process.exit(0)
  const env = Object.fromEntries(readFileSync(new URL('../../server/.env', import.meta.url), 'utf8').split(/\r?\n/).map(l => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^["']|["']$/g, '')]))
  const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, Prefer: 'return=representation' }
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/viable_designs?id=in.(${ids.join(',')})`, { method: 'DELETE', headers: h })
  const del = await r.json(); console.log('HTTP', r.status, 'borradas', Array.isArray(del) ? del.length : del)
  const left = await (await fetch(`${env.SUPABASE_URL}/rest/v1/viable_designs?select=id`, { headers: h })).json()
  console.log('quedan en la tabla:', left.length)
}
