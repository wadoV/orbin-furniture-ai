/**
 * GalleryCard — UNA sola tarjeta para los diseños de la Galería (UX-1 Parte 3).
 * Solo presentación: recibe datos ya resueltos y las acciones como nodos; no decide nada.
 * Sistema de la casa: superficies surface-*, acento ámbar (primary), gris muted para texto,
 * anillo de foco global (index.css :focus-visible), `.btn-primary` / `.btn-secondary`.
 *
 * Props:
 *   title      — nombre del diseño
 *   thumb      — { w, h, drawers?, doors?, layout? } en mm: miniatura esquemática frontal,
 *                SIEMPRE en la proporción real ancho:alto (se deriva de datos ya guardados)
 *   category   — etiqueta de categoría ya localizada (opcional)
 *   badges     — [{ icon?, text }] etiquetas sobrias extra (tipo de módulo, «en producción»…)
 *   lines      — [{ text, mono? }] líneas de meta (medidas, detalle, módulos·piezas…)
 *   verified   — { label } muestra el escudo de verificado
 *   actions    — nodos de acción (se alinean en una fila; área táctil ≥44 px)
 *   notes      — [{ code, text, level }] notas técnicas; si hay, la tarjeta muestra el desplegable (guiado por datos)
 *   notesLabel — texto ya localizado del botón de notas (p. ej. «15 notas técnicas»)
 *   children   — contenido extra bajo las acciones (p. ej. notas técnicas desplegables)
 */
import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'

const BOX_W = 160, BOX_H = 112, PAD = 10

/** Silueta frontal esquemática: respeta la proporción ancho:alto del mueble. */
export function GalleryThumb({ w, h, drawers = 0, doors = 0, layout }) {
  const W = Number(w) > 0 ? Number(w) : 0
  const H = Number(h) > 0 ? Number(h) : 0
  if (!W || !H) {
    return <div className="w-full h-full flex items-center justify-center text-subtle text-xs" aria-hidden="true">—</div>
  }
  const k = Math.min((BOX_W - PAD * 2) / W, (BOX_H - PAD * 2) / H)
  const rw = W * k, rh = H * k
  const x0 = (BOX_W - rw) / 2, y0 = (BOX_H - rh) / 2
  const nd = Math.max(0, Math.min(8, Math.floor(drawers)))
  const nr = Math.max(0, Math.min(4, Math.floor(doors)))
  const horizontal = layout === 'horizontal'
  const lines = []
  if (nd > 0 && !horizontal) {
    for (let i = 1; i < nd; i++) lines.push(<line key={'d' + i} x1={x0} x2={x0 + rw} y1={y0 + (rh * i) / nd} y2={y0 + (rh * i) / nd} />)
  }
  if (nd > 0 && horizontal) {
    for (let i = 1; i < nd; i++) lines.push(<line key={'h' + i} y1={y0} y2={y0 + rh} x1={x0 + (rw * i) / nd} x2={x0 + (rw * i) / nd} />)
  }
  if (nd === 0 && nr > 1) {
    for (let i = 1; i < nr; i++) lines.push(<line key={'p' + i} y1={y0} y2={y0 + rh} x1={x0 + (rw * i) / nr} x2={x0 + (rw * i) / nr} />)
  }
  return (
    <svg viewBox={`0 0 ${BOX_W} ${BOX_H}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full" aria-hidden="true" focusable="false">
      <g fill="none" strokeLinecap="round" strokeWidth="1.5">
        <rect x={x0} y={y0} width={rw} height={rh} rx="2" className="stroke-primary" fill="rgba(245,166,35,0.06)" />
        <g className="stroke-muted" strokeWidth="1">{lines}</g>
      </g>
    </svg>
  )
}

export default function GalleryCard({ title, thumb, category, badges = [], lines = [], verified, actions, notes = [], notesLabel, children }) {
  const [notesOpen, setNotesOpen] = useState(false)
  return (
    <article className="group flex flex-col gap-3 p-4 rounded-2xl bg-surface border border-border hover:bg-surface-2 hover:border-primary/40 focus-within:border-primary/40 transition-colors min-w-0">
      {thumb && (
        <div className="w-full h-28 tablet:h-32 rounded-xl bg-surface-1 border border-border overflow-hidden">
          <GalleryThumb {...thumb} />
        </div>
      )}

      <div className="flex items-start justify-between gap-2 min-w-0">
        <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2 break-words min-w-0">{title}</h3>
        {verified && <ShieldCheck size={16} className="text-primary shrink-0 mt-0.5" aria-label={verified.label} />}
      </div>

      {(category || badges.length > 0) && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {category && (
            <span className="px-2 py-0.5 rounded-md border border-border bg-surface-3 text-muted text-[10px] font-black uppercase tracking-widest max-w-full break-words">
              {category}
            </span>
          )}
          {badges.map((b, i) => (
            <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border text-muted text-[10px] font-black uppercase tracking-widest max-w-full break-words">
              {b.icon}{b.text}
            </span>
          ))}
        </div>
      )}

      {lines.length > 0 && (
        <div className="space-y-1 min-w-0">
          {lines.map((l, i) => (
            <p key={i} className={`text-xs text-muted leading-snug break-words ${l.mono ? 'font-mono' : ''}`}>{l.text}</p>
          ))}
        </div>
      )}

      {actions && <div className="flex items-center gap-2 mt-auto pt-1 [&>button]:min-h-[44px]">{actions}</div>}
      {notes.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setNotesOpen(o => !o)}
            aria-expanded={notesOpen}
            className="btn-secondary self-start min-h-[44px] px-3 py-1.5 text-xs text-muted"
          >
            {notesLabel} {notesOpen ? '▴' : '▾'}
          </button>
          {notesOpen && (
            <ul className="space-y-1.5">
              {notes.map(n => (
                <li key={n.code} className={`text-xs leading-snug pl-3 border-l-2 text-muted ${n.level === 'error' ? 'border-primary/60' : 'border-border'}`}>
                  {n.text}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {children}
    </article>
  )
}
