/**
 * Contrato del guardado nombrado de Projetos (POST /api/projects/save).
 *
 * El server exige `design.id` (server/src/routes/projects.js) y persiste
 * `design.modules`. ProjectsPanel enviaba `{ modules }` sin id → 400
 * «El campo "design" con "id" es obligatorio.» (bug 2026-12-21).
 * Este helper es la única fuente del payload; lo cubre un test candado en
 * server/src/routes/projectsSave.contract.test.js.
 */

const z = (n, w = 2) => String(n).padStart(w, '0')

/** Id único por guardado nombrado (cada «Salvar Projeto» crea una entrada nueva). */
export function newProjectId(now = new Date(), rand = Math.random) {
  const stamp = `${now.getFullYear()}${z(now.getMonth() + 1)}${z(now.getDate())}-${z(now.getHours())}${z(now.getMinutes())}${z(now.getSeconds())}`
  const suffix = Math.floor(rand() * 0xffff).toString(16).padStart(4, '0')
  return `PRJ-${stamp}-${suffix}`
}

/** { id, modules } con los flags internos de UI fuera (igual que el guardado de App.jsx). */
export function buildProjectSavePayload(modules, id = newProjectId()) {
  return {
    id,
    modules: (modules || []).map(({ _demoSnapshot, ...m }) => m),
  }
}

/** Respuesta de GET /api/projects/:id → módulos a cargar (el server devuelve `modules`, no `design`). */
export function modulesFromLoadedProject(res) {
  if (res && Array.isArray(res.modules)) return res.modules
  if (res && res.design) return Array.isArray(res.design.modules) ? res.design.modules : [res.design]
  return null
}
