/**
 * Orbin AI — Cutlist Generator
 * ★ PROTECTED: Industrial CNC Cutlist logic with edgebanding deductions
 *
 * ★ Fase 1 · R1 (2026-12-28) — A1/F-02, A2/F-03, F-04, F-05:
 *   · la medida principal es el BRUTO de corte (la que imprimen etiquetas, plano y CNC); el NETO
 *     («final con canto») va en dos columnas aparte, así la paridad de canto servidor↔cliente sigue medible;
 *   · el CSV declara su criterio en la primera fila y el canto POR BORDE en cada pieza;
 *   · idioma (`options.lang`, PT por defecto) y unidad (`options.unit`) de la app; tipos localizados;
 *   · material = el del diseño (sin fallback 'MDP'), con el espesor de cada pieza.
 */
import { dt, dimNum, unitName, pieceTypeLabel, edgeLetters, edgeSpec, materialInfo, criteriaLine } from './shopDocs.js'
import { localizePieceName } from './pieceNames.js'
import { betaStamp } from './betaStamp.js'

/**
 * Canto declarado por el MOTOR (`edgeBanding`) → bordes que llevan cinta.
 * Devuelve `{front,back,left,right}` o `null` si la pieza NO declara el campo
 * (compatibilidad con piezas legacy que no lo traen).
 *   all:true → 4 bordes · top/bottom son alias de front/back (convención del motor)
 *   {} (objeto vacío) → SIN canto (declaración explícita del motor)
 */
function edgeFlagsOf(p) {
  const eb = p.edgeBanding
  if (!eb || typeof eb !== 'object' || Array.isArray(eb)) return null
  if (eb.all) return { front: true, back: true, left: true, right: true }
  return { front: !!(eb.front || eb.top), back: !!(eb.back || eb.bottom), left: !!eb.left, right: !!eb.right }
}

export function generateFactoryCutlist(rawPieces, options = {}) {
  // ★ 2026-10-17 — espesor por PIEZA (p.edgeT = cinta del módulo); `options` es solo el respaldo.
  const defaultEdgeThickness = options.edgeThickness || 0.5

  // Apply industrial logic:
  // 1. Assign edgebanding based on piece type
  // 2. Calculate net dimensions (gross - edgebanding)
  // 3. Ensure Largo >= Ancho (grain direction standard)
  const processedPieces = rawPieces.map(p => {
    const edgeThickness = p.edgeT > 0 ? p.edgeT : defaultEdgeThickness

    // ── Deducción de canto en los DOS EJES DE LA PIEZA ──────────────────────
    // `p.w`/`p.h` son las medidas de corte 2D. El eje del espesor decide dónde
    // está el canto frontal:
    //   x (lateral/divisorio): canto frontal recorre el alto → descuenta `w`.
    //   y (base/tampo) / z (frente/zócalo): canto frontal recorre el ancho →
    //   descuenta `h`.
    // Cuando el motor declara `edgeBanding` (incluido `{}` = sin canto), esa
    // declaración manda. Sólo las piezas legacy sin el campo usan la regla por tipo.
    let edgeW = 0, edgeH = 0
    const labelsW = [], labelsH = []
    const pushW = () => { edgeW += edgeThickness; labelsW.push(`${edgeThickness}mm`) }
    const pushH = () => { edgeH += edgeThickness; labelsH.push(`${edgeThickness}mm`) }
    const fbOnWidth = p.orientation === 'x'

    const applyFlags = (flags) => {
      if (!flags) return
      const all = flags.all || (flags.front && flags.back && flags.left && flags.right)
      if (all) { pushW(); pushW(); pushH(); pushH(); return }
      if (flags.left)  pushW()
      if (flags.right) pushW()
      if (flags.front) (fbOnWidth ? pushW : pushH)()
      if (flags.back)  (fbOnWidth ? pushW : pushH)()
    }

    const declared = edgeFlagsOf(p)
    if (declared) {
      // ★ ADITIVO 2026-10-29 — el canto que DECLARA el motor manda sobre la regla
      //   por tipo: las 4 puertas cava 45 y el tampo de 2 capas llevan los 4 bordes,
      //   el lateral/base sólo el frontal y las piezas con `{}` no llevan ninguno.
      // ★ Auditoría Etapa 0 (2026-12-06) — MISMA regla que server generateCutList:
      //   left/right → ancho · top/bottom → alto · front/back → según orientation.
      //   edgeFlagsOf colapsa top→front; en una pieza 'x' (lateral de cajón) eso
      //   descontaba el canto del LARGO en vez del ALTO.
      const eb = p.edgeBanding
      if (eb && !eb.all && (eb.top || eb.bottom)) {
        if (eb.left) pushW()
        if (eb.right) pushW()
        if (eb.top) pushH()
        if (eb.bottom) pushH()
        if (eb.front) (fbOnWidth ? pushW : pushH)()
        if (eb.back) (fbOnWidth ? pushW : pushH)()
      } else {
        applyFlags(declared)
      }
    } else if (p.type === 'door' || p.type === 'drawer_front') {
      applyFlags({ front: true, back: true, left: true, right: true })
    } else if (p.type === 'structural' || p.type === 'shelf') {
      if (!p.name.includes('Back') && !p.name.includes('Fondo')) applyFlags({ front: true })
    } else if (p.type === 'drawer_box') {
      // Top edge only (front es el alias histórico del borde superior).
      applyFlags({ front: true })
    } else if (p.type === 'baseboard') {
      applyFlags({ front: true, back: true })
    }

    const netW = Math.max(2, Math.round((p.w - edgeW) * 10) / 10)
    const netH = Math.max(2, Math.round((p.h - edgeH) * 10) / 10)
    const widthIsLong = netW >= netH
    const netoLargo = Math.max(netW, netH)
    const netoAncho = Math.min(netW, netH)

    // Etiquetas L1/L2 para el lado largo y A1/A2 para el corto.
    const lL1 = widthIsLong ? (labelsW[0] || '') : (labelsH[0] || '')
    const lL2 = widthIsLong ? (labelsW[1] || '') : (labelsH[1] || '')
    const lA1 = widthIsLong ? (labelsH[0] || '') : (labelsW[0] || '')
    const lA2 = widthIsLong ? (labelsH[1] || '') : (labelsW[1] || '')

    // Canto USADO en esta pieza, por borde (declarado por el motor o derivado de la regla por tipo).
    let usedEb = null
    if (declared) usedEb = (p.edgeBanding && typeof p.edgeBanding === 'object') ? p.edgeBanding : declared
    else if (p.type === 'door' || p.type === 'drawer_front') usedEb = { front: true, back: true, left: true, right: true }
    else if ((p.type === 'structural' || p.type === 'shelf') && !p.name.includes('Back') && !p.name.includes('Fondo')) usedEb = { front: true }
    else if (p.type === 'drawer_box') usedEb = { front: true }
    else if (p.type === 'baseboard') usedEb = { front: true, back: true }

    return {
      name: p.name,
      rawType: p.rawType || p.type,
      grossW: p.w,
      grossH: p.h,
      netW,
      netH,
      thickness: p.t,
      netoLargo: netoLargo.toFixed(1),
      netoAncho: netoAncho.toFixed(1),
      material: p.material || '—',
      usedEb,
      edgeT: edgeThickness,
      L1: lL1,
      L2: lL2,
      A1: lA1,
      A2: lA2,
      signature: `${p.name}_${p.w}_${p.h}_${netW}_${netH}_${p.t}_${p.material}_${JSON.stringify(usedEb)}`
    }
  })

  // Group identical pieces for "Cantidad"
  const grouped = {}
  processedPieces.forEach(p => {
    if (!grouped[p.signature]) {
      grouped[p.signature] = { ...p, quantity: 1 }
    } else {
      grouped[p.signature].quantity++
    }
  })

  // Build CSV content — idioma y unidad de la app (antes: español fijo y mm fijo).
  const lang = options.lang || 'PT'
  const unit = options.unit || 'mm'
  const un = unitName(unit)
  const num = (v) => dimNum(v, unit)
  const net = dt(lang, 'cl_net_header')
  const headers = [
    dt(lang, 'piece_name'),
    dt(lang, 'qty'),
    dt(lang, `w_${un}`),            // el orden de ejes es el de la pantalla: ancho, luego alto
    dt(lang, `h_${un}`),
    `${net} · ${dt(lang, `w_${un}`)}`,
    `${net} · ${dt(lang, `h_${un}`)}`,
    unit === 'in' ? dt(lang, 'cl_thickness_in') : dt(lang, 'cl_thickness'),
    dt(lang, 'cl_type'),
    dt(lang, 'doc_material'),
    dt(lang, 'doc_edges_col'),
  ]
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  // Fase 5 · T2: 1.ª fila = estampa de versión de prueba; 2.ª = criterio de medida; 3.ª = cabeceras.
  const lines = [[betaStamp(lang)], [criteriaLine(lang)], headers].map(r => r.map(q).join(','))

  Object.values(grouped).forEach(g => {
    const row = [
      q(localizePieceName(g.name, lang)),
      g.quantity,
      num(g.grossW),
      num(g.grossH),
      num(g.netW),
      num(g.netH),
      unit === 'in' ? dimNum(g.thickness, 'in').toFixed(2) : g.thickness,
      q(pieceTypeLabel(g.rawType, lang)),
      q(g.material === '—' ? '—' : `${g.material} ${num(g.thickness)} ${un}`),
      q(edgeSpec(g.usedEb, g.edgeT, unit, lang)),
    ]
    lines.push(row.join(','))
  })
  const csv = lines.join('\n') + '\n'

  // BOM (Byte Order Mark) for Excel UTF-8 compatibility
  const bom = new Uint8Array([0xEF, 0xBB, 0xBF])
  const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' })

  return {
    blob,
    filename: `orbin-fabrica-cutlist-${Date.now()}.csv`,
    metadata: { pieceCount: processedPieces.length, format: 'CSV Cutlist' }
  }
}
