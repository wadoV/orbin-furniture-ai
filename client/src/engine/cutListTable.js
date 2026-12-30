/**
 * Orbin AI — Lista de corte como TABLA de documento (Fase 1 · R1 · A1/F-02/F-04/F-05).
 * ─────────────────────────────────────────────────────────────────────────────
 * Una sola fuente para lo que muestra la pantalla (CutListTable.jsx), su CSV y su PDF: el CSV de pantalla
 * exporta EXACTAMENTE los números de la pantalla porque los dos salen de acá.
 *
 * Criterio (decisión A1): la medida PRINCIPAL es el BRUTO de corte (`nominalWidth × nominalHeight`) y el
 * NETO («final con canto», `cutWidth × cutHeight`) es un dato secundario rotulado. Antes la pantalla
 * mostraba sólo el neto y el taller (etiquetas, CNC, plano) el bruto, sin que ningún papel lo dijera.
 *
 * PURO (sin React ni DOM): se prueba con node --test.
 */
import { dt, dimNum, unitName, pieceTypeLabel, grainText, edgeLetters, criteriaLine } from './shopDocs.js'
import { localizePieceName } from './pieceNames.js'
import { betaStamp } from './betaStamp.js'

/** Medida bruta de una fila del cutList (compat: cutLists viejos sin `nominal*` caen al corte). */
export const grossOf = (p) => ({
  w: p.nominalWidth ?? p.cutWidth ?? p.width,
  h: p.nominalHeight ?? p.cutHeight ?? p.height,
})
/** Medida neta («final con canto»). */
export const netOf = (p) => {
  const g = grossOf(p)
  return { w: p.cutWidth ?? g.w, h: p.cutHeight ?? g.h }
}

const axisHeader = (lang, unit, axis) => dt(lang, `${axis}_${unitName(unit)}`)
const thickHeader = (lang, unit) => (unit === 'in' ? dt(lang, 'cl_thickness_in') : dt(lang, 'cl_thickness'))
/** espesor: mm/cm = número crudo como siempre; in = pulgadas con 2 decimales (igual que la pantalla). */
export const thickValue = (n, unit) => (unit === 'in' && typeof n === 'number') ? dimNum(n, 'in').toFixed(2) : n

/** Cabeceras (misma fuente para pantalla, CSV y PDF). El orden de ejes queda declarado: ancho, luego alto. */
export function cutListHeaders(lang, unit) {
  return [
    'ID',
    dt(lang, 'piece_name'),
    dt(lang, 'cl_type'),
    axisHeader(lang, unit, 'w'),
    axisHeader(lang, unit, 'h'),
    `${dt(lang, 'cl_net_header')} (${unitName(unit)})`,
    thickHeader(lang, unit),
    dt(lang, 'cl_grain'),
    dt(lang, 'cl_edges'),
  ]
}

/** Una fila ya formateada (valores listos para imprimir). `net` = «579.5 × 720». */
export function cutListRow(p, { lang, unit }) {
  const g = grossOf(p), n = netOf(p)
  return [
    p.code ?? p.id,   // T3 (R2B): código único de pieza física; el id del motor sólo si la fila no fue sellada
    localizePieceName(p.name, lang),
    pieceTypeLabel(p.type, lang),
    dimNum(g.w, unit),
    dimNum(g.h, unit),
    `${dimNum(n.w, unit)} × ${dimNum(n.h, unit)}`,
    p.thickness == null ? '—' : thickValue(p.thickness, unit),
    grainText(p.grainDirection, lang),
    edgeLetters(p.edgeBanding, lang),
  ]
}

export function cutListMatrix(cutList, { lang, unit }) {
  return {
    criteria: criteriaLine(lang),
    headers: cutListHeaders(lang, unit),
    rows: (cutList || []).map(p => cutListRow(p, { lang, unit })),
  }
}

const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
/** CSV de la lista: 1.ª fila = estampa de versión de prueba (Fase 5 · T2), 2.ª = criterio declarado, 3.ª = cabeceras, luego una fila por pieza. */
export function cutListCSV(cutList, { lang, unit }) {
  const m = cutListMatrix(cutList, { lang, unit })
  return [[betaStamp(lang)], [m.criteria], m.headers, ...m.rows].map(r => r.map(esc).join(',')).join('\n')
}
