/**
 * Orbin AI — Pre-chequeo de repisas ANTES de generar (2026-12-27).
 * Fuente única de verdad: corre el motor real y lee el registro SHELF_DROPPED_DRAWERS_FULL.
 * No duplica la geometría en el cliente (la altura útil depende de zócalo, tampo, alineación,
 * auto-fit de cajones…): el formulario pregunta aquí y muestra el aviso junto al campo.
 */
const { generateProject } = require('./closetEngine')

const NUM = ['width', 'height', 'depth', 'thickness', 'backThickness', 'numShelves', 'numDrawers',
  'numDividers', 'drawerHeight', 'baseboardHeight', 'numDoors']

/** @returns {{requested:number, drawers:number}|null} null = la repisa pedida sí entra (o no se pidió) */
function preflightShelves(raw) {
  if (!raw || typeof raw !== 'object') return null
  const p = { ...raw }
  for (const k of NUM) if (p[k] !== undefined) p[k] = Number(p[k])
  if (!(p.numShelves > 0) || !(p.numDrawers > 0)) return null   // nada que descartar
  let d
  try { d = generateProject(p) } catch (e) { return null }       // el pre-chequeo nunca bloquea el formulario
  const adj = d && d.success !== false && (d.specAdjustments || []).find(a => a && a.code === 'SHELF_DROPPED_DRAWERS_FULL')
  return adj ? { requested: adj.requested, drawers: adj.params.drawers } : null
}

module.exports = { preflightShelves }
