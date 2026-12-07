/**
 * Orbin AI — PAR ESPEJADO `base_regrueso`: armado de taller y unión
 * ─────────────────────────────────────────────────────────────────────────────
 * Los dos muebles del pedido real:
 *
 *   1. DERECHO  → regrueso de 3 cm en su lado derecho.  Lateral corto a la izquierda.
 *   2. IZQUIERDO→ regrueso de 3 cm en su lado izquierdo. Lateral corto a la derecha.
 *
 * Cada uno: 1550 ancho × 770 alto (cuerpo) + tampo de 30 (2×15) × 530 profundo, placa 15.
 * Al ponerlos juntos con los laterales CORTOS al centro (IZQUIERDO a la izquierda,
 * DERECHO a la derecha) los dos laterales de 15 mm forman el poste central de 30 mm.
 * Ese poste va 20 mm retrasado (510 de fondo) y el tampo de 530 lo vuela por delante:
 * la diferencia de 2 cm en la unión da la ilusión de que el tampo sigue hasta los
 * laterales vistos. Los laterales vistos (770×524, con tamponado) quedan en los
 * extremos exteriores.
 *
 * Esta suite NO duplica `baseRegrueso.test.js` (medidas de corte): valida el ENSAMBLE
 * ——posición de cada pieza, espejo exacto, puertas, rodapié y la unión de los dos——.
 *
 * La lista de corte del taller describe UNA sola unidad (la de regrueso a la
 * izquierda). La de regrueso a la derecha es su espejo exacto, no otra lista.
 * En la unidad de regrueso IZQUIERDO el lateral visto (770×524) + regrueso va a
 * la izquierda (exterior) y el lateral corto (510×705, sin tamponado) a la
 * derecha (interior, formando el poste central de 30 mm al unir las dos). En la
 * DERECHA se invierte.
 */

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')

const { generateBaseRegrueso } = require('./baseRegrueso')
const { generateProject } = require('./closetEngine')
const { bundleClientEngine } = require('./clientBundle.helper')

// ─── Medidas de la plantilla (mm) ────────────────────────────────────────────
const W = 1550          // ancho de cada mueble
const H = 770           // alto del cuerpo (sin tampo)
const D = 530           // profundidad
const T = 15            // placa
const BT = 6            // fondo
const TAMPO = 30        // tampo = 2 capas de 15
const PLINTH = 50       // altura del rodapié
const PLINTH_DEPTH = 460
const DOOR_W = 376
const DOOR_H = 672
const GAP_SIDE = 3      // holgura lateral entre puertas
const GAP_BOTTOM = 3
const GAP_TOP = 30
const BASE_REGRUESO_EDGE = 30 // falso regrueso de la base: 2 capas × 15
const PLINTH_REVEAL = 35 // rodapié visible con el falso regrueso de la base
const FRONT_SETBACK = 20 // L frontal y lateral corto: 20mm hacia dentro del frente
const EPS = 1.0         // tolerancia: el motor redondea centros a mm entero (±0.5)

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Caja mundo de una pieza, respetando `orientation` (igual que Viewer3D/export).
 *  ★ Etapa 0.C — Piece Frame v1: el motor emite +Z = FRENTE (z = D cara exterior).
 *  Estas aserciones de taller miden PROFUNDIDAD DESDE EL FRENTE (0 = frente), así que
 *  z0/z1 se expresan en ese eje: z0 = D − zMax, z1 = D − zMin. Un único punto de
 *  conversión; las medidas de carpintería que se verifican no cambian. */
function box(p) {
  const ori = p.orientation || 'z'
  const [dx, dy, dz] = ori === 'x' ? [p.thickness, p.height, p.width]
    : ori === 'y' ? [p.width, p.thickness, p.height]
    : [p.width, p.height, p.thickness]
  return {
    x0: p.x - dx / 2, x1: p.x + dx / 2,
    y0: p.y - dy / 2, y1: p.y + dy / 2,
    z0: D - (p.z + dz / 2), z1: D - (p.z - dz / 2),
    dx, dy, dz,
  }
}

function near(actual, expected, tol = EPS, label = '') {
  assert.ok(Math.abs(actual - expected) <= tol,
    `${label || 'valor'} ${actual} ≠ ${expected} (±${tol})`)
}

function overlaps(a, b, tol = EPS) {
  return a.x0 < b.x1 - tol && b.x0 < a.x1 - tol &&
         a.y0 < b.y1 - tol && b.y0 < a.y1 - tol &&
         a.z0 < b.z1 - tol && b.z0 < a.z1 - tol
}

function one(g, name) {
  const list = g.pieces.filter(p => p.name === name)
  assert.equal(list.length, 1, `se esperaba 1 pieza "${name}" y hay ${list.length}`)
  return list[0]
}

function units(side) {
  return generateBaseRegrueso({ moduleType: 'base_regrueso', regrueso_side: side })
}

function doors(g) {
  return g.pieces
    .filter(p => p.type === 'standard_door')
    .sort((a, b) => a.x - b.x)
}

function mirrorName(name) {
  const door = name.match(/^Puerta (\d)$/)
  if (door) return `Puerta ${5 - Number(door[1])}`
  const PH = '\u0000LADO\u0000'
  return name
    .replace(/Izquierdo/g, PH)
    .replace(/Derecho/g, 'Izquierdo')
    .replace(new RegExp(PH, 'g'), 'Derecho')
}

// ─── 1. Inventario exacto de los dos despieces ───────────────────────────────

describe('base_regrueso · par espejado: inventario de los dos muebles', () => {
  for (const side of ['DERECHO', 'IZQUIERDO']) {
    const reg = side === 'DERECHO' ? 'Derecho' : 'Izquierdo'
    const visto = side === 'DERECHO' ? 'Izquierdo' : 'Derecho'

    it(`${side}: 19 piezas con las medidas de taller`, () => {
      const g = units(side)
      assert.equal(g.pieces.length, 19)
      assert.equal(g.pieces.reduce((n, p) => n + p.quantity, 0), 19)

      const expected = {
        [`Lateral ${reg}`]: [524, 770, 15],
        [`Lateral ${visto}`]: [510, 705, 15],
        [`Regrueso Lateral ${reg}`]: [510, 705, 15],
        'Base Inferior': [1520, 524, 15],
        'Regrueso Base 1': [1520, 40, 15],
        'Regrueso Base 2': [1520, 40, 15],
        'Zócalo Frontal': [1520, 50, 15],
        'Zócalo Trasero': [1520, 50, 15],
        'Lateral Central': [504, 690, 15],
        'Travesaño Frontal': [1505, 50, 15],
        'Travesaño Superior': [1505, 70, 15],
        'Travesaño Trasero': [504, 50, 15],
        'Fondo': [1535, 750, 6],
        'Puerta 1': [376, 672, 15],
        'Puerta 2': [376, 672, 15],
        'Puerta 3': [376, 672, 15],
        'Puerta 4': [376, 672, 15],
        'Tampo 1': [1550, 530, 15],
        'Tampo 2': [1550, 530, 15],
      }

      assert.deepEqual(
        g.pieces.map(p => p.name).sort(),
        Object.keys(expected).sort()
      )
      for (const [name, [w, h, t]] of Object.entries(expected)) {
        const p = one(g, name)
        assert.deepEqual([p.width, p.height, p.thickness], [w, h, t], `medidas de "${name}"`)
      }
    })

    it(`${side}: cada pieza declara el eje del espesor para el 3D`, () => {
      const g = units(side)
      const ori = Object.fromEntries(g.pieces.map(p => [p.name, p.orientation]))
      assert.equal(ori[`Lateral ${visto}`], 'x')
      assert.equal(ori[`Lateral ${reg}`], 'x')
      assert.equal(ori[`Regrueso Lateral ${reg}`], 'x')
      assert.equal(ori['Lateral Central'], 'x')
      assert.equal(ori['Base Inferior'], 'y')
      assert.equal(ori['Tampo 1'], 'y')
      assert.equal(ori['Tampo 2'], 'y')
      assert.equal(ori['Travesaño Superior'], 'y')
      assert.equal(ori['Fondo'], 'z')
      assert.equal(ori['Regrueso Base 1'], 'z')
      assert.equal(ori['Puerta 1'], 'z')
    })
  }
})

// ─── 2. Espejo exacto ────────────────────────────────────────────────────────

describe('base_regrueso · par espejado: simetría', () => {
  const der = units('DERECHO')
  const izq = units('IZQUIERDO')

  it('las 19 piezas del DERECHO tienen su reflejo en el IZQUIERDO', () => {
    assert.equal(der.pieces.length, izq.pieces.length)
    for (const d of der.pieces) {
      const name = mirrorName(d.name)
      const i = one(izq, name)
      assert.deepEqual(
        [i.width, i.height, i.thickness, i.orientation],
        [d.width, d.height, d.thickness, d.orientation],
        `medidas espejadas de "${d.name}" → "${name}"`
      )
      near(i.x, W - d.x, EPS + 0.5, `x espejado de "${d.name}"`)
      near(i.y, d.y, EPS, `y espejado de "${d.name}"`)
      near(i.z, d.z, EPS, `z espejado de "${d.name}"`)
    }
  })

  it('el espejo intercambia los laterales, no los copia', () => {
    assert.equal(one(der, 'Lateral Derecho').height, 770)
    assert.equal(one(der, 'Lateral Izquierdo').height, 705)
    assert.equal(one(izq, 'Lateral Izquierdo').height, 770)
    assert.equal(one(izq, 'Lateral Derecho').height, 705)
    assert.equal(one(der, 'Regrueso Lateral Derecho').x > W / 2, true)
    assert.equal(one(izq, 'Regrueso Lateral Izquierdo').x < W / 2, true)
  })

  it('las puertas quedan a la misma distancia de su lateral visto en los dos', () => {
    for (const g of [der, izq]) {
      const d = doors(g)
      const full = g.pieces.find(p => p.type === 'lateral' && p.height === 770)
      const fullBox = box(full)
      const innerFace = full.x < W / 2 ? fullBox.x1 : fullBox.x0
      const firstGap = full.x < W / 2 ? d[0].x - DOOR_W / 2 - innerFace : innerFace - (d[3].x + DOOR_W / 2)
      near(firstGap, GAP_SIDE + 0.5, 0.6, 'holgura lateral visto-puerta')
      // y la puerta del extremo opuesto queda a la misma distancia del lateral corto
      const short = g.pieces.find(p => p.type === 'lateral' && p.height === 705)
      const shortBox = box(short)
      const shortInner = short.x < W / 2 ? shortBox.x1 : shortBox.x0
      const lastGap = short.x < W / 2 ? (d[0].x - DOOR_W / 2) - shortInner : shortInner - (d[3].x + DOOR_W / 2)
      near(lastGap, GAP_SIDE + 0.5, 0.6, 'holgura lateral corto-puerta')
    }
  })
})

// ─── 3. Ensamble 3D de cada unidad ───────────────────────────────────────────

describe('base_regrueso · armado de una unidad', () => {
  for (const side of ['DERECHO', 'IZQUIERDO']) {
    const g = units(side)

    it(`${side}: todas las piezas dentro de 1550 × 800 × 530`, () => {
      for (const p of g.pieces) {
        const b = box(p)
        assert.ok(b.x0 >= -1 && b.x1 <= W + 1, `"${p.name}" fuera en X: ${b.x0}..${b.x1}`)
        assert.ok(b.y0 >= -1 && b.y1 <= H + TAMPO + 1, `"${p.name}" fuera en Y: ${b.y0}..${b.y1}`)
        assert.ok(b.z0 >= -1 && b.z1 <= D + 1, `"${p.name}" fuera en Z: ${b.z0}..${b.z1}`)
      }
    })

    it(`${side}: el fondo vive dentro del cuerpo (no flota sobre el tampo)`, () => {
      const f = box(one(g, 'Fondo'))
      assert.ok(f.y0 >= 0, `el fondo arranca en ${f.y0}`)
      assert.ok(f.y1 <= H, `el fondo termina en ${f.y1} (cuerpo ${H})`)
      near((f.y0 + f.y1) / 2, H / 2, EPS + 0.5, 'centro vertical del fondo')
      near(f.y1 - f.y0, 750, EPS, 'alto del fondo')
    })

    it(`${side}: base sobre el rodapié y tampo sobre el cuerpo`, () => {
      const base = box(one(g, 'Base Inferior'))
      near(base.y0, PLINTH, EPS, 'base apoyada en el rodapié')
      const front = box(one(g, 'Zócalo Frontal'))
      const back = box(one(g, 'Zócalo Trasero'))
      near(front.y0, 0, EPS, 'rodapié desde el piso')
      near(front.y1, PLINTH, EPS, 'alto del rodapié')
      near(front.z0, 0, EPS, 'frente del rodapié')
      near(back.z1, PLINTH_DEPTH, EPS, 'fondo del rodapié a 460')
      const t1 = box(one(g, 'Tampo 1'))
      const t2 = box(one(g, 'Tampo 2'))
      near(t1.y0, H, EPS + 0.5, 'tampo 1 sobre el cuerpo')
      near(t2.y1, H + TAMPO, EPS + 0.5, 'tampo 2 corona los 800')
      near(t1.z0, 0, EPS, 'tampo al frente')
      near(t1.z1, D, EPS, 'tampo al fondo')
    })

    it(`${side}: el falso regrueso de la base está al frente y deja 35 mm de rodapié`, () => {
      const r1 = box(one(g, 'Regrueso Base 1'))
      const r2 = box(one(g, 'Regrueso Base 2'))
      for (const [name, b] of [['Regrueso Base 1', r1], ['Regrueso Base 2', r2]]) {
        near(b.y1 - b.y0, 40, EPS, `alto de "${name}"`)
        assert.ok(b.z0 >= -1 && b.z1 <= 60,
          `"${name}" debe estar en el borde FRONTAL (z 0..30), está en ${b.z0}..${b.z1}`)
        assert.ok(b.z1 - b.z0 >= 14, `"${name}" debe ser una capa de 15mm de espesor`)
      }
      near(r1.y0, PLINTH_REVEAL, EPS + 0.5, 'rodapié visible bajo el falso regrueso')
      // las dos capas suman los 30 mm del falso regrueso y quedan pegadas al frente
      const z0 = Math.min(r1.z0, r2.z0)
      const z1 = Math.max(r1.z1, r2.z1)
      near(z0, 0, EPS + 0.5, 'falso regrueso pegado al borde frontal')
      near(z1 - z0, BASE_REGRUESO_EDGE, EPS + 0.5, 'falso regrueso de 2×15 = 30mm')
    })

    it(`${side}: puertas 376×672 con 3/3/30 y sin invadir laterales`, () => {
      const d = doors(g)
      assert.equal(d.length, 4)
      const base = box(one(g, 'Base Inferior'))
      for (const p of d) {
        assert.deepEqual([p.width, p.height], [DOOR_W, DOOR_H])
        const b = box(p)
        near(b.y0 - base.y1, GAP_BOTTOM, EPS + 0.5, 'holgura inferior')
        near(H - b.y1, GAP_TOP, EPS + 0.5, 'holgura superior (puxar)')
        assert.ok(b.z1 <= T + EPS, 'la puerta vive en el plano frontal de 15mm')
      }
      for (let i = 1; i < d.length; i++) {
        const gap = (d[i].x - DOOR_W / 2) - (d[i - 1].x + DOOR_W / 2)
        near(gap, GAP_SIDE, 0.6, `holgura entre puerta ${i} y ${i + 1}`)
      }
    })

    it(`${side}: la L va 20 mm hacia dentro y las puertas quedan 30 mm bajo el tampo`, () => {
      const front = box(one(g, 'Travesaño Frontal'))
      const top = box(one(g, 'Travesaño Superior'))
      near(front.z0, FRONT_SETBACK, EPS + 0.5, 'L frontal 20mm hacia dentro del frente')
      near(top.z0, FRONT_SETBACK, EPS + 0.5, 'L superior a ras de la frontal')
      near(top.z1 - top.z0, 70, EPS, 'fondo de la L de 70mm')
      const short = g.pieces.find(p => p.type === 'lateral' && p.height === 705)
      near(box(short).z0, FRONT_SETBACK, EPS + 0.5, 'lateral corto a ras de la L')
      const layer = one(g, g.config.regrueso_side === 'DERECHO'
        ? 'Regrueso Lateral Derecho'
        : 'Regrueso Lateral Izquierdo')
      near(box(layer).z0, FRONT_SETBACK, EPS + 0.5, 'regrueso lateral a ras del corto')
      for (const p of doors(g)) {
        near(H - box(p).y1, GAP_TOP, EPS + 0.5, 'tope de puerta 30mm bajo el tampo')
        assert.ok(box(p).z1 < front.z0, 'las puertas deben quedar por delante de la L')
      }
    })

    it(`${side}: sólo el lateral visto exterior lleva tamponado; el corto no`, () => {
      const full = g.pieces.find(p => p.type === 'lateral' && p.height === 770)
      const short = g.pieces.find(p => p.type === 'lateral' && p.height === 705)
      assert.equal(full.edgeBanding.front, true, 'el lateral visto lleva tamponado')
      assert.equal(short.edgeBanding.front, undefined, 'el lateral corto del centro NO lleva tamponado')
      // El corto va 20 mm atrás y la puerta (plano de 15) queda por delante.
      const sb = box(short)
      near(sb.z0, FRONT_SETBACK, EPS + 0.5, 'el lateral corto va 20mm retrasado')
      for (const p of doors(g)) assert.ok(box(p).z1 < sb.z0, 'la puerta queda por delante del lateral corto')
    })

    it(`${side}: la L frontal de 1505 calza en el vano, sin pisar el regrueso`, () => {
      const short = g.pieces.find(p => p.type === 'lateral' && p.height === 705)
      const reg = one(g, g.config.regrueso_side === 'DERECHO'
        ? 'Regrueso Lateral Derecho'
        : 'Regrueso Lateral Izquierdo')
      const sb = box(short)
      const rb = box(reg)
      const innerShort = short.x < W / 2 ? sb.x1 : sb.x0
      const innerReg = reg.x < W / 2 ? rb.x1 : rb.x0
      const open0 = Math.min(innerShort, innerReg)
      const open1 = Math.max(innerShort, innerReg)
      near(open1 - open0, 1505, EPS, 'vano interno entre regrueso y lateral corto')
      for (const name of ['Travesaño Frontal', 'Travesaño Superior']) {
        const b = box(one(g, name))
        near(b.x0, open0, EPS + 0.5, `${name} arranca en el regrueso`)
        near(b.x1, open1, EPS + 0.5, `${name} termina en el lateral corto`)
      }
    })

    it(`${side}: las puertas van DELANTE del regrueso lateral y del central`, () => {
      const d = doors(g)
      const reg = one(g, g.config.regrueso_side === 'DERECHO'
        ? 'Regrueso Lateral Derecho'
        : 'Regrueso Lateral Izquierdo')
      const central = one(g, 'Lateral Central')
      for (const door of d) {
        const db = box(door)
        // contacto permitido; penetración > 1mm, no
        assert.equal(overlaps(db, box(reg)), false,
          `"${door.name}" penetra el regrueso lateral (${JSON.stringify(box(reg))})`)
        assert.equal(overlaps(db, box(central)), false,
          `"${door.name}" penetra el lateral central`)
      }
    })
  }
})

// ─── 4. Unión de los dos muebles: la ilusión de una sola caja ────────────────

describe('base_regrueso · unión del par espejado', () => {
  const izq = units('IZQUIERDO')   // va a la IZQUIERDA
  const der = units('DERECHO')    // va a la DERECHA
  const OFFSET_DER = W

  const all = [
    ...izq.pieces.map(p => ({ ...p, module: 'IZQ', gx: p.x })),
    ...der.pieces.map(p => ({ ...p, module: 'DER', gx: p.x + OFFSET_DER })),
  ]
  const joinedBoxes = all.map(p => ({ ...box({ ...p, x: p.gx }), name: p.name, module: p.module }))

  it('los dos laterales cortos forman el poste central de 30 mm, 2 cm retrasado', () => {
    const izqShort = izq.pieces.find(p => p.type === 'lateral' && p.height === 705) // Lateral Derecho
    const derShort = der.pieces.find(p => p.type === 'lateral' && p.height === 705) // Lateral Izquierdo
    assert.equal(izqShort.name, 'Lateral Derecho')
    assert.equal(derShort.name, 'Lateral Izquierdo')
    assert.equal(izqShort.x < W / 2, false) // el corto del IZQ está a su derecha
    assert.equal(derShort.x < W / 2, true)  // el corto del DER está a su izquierda
    const a = box({ ...izqShort, x: izqShort.x })
    const b = box({ ...derShort, x: derShort.x + OFFSET_DER })
    near(a.x1, OFFSET_DER, EPS + 0.5, 'borde del mueble izquierdo')
    near(b.x0, OFFSET_DER, EPS + 0.5, 'borde del mueble derecho')
    near(b.x1 - a.x0, 30, EPS + 1, 'poste central de 2×15')

    // El poste central arranca sobre la base y va 20 mm atrás; el tampo (530) lo
    // vuela 20 mm por delante. Esa diferencia es la que da la ilusión de continuidad.
    for (const p of [izqShort, derShort]) {
      const bb = box({ ...p, x: p.x + (p === derShort ? OFFSET_DER : 0) })
      near(bb.y0, PLINTH + T, EPS + 0.5, 'el corto arranca sobre la base')
      near(bb.z0, FRONT_SETBACK, EPS + 0.5, 'el corto va 20mm retrasado')
    }
    const tampo = box(all.find(p => p.module === 'IZQ' && p.name === 'Tampo 1'))
    near(box(izqShort).z0 - tampo.z0, FRONT_SETBACK, EPS + 0.5, 'vuelo de 2cm del tampo en el centro')
  })

  it('quedan 8 puertas internas, 4 por mueble', () => {
    const d = all.filter(p => p.type === 'standard_door').sort((a, b) => a.gx - b.gx)
    assert.equal(d.length, 8)
    assert.deepEqual(d.map(p => p.module), ['IZQ', 'IZQ', 'IZQ', 'IZQ', 'DER', 'DER', 'DER', 'DER'])
    for (const p of d) assert.deepEqual([p.width, p.height], [DOOR_W, DOOR_H])
    // todas dentro de los laterales exteriores
    const left = Math.min(...all.map(p => box({ ...p, x: p.gx }).x0))
    const right = Math.max(...all.map(p => box({ ...p, x: p.gx }).x1))
    for (const p of d) {
      const b = box({ ...p, x: p.gx })
      assert.ok(b.x0 > left && b.x1 < right)
    }
  })

  it('las 8 puertas quedan separadas por 3 mm y 3,5 mm en los extremos', () => {
    const d = all.filter(p => p.type === 'standard_door').sort((a, b) => a.gx - b.gx)
      .map(p => box({ ...p, x: p.gx }))
    for (let i = 1; i < d.length; i++) {
      const gap = d[i].x0 - d[i - 1].x1
      if (i === 4) {
        // centro: 2×15 de regrueso + 3,5 + 3,5 de holgura
        near(gap, 30 + 2 * (GAP_SIDE + 0.5), EPS + 1, 'hueco central')
      } else {
        near(gap, GAP_SIDE, 0.6, `holgura entre puerta ${i} y ${i + 1}`)
      }
    }
    near(d[0].x0, 15 + GAP_SIDE + 0.5, EPS + 1, 'holgura exterior izquierda')
    near(W * 2 - d[7].x1, 15 + GAP_SIDE + 0.5, EPS + 1, 'holgura exterior derecha')
  })

  it('ninguna pieza de un mueble invade el otro', () => {
    const a = all.filter(p => p.module === 'IZQ').map(p => ({ ...box({ ...p, x: p.gx }), name: p.name }))
    const b = all.filter(p => p.module === 'DER').map(p => ({ ...box({ ...p, x: p.gx }), name: p.name }))
    for (const x of a) for (const y of b) {
      assert.equal(overlaps(x, y), false, `"${x.name}" (IZQ) pisa "${y.name}" (DER)`)
    }
  })

  it('los regruesos de 30 mm quedan en los extremos exteriores', () => {
    const izqFull = all.find(p => p.module === 'IZQ' && p.name === 'Lateral Izquierdo')
    const izqReg = all.find(p => p.module === 'IZQ' && p.name === 'Regrueso Lateral Izquierdo')
    const derFull = all.find(p => p.module === 'DER' && p.name === 'Lateral Derecho')
    const derReg = all.find(p => p.module === 'DER' && p.name === 'Regrueso Lateral Derecho')
    assert.ok(izqReg.gx < 50, `regrueso IZQ en x=${izqReg.gx}`)
    assert.ok(derReg.gx > W * 2 - 50, `regrueso DER en x=${derReg.gx}`)
    // lateral visto 15 + capa de regrueso 15 = 30 mm en cada extremo exterior
    near(box({ ...izqReg, x: izqReg.gx }).x1 - box({ ...izqFull, x: izqFull.gx }).x0, 30, EPS + 1,
      'espesor del lado regrueso IZQ')
    near(box({ ...derFull, x: derFull.gx }).x1 - box({ ...derReg, x: derReg.gx }).x0, 30, EPS + 1,
      'espesor del lado regrueso DER')
  })

  it('el poste central son los dos laterales cortos, que arrancan sobre la base', () => {
    const plinths = all.filter(p => p.name === 'Zócalo Frontal').map(p => box({ ...p, x: p.gx }))
    assert.equal(plinths.length, 2)
    const [left, right] = plinths.sort((a, b) => a.x0 - b.x0)
    near(left.x0, 15, EPS, 'rodapié IZQ arranca a 15 del borde')
    near(right.x1, W * 2 - 15, EPS, 'rodapié DER termina a 15 del borde')
    assert.ok(right.x0 > left.x1, 'los rodapiés no se pisan')
    near(right.x0 - left.x1, 30, EPS, 'huella de 2×15 del poste central entre zócalos')

    // El poste central son los laterales cortos (705), no los vistos (770): van
    // 20mm retrasados y arrancan sobre la base, dejando la huella de 30mm.
    const post = all.filter(p => p.type === 'lateral' && p.height === 705)
    assert.equal(post.length, 2)
    for (const p of post) {
      const b = box({ ...p, x: p.gx })
      near(b.y0, PLINTH + T, EPS + 0.5, 'el lateral corto arranca sobre la base')
      near(b.z0, FRONT_SETBACK, EPS + 0.5, 'el lateral corto va 20mm retrasado')
    }
    // Los laterales vistos exteriores sí bajan hasta el piso.
    const full = all.filter(p => p.type === 'lateral' && p.height === 770)
    assert.equal(full.length, 2)
    for (const p of full) {
      near(box({ ...p, x: p.gx }).y0, 0, EPS, 'el lateral visto exterior llega al piso')
      near(box({ ...p, x: p.gx }).z0, 0, EPS, 'el lateral visto exterior va a ras del frente')
    }
  })

  it('las dos unidades se exportan contiguas en el orden IZQ → DER', () => {
    const EA = bundleClientEngine('exportAdapters.js')
    const mods = [
      { ...generateProject({ moduleType: 'base_regrueso', regrueso_side: 'IZQUIERDO' }), id: 'MOD-I' },
      { ...generateProject({ moduleType: 'base_regrueso', regrueso_side: 'DERECHO' }), id: 'MOD-D' },
    ]
    const origins = EA.moduleOrigins(mods)
    assert.equal(origins.length, 2)
    const maxOf = (o) => Math.max(...o.boxes.map(b => o.x + b.cx + b.dx / 2))
    const minOf = (o) => Math.min(...o.boxes.map(b => o.x + b.cx - b.dx / 2))
    near(minOf(origins[1]), maxOf(origins[0]), 0.01, 'los dos muebles quedan contiguos')
    // el visto del IZQ (a la derecha) toca el visto del DER (a la izquierda)
    const contact = minOf(origins[1]) - maxOf(origins[0])
    near(contact, 0, 0.01, 'sin separación ni solape')
  })
})

// ─── 5. BOM del par ─────────────────────────────────────────────────────────

describe('base_regrueso · BOM y cotización del par', () => {
  it('2 muebles = 16 bisagras, 8 cava 45 y 0 tiradores', () => {
    const { calculateQuote } = bundleClientEngine('PricingEngine.js')
    const a = generateProject({ moduleType: 'base_regrueso', regrueso_side: 'IZQUIERDO' })
    const b = generateProject({ moduleType: 'base_regrueso', regrueso_side: 'DERECHO' })
    const q = calculateQuote([a, b])
    assert.equal(q.moduleCount, 2)
    assert.equal(q.hardware.hinges.qty, 16)
    assert.equal(q.hardware.handles.qty, 0)
    assert.equal(q.hardware.drawerSlides.qty, 0)
    assert.ok(q.totalMaterialM2 > 12.8 && q.totalMaterialM2 < 13.4, `área ${q.totalMaterialM2}`)
  })
})
