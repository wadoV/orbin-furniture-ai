/**
 * Orbin AI — Cutlist Generator
 * ★ PROTECTED: Industrial CNC Cutlist logic with edgebanding deductions
 */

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

    return {
      name: p.name,
      netoLargo: netoLargo.toFixed(1),
      netoAncho: netoAncho.toFixed(1),
      material: p.material || 'MDP',
      L1: lL1,
      L2: lL2,
      A1: lA1,
      A2: lA2,
      signature: `${p.name}_${netoLargo.toFixed(1)}_${netoAncho.toFixed(1)}_${p.material}_${lL1}_${lL2}_${lA1}_${lA2}`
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

  // Build CSV content
  const headers = ['Nombre Pieza', 'Cantidad', 'Largo', 'Ancho', 'Material', 'Tapacanto L1', 'Tapacanto L2', 'Tapacanto A1', 'Tapacanto A2']
  let csv = headers.join(',') + '\n'

  Object.values(grouped).forEach(g => {
    const row = [
      `"${g.name}"`,
      g.quantity,
      g.netoLargo,
      g.netoAncho,
      `"${g.material}"`,
      `"${g.L1}"`,
      `"${g.L2}"`,
      `"${g.A1}"`,
      `"${g.A2}"`
    ]
    csv += row.join(',') + '\n'
  })

  // BOM (Byte Order Mark) for Excel UTF-8 compatibility
  const bom = new Uint8Array([0xEF, 0xBB, 0xBF])
  const blob = new Blob([bom, csv], { type: 'text/csv;charset=utf-8;' })

  return {
    blob,
    filename: `orbin-fabrica-cutlist-${Date.now()}.csv`,
    metadata: { pieceCount: processedPieces.length, format: 'CSV Cutlist' }
  }
}
