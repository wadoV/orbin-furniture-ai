/**
 * Orbin AI — Árbol de capas (ADITIVO F3, 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Vista de 3 niveles DERIVADA de `modules[]`:
 *   Proyecto → Capas (módulos) → Subcapas (piezas)
 *
 * No persiste nada ni modifica el estado: sólo lee `modules` y emite selección
 * hacia App (selectedModuleId / selectedPieceIds), que ya existían.
 */

import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FolderOpen, Layers, Square, Box } from 'lucide-react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { localizePieceName } from '../engine/pieceNames.js'
import { buildLayerTree } from '../engine/layerHierarchy.js'

function Row({ node, depth, collapsed, toggle, selectedModuleId, selectedPieceIds, onSelectModule, onSelectPiece, t, lang }) {
  const isOpen = !collapsed.has(node.id)
  const isModule = node.kind === 'module'
  const isPiece = node.kind === 'piece'
  const hasChildren = (node.children || []).length > 0

  const selected = isModule
    ? node.id === selectedModuleId
    : (isPiece && selectedPieceIds && selectedPieceIds.has(node.id))

  let label = node.label
  if (node.kind === 'project') label = t('layer_project') || 'Proyecto'
  else if (isModule) {
    const key = node.meta.moduleType === 'panel' ? 'module_panel' : node.meta.moduleType
    label = t(key, node.meta.moduleType) || node.label
  } else if (isPiece) label = localizePieceName(node.label, lang)

  const Icon = node.kind === 'project' ? FolderOpen : (isModule ? Layers : Square)

  const onClick = () => {
    if (hasChildren) toggle(node.id)
    if (isModule && onSelectModule) onSelectModule(node.id)
    if (isPiece && onSelectPiece) {
      const next = new Set(selectedPieceIds || [])
      if (next.has(node.id)) next.delete(node.id)
      else next.add(node.id)
      onSelectPiece(next)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        aria-expanded={hasChildren ? isOpen : undefined}
        className={`w-full flex items-center gap-1.5 text-left py-1.5 pr-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          selected ? 'bg-primary/15 text-primary' : 'text-zinc-300 hover:bg-white/5'
        }`}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        <span className="w-3.5 shrink-0 opacity-60">
          {hasChildren ? (isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />) : null}
        </span>
        <Icon size={12} className={node.kind === 'project' ? 'text-primary shrink-0' : 'shrink-0 opacity-70'} />
        <span className="truncate text-[11px] font-semibold">{label}</span>
        {isModule && (
          <span className="ml-auto shrink-0 text-[9px] font-black uppercase tracking-wider text-zinc-500">
            {node.meta.pieceCount} {t('pieces', 'piezas')}
          </span>
        )}
        {isPiece && node.meta.width && node.meta.height && (
          <span className="ml-auto shrink-0 text-[9px] text-zinc-500 tabular-nums">
            {node.meta.width}×{node.meta.height}
          </span>
        )}
      </button>
      {hasChildren && isOpen && (node.children || []).map((child) => (
        <Row
          key={child.id}
          node={child}
          depth={depth + 1}
          collapsed={collapsed}
          toggle={toggle}
          selectedModuleId={selectedModuleId}
          selectedPieceIds={selectedPieceIds}
          onSelectModule={onSelectModule}
          onSelectPiece={onSelectPiece}
          t={t}
          lang={lang}
        />
      ))}
    </>
  )
}

export default function LayerTree({
  modules = [],
  selectedModuleId = null,
  selectedPieceIds = null,
  onSelectModule = null,
  onSelectPiece = null,
}) {
  const { t, lang } = usePreferences()
  // Ids colapsados (por defecto todo expandido para que la jerarquía se vea).
  const [collapsed, setCollapsed] = useState(() => new Set())

  const root = useMemo(() => buildLayerTree(modules, {}), [modules])

  const toggle = (id) => setCollapsed((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  if (!root.children.length) return null

  return (
    <div className="bg-zinc-900/60 backdrop-blur-lg border border-zinc-800/50 rounded-2xl p-4 shadow-xl">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[10px] tracking-widest uppercase font-semibold text-zinc-500 flex items-center gap-2">
          <Box size={14} className="text-zinc-500" />
          {t('layer_tree_title') || 'Árbol de capas'}
        </h3>
        <span className="text-[9px] font-black uppercase tracking-wider text-zinc-500">
          {root.meta.moduleCount} {t('layer_module', 'capas')} · {root.meta.pieceCount} {t('pieces', 'piezas')}
        </span>
      </div>
      <div className="space-y-0.5" role="tree" aria-label={t('layer_tree_title') || 'Árbol de capas'}>
        <Row
          node={root}
          depth={0}
          collapsed={collapsed}
          toggle={toggle}
          selectedModuleId={selectedModuleId}
          selectedPieceIds={selectedPieceIds}
          onSelectModule={onSelectModule}
          onSelectPiece={onSelectPiece}
          t={t}
          lang={lang}
        />
      </div>
    </div>
  )
}
