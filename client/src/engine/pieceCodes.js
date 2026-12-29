/**
 * Orbin AI — CÓDIGO ÚNICO DE PIEZA FÍSICA (Fase 1 · Ronda 2B · T3)
 * ─────────────────────────────────────────────────────────────────────────────
 * Antes convivían dos sistemas: pantalla/CSV mostraban el id del motor («LAT-L-001») y las etiquetas
 * un código propio («ORB-3673081D-LAT-01»); el DXF y el DAE usaban un tercero. Un taller que pegaba una
 * etiqueta no podía buscar esa pieza en el CSV. Ahora hay UNA gramática y UNA función para todas las
 * superficies (pantalla, CSV, etiquetas, folha de corte, DXF, DAE).
 *
 * GRAMÁTICA:   M{n} - {TIPO} [ - {L|R} ] - {NN}
 *   M{n}   posición del módulo en el proyecto (M1, M2…). Único por proyecto.
 *   TIPO   3 letras fijas por tipo de pieza del motor (tabla LABEL_PREFIX de shopDocs.js); donde el mismo
 *          tipo del motor agrupa piezas distintas (caja de gaveta: lateral ≠ frente/trasera; travesaño
 *          frontal ≠ trasero) la familia del id del motor desempata (CGL/CGE, TRF/TRB).
 *   L|R    lado, SOLO cuando la pieza lo tiene: laterales (LAT-L/LAT-R del motor o «Izquierdo/Derecho» en el nombre), tampones, y las dos
 *          copias de un lateral de cajón (la de menor x es L). Lateral izquierdo ≠ derecho.
 *   NN     correlativo de 2 dígitos por (módulo, tipo, lado), en orden de emisión del motor.
 * Una pieza con `quantity` > 1 tiene un código POR COPIA FÍSICA (la etiqueta se pega a cada una).
 *
 * El código NO depende del idioma ni del nombre traducido, y NO cambia el motor (precios y despiece intactos):
 * es una función pura de `module.pieces` y de la posición del módulo.
 *
 * PURO (sin DOM ni React).
 */
import { LABEL_PREFIX } from './shopDocs.js'

export const CODE_GRAMMAR = 'M{n}-{TIPO}[-{L|R}]-{NN}'

/** Familias de id del motor que desempatan el tipo (misma `type`, piezas físicas distintas). */
const ID_FAMILY_TOKEN = [
  ['GAV-LAT', 'CGL'],   // lateral de caja de gaveta
  ['GAV-EST', 'CGE'],   // frente/trasera de caja de gaveta
  ['TRAV-F', 'TRF'],    // travesaño frontal
  ['TRAV-B', 'TRB'],    // travesaño trasero
]
const SIDE_IN_ID = /-(L|R)-\d+(?:-P\d+)?$/

const pieceToken = (p) => {
  const id = String(p.id || '')
  for (const [fam, tok] of ID_FAMILY_TOKEN) if (id.startsWith(fam)) return tok
  return LABEL_PREFIX[p.type] || 'PZA'
}

/** Lado de la copia k (0-based) de la pieza `p`, o '' si la pieza no tiene lado. */
function sideOf(p, k) {
  const m = SIDE_IN_ID.exec(String(p.id || ''))
  if (m) return m[1]
  // Sin lado en el id (p.ej. base_regrueso: «BR-001»): el NOMBRE canónico del motor lo declara (Izquierdo/Derecho).
  const nm = String(p.name || '')
  if (/\b(izq|izquierd\w*|esquerd\w*|left)\b/i.test(nm)) return 'L'
  if (/\b(der|derech\w*|direit\w*|right)\b/i.test(nm)) return 'R'
  const inst = Array.isArray(p.instances) ? p.instances : null
  if (inst && inst.length === 2 && String(p.id || '').startsWith('GAV-LAT')) {
    const [a, b] = inst
    if (typeof a.x === 'number' && typeof b.x === 'number' && a.x !== b.x) return (inst[k].x === Math.min(a.x, b.x)) ? 'L' : 'R'
  }
  return ''
}

const srcPieces = (mod) => (mod && ((mod.pieces && mod.pieces.length) ? mod.pieces : (mod.piezas && mod.piezas.length ? mod.piezas : []))) || []

/** Id de la COPIA física k de una pieza (mismo criterio que el cutList del motor y extractPieces). */
export const copyId = (p, k, qty) => (qty > 1 ? `${p.id}-${k + 1}` : p.id)

/**
 * Códigos de un módulo: devuelve `{ moduleCode, byId: Map<idCopia, código>, perPiece: código[][] }`
 * (perPiece[i] = códigos de las copias de pieces[i], en orden).
 */
export function buildModuleCodes(mod, moduleIndex = 0) {
  const moduleCode = `M${moduleIndex + 1}`
  const count = {}
  const byId = new Map()
  const perPiece = []
  srcPieces(mod).forEach((p) => {
    const qty = Math.max(1, Math.floor(Number(p.quantity) || 1))
    const token = pieceToken(p)
    const codes = []
    for (let k = 0; k < qty; k++) {
      const side = sideOf(p, k)
      const key = `${token}|${side}`
      count[key] = (count[key] || 0) + 1
      const code = `${moduleCode}-${token}${side ? `-${side}` : ''}-${String(count[key]).padStart(2, '0')}`
      codes.push(code)
      if (p.id != null) byId.set(copyId(p, k, qty), code)
    }
    perPiece.push(codes)
  })
  return { moduleCode, byId, perPiece }
}

/** Código de una fila de cutList / id de copia. Un id partido por placa (`-P1`) hereda el código de su base. */
export function codeOfId(byId, id) {
  if (!byId || id == null) return undefined
  if (byId.has(id)) return byId.get(id)
  const m = /^(.*)-(P\d+)$/.exec(String(id))
  if (m && byId.has(m[1])) return `${byId.get(m[1])}-${m[2]}`
  return undefined
}

/**
 * Copia de los módulos con `moduleCode`, `pieces[].codes`/`.code` y `cutList[].code` ya puestos.
 * Idempotente: un módulo ya sellado (`moduleCode`) se deja tal cual. NO muta la entrada.
 */
export function stampPieceCodes(modules) {
  return (modules || []).map((mod, i) => {
    if (!mod || mod.moduleCode) return mod
    const { moduleCode, byId, perPiece } = buildModuleCodes(mod, i)
    const stampList = (list) => (Array.isArray(list) ? list.map((p, j) => ({ ...p, codes: perPiece[j], code: perPiece[j] && perPiece[j][0] })) : list)
    const out = { ...mod, moduleCode }
    if (Array.isArray(mod.pieces) && mod.pieces.length) out.pieces = stampList(mod.pieces)
    else if (Array.isArray(mod.piezas) && mod.piezas.length) out.piezas = stampList(mod.piezas)
    if (Array.isArray(mod.cutList)) out.cutList = mod.cutList.map((r) => ({ ...r, code: codeOfId(byId, r.id) ?? r.id }))
    return out
  })
}

/** Sella UN módulo que ya sabemos que ocupa la posición `index` del proyecto. */
export function stampModuleAt(mod, index) {
  if (!mod) return mod
  const arr = []
  arr[index] = { ...mod, moduleCode: undefined }
  return stampPieceCodes(arr)[index]
}

/**
 * Comprime una lista de códigos para una celda de tabla: consecutivos del mismo prefijo → «M1-FGV-01…03».
 */
export function compressCodes(codes) {
  const list = [...new Set((codes || []).filter(Boolean))].sort()
  const groups = []
  for (const c of list) {
    const m = /^(.*-)(\d+)$/.exec(c)
    if (!m) { groups.push({ pre: c, a: null, b: null }); continue }
    const n = Number(m[2]), last = groups[groups.length - 1]
    if (last && last.pre === m[1] && last.b === n - 1) last.b = n
    else groups.push({ pre: m[1], a: n, b: n, w: m[2].length })
  }
  return groups.map((g) => (g.a == null ? g.pre
    : g.a === g.b ? `${g.pre}${String(g.a).padStart(g.w, '0')}`
    : `${g.pre}${String(g.a).padStart(g.w, '0')}…${String(g.b).padStart(g.w, '0')}`)).join(', ')
}
