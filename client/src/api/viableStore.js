/**
 * Orbin AI — Viable Designs Store (persistencia resiliente de la Biblioteca Verificada).
 * ─────────────────────────────────────────────────────────────────────────────
 * Fuente única que usan el visor 3D (guardar) y la Galería (listar/eliminar).
 *
 * ★ 2026-10-10 — RESILIENCIA DE PILOTO. El backend /save-viable exige Supabase y
 *   devuelve 503 si no está (fallback en memoria omitido a propósito). Para el piloto
 *   de taller eso es frágil: una demo no puede depender de Supabase remoto. Igual que
 *   auth.js ya hace ("Supabase caído no debe expulsar al taller"), acá:
 *     · DEMO_MODE → localStorage es la fuente de verdad (offline-first, sin 503).
 *     · Producción → API server (Supabase), con fallback a localStorage ante fallo de
 *       transporte (503/red). NUNCA se hace fallback ante NOT_VIABLE (400): la
 *       viabilidad la decide el guard; un diseño rechazado no se guarda en ningún lado.
 *
 * La forma de cada registro espeja la fila que devuelve GET /designs/viable, para que
 * GalleryCatalog renderice sin ramas especiales:
 *   { id, design_name, module_type, category, parametric_json, engine_version, created_at }
 */
import { api } from './client.js'
import { getInitialSeeds } from '../data/seedViableDesigns.js'
import { persistViable, classifyLocal, uploadOwnDesigns, ViableSaveError } from '../lib/viableSync.js'

const LS_KEY = 'orbin:viableDesigns'
const isLocalId = (id) => typeof id === 'string' && id.startsWith('local:')

// ─────────────────────────────────────────────────────────────────────────────
// ★ DEMO SEED — 3 diseños verificados para que la Galería abra poblada.
//   Se inyectan UNA VEZ si localStorage está vacío. El usuario puede eliminarlos
//   y no vuelven (el flag `orbin:viableSeeded` lo impide).
// ─────────────────────────────────────────────────────────────────────────────
const SEED_FLAG = 'orbin:viableSeeded'
const DISMISSED_SEEDS_FLAG = 'orbin:dismissedSeeds'

// Convertir seedViableDesigns.js a formato viable_designs (con aliases esperados)
function buildDemoSeed() {
  const seeds = getInitialSeeds()
  return Object.freeze(seeds.map(s => ({
    id: s.id,
    design_name: s.nombre,
    module_type: s.parametric_json?.moduleType || 'standard',
    category: s.categoria,
    parametric_json: s.parametric_json,
    engine_version: 'seed-certified-v1',
    created_at: s.createdAt,
    updatedAt: s.updatedAt,
    _local: true,
    _isSeed: true,
    validation: { status: 'VALIDADO', errors: [], specAdjustments: [] },
  })))
}

const DEMO_SEED = buildDemoSeed()

function ensureDemoSeed() {
  try {
    const seeded = localStorage.getItem(SEED_FLAG)
    const dismissed = JSON.parse(localStorage.getItem(DISMISSED_SEEDS_FLAG) || '[]')
    const existing = readLocal()
    
    // Si ya hay datos de usuario, marca como sembrado y retorna
    if (existing.length > 0 && !seeded) {
      localStorage.setItem(SEED_FLAG, '1')
      return
    }
    
    // Si ya está marcado como sembrado, solo agrega seeds que no fueron descartadas
    if (seeded) {
      const filtered = DEMO_SEED.filter(s => !dismissed.includes(s.id))
      const current = readLocal()
      const seedIds = new Set(filtered.map(s => s.id))
      const userDesigns = current.filter(d => !d._isSeed)
      const toWrite = [...filtered, ...userDesigns]
      if (toWrite.length > 0 && JSON.stringify(current) !== JSON.stringify(toWrite)) {
        writeLocal(toWrite)
      }
      return
    }
    
    // Primera vez: escribe seeds completos
    writeLocal([...DEMO_SEED])
    localStorage.setItem(SEED_FLAG, '1')
  } catch { /* silencioso: localStorage deshabilitado */ }
}

function markSeedDismissed(seedId) {
  try {
    const dismissed = JSON.parse(localStorage.getItem(DISMISSED_SEEDS_FLAG) || '[]')
    if (!dismissed.includes(seedId)) {
      dismissed.push(seedId)
      localStorage.setItem(DISMISSED_SEEDS_FLAG, JSON.stringify(dismissed))
    }
  } catch { /* silencioso */ }
}

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch { return [] }
}
const UPLOAD_MAP_KEY = 'orbin:viableUploadMap'   // {localId → serverId}: idempotencia de la subida (R4B)
function readUploadMap() {
  try { const o = JSON.parse(localStorage.getItem(UPLOAD_MAP_KEY) || '{}'); return o && typeof o === 'object' ? o : {} } catch { return {} }
}
function writeUploadMap(m) { try { localStorage.setItem(UPLOAD_MAP_KEY, JSON.stringify(m)); return true } catch { return false } }
function writeLocal(arr) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(arr)); return true } catch { return false }
}

/** Error tipado para distinguir "rechazado por no viable" de un fallo de transporte. */
export class ViabilityError extends Error {
  constructor(message, { blocked = false, code = null } = {}) {
    super(message); this.name = 'ViabilityError'; this.blocked = blocked; this.code = code
  }
}

/**
 * Guarda un diseño verificado EN EL SERVIDOR (con el user_id de la cuenta).
 * ★ 2026-12-29 (R4B): ya NO hay fallback silencioso a localStorage. Antes un 401/503/red/500
 *   devolvía un registro `local:` y la UI decía «Guardado» aunque el server no lo tenía.
 *   · Rechazo del guard (400/NOT_VIABLE/BAD_INPUT) → ViabilityError{blocked:true}.
 *   · Cualquier otro fallo → ViableSaveError (el diseño NO quedó guardado; la UI debe decirlo).
 * localStorage no recibe copia de lo guardado: es por navegador, no por cuenta, y mezclaría
 * cuentas en un equipo compartido. El server es la única fuente de verdad de lo guardado.
 * @returns {Promise<object>} fila guardada en el server (id, design_name, module_type, category, created_at).
 */
export async function saveViable({ designName, params, category }) {
  return persistViable(
    (n, p, c) => api.saveViableDesign(n, p, c),
    { designName, params, category },
    (err) => new ViabilityError(err?.message || 'Diseño no viable', { blocked: true, code: err?.serverCode || null }),
  )
}

/**
 * Lista la biblioteca. DEMO → localStorage. Producción → server + merge con cualquier
 * registro local (fallback) deduplicado, orden descendente por fecha.
 * @returns {Promise<object[]>}
 */
export async function listViable() {
  ensureDemoSeed()  // Siempre garantiza seeds si está vacío (modo y no-modo)

  // ★ 2026-10-18: en DEMO también se lee el server (antes solo localStorage, y los
  //   diseños guardados en Supabase no aparecían). Si el server falla, cae a local.
  let server = []
  try {
    const res = await api.listViableDesigns()
    server = Array.isArray(res?.designs) ? res.designs : []
  } catch { /* cae a solo-local */ }
  const uploaded = readUploadMap()
  const local = readLocal().filter(d => !uploaded[d.id])   // R4B: lo ya subido se ve por su fila del server
  const seen = new Set(server.map(d => d.id))
  const merged = [...server, ...local.filter(d => !seen.has(d.id))]
  const sorted = merged.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
  
  // Si el resultado está vacío, retorna al menos las seeds (fallback absoluto)
  if (sorted.length === 0) {
    const dismissed = JSON.parse(localStorage.getItem(DISMISSED_SEEDS_FLAG) || '[]')
    return DEMO_SEED.filter(s => !dismissed.includes(s.id))
  }
  return sorted
}

/**
 * Elimina un registro. Los `local:` se purgan de localStorage; los del server pasan por
 * DELETE /designs/viable/:id (y además se limpia cualquier espejo local).
 * @returns {Promise<boolean>}
 */
export async function removeViable(id) {
  const rec = readLocal().find(d => d.id === id)
  // Seeds (locales): se marcan como descartadas y no vuelven.
  if (rec?._isSeed || (id && id.startsWith('seed:'))) {
    markSeedDismissed(id)
    writeLocal(readLocal().filter(d => d.id !== id))
    return true
  }
  // Registros solo locales (fallback offline): purga local.
  if (isLocalId(id)) {
    writeLocal(readLocal().filter(d => d.id !== id))
    return true
  }
  // ★ 2026-10-18: en DEMO también se borra en el server (antes solo local → la fila volvía).
  await api.deleteViableDesign(id)            // server autoritativo (lanza si falla)
  writeLocal(readLocal().filter(d => d.id !== id))
  return true
}

/** Qué hay en este navegador y qué haría la subida (sin tocar nada). */
export function localUploadSummary() {
  const c = classifyLocal(readLocal(), DEMO_SEED.map(s => s.id))
  const map = readUploadMap()
  const ownPending = c.own.filter(d => !map[d.id]).length
  const legacyPending = c.legacy.filter(d => !map[d.id]).length
  return { pending: ownPending + legacyPending, ownPending, legacyPending, catalog: c.catalog.length }
}

/**
 * Subida única, explícita e idempotente de los diseños propios (`local:`) a la cuenta actual.
 * Sube los `local:` propios y las semillas legado adoptadas por el dueño (R4B ajuste);
 * no sube semillas de código; no borra ni pisa nada local.
 */
export async function uploadLocalToServer() {
  const { own, legacy } = classifyLocal(readLocal(), DEMO_SEED.map(s => s.id))
  let serverRows = []
  try { serverRows = (await api.listViableDesigns())?.designs || [] }
  catch (err) { throw new ViableSaveError(err) }
  return uploadOwnDesigns({
    own: [...own, ...legacy], serverRows,
    saveFn: (n, p, c) => api.saveViableDesign(n, p, c),
    getMap: readUploadMap, setMap: writeUploadMap,
  })
}

export { ViableSaveError }
export default { saveViable, listViable, removeViable, ViabilityError, localUploadSummary, uploadLocalToServer }
