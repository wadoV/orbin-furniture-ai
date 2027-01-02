/**
 * Orbin AI — Tests de EXPORTACIÓN (DXF / OBJ / COLLADA / glTF / CSV)
 * ─────────────────────────────────────────────────────────────────────────────
 * Nació del bug de `base_regrueso`: `pieceToBox()` sólo miraba el TIPO de pieza e
 * ignoraba `orientation`, así que el tampo de 1550×530×15 se exportaba como una
 * PARED de 1550×530 y el lateral de 510×705×15 como un FRENTE de 510×705. El DXF
 * de alzado y los tres formatos 3D heredaban el error.
 *
 * Contrato verificado acá:
 *   1. `pieceToBox` respeta `orientation` ('x' | 'y' | 'z') antes del fallback por tipo.
 *   2. `base_regrueso` exporta sus 19 piezas de taller con las cajas correctas.
 *   3. El par espejado (DERECHO + IZQUIERDO) se coloca contiguo, sin superponerse.
 *   4. Módulos legacy (`standard`, `desk`) siguen exportando sin regresión.
 *   5. `extractPieces` (compartida con CSV/etiquetas/nesting) usa `mod.pieces`.
 */

const { describe, it, before } = require('node:test')
const assert = require('node:assert/strict')

const { generateProject } = require('./closetEngine')
const { bundleClientEngine } = require('./clientBundle.helper')

let EA = null

before(() => {
  EA = bundleClientEngine('exportAdapters.js')
})

// ─── helpers ────────────────────────────────────────────────────────────────

/** Módulo de `base_regrueso` tal como lo entrega el motor. */
function baseRegrueso(side = 'DERECHO', id = 'MOD-BR') {
  const design = generateProject({ moduleType: 'base_regrueso', regrueso_side: side })
  assert.equal(design.success, true, `el motor falló: ${design.details || design.error}`)
  return { ...design, id }
}

function piecesOf(mod) {
  return mod.pieces || mod.piezas || []
}

function byName(mod, name) {
  const found = piecesOf(mod).filter(p => p.name === name)
  assert.equal(found.length, 1, `se esperaba 1 pieza "${name}" y hay ${found.length}`)
  return found[0]
}

/** Vértices/caras DXF: {layer, x1,y1,x2,y2} por LINE. */
function dxfLines(dxf) {
  const out = []
  for (const chunk of dxf.split('\n0\nLINE\n').slice(1)) {
    const f = chunk.split('\n')
    if (f[0] === '8' && f[2] === '10' && f[8] === '11') {
      out.push({ layer: f[1], x1: +f[3], y1: +f[5], x2: +f[9], y2: +f[11] })
    }
  }
  return out
}

function bboxOfLayer(lines, prefix) {
  const sel = lines.filter(l => l.layer.startsWith(prefix))
  assert.ok(sel.length > 0, `no hay geometría en capas ${prefix}*`)
  const xs = sel.flatMap(l => [l.x1, l.x2])
  const ys = sel.flatMap(l => [l.y1, l.y2])
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), n: sel.length }
}

/** Textos DXF: {layer, text}. */
function dxfTexts(dxf) {
  const out = []
  for (const chunk of dxf.split('\n0\nTEXT\n').slice(1)) {
    const f = chunk.split('\n')
    if (f[0] === '8' && f[2] === '10' && f[10] === '1') out.push({ layer: f[1], text: f[11] })
  }
  return out
}

const round1 = v => Math.round(v * 10) / 10

/** Ronda 2B · T5: caja (dx,dy,dz) del BLOCK `code` (3DFACE) del DXF — ejes DXF: X ancho, Y profundidad, Z altura. */
function blockBox(dxf, code) {
  const a = dxf.indexOf(`\n0\nBLOCK\n8\n3D-${code}\n2\n${code}\n`)
  assert.ok(a >= 0, `no existe el BLOCK ${code}`)
  const blk = dxf.slice(a, dxf.indexOf('\n0\nENDBLK', a))
  const nums = [...blk.matchAll(/\n(1[0-3]|2[0-3]|3[0-3])\n(-?[\d.]+)/g)].map(m => [Math.floor(+m[1] / 10), +m[2]])
  const ax = k => nums.filter(n => n[0] === k).map(n => n[1])
  const span = v => Math.round((Math.max(...v) - Math.min(...v)) * 10) / 10
  return { dx: span(ax(1)), dy: span(ax(2)), dz: span(ax(3)) }
}
/** INSERT del DXF: {layer, code, x}. */
function dxfInserts(dxf) {
  const out = []
  for (const chunk of dxf.split('\n0\nINSERT\n').slice(1)) {
    const f = chunk.split('\n')
    if (f[0] === '8' && f[2] === '2' && f[4] === '10') out.push({ layer: f[1], code: f[3], x: +f[5] })
  }
  return out
}

// ─── 1. pieceToBox: orientation manda sobre el tipo ─────────────────────────

describe('exportAdapters · pieceToBox respeta orientation', () => {
  it('lateral (x) → espesor en X, alto en Y, corte en Z', () => {
    const b = EA.pieceToBox({ type: 'lateral', name: 'Lateral Derecho', width: 524, height: 770, thickness: 15, x: 0, y: 0, z: 0, orientation: 'x' })
    assert.deepEqual([b.dx, b.dy, b.dz], [15, 770, 524])
  })

  it('base (y) → ancho en X, espesor en Y, fondo en Z', () => {
    const b = EA.pieceToBox({ type: 'piso', name: 'Base Inferior', width: 1520, height: 524, thickness: 15, x: 0, y: 0, z: 0, orientation: 'y' })
    assert.deepEqual([b.dx, b.dy, b.dz], [1520, 15, 524])
  })

  it('tampo (y) → 1550×15×530 (tapa, NO pared)', () => {
    const b = EA.pieceToBox({ type: 'bancada', name: 'Tampo 1', width: 1550, height: 530, thickness: 15, x: 0, y: 0, z: 0, orientation: 'y' })
    assert.deepEqual([b.dx, b.dy, b.dz], [1550, 15, 530])
  })

  it('travesaño superior de la L (y) → 1505×15×70', () => {
    const b = EA.pieceToBox({ type: 'tie_strip', name: 'Travesaño Superior', width: 1505, height: 70, thickness: 15, x: 0, y: 0, z: 0, orientation: 'y' })
    assert.deepEqual([b.dx, b.dy, b.dz], [1505, 15, 70])
  })

  it('puerta (z) → 376×672×15', () => {
    const b = EA.pieceToBox({ type: 'standard_door', name: 'Puerta 1', width: 376, height: 672, thickness: 15, x: 0, y: 0, z: 0, orientation: 'z' })
    assert.deepEqual([b.dx, b.dy, b.dz], [376, 672, 15])
  })

  it('regrueso de base (z) → 1520×40×15', () => {
    const b = EA.pieceToBox({ type: 'regrueso', name: 'Regrueso Base 1', width: 1520, height: 40, thickness: 15, x: 0, y: 0, z: 0, orientation: 'z' })
    assert.deepEqual([b.dx, b.dy, b.dz], [1520, 40, 15])
  })

  it('regrueso lateral (x) → 15×705×510 (lateral, NO frente)', () => {
    const b = EA.pieceToBox({ type: 'regrueso', name: 'Regrueso Lateral Derecho', width: 510, height: 705, thickness: 15, x: 0, y: 0, z: 0, orientation: 'x' })
    assert.deepEqual([b.dx, b.dy, b.dz], [15, 705, 510])
  })
})

// ─── 2. Fallback legacy (sin orientation) ───────────────────────────────────

describe('exportAdapters · fallback por tipo sin orientation (legacy)', () => {
  it('lateral legacy → 15×770×524', () => {
    const b = EA.pieceToBox({ type: 'lateral', name: 'Lateral Izquierdo', width: 524, height: 770, thickness: 15, x: 0, y: 0, z: 0 })
    assert.deepEqual([b.dx, b.dy, b.dz], [15, 770, 524])
  })

  it('shelf legacy → 800×15×500', () => {
    const b = EA.pieceToBox({ type: 'shelf', name: 'Estante 1', width: 800, height: 500, thickness: 15, x: 0, y: 0, z: 0 })
    assert.deepEqual([b.dx, b.dy, b.dz], [800, 15, 500])
  })

  it('desk: `bancada` sin orientation cae en HORIZONTAL (tampo acostado)', () => {
    // El escritorio emite 'Tampo Escritorio' con type 'bancada' y SIN orientation.
    // Antes de agregar `bancada` a HORIZONTAL se exportaba como pared de D de alto.
    const design = generateProject({ moduleType: 'desk' })
    assert.equal(design.success, true)
    const tampo = design.pieces.find(p => /Tampo Escritorio/i.test(p.name))
    assert.ok(tampo, 'el escritorio no emitió el tampo')
    // ★ Etapa 0.B: el motor ahora DECLARA orientation 'y'. El fallback legacy se prueba
    //   quitándola (payloads guardados antes de Piece Frame v1) y debe coincidir.
    assert.equal(tampo.orientation, 'y')
    const legacy = { ...tampo }
    delete legacy.orientation
    for (const piece of [tampo, legacy]) {
      const box = EA.pieceToBox(piece)
      assert.equal(box.dy, tampo.thickness)
      assert.equal(box.dz, tampo.height)
    }
  })
})

// ─── 3. base_regrueso: exports completos ────────────────────────────────────

describe('exportAdapters · base_regrueso (19 piezas de taller)', () => {
  it('el motor entrega las 19 piezas y todas con orientation', () => {
    const mod = baseRegrueso()
    const pieces = piecesOf(mod)
    assert.equal(pieces.length, 19)
    assert.ok(pieces.every(p => ['x', 'y', 'z'].includes(p.orientation)))
  })

  it('DXF: 19 BLOCKS (uno por pieza física), nombrados por su código único, con capa 3D- y capa plana', async () => {
    const mod = baseRegrueso()
    const r = await new EA.DXFAdapter().export([mod], {})
    assert.equal(r.metadata.pieces, 19)
    assert.equal(r.metadata.blocks, 19)
    assert.equal(r.metadata.flatPieces, 19)
    const dxf = await r.blob.text()
    // laterales: el lado va en el código aunque el id del motor («BR-001») no lo traiga
    for (const code of ['M1-LAT-R-01', 'M1-LAT-L-01', 'M1-BNC-01', 'M1-BNC-02', 'M1-PTA-01', 'M1-REG-R-01', 'M1-ZOC-01', 'M1-TRA-01']) {
      assert.ok(dxf.includes(`\n3D-${code}\n`), `falta la capa 3D del código ${code}`)
      assert.ok(dxf.includes(`\n2\n${code}\n`), `falta el BLOCK ${code}`)
      assert.ok(dxf.includes(`\n0\nLAYER\n2\n${code}\n`), `falta la capa de despiece plano ${code}`)
    }
  })

  it('DXF: el tampo es una tapa de 15 mm (modelo 3D) y sale plano a 1550 × 530 bruto', async () => {
    const mod = baseRegrueso()
    const r = await new EA.DXFAdapter().export([mod], {})
    const dxf = await r.blob.text()
    // modelo 3D armado: espesor real de 15 mm en Z (altura), no pared de 530
    const tam = blockBox(dxf, 'M1-BNC-01')
    assert.deepEqual([tam.dx, tam.dy, tam.dz], [1550, 530, 15])
    const lat = blockBox(dxf, 'M1-LAT-R-01')
    assert.deepEqual([lat.dx, lat.dy, lat.dz], [15, 524, 770])
    // despiece plano: contorno a tamaño BRUTO en la capa que lleva el código
    const lines = dxfLines(dxf)
    const tamF = bboxOfLayer(lines, 'M1-BNC-01')
    assert.deepEqual([tamF.w, tamF.h], [1550, 530])
    const latF = bboxOfLayer(lines, 'M1-LAT-R-01')
    assert.deepEqual([latF.w, latF.h], [524, 770])
  })

  it('DXF: cotas nominales 1550 × 530 × 800 (el tampo suma 30 al alto), no 1551 × 801', async () => {
    const mod = baseRegrueso()
    const r = await new EA.DXFAdapter().export([mod], {})
    const texts = dxfTexts(await r.blob.text())
    const cotas = texts.filter(t => t.layer === 'M1-COTAS').map(t => t.text)
    assert.deepEqual(cotas, ['1550', '530', 'ALTURA 800'])
    const title = texts.find(t => t.layer === 'ORBIN-TITULO')
    assert.ok(title.text.includes('1550x800x530'), `cajetín inesperado: ${title.text}`)
  })

  it('OBJ: 19 objetos (uno por pieza)', async () => {
    const mod = baseRegrueso()
    const r = await new EA.OBJAdapter().export([mod], {})
    const obj = await r.blob.text()
    assert.equal((obj.match(/\no /g) || []).length, 19)
  })

  it('DAE: metadata.pieces === 19', async () => {
    const mod = baseRegrueso()
    const r = await new EA.DAEAdapter().export([mod], {})
    assert.equal(r.metadata.pieces, 19)
    const dae = await r.blob.text()
    assert.equal((dae.match(/<geometry /g) || []).length, 19)
  })

  it('glTF: 19 meshes y 19 nodos con mesh', async () => {
    const mod = baseRegrueso()
    const r = await new EA.GLTFAdapter().export([mod], {})
    const gltf = JSON.parse(await r.blob.text())
    assert.equal(gltf.meshes.length, 19)
    assert.equal(gltf.nodes.filter(n => n.mesh !== undefined).length, 19)
    // los extras conservan el eje del espesor para el consumidor 3D
    const tampo = gltf.nodes.find(n => n.name.includes('Tampo_1'))
    assert.equal(tampo.extras.orientation, 'y')
  })

  // Fase 1 · R1 (A1): el CSV de taller declara el BRUTO como medida principal y el neto («final con
  // canto») en dos columnas aparte. Columnas: 0 nombre · 1 cant · 2 ancho bruto · 3 alto bruto ·
  // 4 ancho final · 5 alto final · 6 espesor · 7 tipo · 8 material · 9 canto por borde.
  const csvRows = async (mod, lang = 'ES') => {
    const r = await new EA.CSVAdapter().export([mod], { lang })
    const lines = (await r.blob.text()).replace(/^\uFEFF/, '').trim().split('\n')
    return { r, lines, row: (name) => {
      const line = lines.find(l => l.startsWith(`"${name}"`))
      assert.ok(line, `no hay fila para ${name}`)
      return line.split(',')
    } }
  }

  it('CSV: declara el criterio (bruto) y 19 filas de pieza; el tampo descuenta canto de 4 lados', async () => {
    const mod = baseRegrueso()
    const { r, lines, row } = await csvRows(mod)
    assert.equal(r.metadata.pieceCount, 19)
    // Fase 5 · T2: la 1.ª fila es la estampa de versión de prueba; el criterio (bruto) pasa a la 2.ª.
    assert.match(lines[0], /VERS(IÓN|ÃO) DE (PRUEBA|TESTE)|TEST VERSION/)
    assert.match(lines[1], /bruto/)
    for (const name of ['Tampo 1', 'Puerta 1', 'Regrueso Base 1']) {
      assert.ok(lines.some(l => l.startsWith(`"${name}"`)), `el CSV no lista "${name}"`)
    }
    const cols = row('Tampo 1')
    // bruto 1550 × 530; final con canto (0.5 mm en los 4 bordes) 1549 × 529
    assert.equal(Number(cols[2]), 1550)
    assert.equal(Number(cols[3]), 530)
    assert.equal(Number(cols[4]), round1(1550 - 1.0))
    assert.equal(Number(cols[5]), round1(530 - 1.0))
    assert.match(cols[9], /0\.5 mm/)
  })

  it('CSV: cada eje descuenta su canto y las piezas sin canto quedan nominales', async () => {
    const mod = baseRegrueso()
    const { row } = await csvRows(mod)
    const net = (c) => [Number(c[4]), Number(c[5])]
    const longShort = (c) => [Math.max(...net(c)), Math.min(...net(c))]
    // lateral visto x: canto frontal sobre la profundidad → 770 × 523.5
    assert.deepEqual(longShort(row('Lateral Derecho')), [770, 523.5])
    // lateral corto `{}`: sin canto → 705 × 510 (decisión del dueño: 510 enteros). KNOWN-FAIL R2: motor da 509.
    const shortSide = row('Lateral Izquierdo')
    assert.deepEqual(longShort(shortSide), [705, 510])
    assert.equal(shortSide[4], shortSide[2], 'sin canto: final = bruto')
    assert.equal(shortSide[5], shortSide[3], 'sin canto: final = bruto')
    assert.match(shortSide[9], /sin canto/)
    // divisor x, base y y frente z: el descuento cae en el eje correcto
    assert.deepEqual(longShort(row('Lateral Central')), [690, 503.5])
    assert.deepEqual(longShort(row('Base Inferior')), [1520, 523.5])
    assert.deepEqual(longShort(row('Travesaño Frontal')), [1505, 49.5])
  })

  it('CSV: etiquetas de canto por pieza (frente / estructura)', () => {
    const mod = baseRegrueso()
    const pieces = EA.extractPieces([mod])
    // El lado DERECHO (default) es el visto: lleva canto frontal.
    const lateral = pieces.find(p => p.name === 'Lateral Derecho')
    assert.equal(lateral.L1, '0.5mm')
    assert.equal(lateral.L2, '')
    assert.equal(lateral.type, 'structural')
    // El lado corto declara `{}`: sin canto, NO se le aplica la regla por tipo.
    const shortSide = pieces.find(p => p.name === 'Lateral Izquierdo')
    assert.equal(shortSide.L1, '')
    assert.equal(shortSide.L2, '')
    assert.equal(shortSide.A1, '')
    const puerta = pieces.find(p => p.name === 'Puerta 1')
    assert.equal(puerta.type, 'door')
    assert.equal(puerta.A1, '0.5mm')
    assert.equal(puerta.orientation, 'z')
  })
})

// ─── 4. Par espejado ────────────────────────────────────────────────────────

describe('exportAdapters · par espejado DERECHO + IZQUIERDO', () => {
  function pair() {
    return [baseRegrueso('DERECHO', 'MOD-D'), baseRegrueso('IZQUIERDO', 'MOD-I')]
  }

  it('los dos despieces son espejo (regrueso en lados opuestos)', () => {
    const [der, izq] = pair()
    const regDer = byName(der, 'Regrueso Lateral Derecho')
    const regIzq = byName(izq, 'Regrueso Lateral Izquierdo')
    assert.ok(regDer.x > der.configuration.width / 2)
    assert.ok(regIzq.x < izq.configuration.width / 2)
    // mismas medidas de corte: sólo cambia el lado
    assert.deepEqual(
      [regDer.width, regDer.height, regDer.thickness],
      [regIzq.width, regIzq.height, regIzq.thickness]
    )
  })

  it('moduleOrigins los deja contiguos, sin superposición', () => {
    const mods = pair()
    const origins = EA.moduleOrigins(mods)
    assert.equal(origins.length, 2)
    const maxOf = (o) => Math.max(...o.boxes.map(b => o.x + b.cx + b.dx / 2))
    const minOf = (o) => Math.min(...o.boxes.map(b => o.x + b.cx - b.dx / 2))
    assert.ok(maxOf(origins[0]) <= minOf(origins[1]) + 1e-6,
      `los módulos se pisan: ${maxOf(origins[0])} > ${minOf(origins[1])}`)
    assert.ok(minOf(origins[1]) - maxOf(origins[0]) < 1e-6, 'los módulos quedan separados, no contiguos')
    // misma huella para ambos: es un par
    assert.equal(origins[0].width, origins[1].width)
  })

  it('el DXF del par contiene las capas de los DOS módulos', async () => {
    const mods = pair()
    const r = await new EA.DXFAdapter().export(mods, {})
    assert.equal(r.metadata.pieces, 38) // 19 por módulo
    const dxf = await r.blob.text()
    assert.ok(dxf.includes('\n3D-M1-LAT-R-01\n') || dxf.includes('\n3D-M1-LAT-L-01\n'))
    assert.ok(dxf.includes('\n3D-M2-LAT-R-01\n') || dxf.includes('\n3D-M2-LAT-L-01\n'))
    const ins = dxfInserts(dxf)
    const max1 = Math.max(...ins.filter(i => i.code.startsWith('M1-')).map(i => i.x))
    const min2 = Math.min(...ins.filter(i => i.code.startsWith('M2-')).map(i => i.x))
    assert.ok(max1 < min2, `los dos módulos se superponen en el DXF: ${max1} >= ${min2}`)
  })
})

// ─── 5. extractPieces compartida + regresión clásica ────────────────────────

describe('exportAdapters · extractPieces compartida', () => {
  it('usa el despiece real del módulo y no una carcasa genérica', () => {
    const mod = baseRegrueso()
    const pieces = EA.extractPieces([mod])
    assert.equal(pieces.length, 19)
    assert.deepEqual(
      [...new Set(pieces.map(p => p.name))].sort(),
      piecesOf(mod).map(p => p.name).sort()
    )
    assert.ok(!pieces.some(p => /^Left Panel$|^Door 1$|^Top Panel$/.test(p.name)))
    assert.equal(pieces[0].moduleId, 'MOD-BR')
  })

  it('cae al despiece genérico sólo si el módulo no trae pieces[]', () => {
    const legacy = {
      id: 'LEG-1',
      configuration: { width: 600, height: 720, depth: 580, thickness: 18, numShelves: 1, numDoors: 2 },
    }
    const pieces = EA.extractPieces([legacy])
    // 2 laterales + techo + base + fondo + 1 estante + 2 puertas
    assert.equal(pieces.length, 8)
    assert.ok(pieces.some(p => p.name === 'Lateral Izquierdo'))
    assert.ok(pieces.some(p => p.name === 'Estante 1'))
  })
})

describe('exportAdapters · regresión módulo standard', () => {
  it('exporta DXF y OBJ sin romper y con sus piezas reales', async () => {
    const design = generateProject({ moduleType: 'standard' })
    assert.equal(design.success, true)
    const mod = { ...design, id: 'MOD-STD' }
    assert.ok(piecesOf(mod).length > 0)

    const dxf = await new EA.DXFAdapter().export([mod], {})
    assert.ok(dxf.metadata.pieces > 0)
    const text = await dxf.blob.text()
    assert.ok(text.includes('M1-COTAS'))
    assert.ok(text.includes('ORBIN-TITULO'))

    const obj = await new EA.OBJAdapter().export([mod], {})
    const objText = await obj.blob.text()
    assert.equal((objText.match(/\no /g) || []).length, piecesOf(mod).length)

    const pieces = EA.extractPieces([mod])
    assert.equal(pieces.length, piecesOf(mod).length)
  })
})

// ─── Etapa 0.G: copias físicas (`instances`) en los exports 3D ──────────────
describe('exportAdapters · instances (quantity > 1)', () => {
  it('cada lateral y frente/trasera de caja de gaveta sale como caja propia', () => {
    const design = generateProject({ moduleType: 'standard', width: 900, height: 2200, depth: 580, numDrawers: 2, hasDoors: true, numDoors: 2 })
    const boxes = EA.moduleBoxes(design)
    const extra = design.pieces.reduce((n, p) => n + (Array.isArray(p.instances) ? p.instances.length - 1 : 0), 0)
    assert.ok(extra > 0, 'el motor no emitió instances en las cajas de gaveta')
    assert.equal(boxes.length, design.pieces.length + extra)
    const lat = design.pieces.find(p => /^GAV-LAT/.test(p.id))
    const sides = boxes.filter(b => b.name === lat.name)
    assert.equal(sides.length, 2)
    const outerW = Math.abs(sides[1].cx - sides[0].cx) + lat.thickness
    // ★ 2027-01-02: el fondo va encastrado en ranura y mide MENOS que la caja → el ancho exterior ya no se lee del fondo
    //   sino de testera (luz interior) + 2 laterales, y `drawerBox.outerWidth` del motor debe coincidir con él.
    const end = design.pieces.find(p => p.drawerGroupId === lat.drawerGroupId && /^GAV-EST/.test(p.id))
    const bottom = design.pieces.find(p => p.drawerGroupId === lat.drawerGroupId && p.type === 'drawer_bottom')
    const boxOuter = end.width + 2 * lat.thickness
    assert.ok(Math.abs(outerW - boxOuter) <= 1, `laterales a ${outerW}mm, caja exterior ${boxOuter}mm`)
    assert.equal(design.drawerBox.outerWidth, boxOuter, 'drawerBox.outerWidth (lo que consume el visor) = ancho exterior real de la caja')
    assert.ok(bottom.width < boxOuter - 2 * lat.thickness + 2 * 6, 'el fondo encastrado es más angosto que la caja (entra en la ranura)')
  })
})
