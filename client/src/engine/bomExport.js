/**
 * Ronda 2B · T2 (A7) — EXPORTACIÓN DE HERRAJES (BOM) del diseño real.
 * Misma fuente que el cobro (Ronda 2A · T6/B8): `calculateQuote(modules).hardware` — cantidades derivadas del BOM
 * del motor por módulo y precios unitarios de HARDWARE_MATRIX. Aquí no se recalcula nada: el total del documento
 * ES `quote.hardware.total` y la suma de las líneas coincide al centavo (se verifica en bomExport.test.mjs).
 * La bancada es línea propia del presupuesto, no un herraje: no entra al BOM.
 *
 * ★ Ronda «Verdad de planes» · T2 (D1) — BOM COMPLETO. Antes sólo salían las 4 líneas con precio de catálogo y el resto del
 *   herraje que el motor sí pide para construir (confirmat, minifix, rieles, carros, pistones, perfil gola, push, patas, soportes…)
 *   desaparecía del documento. Ahora el BOM lista TODO `mod.hardware`; lo que no tiene precio en el catálogo sale marcado
 *   «sin precio» y queda FUERA del total (el total sigue siendo `quote.hardware.total`, sin cambios: esta ronda no toca precios).
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { calculateQuote, HARDWARE_MATRIX, isExtraPriced } from './PricingEngine.js'
import { formatMoney, formatDate } from '../lib/formatLocale.js'
import { betaStamp, STAMP_RGB } from './betaStamp.js'

const LINES = [
  { key: 'hinges',       matrix: 'hinge',        name: 'bom_item_hinge',  unit: 'bom_unit_un' },
  { key: 'drawerSlides', matrix: 'drawer_slide', name: 'bom_item_slide',  unit: 'bom_unit_par' },
  { key: 'handles',      matrix: 'handle',       name: 'bom_item_handle', unit: 'bom_unit_un' },
  { key: 'shelfPins',    matrix: 'shelf_pin',    name: 'bom_item_pin',    unit: 'bom_unit_un' },
]
const cents = (n) => Math.round(n * 100)

// Tipos de `mod.hardware` (motor) que YA entran por una línea con precio: no se repiten como «sin precio».
//   · Dobradica / Corredica Telescopica / Pino para Prateleira → líneas hinges / drawerSlides / shelfPins.
//   · Puxador Barra → lo cuenta la línea de manijas (1 por frente, handleType 'bar').
const PRICED_TYPES = new Set(['Dobradica', 'Corredica Telescopica', 'Pino para Prateleira', 'Puxador Barra'])
// Entradas de `mod.hardware` que NO son herraje: la bancada es línea propia del presupuesto, el canto ABS es tapacanto
// (línea de material) y «Usinagem CNC» es una operación de taller, no una pieza que se compra.
const NOT_HARDWARE = new Set(['Bancada (externa)', 'Canto ABS 2mm', 'Usinagem CNC'])

/** Herraje del motor sin precio en el catálogo, agregado entre módulos: [{type, description, unit, qty}]. */
function unpricedHardware(modules) {
  const acc = new Map()
  for (const mod of modules) {
    for (const h of (Array.isArray(mod && mod.hardware) ? mod.hardware : [])) {
      if (!h || !h.type || PRICED_TYPES.has(h.type) || NOT_HARDWARE.has(h.type) || isExtraPriced(h)) continue   // ★ T2: los extra con precio entran por su línea
      const qty = Number(h.quantity) || 0
      if (qty <= 0) continue
      const key = [h.type, h.description || '', h.unit || 'un'].join('|')
      const cur = acc.get(key)
      if (cur) cur.qty += qty
      else acc.set(key, { type: h.type, description: h.description || '', unit: h.unit || 'un', qty })
    }
  }
  return [...acc.values()]
}

/** Datos neutros (sin idioma): [{key,nameKey,unitKey,qty,unitPrice,total}] + total + source. */
export function bomData(modules) {
  const mods = (modules || []).filter(Boolean)
  const q = calculateQuote(mods)
  const lines = LINES.map(l => {
    const h = q.hardware[l.key]
    return { key: l.key, nameKey: l.name, unitKey: l.unit, qty: h.qty, unitPrice: HARDWARE_MATRIX[l.matrix].unitCost, total: h.cost }
  }).filter(l => l.qty > 0)
  // ★ 2026-12-31 (T2): herrajes extra con precio (pistones, herraje elevable, cabideiro, soportes, niveladores): línea propia, SÍ suman.
  for (const e of (q.hardware.extras || [])) {
    lines.push({ key: 'extra:' + e.type, label: e.type, unitRaw: e.unit, qty: e.qty, unitPrice: e.unitPrice, total: e.cost })
  }
  // `lines` = sólo las líneas CON precio (suman el total); `unpriced` = herraje del diseño sin precio en el catálogo.
  return { lines, unpriced: unpricedHardware(mods), total: q.hardware.total, source: q.hardware.source, sumOfLines: lines.reduce((a, l) => a + cents(l.total), 0) / 100 }
}

const unitLabel = (u, t) => (u === 'un' ? t('bom_unit_un') : u === 'par' ? t('bom_unit_par') : u)

export function bomRows(modules, { lang = 'ES', t = (k) => k } = {}) {
  const d = bomData(modules)
  const money = (v) => formatMoney(v, lang)
  return {
    ...d,
    title: t('bom_title'),
    headers: [t('bom_col_item'), t('bom_col_qty'), t('bom_col_unit'), t('bom_col_unit_price'), t('bom_col_total')],
    rows: [
      ...d.lines.map(l => [l.label || t(l.nameKey), String(l.qty), l.label ? unitLabel(l.unitRaw, t) : t(l.unitKey), money(l.unitPrice), money(l.total)]),
      // Sin precio: marcado explícito en las dos columnas de dinero; no suma al total.
      ...d.unpriced.map(u => [u.description ? `${u.type} — ${u.description}` : u.type, String(u.qty), unitLabel(u.unit, t), t('bom_unpriced'), t('bom_unpriced')]),
    ],
    unpricedCount: d.unpriced.length,
    totalLabel: t('bom_grand_total'),
    totalText: money(d.total),
    note: (d.source === 'design' ? t('bom_source_design') : t('bom_source_estimate')) + (d.unpriced.length ? ' · ' + t('bom_unpriced_note') : ''),
  }
}

export function bomCsv(modules, opts = {}) {
  const b = bomRows(modules, opts)
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  // Fase 5 · T2: 1.ª fila = estampa de versión de prueba.
  const out = [[betaStamp(opts.lang)], [b.title], [b.note], b.headers, ...b.rows, ['', '', '', b.totalLabel, b.totalText]]
  return '\uFEFF' + out.map(r => r.map(esc).join(',')).join('\n')
}

/** PDF imprimible A4 vertical, mismo criterio visual que los demás documentos (cabecera ámbar, tabla en grilla). */
export async function bomPdfDoc(modules, { lang = 'ES', t = (k) => k, company = 'Orbin AI', project = '' } = {}) {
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
  // Fase 5 · T2: estampa de versión de prueba en CADA página.
  for (let i = 1; i <= doc.getNumberOfPages(); i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...STAMP_RGB)
    doc.text(betaStamp(lang), W / 2, 8, { align: 'center' })
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7); doc.setTextColor(100, 100, 100)
  doc.text('Orbin AI', W - M, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  return doc
}
