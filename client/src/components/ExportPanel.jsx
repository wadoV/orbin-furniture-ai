/**
 * Orbin AI - ExportPanel v2.1
 * STRICT PLAN ENFORCEMENT:
 *   free       → ALL exports blocked
 *   pro        → CSV lista de corte + Plano Ejecutivo 2D + DXF (AutoCAD) + SketchUp/DAE   (T4 «Verdad de planes»)
 *   enterprise → ALL: Plano + Etiquetas Térmicas 60x40mm + CNC + BOM + CSV + DXF + SketchUp
 * Fuente única de las capacidades: config/planCapabilities.js (PLANS). DXF/DAE se generan en el navegador: la compuerta
 * es de cliente (botón bloqueado + assertExportAllowed dentro de exportDesign); el servidor no sirve exportaciones.
 *
 * SECURITY: captureWireframe() READ-ONLY. No mutation of modules or renderer state.
 * PROTECTED: Does not touch Viewer3D.jsx or closetEngine.js.
 */

import { formatDate } from '../lib/formatLocale.js'
import { useState, useMemo } from 'react'
import { jsPDF, AcroFormTextField } from 'jspdf'
import {
  Download, FileType, Box, Cpu, Scissors, Loader2, Check,
  AlertCircle, FileSpreadsheet, Lock, Crown, Ruler, Tag as TagIcon, Wrench
} from 'lucide-react'
import { exportDesign, nestPieces, downloadBlob, extractPieces } from '../engine/exportAdapters.js'
import { drawElevation, elevationBox } from '../engine/planRenderer.js'
import { generateFactoryCutlist } from '../engine/CutlistGenerator.js'
import { generateModulePlanSVG, generateConjuntoPlanSVG, generateCutlistSheetsSVG, CAJETIN_FIELDS, PLAN_VIEWBOX, cajetinDefaults } from '../engine/planGenerator.js'
import { localizePieceName } from '../engine/pieceNames.js'
import { cutListHeaders, cutListRow } from '../engine/cutListTable.js'
import { dt, materialLabel, scaleText as docScaleText, edgeSpec, unitDeclaration, criteriaLine, dimNum, dimWithUnit, unitName } from '../engine/shopDocs.js'
import { shopPlateOf } from '../engine/constants.js'
import { stampPieceCodes } from '../engine/pieceCodes.js'
import { betaStamp, STAMP_RGB } from '../engine/betaStamp.js'
import { buildEtiquetasDoc } from '../engine/labelsPdf.js'
import { bomRows, bomCsv, bomPdfDoc } from '../engine/bomExport.js'
import { loadLogo, saveLogo, fileToLogo } from '../lib/companyLogo.js'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { useUser } from '../context/UserContext.jsx'
import { trackEvent, EVENTS } from '../lib/analytics.js'

// ── A4 landscape constants ────────────────────────────────────────────────────
const A4_W = 297, A4_H = 210, MARGIN = 8
const TITLE_W = 110, BORDER_W = 0.3, THICK_W = 0.6

// ── Thermal label constants (60x40mm) ─────────────────────────────────────────
const LBL_W = 60, LBL_H = 40

// ── Helpers ───────────────────────────────────────────────────────────────────
// UX-1 P2 · B: la fecha sigue al idioma ELEGIDO en la app (antes: 'pt-BR' fijo).
function fmtDate(lang) {
  return formatDate(new Date(), lang)
}

function getModuleDims(mod) {
  const c = mod?.configuration || mod || {}
  return { W: c.width||0, H: c.height||0, D: c.depth||0 }
}

// Códigos de etiqueta: ver makeLabelCoder (shopDocs.js) — derivados del TIPO, no del nombre traducido.

// ── Piece extraction lives in exportAdapters.js (single source of truth) ───────
// ★ 2026-10-29: this file used to keep its own copy that ALWAYS built a generic
//   carcass, ignoring `mod.pieces`. For `base_regrueso` that emitted fake sides,
//   base, top and doors into the CSV, thermal labels and nesting. The shared
//   `extractPieces` uses the engine despiece when present and falls back to the
//   generic carcass for legacy modules only.

// ── PLANO EJECUTIVO 2D ─────────────────────────────────────────────────────────
async function generatePlanoPDF({ modules, captureWireframe, user, lang, t, companySettings, unit }) {
  // ★ 2026-07-26: misma normalización que planGenerator.normLang (acepta minúsculas y
  //   prefijo de locale, fallback PT = default real de la app). Antes este plano caía a
  //   ES y el de montaje a PT → con un `lang` inválido los DOS PDF del mismo proyecto
  //   salían en idiomas distintos. Para 'ES'|'PT'|'EN' no cambia nada.
  const L = (() => {
    const k = String(lang || '').trim().toUpperCase().split(/[-_]/)[0]
    return ['ES','PT','EN'].includes(k) ? k : 'PT'
  })()
  const doc = new jsPDF({ orientation:'landscape', unit:'mm', format:'a4' })
  const company = companySettings?.name || user?.company_name || user?.name || 'Orbin AI'
  // ★ REDISEÑO 2026-07-23: UN PLANO COMPLETO POR MÓDULO. Antes solo modules[0]
  //   tenía cajetín/cotas/título; los módulos extra recibían una página pelada con
  //   solo el alzado (sin identificación ni cotas). Ahora se dibuja la página íntegra
  //   por cada módulo, con SUS datos (id, tipo, dimensiones, escala) y "Hoja i/N".
  const list = (modules && modules.length) ? modules : [{}]
  list.forEach((mod, i) => {
    if (i > 0) doc.addPage()
    drawExecutivePage(doc, mod, { L, lang, unit: 'mm', company, companySettings, index: i, total: list.length })
  })

  const firstId = (list[0] && (list[0].id || list[0].name)) || 'MOD-001'
  const fileTag = list.length > 1 ? `proyecto-${list.length}mod` : firstId
  const blob = doc.output('blob')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `plano-ejecutivo-${fileTag}-${Date.now()}.pdf`
  a.click()
}

// ── Una PÁGINA de plano ejecutivo, completa, para UN módulo ──────────────────────
function drawExecutivePage(doc, mod, { L, lang, unit = 'mm', company, companySettings, index = 0, total = 1 }) {
  const titles = {
    PT: 'PLANO EXECUTIVO', ES: 'PLANO EJECUTIVO', EN: 'EXECUTIVE PLAN'
  }
  // Clean design margins: 10mm
  const MARGIN = 10
  const A4_W = 297
  const A4_H = 210
  const ROT_W = 50 // Cuadro de rotulación (50mm width)
  const ROT_X = A4_W - MARGIN - ROT_W // 237mm

  const dims = getModuleDims(mod)
  const modId = mod.id || mod.name || 'MOD-001'
  const un = unitName(unit)
  const dimStr = dims.W ? `${dimNum(dims.W, unit)} × ${dimNum(dims.H, unit)} × ${dimNum(dims.D, unit)} ${un}` : 'N/D'
  // F-10: cajetín con DATOS REALES (nada fijo): proyecto, cliente (sólo si existe), material y espesor del diseño.
  const cfgM = mod?.configuration || {}
  const projectName = String(mod.projectName || cfgM.projectName || companySettings?.project || mod.name || modId)
  const clientName = mod.clientName || cfgM.clientName || companySettings?.client || ''
  const matText = materialLabel(cfgM, cfgM.thickness, unit)

  // Outer border - clean architectural frame
  doc.setDrawColor(30, 30, 30)
  doc.setLineWidth(0.35)
  doc.rect(MARGIN, MARGIN, A4_W - 2 * MARGIN, A4_H - 2 * MARGIN)

  // Fase 5 · T2: estampa de versión de prueba, sobre el marco (fuera del dibujo y del cuadro de rotulación).
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...STAMP_RGB)
  doc.text(betaStamp(L), A4_W / 2, MARGIN - 3, { align: 'center' })
  doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'normal')

  // Separator vertical line for Cuadro de Rotulación (Carátula)
  doc.line(ROT_X, MARGIN, ROT_X, A4_H - MARGIN)

  // Rotulación subdivision lines
  doc.setLineWidth(0.176)
  
  // heights of each section in the carátula (total 190mm)
  const heights = [20, 25, 25, 25, 25, 25, 45]
  let currentY = MARGIN
  
  // Draw inner divisions
  for (let i = 0; i < heights.length - 1; i++) {
    currentY += heights[i]
    doc.line(ROT_X, currentY, ROT_X + ROT_W, currentY)
  }

  // Draw text inside each block
  doc.setFont('helvetica', 'normal')
  
  // ★ i18n 2026-07-23: labels del cajetín traducidos (antes hardcodeados en ES →
  //   el plano ejecutivo no cambiaba de idioma al cambiar el selector de la app).
  const LBL = {
    ES: { proyecto: 'PROYECTO', empresa: 'EMPRESA', componente: 'COMPONENTE', dimensiones: 'DIMENSIONES', fecha: 'FECHA', escala: 'ESCALA' },
    PT: { proyecto: 'PROJETO', empresa: 'EMPRESA', componente: 'COMPONENTE', dimensiones: 'DIMENSÕES', fecha: 'DATA', escala: 'ESCALA' },
    EN: { proyecto: 'PROJECT', empresa: 'COMPANY', componente: 'COMPONENT', dimensiones: 'DIMENSIONS', fecha: 'DATE', escala: 'SCALE' },
  }[L] || {}

  // Block 1: Header/Title (20mm height)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(titles[L], ROT_X + ROT_W / 2, MARGIN + 11, { align: 'center' })
  // ★ Indicador de hoja cuando el proyecto tiene varios módulos (plano por módulo)
  if (total > 1) {
    const sheet = { PT: 'Folha', ES: 'Hoja', EN: 'Sheet' }[L] || 'Hoja'
    doc.setFontSize(6)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(120, 120, 120)
    doc.text(`${sheet} ${index + 1}/${total}`, ROT_X + ROT_W / 2, MARGIN + 16, { align: 'center' })
  }

  // Block 2: PROYECTO (25mm height)
  let y = MARGIN + 20
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(LBL.proyecto, ROT_X + 4, y + 6)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(doc.splitTextToSize(projectName, ROT_W - 8).slice(0, 2), ROT_X + 4, y + 12)
  if (clientName) {
    doc.setFontSize(5.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 100, 100)
    doc.text(doc.splitTextToSize(`${dt(lang, 'doc_client')}: ${clientName}`, ROT_W - 8)[0], ROT_X + 4, y + 21)
  }

  // Block 3: EMPRESA (25mm height)
  y += 25
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(LBL.empresa, ROT_X + 4, y + 5)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(doc.splitTextToSize(company.toUpperCase(), ROT_W - 8), ROT_X + 4, y + 11)

  // Show Phone and Address if present
  doc.setFontSize(5)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  let extraY = y + 16
  if (companySettings?.phone) {
    doc.text(`TEL: ${companySettings.phone}`, ROT_X + 4, extraY)
    extraY += 3.5
  }
  if (companySettings?.address) {
    doc.text(`DIR: ${doc.splitTextToSize(companySettings.address.toUpperCase(), ROT_W - 8)[0] || companySettings.address}`, ROT_X + 4, extraY)
  }

  // Block 4: COMPONENTE (25mm height)
  y += 25
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(LBL.componente, ROT_X + 4, y + 6)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  const compText = `${modId} — ${String(mod.type || 'standard').toUpperCase()}`
  doc.text(doc.splitTextToSize(compText, ROT_W - 8), ROT_X + 4, y + 14)

  // Block 5: DIMENSIONES (25mm height)
  y += 25
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(LBL.dimensiones, ROT_X + 4, y + 6)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(dimStr, ROT_X + 4, y + 13)
  doc.setFontSize(6); doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 60, 60)
  doc.text(`${dt(lang, 'doc_material')}: ${matText}`, ROT_X + 4, y + 17.5)
  doc.setFontSize(5); doc.setTextColor(100, 100, 100)
  doc.text(`${unitDeclaration(lang, unit)} · ${criteriaLine(lang)}`.slice(0, 80), ROT_X + 4, y + 21, { maxWidth: ROT_W - 8 })

  // Calculate paper scales
  const imgW = 180
  const imgH = 135
  const aspect = imgW / imgH
  const modAspect = dims.W / dims.H
  let modulePaperW, modulePaperH
  if (modAspect > aspect) {
    modulePaperW = imgW * 0.85
    modulePaperH = modulePaperW / modAspect
  } else {
    modulePaperH = imgH * 0.85
    modulePaperW = modulePaperH * modAspect
  }
  // Escala REAL del alzado (misma fuente que el dibujo y las cotas), no la del
  // marco recalculado: antes el rótulo "E 1:N" no correspondía al dibujo impreso.
  const scaleFactor = 1 / elevationBox(mod, 0, 0, imgW, imgH).scale
  const scaleText = docScaleText(scaleFactor, lang)   // F-17: escala REAL calculada (1:7.6), no redondeada a entero

  // Block 6: FECHA & ESCALA (25mm height)
  y += 25
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(LBL.fecha, ROT_X + 4, y + 6)
  doc.text(LBL.escala, ROT_X + ROT_W / 2 + 4, y + 6)
  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text(fmtDate(L), ROT_X + 4, y + 14)
  doc.text(scaleText, ROT_X + ROT_W / 2 + 4, y + 14)
  // vertical separator line for date/scale inside rotulación
  doc.setLineWidth(0.176)
  doc.line(ROT_X + ROT_W / 2, y, ROT_X + ROT_W / 2, y + 25)

  // Block 7: Logo Footer (45mm height)
  y += 25
  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(245, 166, 35)
  doc.text('ORBIN AI', ROT_X + ROT_W / 2, y + 20, { align: 'center' })
  doc.setFontSize(6)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(120, 120, 120)
  doc.text('orbin.ai', ROT_X + ROT_W / 2, y + 26, { align: 'center' })

  // ── DRAWING AREA ────────────────────────────────────────────────────────────
  // Image layout bounding box
  const imgX = MARGIN + (ROT_X - MARGIN - imgW) / 2
  const imgY = MARGIN + (A4_H - 2 * MARGIN - imgH) / 2

  // Alzado técnico 2D (reemplaza el screenshot del wireframe)
  // overallDims:false → las cotas generales de ancho/alto las dibuja ESTE plano más
  // abajo con su propio estilo de flechas. Dejarlas también en drawElevation producía
  // el duplicado "600" + "600 mm" y "720" + "720 mm" sobre el mismo dibujo.
  // ★ 2026-07-26: usa L (normalizado), no el `lang` crudo — con 'pt-BR' el cajetín salía
  //   en un idioma y este título en otro.
  const elevTitle = L === 'PT' ? 'Alçado frontal' : L === 'EN' ? 'Front elevation' : 'Alzado frontal'
  // Niveles de cota del lado derecho (convención de dibujo técnico: cada sistema
  // en su propia línea, nunca a 2mm uno de otro):
  //   nivel 1 → +10mm : cadena interna de alturas (la dibuja drawElevation)
  //   nivel 2 → +26mm : altura del rodapié (la dibuja este plano, más abajo)
  const DIM_L1 = 10, DIM_L2 = 26
  const elevOpts = { overallDims: false, title: elevTitle, internalDimOffset: DIM_L1 }
  const elevBox = drawElevation(doc, mod, imgX, imgY, imgW, imgH, elevOpts)

  // ── LINES OF COTA (DIMENSIONING SYSTEM) ──────────────────────────────────────
  // La caja viene de drawElevation (fuente única). Antes se recalculaba aquí con
  // modulePaperW/H = img*0.85, que NO coincide con la escala real del dibujo
  // (pad de 20mm): el marco salía ~20% mayor, las cotas cruzaban el mueble y la
  // cota del rodapié caía por debajo del zócalo.
  const xMin = elevBox.x
  const xMax = elevBox.x + elevBox.w
  const yMin = elevBox.y
  const yMax = elevBox.y + elevBox.h
  const centerX = xMin + elevBox.w / 2
  const centerY = yMin + elevBox.h / 2

  doc.setDrawColor(40, 40, 40)
  doc.setLineWidth(0.2) // Thin cota lines

  // 1. Horizontal Superior: Width (W)
  const cotaY = yMin - 10
  doc.line(xMin, cotaY, xMax, cotaY)
  // Left extension line
  doc.line(xMin, yMin - 3, xMin, cotaY - 2)
  // Right extension line
  doc.line(xMax, yMin - 3, xMax, cotaY - 2)
  // 45 degrees oblique ticks
  doc.line(xMin - 1.5, cotaY - 1.5, xMin + 1.5, cotaY + 1.5)
  doc.line(xMax - 1.5, cotaY - 1.5, xMax + 1.5, cotaY + 1.5)
  // Text (W mm)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(30, 30, 30)
  doc.text(`${dimNum(dims.W, unit)} ${un}`, centerX, cotaY - 2.5, { align: 'center' })

  // 2. Vertical Izquierda — en niveles:
  //    nivel 1 = altura de la CARCASA (hasta donde llegan los laterales)
  //    nivel 2 = altura TOTAL del mueble, solo si difiere de la carcasa
  //              (p. ej. cuando una cubierta se apoya encima)
  const vDim = (x, yTop, yBot, label, extFrom) => {
    doc.line(x, yTop, x, yBot)
    doc.line(extFrom, yTop, x - 2, yTop)
    doc.line(extFrom, yBot, x - 2, yBot)
    doc.line(x - 1.5, yTop - 1.5, x + 1.5, yTop + 1.5)
    doc.line(x - 1.5, yBot - 1.5, x + 1.5, yBot + 1.5)
    doc.text(label, x - 3, (yTop + yBot) / 2 + 1.5, { align: 'right' })
  }
  const carcassPaper = elevBox.carcassH * elevBox.scale
  vDim(xMin - DIM_L1, yMax - carcassPaper, yMax, `${dimNum(Math.round(elevBox.carcassH), unit)} ${un}`, xMin - 3)
  if (Math.abs(elevBox.H - elevBox.carcassH) > 1) {
    vDim(xMin - DIM_L2, yMin, yMax, `${dimNum(dims.H, unit)} ${un}`, xMin - DIM_L1 - 4)
  }

  // 3. Cota de rodapié ELIMINADA: la cadena interna del lado derecho ya descompone
  //    toda la altura (sus tramos suman H), así que era información duplicada y
  //    obligaba a un segundo nivel de cota en el mismo lado. Plano más limpio.
}

// ── ETIQUETAS TÉRMICAS 60×40mm ─────────────────────────────────────────────────
// Ronda 2B · T1/T3: el dibujo vive en engine/labelsPdf.js (sin QR, con logo de cuenta, código único de pieza).
function generateEtiquetasPDF({ modules, user, lang, t, unit = 'mm', logo = null, companyName }) {
  if (!modules || modules.length === 0) return
  const pieces = extractPieces(modules)
  if (pieces.length === 0) return
  const company = companyName || user?.company_name || user?.name || 'Orbin AI'
  const doc = buildEtiquetasDoc({ pieces, company, lang, t, unit, logo })
  const modId = modules[0]?.id || 'ORB'
  const blob = doc.output('blob')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `etiquetas-termicas-${modId}-${Date.now()}.pdf`
  a.click()
}

// ── Locked button ─────────────────────────────────────────────────────────────
function LockedBtn({ label, tier = 'Pro', reason }) {
  const COLOR = tier==='Enterprise'
    ? 'text-blue-400/60 bg-blue-500/10 border-blue-500/20'
    : 'text-yellow-400/60 bg-yellow-500/10 border-yellow-500/20'
  return (
    <button type="button" onClick={() => trackEvent(EVENTS.PLAN_GATE_HIT, { featureBlocked: label, tier })} aria-label={`${label} — disponível no plano ${tier}`} className="relative w-full text-left p-3.5 rounded-xl border border-white/5 bg-surface-3/30 opacity-60 cursor-pointer hover:opacity-80 transition-opacity select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-lg bg-white/5 text-muted"><Lock size={18} /></div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm text-muted">{label}</span>
            <span className={"text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded flex items-center gap-0.5 border " + COLOR}>
              <Crown size={8} /> {tier}
            </span>
          </div>
          {reason && <p className="text-[10px] text-muted mt-1">{reason}</p>}
        </div>
      </div>
    </button>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ExportPanel({ modules: modulesRaw = [], captureWireframe = null, captureIsometric = null, captureView = null }) {
  const modules = useMemo(() => stampPieceCodes(modulesRaw || []), [modulesRaw])   // T3: código único idempotente
  const { t, lang, unit } = usePreferences()
  const { canExportPDF, canExportCSV, canExportCNC, canExportBOM, canExportDXF, canExportDAE, plan, isEnterprise, isPro, isFree, user, companySettings, updateCompanySettings } = useUser()
  const [exporting,      setExporting]      = useState(null)
  const [success,        setSuccess]        = useState(null)
  const [error,          setError]          = useState(null)
  const [nestingResult,  setNestingResult]  = useState(null)
  const [genPlan,        setGenPlan]        = useState(false)
  const [genEtiquetas,   setGenEtiquetas]   = useState(false)

  const [showCompanyForm, setShowCompanyForm] = useState(false)
  // Ronda 2B · T1: logo predeterminado de la cuenta (localStorage por usuario, independiente de «guardar como predeterminado»).
  const logoUserKey = user?.id || user?.email || 'anon'
  const [logo, setLogo] = useState(() => loadLogo(logoUserKey))
  const [logoError, setLogoError] = useState(null)
  const handleLogoFile = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''
    if (!f) return
    setLogoError(null)
    try {
      const l = await fileToLogo(f)
      if (!saveLogo(logoUserKey, l)) { setLogoError(t('logo_err_save')); return }
      setLogo(l)
    } catch (err) {
      setLogoError(t(err.message === 'logo_type' ? 'logo_err_type' : err.message === 'logo_size' ? 'logo_err_size' : 'logo_err_read'))
    }
  }
  const handleLogoRemove = () => { saveLogo(logoUserKey, null); setLogo(null); setLogoError(null) }
  const [saveAsDefault, setSaveAsDefault] = useState(() => {
    try { return !!localStorage.getItem('orbin-company-settings') }
    catch { return false }
  })

  const handleCompanyFieldChange = (field, val) => {
    const updated = { ...companySettings, [field]: val }
    updateCompanySettings(updated, saveAsDefault)
    if (saveAsDefault) {
      localStorage.setItem('orbin-company-settings', JSON.stringify(updated))
    }
  }

  const handleCheckboxChange = (e) => {
    const checked = e.target.checked
    setSaveAsDefault(checked)
    if (checked) {
      localStorage.setItem('orbin-company-settings', JSON.stringify(companySettings))
    }
  }

  const isES = lang==='ES', isPT = lang==='PT'

  const handleExport = async (fmtId) => {
    setExporting(fmtId); setError(null); setSuccess(null)
    try {
      const r = await exportDesign(fmtId, modules, { plan, docLang: lang })   // la compuerta de plan corre dentro de exportDesign
      downloadBlob(r.blob, r.filename)
      trackEvent(EVENTS.FILE_EXPORTED, { format: fmtId })
      setSuccess(fmtId); setTimeout(()=>setSuccess(null), 2500)
    } catch(e) { setError(e.message) }
    finally { setExporting(null) }
  }

  const handleNesting = () => {
    try {
      // ★ 2026-10-29: misma fuente de piezas que el CSV y las etiquetas. Antes armaba
      //   una carcasa genérica a mano y, en `base_regrueso`, el nesting mostraba un
      //   despiece que no existe (laterales/base/tampo inventados).
      const pieces = extractPieces(modules).map(p => ({
        name: p.name, w: p.w, h: p.h, t: p.t
      }))
      if(!pieces.length){setError(t('export_err_no_pieces')); return}
      const shop = shopPlateOf((modules.find(Boolean) || {}).configuration)   // T6c: placa y kerf del taller
      setNestingResult(nestPieces(pieces, { sheetWidth: shop.width, sheetHeight: shop.height, kerf: shop.kerf }).stats)
    }catch(e){setError(e.message)}
  }

  const handlePlanoPDF = async () => {
    if(genPlan) return
    setGenPlan(true); setError(null)
    try { await generatePlanoPDF({ modules, captureWireframe, user, lang, t, companySettings }) }
    catch(e) { console.error("PLANO ERROR:", e); setError(t('export_err_plan').replace('{msg}', e.message)) }
    finally { setGenPlan(false) }
  }

  // ── PLANO DE MONTAGEM (novo) — SVG paramétrico (planGenerator) -> PNG -> PDF ──
  const companyForPlan = () => ({
    empresa: companySettings?.name, setor: companySettings?.setor,
    desenhista: companySettings?.desenhista || user?.name,
    data: companySettings?.data,
  })
  const svgToPngDataURL = (svgString, scale = 2.5) => new Promise((resolve, reject) => {
    try {
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const img = new Image()
      img.onload = () => {
        const W = Math.round(1000 * scale), H = Math.round(740 * scale)
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const ctx = cv.getContext('2d')
        // ★ PESO 2026-07-23: fondo blanco explícito + JPEG de alta calidad. El plano
        //   es line-art sobre blanco; un PNG RGBA sin comprimir daba ~13MB por página
        //   (>50MB el proyecto). JPEG 0.94 se ve igual y pesa ~8× menos. `mime` se
        //   propaga a addImage para que jsPDF lo embeba correctamente.
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H)
        ctx.drawImage(img, 0, 0, W, H)
        URL.revokeObjectURL(url)
        resolve(cv.toDataURL('image/jpeg', 0.94))
      }
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('SVG->PNG failed')) }
      img.src = url
    } catch (err) { reject(err) }
  })
  const handlePlanoPro = async (mode) => {
    if (genPlan) return
    setGenPlan(true); setError(null)
    try {
      const cap = (kind) => (typeof captureView === 'function') ? captureView(kind) : null
      const captures = { front: cap('front'), top: cap('top'), iso: cap('iso') }
      const iso = (captures.iso && captures.iso.url) ? captures.iso.url : ((typeof captureIsometric === 'function') ? captureIsometric() : null)
      const company = companyForPlan()
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
      const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight()

      // El plano se rasteriza a PNG, así que TODO su texto es imagen. Para que el
      // cajetín siga siendo editable (cambiar diseñador/empresa sin regenerar el
      // proyecto), el SVG deja esos campos en blanco y aquí se superponen campos
      // AcroForm reales, rellenados con los datos de emisión actuales.
      // ★ FIDELIDAD 2026-07-26 — el plano salía DISTORSIONADO. El viewBox del SVG es
      //   1000×740 (aspecto 1.351) y se estampaba con addImage(...,0,0,PW,PH) sobre A4
      //   apaisado (aspecto 1.414) → estiramiento HORIZONTAL del 4,66%. En un plano
      //   técnico eso significa que un ancho medido con regla da 4,66% más que un alto:
      //   el dibujo deja de estar a una escala única y la cota de escala es imposible.
      //   Ahora se encaja respetando el aspecto (letterbox) y se centra. Los campos
      //   AcroForm del cajetín usan EL MISMO factor y offset, si no se despegan del
      //   dibujo (van superpuestos sobre él).
      const fit = Math.min(PW / PLAN_VIEWBOX.w, PH / PLAN_VIEWBOX.h)
      const imgW = PLAN_VIEWBOX.w * fit, imgH = PLAN_VIEWBOX.h * fit
      const offX = (PW - imgW) / 2, offY = (PH - imgH) / 2
      const fieldValues = {
        empresa:    company.empresa || cajetinDefaults(lang).empresa,
        setor:      company.setor || cajetinDefaults(lang).setor,
        desenhista: company.desenhista || '',
        data:       company.data || formatDate(new Date(), lang),
      }
      const addEditableCajetin = () => {
        const page = pdf.getNumberOfPages()
        Object.entries(CAJETIN_FIELDS).forEach(([key, box]) => {
          const tf = new AcroFormTextField()
          tf.fieldName = `${key}_p${page}`
          tf.Rect = [offX + box.x * fit, offY + box.y * fit, box.w * fit, box.h * fit]
          tf.value = String(fieldValues[key] ?? '')
          tf.fontSize = 9
          tf.maxFontSize = 11
          pdf.addField(tf)
        })
      }
      const addSVG = async (svg, first, withCajetin = true) => {
        const png = await svgToPngDataURL(svg, 2.5)
        if (!first) pdf.addPage('a4', 'landscape')
        pdf.addImage(png, 'JPEG', offX, offY, imgW, imgH)   // ★ sin distorsión (ver nota arriba)
        if (withCajetin) addEditableCajetin()
      }
      const planOpts = { theme: 'print', lang, unit, company, captures, isoDataURL: iso, editableFields: true }
      if (mode === 'conjunto') {
        await addSVG(generateConjuntoPlanSVG(modules, planOpts), true)
      } else {
        for (let i = 0; i < modules.length; i++) {
          await addSVG(generateModulePlanSVG(modules[i], planOpts), i === 0)
        }
      }
      // ★ 2026-10-10: hoja(s) de corte dedicada(s) con la lista COMPLETA del proyecto,
      //   paginada, sin filas truncadas. Se añaden tras el plano. Sin cajetín editable
      //   (no son plano de dibujo). Vacío cuando la lista ya cabe en el resumen del plano.
      const cutSheets = generateCutlistSheetsSVG(modules, planOpts)
      for (const sheet of cutSheets) await addSVG(sheet, false, false)
      pdf.save(`orbin-plano-${mode}-${Date.now()}.pdf`)
      trackEvent(EVENTS.FILE_EXPORTED, { format: 'plano-pro-' + mode })
    } catch (err) { console.error('PLANO PRO ERROR:', err); setError(t('export_err_plan').replace('{msg}', err.message)) }
    finally { setGenPlan(false) }
  }

  const handleEtiquetas = () => {
    if(genEtiquetas) return
    setGenEtiquetas(true); setError(null)
    try { generateEtiquetasPDF({ modules, user, lang, t, unit, logo, companyName: companySettings?.name }) }
    catch(e) { console.error("ETIQUETAS ERROR:", e); setError(t('export_err_labels').replace('{msg}', e.message)) }
    finally { setGenEtiquetas(false) }
  }

  // Ronda 2B · T2 (A7): BOM de herrajes (misma fuente que el cobro).
  const bomMeta = () => ({ lang, t, company: companySettings?.name || user?.company_name || user?.name || 'Orbin AI', project: modules[0]?.name || '' })
  const handleBomCsv = () => {
    try {
      if (!bomRows(modules, { lang, t }).rows.length) { setError(t('bom_empty')); return }
      const blob = new Blob([bomCsv(modules, { lang, t })], { type: 'text/csv;charset=utf-8;' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `herrajes-bom-orbin-${Date.now()}.csv`; a.click()
      setSuccess('bomcsv'); setTimeout(() => setSuccess(null), 2500)
    } catch (e) { setError(e.message) }
  }
  const handleBomPdf = async () => {
    try {
      if (!bomRows(modules, { lang, t }).rows.length) { setError(t('bom_empty')); return }
      const doc = await bomPdfDoc(modules, bomMeta())
      const a = document.createElement('a'); a.href = URL.createObjectURL(doc.output('blob')); a.download = `herrajes-bom-orbin-${Date.now()}.pdf`; a.click()
      setSuccess('bompdf'); setTimeout(() => setSuccess(null), 2500)
    } catch (e) { setError(e.message) }
  }

  const handleCSVCutlist = () => {
    try {
      // ★ 2026-10-29 — UNA SOLA FUENTE DE VERDAD: el `cutList` que calcula el
      //   motor y que muestra la tabla. Antes este botón re-generaba el despiece
      //   en el cliente sin pasar `edgeBanding`/`orientation`; eso agregaba canto
      //   A1 a los laterales cortos (510×705 → 705×509.5) y perdía el canto All
      //   del tampo. Con el cutList del motor el CSV coincide exactamente con la
      //   tabla y conserva un renglón por pieza, con columna de módulo para el par.
      const moduleLabel = (m, i) => `M${i + 1} · ${m?.name || m?.id || 'Módulo'}`
      // Fase 1 · R1 (A1/F-04/F-05): mismas columnas y valores que la tabla de pantalla (cutListTable.js):
      // bruto principal + «final con canto», tipos/veta/canto localizados, unidad elegida.
      const rows = []
      ;(modules || []).forEach((m, i) => {
        const list = Array.isArray(m?.cutList) ? m.cutList : []
        list.forEach(p => rows.push([moduleLabel(m, i), ...cutListRow(p, { lang, unit })]))
      })

      // Módulos legacy sin cutList: el generador de taller (mismo criterio y mismo idioma/unidad).
      if (!rows.length) {
        const r = generateFactoryCutlist(extractPieces(modules), { edgeThickness: 0.5, lang, unit })
        const a = document.createElement('a')
        a.href = URL.createObjectURL(r.blob); a.download = r.filename; a.click()
        setSuccess('csv'); setTimeout(() => setSuccess(null), 2500)
        return
      }

      const headers = [isES ? 'Módulo' : isPT ? 'Módulo' : 'Module', ...cutListHeaders(lang, unit)]
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
      const csv = [[betaStamp(lang)], [criteriaLine(lang)], headers, ...rows].map(r => r.map(esc).join(',')).join('\n')
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `lista-de-corte-orbin-${Date.now()}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setSuccess('csv'); setTimeout(() => setSuccess(null), 2500)
    } catch(e) { setError(e.message) }
  }

  if (!modules || modules.length === 0) return null

  const planoLabel = isES?'Plano Ejecutivo 2D':isPT?'Plano Executivo 2D':'2D Executive Plan'
  const etqLabel   = isES?'Etiquetas de Corte Térmicas':isPT?'Etiquetas de Corte Térmicas':'Thermal Cut Labels'
  const csvLabel   = isES?'Lista de Cortes (CSV)':isPT?'Lista de Cortes (CSV)':'Cut List (CSV)'
  const dxfDesc    = isES?'Planos 2D vectoriales para AutoCAD':isPT?'Desenhos vetoriais 2D para AutoCAD':'2D vector drawings for AutoCAD'
  const gltfDesc   = isES?'Modelo 3D para SketchUp':isPT?'Modelo 3D para SketchUp':'3D model for SketchUp'

  return (
    <div className="bg-zinc-900/60 backdrop-blur-lg border-r border-zinc-800/50 rounded-2xl p-4 space-y-4 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-[10px] tracking-widest uppercase font-semibold text-muted flex items-center gap-2">
          <Download size={16} className="text-muted animate-pulse" />
          {t('export_panel_title') || 'Exportação Industrial'}
        </h3>
        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-primary/10 text-primary rounded-full border border-primary/20">PRO CAD</span>
      </div>

      {/* ── FREE PLAN BANNER ──────────────────────────────────────────────── */}
      {isFree && (
        <div className="p-3 bg-yellow-500/8 border border-yellow-500/20 rounded-xl space-y-2">
          <p className="text-[11px] text-yellow-300 font-bold flex items-center gap-1.5">
            <Lock size={10} />{t('plan_free_export_banner')||'Exportações bloqueadas no plano gratuito.'}
          </p>
          <a href="/register?plan=pro"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/15 text-primary border border-primary/30 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-primary/25 transition-all">
            <Crown size={10} />{t('plan_upgrade_btn')||'Fazer Upgrade'}
          </a>
        </div>
      )}

      {/* ── PRO ENTERPRISE NOTICE ─────────────────────────────────────────── */}
      {isPro && !isEnterprise && (
        <div className="p-2.5 bg-blue-500/6 border border-blue-500/15 rounded-xl">
          <p className="text-[10px] text-blue-400/80">{t('plan_pro_export_locked_ent')||'Etiquetas, CNC e BOM são do plano Industrial.'}</p>
        </div>
      )}

      {/* ── DATOS DE EMISIÓN (MARCA BLANCA) ─────────────────────────── */}
      <div className="border-t border-zinc-800/30 pt-3">
        <button
          onClick={() => setShowCompanyForm(v => !v)}
          className="w-full flex items-center justify-between text-left text-[10px] tracking-widest uppercase font-semibold text-muted hover:text-white transition-colors"
        >
          <span>{t('exp_company_section') || '📋 Datos de Emisión'}</span>
          <span className="text-muted">{showCompanyForm ? '▲' : '▼'}</span>
        </button>
        {showCompanyForm && (
          <div className="mt-3 space-y-3 p-4 border border-zinc-800/40 rounded-lg bg-zinc-950/20">
            <div className="space-y-1">
              <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('hdr_company_name') || 'Nombre de Empresa'}</label>
              <input
                type="text"
                value={companySettings?.name || ''}
                onChange={e => handleCompanyFieldChange('name', e.target.value)}
                className="input-field w-full text-xs"
                placeholder={t('hdr_company_name_ph') || 'Ej. Mi Carpintería Pro'}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('hdr_phone') || 'Teléfono'}</label>
                <input
                  type="text"
                  value={companySettings?.phone || ''}
                  onChange={e => handleCompanyFieldChange('phone', e.target.value)}
                  className="input-field w-full text-xs"
                  placeholder={t('hdr_phone_ph') || '+55 (11) 99999-9999'}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('hdr_address') || 'Dirección'}</label>
                <input
                  type="text"
                  value={companySettings?.address || ''}
                  onChange={e => handleCompanyFieldChange('address', e.target.value)}
                  className="input-field w-full text-xs"
                  placeholder={t('hdr_address_ph') || 'Av. Principal 123'}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{isPT?'Desenhista':isES?'Diseñador':'Designer'}</label>
                <input
                  type="text"
                  value={companySettings?.desenhista || ''}
                  onChange={e => handleCompanyFieldChange('desenhista', e.target.value)}
                  className="input-field w-full text-xs"
                  placeholder={isPT?'Ex. João Silva':isES?'Ej. Juan Pérez':'e.g. John Smith'}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('exp_sector')}</label>
                <input
                  type="text"
                  value={companySettings?.setor || ''}
                  onChange={e => handleCompanyFieldChange('setor', e.target.value)}
                  className="input-field w-full text-xs"
                  placeholder={isPT?'Ex. Montagem':isES?'Ej. Montaje':'e.g. Assembly'}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('material') || 'Material'}</label>
              <input
                type="text"
                value={companySettings?.material || ''}
                onChange={e => handleCompanyFieldChange('material', e.target.value)}
                className="input-field w-full text-xs"
                placeholder={'MDF 18 mm'}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-muted tracking-wider block">{t('logo_label')}</label>
              <div className="flex items-center gap-3">
                {logo && <img src={logo.dataUrl} alt={t('logo_label')} className="h-10 w-10 object-contain bg-white rounded border border-zinc-700" />}
                <label className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-primary/30 text-primary bg-primary/10 cursor-pointer hover:bg-primary/20 transition-all">
                  {t('logo_upload')}
                  <input type="file" accept="image/png,image/jpeg" onChange={handleLogoFile} className="hidden" />
                </label>
                {logo && <button type="button" onClick={handleLogoRemove} className="text-[10px] uppercase tracking-wider text-muted hover:text-white">{t('logo_remove')}</button>}
              </div>
              <p className="text-[10px] text-white/60">{t('logo_hint')}</p>
              {logoError && <p className="text-[10px] text-red-400">{logoError}</p>}
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={saveAsDefault}
                onChange={handleCheckboxChange}
                className="rounded border-zinc-800 bg-zinc-950/40 text-[#F5A623] focus:ring-0"
              />
              <span className="text-[10px] text-muted uppercase tracking-wider">{t('hdr_save_default') || 'Guardar como predeterminado'}</span>
            </label>
          </div>
        )}
      </div>

      {/* ── 1. PLANO EJECUTIVO 2D — Pro+ ─────────────────────────────────── */}
      <div>
        {canExportPDF ? (
          <button onClick={handlePlanoPDF} disabled={genPlan}
            className="relative overflow-hidden group w-full text-left p-4 rounded-xl border border-primary/35 bg-gradient-to-br from-primary/8 via-surface-3 to-surface-2 hover:border-primary/60 hover:shadow-[0_0_20px_rgba(245,166,35,0.1)] transition-all active:scale-[0.99] disabled:opacity-60">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-primary/12 text-primary group-hover:scale-110 transition-all shrink-0">
                {genPlan ? <Loader2 size={20} className="animate-spin"/> : <Ruler size={20} className="stroke-[2px]"/>}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-white group-hover:text-primary transition-colors">{planoLabel}</span>
                  {!genPlan && <span className="text-[9px] font-bold text-primary/80 uppercase tracking-widest bg-primary/10 px-1.5 py-0.5 rounded shrink-0">.PDF</span>}
                  {genPlan && <span className="text-[9px] text-primary/70 uppercase animate-pulse shrink-0">{isES?'Generando...':isPT?'Gerando...':'Generating...'}</span>}
                </div>
                <p className="text-[11px] text-white/50 mt-1">{isES?'Hoja A4 horizontal con carátula técnica y vista wireframe':isPT?'Folha A4 paisagem com cabeçalho técnico e vista wireframe':'A4 landscape with title block and wireframe view'}</p>
                <div className="flex gap-2 mt-1.5">
                  {['A4 Horizontal','Wireframe',t('exp_tag_titleblock')].map(tag=>(
                    <span key={tag} className="text-[8px] font-bold text-primary/60 uppercase tracking-widest bg-primary/6 border border-primary/15 px-1.5 py-0.5 rounded">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          </button>
        ) : <LockedBtn label={planoLabel} tier="Pro" reason={t('plan_free_export_banner')} />}
      </div>

      {/* ── 1b. PLANO DE MONTAGEM (novo · 3 vistas + cortes) — Pro+ ──────── */}
      {canExportPDF && (
        <div className="space-y-2">
          <button onClick={() => handlePlanoPro('module')} disabled={genPlan}
            className="relative overflow-hidden group w-full text-left p-4 rounded-xl border border-primary/35 bg-gradient-to-br from-primary/8 via-surface-3 to-surface-2 hover:border-primary/60 transition-all active:scale-[0.99] disabled:opacity-60">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-primary/12 text-primary shrink-0">
                {genPlan ? <Loader2 size={20} className="animate-spin"/> : <Ruler size={20} className="stroke-[2px]"/>}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-white group-hover:text-primary transition-colors">{t('exp_assembly_plan')}</span>
                  <span className="text-[9px] font-bold text-primary/80 uppercase tracking-widest bg-primary/10 px-1.5 py-0.5 rounded shrink-0">.PDF</span>
                </div>
                <p className="text-[11px] text-white/50 mt-1">{t('exp_assembly_plan_desc')}{modules.length>1?t('exp_one_sheet_per_module'):''}</p>
              </div>
            </div>
          </button>
          {modules.length > 1 && (
            <button onClick={() => handlePlanoPro('conjunto')} disabled={genPlan}
              className="w-full text-left p-3 rounded-xl border border-white/10 bg-surface-3/40 hover:border-primary/40 transition-all disabled:opacity-60 flex items-center gap-3">
              <Box size={16} className="text-primary shrink-0"/>
              <span className="text-[12px] font-bold text-white">{t('exp_overview')}</span>
              <span className="ml-auto text-[9px] font-bold text-primary/80 uppercase bg-primary/10 px-1.5 py-0.5 rounded">.PDF</span>
            </button>
          )}
        </div>
      )}

      {/* ── 2. CSV LISTA DE CORTE — Pro+ ──────────────────────────────────── */}
      <div>
        {canExportCSV ? (
          <button onClick={handleCSVCutlist} disabled={exporting==='csv'}
            className="relative overflow-hidden group w-full text-left p-3.5 rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-surface-3 to-surface-2 hover:border-emerald-400 transition-all active:scale-[0.99] disabled:opacity-50">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition-all">
                <FileSpreadsheet size={20} className="stroke-[2px]"/>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-white group-hover:text-emerald-300 transition-colors">{csvLabel}</span>
                  {success==='csv' ? <Check size={14} className="text-green-400"/> : <span className="text-[9px] font-bold text-emerald-400/80 uppercase tracking-widest bg-emerald-500/10 px-1.5 py-0.5 rounded">.CSV</span>}
                </div>
                <p className="text-[11px] text-white/50 mt-1">{t('exp_csv_desc')}</p>
              </div>
            </div>
          </button>
        ) : <LockedBtn label={csvLabel} tier="Pro" />}
      </div>

      {/* ── 2b. BOM DE HERRAJES (CSV + PDF) — Industrial (misma regla que etiquetas) ──────── */}
      <div>
        {canExportBOM ? (
          <div className="relative overflow-hidden w-full p-3.5 rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-surface-3 to-surface-2">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400"><Wrench size={20} className="stroke-[2px]"/></div>
              <div className="flex-1 min-w-0">
                <span className="font-semibold text-sm text-white">{t('bom_export_label')}</span>
                <p className="text-[11px] text-white/50 mt-1">{t('bom_export_desc')}</p>
                <div className="flex gap-2 mt-2">
                  <button onClick={handleBomCsv} className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-emerald-500/30 text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 transition-all">{success==='bomcsv' ? '✓ ' : ''}{t('bom_btn_csv')}</button>
                  <button onClick={handleBomPdf} className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-primary/30 text-primary bg-primary/10 hover:bg-primary/20 transition-all">{success==='bompdf' ? '✓ ' : ''}{t('bom_btn_pdf')}</button>
                </div>
              </div>
            </div>
          </div>
        ) : <LockedBtn label={t('bom_export_label')} tier="Enterprise" reason={t('plan_pro_export_locked_ent')} />}
      </div>

      <div className="h-px bg-white/5" />

      {/* ── 3. ETIQUETAS TÉRMICAS — Enterprise only ───────────────────────── */}
      <div>
        {canExportBOM ? (
          <button onClick={handleEtiquetas} disabled={genEtiquetas}
            className="relative overflow-hidden group w-full text-left p-4 rounded-xl border border-blue-500/35 bg-gradient-to-br from-blue-950/30 via-surface-3 to-surface-2 hover:border-blue-400/60 hover:shadow-[0_0_16px_rgba(59,130,246,0.1)] transition-all active:scale-[0.99] disabled:opacity-60">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-blue-500/12 text-blue-400 group-hover:scale-110 transition-all shrink-0">
                {genEtiquetas ? <Loader2 size={20} className="animate-spin"/> : <TagIcon size={20} className="stroke-[2px]"/>}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-white group-hover:text-blue-300 transition-colors">{etqLabel}</span>
                  <span className="text-[9px] font-bold text-blue-400/80 uppercase tracking-widest bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 rounded shrink-0 flex items-center gap-0.5"><Crown size={7}/>Ent</span>
                </div>
                <p className="text-[11px] text-white/50 mt-1">{t('exp_labels_desc')}</p>
                <div className="flex gap-2 mt-1.5">
                  {['60×40mm','White-Label'].map(tag=>(
                    <span key={tag} className="text-[8px] font-bold text-blue-400/60 uppercase tracking-widest bg-blue-500/6 border border-blue-500/15 px-1.5 py-0.5 rounded">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          </button>
        ) : <LockedBtn label={etqLabel} tier="Enterprise" reason={t('plan_pro_export_locked_ent')} />}
      </div>

      <div className="h-px bg-white/5" />

      {/* ── 4. DXF + GLTF ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-3">
        {canExportDXF ? (
        <button onClick={()=>handleExport('dxf')} disabled={!!exporting}
          className="relative overflow-hidden group w-full text-left p-3.5 rounded-xl border border-blue-500/30 bg-gradient-to-br from-blue-950/40 via-surface-3 to-surface-2 hover:border-blue-400 transition-all active:scale-[0.99] disabled:opacity-50">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400 group-hover:scale-110 transition-all">
              <FileType size={20} className="stroke-[2px]"/>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-white group-hover:text-blue-300 transition-colors">{t('export_dxf')}</span>
                {exporting==='dxf'?<Loader2 size={14} className="animate-spin text-blue-400"/>:success==='dxf'?<Check size={14} className="text-green-400"/>:<span className="text-[9px] font-bold text-blue-400/80 bg-blue-500/10 px-1.5 py-0.5 rounded">.DXF</span>}
              </div>
              <p className="text-[11px] text-white/50 mt-1">{dxfDesc}</p>
            </div>
          </div>
        </button>
        ) : <LockedBtn label={t('export_dxf')} tier="Pro" reason={t('plan_free_export_banner')} />}
        {canExportDAE ? (
        <button onClick={()=>handleExport('dae')} disabled={!!exporting}
          className="relative overflow-hidden group w-full text-left p-3.5 rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-surface-3 to-surface-2 hover:border-emerald-400 transition-all active:scale-[0.99] disabled:opacity-50">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition-all">
              <Box size={20} className="stroke-[2px]"/>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-white group-hover:text-emerald-300 transition-colors">{isPT?'SketchUp (grupos editáveis)':isES?'SketchUp (grupos editables)':'SketchUp (editable groups)'}</span>
                {exporting==='dae'?<Loader2 size={14} className="animate-spin text-emerald-400"/>:success==='dae'?<Check size={14} className="text-green-400"/>:<span className="text-[9px] font-bold text-emerald-400/80 bg-emerald-500/10 px-1.5 py-0.5 rounded">.DAE</span>}
              </div>
              <p className="text-[11px] text-white/50 mt-1">{gltfDesc}</p>
            </div>
          </div>
        </button>
        ) : <LockedBtn label={isPT?'SketchUp (grupos editáveis)':isES?'SketchUp (grupos editables)':'SketchUp (editable groups)'} tier="Pro" reason={t('plan_free_export_banner')} />}
      </div>

      {/* ── 5. CNC + NESTING — Enterprise ─────────────────────────────────── */}
      <div className="space-y-2">
        <p className="text-[10px] tracking-widest uppercase font-semibold text-muted px-1">
          {isES?'Fabricación Avanzada':isPT?'Fabricação Avançada':'Advanced Manufacturing'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {canExportCNC ? (
            <button onClick={()=>handleExport('cnc')} disabled={!!exporting}
              className="flex items-center gap-2 p-2 rounded-lg bg-surface-3 hover:bg-surface-1 border border-white/5 transition-all text-xs group disabled:opacity-50">
              <Cpu size={14} className="text-amber-400 group-hover:scale-110 transition-transform"/>
              <span className="flex-1 text-left text-white/70 group-hover:text-white truncate">{t('export_cnc')||'G-code CNC'}</span>
              {exporting==='cnc'&&<Loader2 size={10} className="animate-spin text-amber-400"/>}
              {success==='cnc'&&<Check size={10} className="text-green-400"/>}
            </button>
          ) : (
            <div className="flex items-center gap-2 p-2 rounded-lg bg-surface-3/30 border border-white/5 text-xs opacity-50 cursor-not-allowed">
              <Lock size={12} className="text-blue-400/60 shrink-0"/>
              <span className="text-muted truncate text-[10px]">CNC <Crown size={8} className="inline"/> Ent.</span>
            </div>
          )}
          <button onClick={handleNesting}
            className="flex items-center gap-2 p-2 rounded-lg bg-gradient-to-r from-purple-950/30 to-indigo-950/20 hover:from-purple-950/50 hover:to-indigo-950/40 border border-purple-500/20 hover:border-purple-500/40 transition-all text-xs font-medium text-purple-200 group active:scale-[0.98]">
            <Scissors size={14} className="text-purple-400 group-hover:scale-110 transition-transform"/>
            <span className="truncate">{t('export_nesting')||'Nesting'}</span>
          </button>
        </div>
      </div>

      {nestingResult && (
        <div className="bg-surface-3/50 border border-white/5 rounded-xl p-3 space-y-2">
          <p className="text-[10px] tracking-widest uppercase font-semibold text-muted">{t('nesting_result')}</p>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="bg-surface-2/40 rounded-lg p-2 border border-white/5">
              <p className="text-xl font-extrabold text-white tabular-nums">{nestingResult.sheetCount}</p>
              <p className="text-[9px] text-white/60 uppercase font-semibold mt-0.5">{t('sheets_used')}</p>
            </div>
            <div className="bg-surface-2/40 rounded-lg p-2 border border-white/5">
              <p className={"text-xl font-extrabold tabular-nums "+(parseFloat(nestingResult.utilization)>=70?'text-emerald-400':'text-amber-400')}>
                {nestingResult.utilization}%
              </p>
              <p className="text-[9px] text-white/60 uppercase font-semibold mt-0.5">{t('utilization')}</p>
            </div>
          </div>
          <div className="flex justify-between text-[10px] text-white/60 px-1">
            <span>{nestingResult.totalPieces} pcs</span>
            <span>{nestingResult.wastePercent}% {isES?'desperdício':isPT?'desperdício':'waste'}</span>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          <AlertCircle size={14} className="shrink-0"/><span>{error}</span>
        </div>
      )}
    </div>
  )
}
