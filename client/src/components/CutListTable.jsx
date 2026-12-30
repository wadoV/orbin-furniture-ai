import { useState, useId } from 'react'
import { Download, Filter, ArrowUpDown, FileText, X, Eye, EyeOff } from 'lucide-react'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { usePreferences, mmToDisplay } from '../context/PreferencesContext.jsx'
import { localizePieceName } from '../engine/pieceNames.js'
import { cutListMatrix, cutListCSV, grossOf, netOf } from '../engine/cutListTable.js'
import { pieceTypeLabel, grainText, edgeLetters, criteriaLine, unitDeclaration } from '../engine/shopDocs.js'
import { formatDateTime } from '../lib/formatLocale.js'
import { plateOverflow, plateOverflowLabel, plateOverflowTitle, PLATE_LONG_MM, PLATE_SHORT_MM } from '../engine/plateFit.js'
import { APP_VERSION } from '../config/version.js'
import { betaStamp, STAMP_RGB } from '../engine/betaStamp.js'

// Fase 1 · R1 (F-04): letras de canto y veta localizadas desde shopDocs (misma fuente que los exports).
const EDGE_LABEL = (eb, lang) => edgeLetters(eb, lang)

// UX-1 P2 · C: medidas de la lista de corte en la unidad de visualización.
// mm = EXACTAMENTE como antes (número crudo, cabecera «mm»). La SSOT sigue en mm.
const dimValue = (n, unit) => (unit === 'mm' || typeof n !== 'number') ? n : mmToDisplay(n, unit)
const dimHeader = (t, unit, axis) => t(`${axis}_${unit === 'cm' || unit === 'in' ? unit : 'mm'}`)
// espesor: mm/cm = número crudo como siempre; in = pulgadas con 2 decimales
const thickValue = (n, unit, lang) => (unit === 'in' && typeof n === 'number') ? mmToDisplay(n, 'in').toFixed(2) : n
const thickHeader = (t, unit, lang) => unit === 'in' ? t('cl_thickness_in') : (t('cl_thickness') || (lang === 'EN' ? 'Thick.(mm)' : 'Esp.(mm)'))
const grainLabel = (lang, g) => grainText(g, lang)

const TYPE_COLOR = {
  structural:    'text-blue-400',
  shelf:         'text-green-400',
  baseboard:     'text-yellow-500',
  drawer_front:  'text-purple-400',
  standard_door: 'text-rose-400',
  drawer_box:    'text-purple-300',
  drawer_bottom: 'text-purple-200',
  // ★ F4 2026-07-19 (aditivo): pieza nueva del engine (tampo desk / bancada MDF)
  bancada:       'text-amber-300',
}

function exportCSV(cutList, t, lang, unit) {
  // Fase 1 · R1 (A1): el CSV exporta EXACTAMENTE lo que muestra la pantalla (misma matriz, cutListTable.js).
  const csv = cutListCSV(cutList, { lang, unit })
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `lista-de-corte-orbin-${Date.now()}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function exportPDF(cutList, t, lang, unit) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 14
  const m = cutListMatrix(cutList, { lang, unit })

  // F-16: se quitaron las 3 cajas de «contención» (alzado/planta/isométrica) que cruzaban la tabla y
  // la dejaban en 2/3 del ancho; la tabla ahora usa todo el ancho útil, sin nombres ni IDs truncados.
  doc.setFontSize(18)
  doc.setTextColor(245, 166, 35)
  doc.text(`Orbin AI — ${t('cut_list')}`, margin, 18)

  doc.setFontSize(9)
  doc.setTextColor(120, 120, 120)
  doc.text(`${t('cl_generated')}: ${formatDateTime(new Date(), lang)}  |  ${t('cl_total_pieces')}: ${cutList.length}`, margin, 25)
  doc.text(`${m.criteria}  ·  ${unitDeclaration(lang, unit)}`, margin, 30)

  const usable = pageW - 2 * margin   // 269 mm en A4 apaisado
  const widths = [38, 58, 30, 22, 22, 34, 16, 22, 27]   // suman 269
  autoTable(doc, {
    startY: 34,
    head: [m.headers],
    body: m.rows,
    theme: 'grid',
    tableWidth: usable,
    styles: { overflow: 'linebreak', cellPadding: 1.6 },
    headStyles: { fillColor: [20, 20, 20], textColor: [245, 166, 35], fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: [25, 25, 25] },
    bodyStyles: { textColor: [220, 220, 220], fontSize: 7.5, fillColor: [15, 15, 15] },
    columnStyles: {
      0: { cellWidth: widths[0], fontStyle: 'bold' },
      1: { cellWidth: widths[1] },
      2: { cellWidth: widths[2] },
      3: { cellWidth: widths[3], halign: 'right' },
      4: { cellWidth: widths[4], halign: 'right' },
      5: { cellWidth: widths[5], halign: 'right' },
      6: { cellWidth: widths[6], halign: 'right' },
      7: { cellWidth: widths[7] },
      8: { cellWidth: widths[8] },
    },
    margin: { top: 14, left: margin, right: margin, bottom: 14 },
  })

  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    // Fase 5 · T2: estampa de versión de prueba en CADA página (arriba, sobre el margen de la tabla).
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...STAMP_RGB)
    doc.text(betaStamp(lang), pageW / 2, 8, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(100, 100, 100)
    doc.text(`Orbin AI v${APP_VERSION} — ${t('cl_page')} ${i}/${pageCount}`, pageW - margin, pageH - 8, { align: 'right' })
  }

  doc.save(`lista-de-corte-orbin-${Date.now()}.pdf`)
}

// ─── Genera el ID determinístico que usa Viewer3D ─────────────────────────────
const makePieceKey = (moduleId, type, name) =>
  moduleId ? `${moduleId}::${type}::${name.replace(/\s+/g, '_')}` : null

export default function CutListTable({ cutList, selectedPieceIds, onSelectPiece, onDeletePiece, moduleId, plate = null }) {
  const plateLong = (plate && plate.width) || PLATE_LONG_MM, plateShort = (plate && plate.height) || PLATE_SHORT_MM   // T6c: placa del taller
  const { t, unit, lang } = usePreferences()
  const [filter, setFilter] = useState('')
  const [sortKey, setSortKey] = useState('type')
  const [sortDir, setSortDir] = useState(1)
  const [hiddenPieceIds, setHiddenPieceIds] = useState(new Set())
  const searchId = useId()

  // Genera la key usada tanto aquí como en Viewer3D
  const pieceKey = (p) => makePieceKey(moduleId, p.type, p.name) || p.id

  const isPieceSelected = (p) => {
    const key = pieceKey(p)
    if (!selectedPieceIds) return false
    if (selectedPieceIds instanceof Set) return selectedPieceIds.has(key)
    if (Array.isArray(selectedPieceIds)) return selectedPieceIds.includes(key)
    return false
  }

  const toggleHidden = (p) => {
    setHiddenPieceIds(prev => {
      const next = new Set(prev)
      const key = pieceKey(p)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  const isHidden = (p) => hiddenPieceIds.has(pieceKey(p))

  // Fase 1 · R1 (F-04): el tipo sale del catálogo compartido (shopDocs) — la MISMA fuente que usan los exports.
  const typeLabel = (type) => pieceTypeLabel(type, lang)

  if (!cutList?.length) return null

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => -d)
    else { setSortKey(key); setSortDir(1) }
  }

  const filtered = cutList
    .filter(p => !filter || p.name.toLowerCase().includes(filter.toLowerCase()) || localizePieceName(p.name, lang).toLowerCase().includes(filter.toLowerCase()) || p.type.includes(filter.toLowerCase()))
    .filter(p => !hiddenPieceIds.has(pieceKey(p)))
    .sort((a, b) => {
      const va = a[sortKey] ?? '', vb = b[sortKey] ?? ''
      return (va < vb ? -1 : va > vb ? 1 : 0) * sortDir
    })

  const Th = ({ k, children }) => (
    <th
      scope="col"
      onClick={() => toggleSort(k)}
      className="px-3 py-2.5 text-left text-xs font-semibold text-muted uppercase tracking-wider cursor-pointer hover:text-white select-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSort(k) } }}
      aria-sort={sortKey === k ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'}
    >
      <span className="flex items-center gap-1">{children} <ArrowUpDown size={10} aria-hidden="true" /></span>
    </th>
  )

  const f = n => dimValue(n, unit)

  return (
    <div className="card space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h3 className="font-semibold text-white flex items-center gap-2 flex-wrap">
          {t('cut_list')}
          <span className="bg-surface-3 text-primary text-xs px-2 py-0.5 rounded-full font-mono">
            {filtered.length} {t('pieces')}
          </span>
          {hiddenPieceIds.size > 0 && (
            <button
              onClick={() => setHiddenPieceIds(new Set())}
              className="flex items-center gap-1 bg-yellow-500/10 text-yellow-400 text-xs px-2 py-0.5 rounded-full font-mono hover:bg-yellow-500/20 transition-all"
              title={t('cl_show_hidden')}
            >
              <EyeOff size={10} /> {hiddenPieceIds.size} {t('cl_hidden_suffix')}
            </button>
          )}
        </h3>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <label htmlFor={searchId} className="sr-only">{t('cl_filter_table')}</label>
            <Filter size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id={searchId}
              className="input-field pl-7 py-1.5 text-xs w-full sm:w-40 focus-visible:ring-2 focus-visible:ring-primary focus:outline-none"
              placeholder={t('cl_filter_ph')}
              value={filter}
              onChange={e => setFilter(e.target.value)}
            />
          </div>
          <button
            onClick={() => exportPDF(cutList, t, lang, unit)}
            className="btn-secondary flex items-center justify-center gap-1.5 text-xs py-1.5 flex-1 sm:flex-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <FileText size={12} aria-hidden="true" /> {t('export_pdf')}
          </button>
          <button
            onClick={() => exportCSV(cutList, t, lang, unit)}
            className="btn-secondary flex items-center justify-center gap-1.5 text-xs py-1.5 flex-1 sm:flex-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Download size={12} aria-hidden="true" /> {t('export_csv')}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border" tabIndex={0} role="region" aria-label={t('cl_table_aria')}>
        <table className="w-full text-sm">
          <caption className="sr-only">{t('cl_caption')}</caption>
          <thead className="bg-surface-3 border-b border-border">
            <tr>
              <Th k="id">ID</Th>
              <Th k="name">{t('piece_name')}</Th>
              <Th k="type">{t('cl_type')}</Th>
              <Th k="nominalWidth">{dimHeader(t, unit, 'w')}</Th>
              <Th k="nominalHeight">{dimHeader(t, unit, 'h')}</Th>
              <Th k="cutWidth">{t('cl_net_header')}</Th>
              <Th k="thickness">{thickHeader(t, unit, lang)}</Th>
              <Th k="grainDirection">{t('cl_grain')}</Th>
              <th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold text-muted uppercase tracking-wider">{t('cl_edges')}</th>
              <th scope="col" className="px-3 py-2.5 w-8" aria-label={t('cl_col_visibility')} />
              <th scope="col" className="px-3 py-2.5 w-10" aria-label={t('cl_col_delete')} />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr><td colSpan={11} className="px-3 py-6 text-center text-muted">{t('cl_empty')}</td></tr>
            ) : filtered.map((p, i) => {
              const selected = isPieceSelected(p)
              const key = pieceKey(p)
              // Fase 1 · R1 (A1): medida PRINCIPAL = BRUTO de corte; el neto («final con canto») va aparte.
              const w = grossOf(p).w ?? p.width
              const h = grossOf(p).h ?? p.height
              const net = netOf(p)
              const plateIssue = plateOverflow(w, h, plate)
              const exceedsMdfPlate = plateIssue !== null
              return (
              <tr
                key={key + i}
                onClick={() => onSelectPiece && onSelectPiece(new Set([key]))}
                className={`group transition-all cursor-pointer ${
                  exceedsMdfPlate
                    ? 'bg-amber-500/15 border-l-4 border-amber-400 font-bold'
                    : selected
                    ? 'bg-primary/15 border-l-2 border-primary shadow-[inset_0_0_8px_rgba(245,166,35,0.08)]'
                    : 'hover:bg-surface-2 border-l-2 border-transparent'
                }`}
                title={exceedsMdfPlate ? plateOverflowTitle(plateIssue, plate) : t('cl_row_title')}
              >
                <td className={`px-3 py-2.5 font-mono text-xs ${selected ? 'text-primary font-bold' : 'text-muted'}`}>{p.code ?? p.id}</td>
                <td className={`px-3 py-2.5 font-medium ${selected ? 'text-primary' : 'text-white'}`}>
                  {localizePieceName(p.name, lang)}
                  {exceedsMdfPlate && (
                    <span className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                      {plateOverflowLabel(plateIssue, plate)}
                    </span>
                  )}
                </td>
                <td className={`px-3 py-2.5 text-xs font-mono ${TYPE_COLOR[p.type] || 'text-muted'}`}>{typeLabel(p.type)}</td>
                <td className={`px-3 py-2.5 font-mono text-right ${exceedsMdfPlate && (w > plateLong || (plateIssue === 'SHORT' && w > plateShort)) ? 'text-amber-400 font-black' : ''}`}>{f(w)}</td>
                <td className={`px-3 py-2.5 font-mono text-right ${exceedsMdfPlate && (h > plateLong || (plateIssue === 'SHORT' && h > plateShort)) ? 'text-amber-400 font-black' : ''}`}>{f(h)}</td>
                <td className="px-3 py-2.5 font-mono text-right text-muted text-xs" title={t('cl_net_header')}>{f(net.w)} × {f(net.h)}</td>

                <td className="px-3 py-2.5 font-mono text-right text-muted">{p.thickness == null ? '—' : thickValue(p.thickness, unit, lang)}</td>
                <td className="px-3 py-2.5 text-xs text-muted capitalize">{grainLabel(lang, p.grainDirection)}</td>
                <td className="px-3 py-2.5 font-mono text-xs text-primary">{EDGE_LABEL(p.edgeBanding, lang)}</td>
                {/* ── Botón Ojo ───────────────────────────────────── */}
                <td className="px-1 py-2.5 text-center">
                  <button
                    onClick={e => { e.stopPropagation(); toggleHidden(p) }}
                    className="p-1 rounded text-muted hover:text-white transition-all opacity-0 group-hover:opacity-100"
                    title={isHidden(p) ? t('cl_show_piece') : t('cl_hide_piece')}
                  >
                    <Eye size={12} />
                  </button>
                </td>
                {/* ── Botón Eliminar ──────────────────────────────── */}
                <td className="px-3 py-2.5 text-right">
                  {onDeletePiece && (
                    <button
                      onClick={e => { e.stopPropagation(); onDeletePiece(p.id) }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-muted hover:text-red-400 hover:bg-red-400/10 transition-all"
                      title={t('cl_delete_piece')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </td>
              </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-muted" aria-hidden="true">
        <span><span className="text-primary font-mono">F</span>={t('cl_edge_f')}</span>
        <span><span className="text-primary font-mono">V</span>={t('cl_edge_v')}</span>
        <span><span className="text-primary font-mono">T</span>={t('cl_edge_t')}</span>
        <span><span className="text-primary font-mono">B</span>={t('cl_edge_b')}</span>
        <span><span className="text-primary font-mono">E/D</span>={t('cl_edge_ed')}</span>
        <span>{t('cl_measures_in')} <span className="text-white font-mono">{unit.toUpperCase()}</span></span>
        <span>{criteriaLine(lang)}</span>
      </div>
    </div>
  )
}
