/**
 * Ronda 2B · T2 (A7) — EXPORTACIÓN DE HERRAJES (BOM) del diseño real.
 * Misma fuente que el cobro (Ronda 2A · T6/B8): `calculateQuote(modules).hardware` — cantidades derivadas del BOM
 * del motor por módulo y precios unitarios de HARDWARE_MATRIX. Aquí no se recalcula nada: el total del documento
 * ES `quote.hardware.total` y la suma de las líneas coincide al centavo (se verifica en bomExport.test.mjs).
 * La bancada es línea propia del presupuesto, no un herraje: no entra al BOM.
 */
import { jsPDF } from 'jspdf'
import { calculateQuote, HARDWARE_MATRIX } from './PricingEngine.js'
import { formatMoney, formatDate } from '../lib/formatLocale.js'

const LINES = [
  { key: 'hinges',       matrix: 'hinge',        name: 'bom_item_hinge',  unit: 'bom_unit_un' },
  { key: 'drawerSlides', matrix: 'drawer_slide', name: 'bom_item_slide',  unit: 'bom_unit_par' },
  { key: 'handles',      matrix: 'handle',       name: 'bom_item_handle', unit: 'bom_unit_un' },
  { key: 'shelfPins',    matrix: 'shelf_pin',    name: 'bom_item_pin',    unit: 'bom_unit_un' },
]
const cents = (n) => Math.round(n * 100)

/** Datos neutros (sin idioma): [{key,nameKey,unitKey,qty,unitPrice,total}] + total + source. */
export function bomData(modules) {
  const q = calculateQuote((modules || []).filter(Boolean))
  const lines = LINES.map(l => {
    const h = q.hardware[l.key]
    return { key: l.key, nameKey: l.name, unitKey: l.unit, qty: h.qty, unitPrice: HARDWARE_MATRIX[l.matrix].unitCost, total: h.cost }
  }).filter(l => l.qty > 0)
  return { lines, total: q.hardware.total, source: q.hardware.source, sumOfLines: lines.reduce((a, l) => a + cents(l.total), 0) / 100 }
}

export function bomRows(modules, { lang = 'ES', t = (k) => k } = {}) {
  const d = bomData(modules)
  const money = (v) => formatMoney(v, lang)
  return {
    ...d,
    title: t('bom_title'),
    headers: [t('bom_col_item'), t('bom_col_qty'), t('bom_col_unit'), t('bom_col_unit_price'), t('bom_col_total')],
    rows: d.lines.map(l => [t(l.nameKey), String(l.qty), t(l.unitKey), money(l.unitPrice), money(l.total)]),
    totalLabel: t('bom_grand_total'),
    totalText: money(d.total),
    note: d.source === 'design' ? t('bom_source_design') : t('bom_source_estimate'),
  }
}

export function bomCsv(modules, opts = {}) {
  const b = bomRows(modules, opts)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const out = [[b.title], [b.note], b.headers, ...b.rows, ['', '', '', b.totalLabel, b.totalText]]
  return '\uFEFF' + out.map(r => r.map(esc).join(',')).join('\n')
}

/** PDF imprimible A4 vertical, mismo criterio visual que los demás documentos (cabecera ámbar, tabla en grilla). */
export async function bomPdfDoc(modules, { lang = 'ES', t = (k) => k, company = 'Orbin AI', project = '' } = {}) {
  const { default: autoTable } = await import('jspdf-autotable')
  const b = bomRows(modules, { lang, t })
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth(), M = 14
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(245, 166, 35)
  doc.text(`Orbin AI — ${b.title}`, M, 18)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(120, 120, 120)
  doc.text(`${company}${project ? ' · ' + project : ''}  |  ${formatDate(new Date(), lang)}  |  ${modules.length} ${t('bom_modules')}`, M, 25)
  doc.text(b.note, M, 30)
  autoTable(doc, {
    startY: 35, head: [b.headers], body: b.rows, theme: 'grid', tableWidth: W - 2 * M,
    styles: { overflow: 'linebreak', cellPadding: 2 },
    headStyles: { fillColor: [20, 20, 20], textColor: [245, 166, 35], fontStyle: 'bold', fontSize: 9 },
    bodyStyles: { textColor: [30, 30, 30], fontSize: 9 },
    columnStyles: { 0: { cellWidth: 70 }, 1: { cellWidth: 20, halign: 'right' }, 2: { cellWidth: 22 }, 3: { cellWidth: 35, halign: 'right' }, 4: { cellWidth: 35, halign: 'right' } },
    foot: [[{ content: b.totalLabel, colSpan: 4, styles: { halign: 'right' } }, { content: b.totalText, styles: { halign: 'right' } }]],
    footStyles: { fillColor: [245, 166, 35], textColor: [20, 20, 20], fontStyle: 'bold', fontSize: 10 },
    showFoot: 'lastPage',
    margin: { left: M, right: M },
  })
  doc.setFontSize(7); doc.setTextColor(100, 100, 100)
  doc.text('Orbin AI', W - M, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  return doc
}
