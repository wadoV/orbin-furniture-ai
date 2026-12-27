/**
 * Orbin AI — MODELO DE JERARQUÍA DE CAPAS (ADITIVO F3, 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * DERIVADO, no persistido. `modules[]` sigue siendo la única fuente de verdad
 * (autosave, multiplayer, contentHash y Supabase no cambian). Este módulo
 * proyecta ese array a un árbol de 3 niveles para la UI:
 *
 *   Nivel 1 · Proyecto  → el conjunto de módulos activos
 *   Nivel 2 · Capa      → cada `module` (design: configuration + pieces)
 *   Nivel 3 · Subcapa   → cada pieza de `module.pieces` (o `cutList` de respaldo)
 *
 * Funciones PURAS: no mutan la entrada, no tocan React, no traducen. Las etiquetas
 * canónicas se localizan en la capa de presentación (LayerTree.jsx).
 */

import { piecesOf as sharedPiecesOf, countListUnits } from '../lib/pieceCount.js'

export const LAYER_LEVEL = { PROJECT: 1, MODULE: 2, PIECE: 3 }

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

// ★ 2026-12-27 (Tarea 6 · B): misma lista y mismo conteo que el Resumo (lib/pieceCount.js).
const piecesOf = sharedPiecesOf

/**
 * Proyecta `modules[]` a un árbol Proyecto → Capas → Subcapas.
 * @param {Array}  modules
 * @param {object} [opts] { projectId, projectLabel }
 * @returns {object} nodo raíz (level 1)
 */
export function buildLayerTree(modules = [], opts = {}) {
  const list = Array.isArray(modules) ? modules.filter(Boolean) : []

  const moduleNodes = list.map((mod, i) => {
    const cfg = mod.configuration || {}
    const moduleId = mod.id || `MOD-${i + 1}`
    const pieces = piecesOf(mod)

    return {
      id: moduleId,
      level: LAYER_LEVEL.MODULE,
      kind: 'module',
      label: moduleId,
      meta: {
        moduleType: cfg.moduleType || mod.type || 'standard',
        width: num(cfg.width),
        height: num(cfg.height),
        thickness: num(cfg.thickness),
        pieceCount: countListUnits(pieces),   // unidades a cortar (antes: filas)
      },
      children: pieces.map((p, j) => ({
        id: p.id || `${moduleId}-P${j + 1}`,
        level: LAYER_LEVEL.PIECE,
        kind: 'piece',
        label: p.name || p.type || `P${j + 1}`,
        meta: {
          pieceType: p.type || null,
          width: num(p.width ?? p.nominalWidth),
          height: num(p.height ?? p.nominalHeight),
          thickness: num(p.thickness),
        },
        children: [],
      })),
    }
  })

  return {
    id: opts.projectId || 'PROJECT',
    level: LAYER_LEVEL.PROJECT,
    kind: 'project',
    label: opts.projectLabel || '',
    meta: {
      moduleCount: moduleNodes.length,
      pieceCount: moduleNodes.reduce((sum, m) => sum + m.meta.pieceCount, 0),
    },
    children: moduleNodes,
  }
}

/** Recorre el árbol en profundidad y devuelve una lista plana de nodos. */
export function flattenLayerTree(root, out = []) {
  if (!root) return out
  out.push(root)
  for (const child of root.children || []) flattenLayerTree(child, out)
  return out
}

/** Busca un nodo por id (módulo o pieza). */
export function findLayerNode(root, id) {
  if (!root) return null
  if (root.id === id) return root
  for (const child of root.children || []) {
    const hit = findLayerNode(child, id)
    if (hit) return hit
  }
  return null
}

/** Conteo por nivel: { project, module, piece }. */
export function countLayerLevels(root) {
  const acc = { project: 0, module: 0, piece: 0 }
  for (const node of flattenLayerTree(root)) {
    if (node.kind === 'project') acc.project++
    else if (node.kind === 'module') acc.module++
    else if (node.kind === 'piece') acc.piece++
  }
  return acc
}
