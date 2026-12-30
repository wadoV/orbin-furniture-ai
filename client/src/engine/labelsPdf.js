/**
 * Ronda 2B · T1 (A6) — ETIQUETAS TÉRMICAS 60×40 mm, sin QR y con logo de la empresa.
 * Se extrajo de ExportPanel para poder generarlas y verificarlas fuera del navegador.
 *  · El código impreso es el código ÚNICO de pieza (T3): `p.code`, el mismo de pantalla, CSV, folha, DXF y DAE.
 *  · Logo: ocupa el lugar que tenía el QR (18×18 mm, proporción conservada). Sin logo no se dibuja nada ahí
 *    (ni QR ni recuadro) y la columna de datos usa todo el ancho.
 *  · Pie sin solapes: criterio/unidad (hasta 2 líneas, ancho completo) → fila inferior [módulo | código].
 */
import { jsPDF } from 'jspdf'
import { localizePieceName } from './pieceNames.js'
import { edgeSpec, unitDeclaration, criteriaLine, dimNum, dimWithUnit, unitName } from './shopDocs.js'
import { betaStamp, STAMP_RGB } from './betaStamp.js'

export const LBL_W = 60, LBL_H = 40
export const LOGO_BOX = { x: 1.5, y: 6, w: 18, h: 18 }

export function buildEtiquetasDoc({ pieces, company = 'Orbin AI', lang = 'ES', t = () => '', unit = 'mm', logo = null }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [LBL_W, LBL_H] })
  const hasLogo = !!(logo && logo.dataUrl)
  const INFO_X = hasLogo ? 21 : 3
  const INFO_W = LBL_W - INFO_X - 1.5

  pieces.forEach((p, idx) => {
    if (idx > 0) doc.addPage([LBL_W, LBL_H], 'landscape')
    const modId = p.moduleId || p.modId || 'MOD'
    const labelCode = p.code || p.id

    doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.3)
    doc.rect(0.5, 0.5, LBL_W - 1, LBL_H - 1)

    doc.setFillColor(20, 20, 20); doc.rect(0.5, 0.5, LBL_W - 1, 4, 'F')
    doc.setFontSize(5); doc.setFont('helvetica', 'bold'); doc.setTextColor(245, 166, 35)
    doc.text(String(company).toUpperCase().slice(0, 28), 2, 3.2)
    doc.setTextColor(100, 100, 100); doc.setFontSize(4)
    doc.text('ORBIN AI', LBL_W - 2, 3.2, { align: 'right' })
    doc.setDrawColor(80, 80, 80); doc.setLineWidth(0.2)
    doc.line(0.5, 4.5, LBL_W - 0.5, 4.5)

    if (hasLogo) {
      const k = Math.min(LOGO_BOX.w / logo.w, LOGO_BOX.h / logo.h)
      const w = logo.w * k, h = logo.h * k
      doc.addImage(logo.dataUrl, 'PNG', LOGO_BOX.x + (LOGO_BOX.w - w) / 2, LOGO_BOX.y + (LOGO_BOX.h - h) / 2, w, h, undefined, 'FAST')
      doc.setDrawColor(180, 180, 180); doc.setLineWidth(0.2)
      doc.line(20, 4.5, 20, 31)
    }

    let ty = 8
    doc.setFontSize(7); doc.setFont('helvetica', 'bold'); doc.setTextColor(245, 166, 35)
    doc.text(labelCode, INFO_X, ty); ty += 4.5

    doc.setFontSize(5.5); doc.setTextColor(30, 30, 30)
    doc.text(doc.splitTextToSize(localizePieceName(p.name, lang), INFO_W)[0], INFO_X, ty); ty += 3.5

    const dimStr = `${dimNum(p.w, unit)} × ${dimNum(p.h, unit)} × ${dimNum(p.t, unit)} ${unitName(unit)}`
    doc.setFontSize(4.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 60, 60)
    doc.text((t('etiquetas_dimensions') || 'Dim') + ': ' + dimStr, INFO_X, ty); ty += 3

    const matStr = p.material && p.material !== '—' ? `${p.material} ${dimWithUnit(p.t, unit)}` : '—'
    doc.text((t('etiquetas_material') || 'Mat') + ': ' + matStr, INFO_X, ty); ty += 3

    const ebFlags = p.edgeBanding && typeof p.edgeBanding === 'object' ? p.edgeBanding
      : { front: !!p.L1, back: !!p.L2, left: !!p.A1, right: !!p.A2 }
    doc.setFontSize(4); doc.setTextColor(80, 80, 80)
    doc.text(doc.splitTextToSize((t('etiquetas_edge_map') || 'Bordas') + ': ' + edgeSpec(ebFlags, p.edgeT, unit, lang), INFO_W)[0], INFO_X, ty)

    // Fase 5 · T2: estampa de versión de prueba en CADA etiqueta (entre los datos y el pie; no pisa ninguno).
    doc.setFont('helvetica', 'bold'); doc.setFontSize(3.4); doc.setTextColor(...STAMP_RGB)
    doc.splitTextToSize(betaStamp(lang), LBL_W - 5).slice(0, 2).forEach((ln, i) => doc.text(ln, LBL_W / 2, 27.4 + i * 1.5, { align: 'center' }))

    // Pie: criterio + unidad (≤2 líneas, ancho completo) y debajo la fila módulo | código. Sin solapes.
    doc.setFontSize(3.2); doc.setFont('helvetica', 'normal'); doc.setTextColor(120, 120, 120)
    const crit = doc.splitTextToSize(`${criteriaLine(lang)} · ${unitDeclaration(lang, unit)}`, LBL_W - 5).slice(0, 2)
    crit.forEach((ln, i) => doc.text(ln, 2.5, LBL_H - 6.6 + i * 1.5))
    doc.setDrawColor(210, 210, 210); doc.setLineWidth(0.1)
    doc.line(2, LBL_H - 3.6, LBL_W - 2, LBL_H - 3.6)
    doc.setFontSize(3.8)
    const modTxt = doc.splitTextToSize(`${t('etiquetas_module_id') || 'Módulo'}: ${modId}`, 28)[0]
    doc.text(modTxt, 2.5, LBL_H - 1.8)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(4.2); doc.setTextColor(60, 60, 60)
    doc.text(labelCode, LBL_W - 2.5, LBL_H - 1.8, { align: 'right' })
  })
  return doc
}
