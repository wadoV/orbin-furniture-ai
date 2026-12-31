'use strict'
// Tipologías retail nuevas para la Galería (2026-12-31, rama tipologias-retail).
// Ocho fixtures «QA CÉU … 31/12/2026». Este archivo es el CANDADO: parámetros explícitos, medidas reales = declaradas,
// avisos exactamente los declarados, y los dos límites del motor que condicionan los modelos (tope de 4 puertas de
// batente y puerta basculante = «elevable»). Nada de esto toca Supabase.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { generateProject, ENGINE_DEFAULTS } = require('./closetEngine')
const { validateDesign } = require('./validator')
const { completeSpec } = require('./specCompletion')
const { STRUCTURAL_LIMITS } = require('./constants')
const { leafMassKg, LIFT_DOOR } = require('./liftDoorRules')

const DIR = path.join(__dirname, 'golden_cases')
const SLUGS = {
  basculante: 'qa-ceu-aereo-basculante-geladeira-800-2026-12-31',
  paneleiro: 'qa-ceu-paneleiro-torre-700-2026-12-31',
  casal1800: 'qa-ceu-guarda-roupa-casal-1800-batente-2026-12-31',
  casal2200: 'qa-ceu-guarda-roupa-casal-2200-2026-12-31',
  multiuso: 'qa-ceu-armario-multiuso-600-2026-12-31',
  gabinete: 'qa-ceu-gabinete-banheiro-suspenso-800-2026-12-31',
  rack: 'qa-ceu-rack-tv-1800-gavetas-2026-12-31',
  escrivaninha: 'qa-ceu-escrivaninha-1200-gaveteiro-2026-12-31',
}
const FX = Object.fromEntries(Object.entries(SLUGS).map(([k, s]) => [k, JSON.parse(fs.readFileSync(path.join(DIR, s + '.json'), 'utf8'))]))
const gen = (k) => generateProject(FX[k].input)
const noEff = (ws) => (ws || []).filter(w => !/^Eficiencia baja/.test(w))
const key = (p) => `${p.name}|${p.width}|${p.height}|${p.thickness}|${p.quantity}`

// extensión (x,y,z) de una pieza según su orientación (misma convención que tallerT4ProfundidadReal.test.js)
const ext = (p) => p.orientation === 'x' ? [p.thickness, p.height, p.width] : p.orientation === 'y' ? [p.width, p.thickness, p.height] : [p.width, p.height, p.thickness]
function bbox(r) {
  const m = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
  for (const p of r.pieces) {
    if (typeof p.x !== 'number' || ['drawer_box', 'drawer_bottom'].includes(p.type)) continue
    if (p.type === 'bancada' && p.name !== 'Tampo Escritorio') continue
    const [dx, dy, dz] = ext(p)
    m[0] = Math.min(m[0], p.x - dx / 2); m[1] = Math.max(m[1], p.x + dx / 2)
    m[2] = Math.min(m[2], p.y - dy / 2); m[3] = Math.max(m[3], p.y + dy / 2)
    m[4] = Math.min(m[4], p.z - dz / 2); m[5] = Math.max(m[5], p.z + dz / 2)
  }
  return { w: m[1] - m[0], h: m[3] - m[2], d: m[5] - m[4], x0: m[0], y0: m[2] }
}

// Avisos DECLARADOS por modelo (todo lo demás es una violación no declarada).
const DECLARED_ADJ = {
  basculante: [], paneleiro: [], casal1800: [], multiuso: [], gabinete: [],
  casal2200: ['BACK_PANEL_SPLIT|warning', 'DOOR_HINGE_UNSUPPORTED|warning'],
  rack: ['SEPARATOR_OMITTED|warning'],
  escrivaninha: ['DRAWER_PRIVACY_PANEL|info'],
}
const DECLARED_WARN = {
  casal2200: [/^Panel de fondo \(2164x2264mm\) no cabe en una sola placa/],
  rack: [/^Cajones acumulados ocupa 100% de la altura interna \(cómoda de cajones/],
}

describe('tipologías retail — los ocho modelos existen y siguen la convención', () => {
  it('ocho fixtures, nombre «QA CÉU … 31/12/2026», sin marcas ajenas', () => {
    assert.equal(Object.keys(FX).length, 8)
    for (const [k, fx] of Object.entries(FX)) {
      assert.match(fx.galleryName, /^QA CÉU .+ 31\/12\/2026$/u, k)
      assert.doesNotMatch(fx.galleryName, /sodimac|casas ?bahia|madeira ?madeira|mobly|leroy|merlin|ikea|tok ?& ?stok/i, k)
      assert.match(fx.verifiedBy, /PENDIENTE de revisión de Eduardo/, `${k}: nada queda aprobado`)
    }
  })
  it('diseños distintos a los ya existentes (tipo + ancho × alto × fondo no se repiten en Galería ni en fixtures previos)', () => {
    const sig = (i) => `${i.moduleType}|${i.width}|${i.height}|${i.depth}`
    const mine = Object.values(FX).map(f => sig(f.input))
    assert.equal(new Set(mine).size, 8)
    const prev = new Set()
    for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.json') && !Object.values(SLUGS).includes(f.replace(/\.json$/, '')))) {
      prev.add(sig(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).input))
    }
    // Lista COMPROMETIDA de firmas de la Galería (sale del respaldo de Supabase, que es local y está en .gitignore).
    // Así la comparación corre igual en un clon limpio.
    const lista = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden_cases_galeria_firmas.json'), 'utf8'))
    assert.ok(lista.firmas.length >= 20, 'la lista comprometida de la Galería debe estar completa (un test que no puede correr debe FALLAR)')
    for (const s of lista.firmas) prev.add(s)
    // Verificación EXTRA con el respaldo vivo, solo si está en esta máquina (no es requisito del repo).
    const gal = path.join(__dirname, '..', '..', 'data', 'approved_projects', '_r4a_backups_2026-12-29', 'viable_designs_supabase.json')
    if (fs.existsSync(gal)) {
      const snap = JSON.parse(fs.readFileSync(gal, 'utf8'))
      const rows = Array.isArray(snap) ? snap : Object.values(snap).find(Array.isArray) || Object.values(snap)
      for (const r of rows) { const p = r.parametric_json || {}; if (p.moduleType) prev.add(sig(p)) }
    } else {
      console.warn('AVISO: respaldo local de la Galería ausente (esperado en clon limpio); se usó la lista comprometida golden_cases_galeria_firmas.json')
    }
    for (const s of mine) assert.ok(!prev.has(s), `${s} ya existe`)
  })
})

describe('tipologías retail — parámetros completos y explícitos; guardado = declarado', () => {
  for (const [k, fx] of Object.entries(FX)) {
    it(`${k}: todas las llaves del motor están en el input guardado`, () => {
      const missing = Object.keys(ENGINE_DEFAULTS).filter(d => !(d in fx.input))
      assert.deepEqual(missing, [], `llaves libradas a default silencioso: ${missing.join(', ')}`)
    })
    it(`${k}: completar la especificación no agrega nada (el motor no decide nada por su cuenta)`, () => {
      assert.deepEqual(Object.keys(completeSpec(fx.input)).sort(), Object.keys(fx.input).sort().filter(x => x in completeSpec(fx.input)).sort())
      const added = Object.keys(completeSpec(fx.input)).filter(x => !(x in fx.input))
      assert.deepEqual(added, [])
    })
    it(`${k}: guardar y reabrir (JSON → motor) da el mismo despiece, los mismos avisos y la misma validación`, () => {
      const a = gen(k), b = generateProject(JSON.parse(JSON.stringify(fx.input)))
      assert.deepEqual(b.pieces.map(key).sort(), a.pieces.map(key).sort())
      assert.deepEqual((b.specAdjustments || []).map(x => x.code + '|' + x.severity).sort(), (a.specAdjustments || []).map(x => x.code + '|' + x.severity).sort())
      assert.equal(validateDesign(b).status, validateDesign(a).status)
    })
    it(`${k}: la configuración que devuelve el motor coincide con la declarada (sin reescrituras silenciosas)`, () => {
      const cfg = gen(k).configuration
      for (const f of ['moduleType', 'width', 'height', 'depth', 'numDrawers', 'numShelves', 'numDividers', 'numDoors', 'hasDoors', 'doorType', 'mountHeight']) {
        if (fx.input[f] === null || fx.input[f] === undefined) continue
        assert.equal(cfg[f], fx.input[f], `${k}.${f}: declarado ${fx.input[f]} ≠ motor ${cfg[f]}`)
      }
    })
  }
})

describe('tipologías retail — medidas reales = declaradas (ancho, alto, profundidad)', () => {
  for (const [k, fx] of Object.entries(FX)) {
    it(`${k}: ${fx.input.width} × ${fx.input.height} × ${fx.input.depth}`, () => {
      const r = gen(k), b = bbox(r)
      assert.equal(r.success, true)
      assert.ok(Math.abs(b.w - fx.input.width) <= 0.5, `ancho declarado ${fx.input.width}, real ${b.w}`)
      assert.ok(Math.abs(b.h - fx.input.height) <= 0.5, `alto declarado ${fx.input.height}, real ${b.h}`)
      assert.ok(Math.abs(b.d - fx.input.depth) <= 0.5, `profundidad declarada ${fx.input.depth}, real ${b.d}`)
      assert.ok(Math.abs(b.x0) <= 0.5 && Math.abs(b.y0) <= 0.5, 'el mueble arranca en 0,0 (el aéreo/suspendido se cuelga con mountHeight, no con piezas)')
    })
  }
})

describe('tipologías retail — sin violaciones no declaradas', () => {
  for (const k of Object.keys(FX)) {
    it(`${k}: VALIDADO, 0 errores; avisos = los declarados, ni más ni menos`, () => {
      const r = gen(k), v = validateDesign(r)
      assert.equal(v.status, 'VALIDADO')
      assert.deepEqual(v.errors || [], [])
      const got = noEff(v.warnings)
      const want = DECLARED_WARN[k] || []
      assert.equal(got.length, want.length, `avisos del validador: ${JSON.stringify(got)}`)
      want.forEach((re) => assert.ok(got.some(w => re.test(w)), `falta el aviso declarado ${re}`))
      assert.deepEqual((r.specAdjustments || []).map(a => a.code + '|' + a.severity).sort(), DECLARED_ADJ[k].slice().sort())
    })
    it(`${k}: ninguna repisa/estante supera MAX_SHELF_SPAN (${STRUCTURAL_LIMITS.MAX_SHELF_SPAN}) y la cotización cabe en placa 2750×1840 salvo el fondo declarado`, () => {
      const r = gen(k)
      for (const p of r.pieces.filter(q => /^Estante/.test(q.name))) assert.ok(p.width <= STRUCTURAL_LIMITS.MAX_SHELF_SPAN, `${p.name} ${p.width}`)
      const big = r.pieces.filter(p => Math.min(p.width, p.height) > 1840 || Math.max(p.width, p.height) > 2750).map(p => p.name)
      assert.deepEqual(big, k === 'casal2200' ? ['Fondo'] : [], 'sólo el fondo del Casal 2200 es más grande que la placa, y está declarado (BACK_PANEL_SPLIT)')
    })
  }
})

describe('tipologías retail — modelo por modelo', () => {
  it('1 · Aéreo Basculante Geladeira 800: la puerta basculante del motor es la «elevable» (pistón a gas); 1 hoja, 800×350×340, colgado ≥ 1400', () => {
    const r = gen('basculante'), i = FX.basculante.input
    assert.equal(i.doorType, 'lift')
    const leaves = r.pieces.filter(p => p.type === 'standard_door')
    assert.deepEqual(leaves.map(p => p.name), ['Puerta elevable 1'])
    assert.equal(r.pieces.some(p => /^Puerta \d/.test(p.name)), false, 'ninguna puerta de batente sobrante')
    assert.ok(leaves[0].width <= LIFT_DOOR.MAX_LEAF_WIDTH && leaves[0].height >= LIFT_DOOR.MIN_LEAF_HEIGHT)
    assert.ok(leafMassKg(leaves[0].width, leaves[0].height, leaves[0].thickness) < LIFT_DOOR.MAX_LEAF_MASS_KG)
    assert.ok(i.mountHeight >= LIFT_DOOR.MIN_MOUNT_HEIGHT)
    assert.equal(r.configuration.mountHeight, i.mountHeight)
    assert.equal(r.pieces.some(p => /^Zócalo/.test(p.name)), false, 'aéreo: sin zócalo ni patas')
    const bom = Object.fromEntries((r.hardware || []).map(b => [b.type, b.quantity]))
    assert.equal(bom['Pistón a Gas'], 2); assert.equal(bom['Herraje Elevable'], 1)
    assert.equal(bom['Dobradica'], undefined, 'sin bisagras de batente')
    assert.equal(r.pieces.find(p => p.name === 'Fondo').thickness, 15)
  })
  it('2 · Paneleiro Torre 700: 2 puertas, 5 repisas, luz 662 < 900 sin divisor', () => {
    const r = gen('paneleiro')
    assert.equal(r.pieces.filter(p => /^Estante/.test(p.name)).length, 5)
    assert.equal(r.pieces.filter(p => p.type === 'standard_door').length, 2)
    assert.equal(r.pieces.some(p => /Lateral Central|Divisor/.test(p.name)), false)
    for (const p of r.pieces.filter(q => /^Estante/.test(q.name))) { assert.equal(p.width, 662); assert.equal(p.height, 506) }   // vano − 20 de holgura de puerta
  })
  // Apoyo de bisagra, calculado AQUÍ de forma independiente al motor: la hoja apoya si uno de sus bordes cae
  // sobre un lateral exterior o sobre un divisor de altura completa (tolerancia = espesor).
  const unsupportedLeaves = (r, W, T) => {
    const supports = [0, W, ...r.pieces.filter(p => /^Lateral Central/.test(p.name)).map(p => p.x)]
    const doors = r.pieces.filter(p => /^Puerta \d/.test(p.name)).sort((a, b) => a.x - b.x)
    const n = doors.length
    const bad = []
    for (let i = 0; i < n; i++) {
      const l = i * (W / n), rr = (i + 1) * (W / n)
      if (!supports.some(x => Math.abs(x - l) <= T) && !supports.some(x => Math.abs(x - rr) <= T)) bad.push(i + 1)
    }
    return bad
  }
  for (const [k, W, nDoors, nDrw, nDiv, bad] of [['casal1800', 1800, 6, 3, 2, []], ['casal2200', 2200, 6, 4, 3, [2, 5]]]) {
    it(`3/4 · ${k}: ${nDrw} gavetas (una por vano), ${nDiv} divisores, ${nDoors} puertas = lo guardado (tope 6); hojas sin apoyo = ${JSON.stringify(bad)}`, () => {
      const r = gen(k), i = FX[k].input
      assert.equal(r.pieces.filter(p => p.type === 'drawer_front').length, nDrw)
      assert.equal(r.pieces.filter(p => /^Lateral Central/.test(p.name)).length, nDiv)
      const doors = r.pieces.filter(p => /^Puerta \d/.test(p.name))
      assert.equal(doors.length, nDoors)
      assert.equal(i.numDoors, nDoors, 'guardado = declarado = construido (sin recorte)')
      assert.equal(i.hasHangingRod, true)
      assert.deepEqual(unsupportedLeaves(r, W, i.thickness), bad)
      const adj = (r.specAdjustments || []).find(a => a.code === 'DOOR_HINGE_UNSUPPORTED')
      if (bad.length) assert.equal(adj && adj.leaves, bad.join(', '), 'el motor avisa exactamente las hojas sin apoyo')
      else assert.equal(adj, undefined)
      assert.equal((r.specAdjustments || []).some(a => a.code === 'DOOR_COUNT_CAPPED'), false)
      for (const p of r.pieces.filter(q => /^Frente Gaveta/.test(q.name))) assert.ok(p.width <= 600, 'frente de gaveta por vano ≤ 600')
      assert.equal(r.pieces.filter(p => /^Lateral Cajón/.test(p.name)).every(p => p.height === 133), true)
      assert.equal(bbox(r).w, W)
    })
  }
  it('TOPE DE PUERTAS (T1): el motor y el validador aceptan 6 hojas de batente; lo que pase de 6 se recorta CON aviso (DOOR_COUNT_CAPPED)', () => {
    const r6 = generateProject({ ...FX.casal1800.input, numDoors: 6 })
    assert.equal(r6.pieces.filter(p => /^Puerta \d/.test(p.name)).length, 6)
    assert.equal(validateDesign(r6).warnings.some(w => /solicitada\(s\)/.test(w)), false, 'el validador espera 6, no 4')
    const r7 = generateProject({ ...FX.casal1800.input, numDoors: 7 })
    assert.equal(r7.pieces.filter(p => /^Puerta \d/.test(p.name)).length, 6)
    const cap = (r7.specAdjustments || []).find(a => a.code === 'DOOR_COUNT_CAPPED')
    assert.ok(cap, 'recorte sin aviso')
    assert.equal(cap.requested, 7); assert.equal(cap.applied, 6); assert.equal(cap.severity, 'warning')
    assert.equal(validateDesign(r7).status, 'VALIDADO')
  })
  it('APOYO DE BISAGRA (T1): 4 puertas sobre 3 vanos dejan las hojas 2 y 3 sin dónde fijarse → DOOR_HINGE_UNSUPPORTED (antes: silencio)', () => {
    const r = generateProject({ ...FX.casal1800.input, numDoors: 4 })
    const adj = (r.specAdjustments || []).find(a => a.code === 'DOOR_HINGE_UNSUPPORTED')
    assert.ok(adj, 'falta el aviso de bisagra sin apoyo')
    assert.equal(adj.leaves, '2, 3'); assert.equal(adj.doors, 4)
    // y 3 y 6 puertas (bordes sobre divisores) NO avisan
    for (const n of [3, 6]) assert.equal((generateProject({ ...FX.casal1800.input, numDoors: n }).specAdjustments || []).some(a => a.code === 'DOOR_HINGE_UNSUPPORTED'), false, `n=${n}`)
  })
  // ── T3 · un tubo de cabideiro POR VANO (el tubo de ancho completo cruzaría los divisores)
  const rodsOf = (r) => r.hardware.filter(h => h.type === 'Cabideiro Oval')
  for (const [k, nVanos] of [['casal1800', 3], ['casal2200', 4]]) {
    it(`T3 · ${k}: ${nVanos} tubos de cabideiro (uno por vano), cada uno con su luz libre entre apoyos; ninguno cruza un divisor`, () => {
      const r = gen(k), T = FX[k].input.thickness, W = FX[k].input.width
      const rods = rodsOf(r)
      assert.equal(rods.reduce((a, h) => a + h.quantity, 0), nVanos)
      const divs = r.pieces.filter(p => /^Lateral Central/.test(p.name)).map(p => p.x).sort((a, b) => a - b)
      const edges = [T, ...divs.flatMap(x => [x - T / 2, x + T / 2]), W - T]
      const spans = []; for (let i = 0; i < edges.length; i += 2) spans.push(Math.round(edges[i + 1] - edges[i]))
      const got = rods.flatMap(h => Array(h.quantity).fill(h.lengthMm)).sort((a, b) => a - b)
      assert.deepEqual(got, spans.sort((a, b) => a - b), 'largo de cada tubo = luz libre de su vano')
      for (const h of rods) { assert.ok(h.lengthMm < W - 2 * T, 'un tubo de ancho completo cruzaría los divisores'); assert.ok(h.lengthMm <= 900 && h.lengthMm > 400) }
      const sup = r.hardware.find(h => h.type === 'Suporte Cabideiro')
      assert.equal(sup.quantity, 2 * nVanos, 'vano ≤ 900 → 2 soportes por tubo')
    })
  }
  it('T3 · sin divisores el cabideiro NO cambia: un solo tubo de ancho − 2T (regresión del comportamiento histórico)', () => {
    const r = generateProject({ ...FX.paneleiro.input, hasHangingRod: true })
    const rods = rodsOf(r)
    assert.equal(rods.length, 1); assert.equal(rods[0].quantity, 1)
    assert.equal(rods[0].description, 'Tubo oval 30x15mm x ' + (700 - 36) + 'mm')
    assert.equal(rods[0].lengthMm, 664)
  })
  it('LÍMITE DEL MOTOR (candado, T3): las repisas se reparten en TODOS los vanos y la barra ocupa todos → los Casal siguen con 0 repisas', () => {
    const r = generateProject({ ...FX.casal1800.input, numShelves: 1 })
    const est = r.pieces.filter(p => /^Estante/.test(p.name))
    assert.equal(est.length, 3, 'el motor emite el estante en cada vano (no hay "repisa solo en el vano sin barra")')
    assert.equal(FX.casal1800.input.numShelves, 0); assert.equal(FX.casal2200.input.numShelves, 0)
    // si el motor aprende a poner repisas por vano, este test falla a propósito: re-evaluar los Casal.
  })
  it('5 · Armario Multiuso 600: 610×1800×340, 2 puertas, 4 repisas de 572×296', () => {
    const r = gen('multiuso')
    assert.equal(r.pieces.filter(p => /^Estante/.test(p.name)).length, 4)
    for (const p of r.pieces.filter(q => /^Estante/.test(q.name))) { assert.equal(p.width, 572); assert.equal(p.height, 296) }   // fondo 322 − 6 − 20
    assert.equal(r.pieces.filter(p => p.type === 'standard_door').length, 2)
  })
  it('6 · Gabinete Banheiro Suspenso 800: sin zócalo ni patas, colgado a mountHeight 300, 1 gaveta + 2 puertas, 430 = 412 + 18', () => {
    const r = gen('gabinete'), i = FX.gabinete.input
    assert.equal(r.pieces.some(p => /^Zócalo|Pata/.test(p.name)), false)
    assert.equal(i.baseboard, false); assert.equal(i.baseType, 'none')
    assert.equal(r.configuration.mountHeight, 300)
    assert.equal(r.pieces.filter(p => /^Frente Gaveta/.test(p.name)).length, 1)
    assert.equal(r.pieces.filter(p => p.type === 'standard_door').length, 2)
    assert.equal(r.pieces.find(p => p.name === 'Lateral Izquierdo').width, 412)
  })
  it('7 · Rack TV 1800 Gavetas: sin puertas, 3 gavetas en 3 columnas, techo macizo (topStyle inset: 1764×400 entre laterales de 520), caja = frente − 40', () => {
    const r = gen('rack')
    assert.equal(r.pieces.some(p => p.type === 'standard_door'), false)
    const fr = r.pieces.filter(p => /^Frente Gaveta/.test(p.name))
    assert.equal(fr.length, 3)
    assert.equal(new Set(fr.map(p => Math.round(p.x))).size, 3, 'tres columnas distintas')
    const techo = r.pieces.find(p => p.name === 'Techo')
    assert.deepEqual([techo.width, techo.height], [1764, 400])
    assert.equal(FX.rack.input.topStyle, 'inset')
    const box = r.pieces.filter(p => /^Lateral Cajón/.test(p.name))
    for (const b of box) assert.equal(b.height, fr[0].height - 40)
  })
  it('8 · Escrivaninha 1200 Gaveteiro: escritorio con pedestal derecho de 3 gavetas', () => {
    const r = gen('escrivaninha')
    assert.deepEqual([r.pieces.find(p => p.name === 'Tampo Escritorio').width, r.pieces.find(p => p.name === 'Tampo Escritorio').height], [1200, 600])
    assert.equal(r.pieces.filter(p => /^Frente Gaveta/.test(p.name)).length, 3)
    assert.ok(r.pieces.some(p => p.name === 'Costado Pedestal'))
    const ped = r.pieces.find(p => p.name === 'Costado Pedestal')
    assert.ok(ped.x > 600, 'pedestal a la derecha')
    for (const p of r.pieces.filter(q => /^Frente Gaveta/.test(q.name))) assert.ok(p.x > 600)
  })
})
