/**
 * Orbin AI - Structural Validator
 * Agent: agentes/structural_validator.md
 * Rules: rules/parametric_constraints.md
 */

const { STRUCTURAL_LIMITS, MATERIAL, HARDWARE, BASEBOARD, AEREO } = require('./constants')
const { checkLiftModule } = require('./liftDoorRules')

// ★ ADITIVO F2 2026-10-29 — PANEL PLANO SUELTO.
// No se le aplican invariantes de módulo cerrado (puertas, vanos, gavetas, zócalo):
// se valida con reglas propias y mínimas, sin tocar el camino de las topologías
// existentes. Cualquier error acá sería un falso positivo de "clóset sin puertas".
function validatePanelDesign(design) {
  const cfg = design.configuration || {}
  const pieces = Array.isArray(design.pieces) ? design.pieces : []
  const errors = []
  const warnings = []
  const allowed = [15, 18, 25]

  if (!allowed.includes(cfg.thickness)) {
    errors.push('Panel: espesor ' + cfg.thickness + 'mm no soportado. Admitidos: 15, 18, 25mm.')
  }
  if (!(Number(cfg.width) > 0)) errors.push('Panel: ancho inválido (' + cfg.width + 'mm).')
  if (!(Number(cfg.height) > 0)) errors.push('Panel: alto inválido (' + cfg.height + 'mm).')
  if (pieces.length !== 1) errors.push('Panel: se esperaba 1 pieza y hay ' + pieces.length + '.')

  if (Array.isArray(design.nesting)) {
    for (const n of design.nesting) {
      if (n.oversizedPieces && n.oversizedPieces.length) {
        warnings.push('Panel fuera de chapa: ' + n.oversizedPieces.length + ' pieza(s) de ' +
          n.thickness + 'mm no caben en la chapa estándar. Se acepta bajo responsabilidad del taller.')
      }
      if (n.overallEfficiency !== undefined && n.overallEfficiency < 0.5 && n.plateCount > 0) {
        warnings.push('Eficiencia baja (' + Math.round(n.overallEfficiency * 100) + '%) para placas de ' + n.thickness + 'mm.')
      }
    }
  }

  return {
    status: errors.length > 0 ? 'RECHAZADO' : 'VALIDADO',
    errors,
    warnings,
    summary: errors.length > 0
      ? (errors.length + ' error(es) crítico(s). Corrija antes de producir.')
      : warnings.length > 0
        ? ('Diseño aprobado con ' + warnings.length + ' aviso(s). Revise antes de cortar.')
        : 'Panel plano válido. Listo para producción.',
  }
}

// ★ ADITIVO 2026-10-29 — MUEBLE BASE CON REGRUESO ESPEJADO.
// Es una plantilla de taller, no una carcasa genérica: el zócalo de 50mm y el
// vano de 1520mm son VÁLIDOS por diseño (el lateral central divide el vano).
// Se valida con reglas propias para no relajar las constantes globales ni
// disparar falsos positivos de "zócalo bajo" / "vano excesivo".
function validateBaseRegrueso(design) {
  const cfg = design.configuration || {}
  const pieces = Array.isArray(design.pieces) ? design.pieces : []
  const errors = []
  const warnings = []

  if (cfg.thickness !== 15) {
    errors.push('Base con regrueso: la plantilla es de 15mm (el regrueso de 30mm son 2 capas). ' +
      'Espesor recibido: ' + cfg.thickness + 'mm.')
  }
  if (!(Number(cfg.width) > 0)) errors.push('Base con regrueso: ancho inválido (' + cfg.width + 'mm).')
  if (!(Number(cfg.height) > 0)) errors.push('Base con regrueso: alto inválido (' + cfg.height + 'mm).')
  if (!(Number(cfg.depth) > 0)) errors.push('Base con regrueso: profundidad inválida (' + cfg.depth + 'mm).')
  if (!['IZQUIERDO', 'DERECHO'].includes(String(cfg.regrueso_side || '').toUpperCase())) {
    errors.push('Base con regrueso: lado "' + cfg.regrueso_side + '" no válido. Admitidos: IZQUIERDO, DERECHO.')
  }
  if (cfg.backThickness !== 6) {
    warnings.push('Base con regrueso: la plantilla usa fondo de 6mm. Recibido: ' + cfg.backThickness + 'mm.')
  }
  if (cfg.baseboard && (cfg.baseboardHeight < 40 || cfg.baseboardHeight > 150)) {
    errors.push('Base con regrueso: zócalo de ' + cfg.baseboardHeight + 'mm fuera del rango de la plantilla (40–150mm).')
  }

  const doors = pieces.filter(p => p.type === 'standard_door')
  const expectedDoors = Math.min(4, Math.max(1, cfg.numDoors || 4))
  if (doors.length !== expectedDoors) {
    errors.push('Base con regrueso: se esperaban ' + expectedDoors + ' puertas y hay ' + doors.length + '.')
  }
  for (const door of doors) {
    if (door.width < 100) errors.push('Puerta "' + door.name + '" de ' + door.width + 'mm: demasiado angosta para cava 45°.')
    if (door.height < 250) errors.push('Puerta "' + door.name + '" de ' + door.height + 'mm: mínimo de referencia 250mm.')
  }

  const has = (type) => pieces.some(p => p.type === type)
  if (!has('lateral')) errors.push('Base con regrueso: falta el lateral visto.')
  if (!has('piso')) errors.push('Base con regrueso: falta la base inferior.')
  if (!has('divider')) errors.push('Base con regrueso: falta el lateral central divisorio.')
  if (!has('fondo')) errors.push('Base con regrueso: falta el fondo.')
  if (!has('regrueso')) errors.push('Base con regrueso: falta el regrueso lateral/base (2 capas de 15mm).')
  if (pieces.filter(p => p.type === 'bancada').length < 2) {
    errors.push('Base con regrueso: el tampo de 30mm debe tener 2 capas de 15mm.')
  }

  // Ninguna pieza de la plantilla debería exceder la chapa; si el usuario agranda
  // el mueble, se avisa (no se rechaza: el taller decide).
  for (const p of pieces) {
    const maxDim = Math.max(p.width, p.height)
    const minDim = Math.min(p.width, p.height)
    if (maxDim > MATERIAL.PLATE_WIDTH || minDim > MATERIAL.PLATE_HEIGHT) {
      warnings.push('Pieza "' + p.name + '" (' + p.width + '×' + p.height + 'mm) excede la chapa ' +
        MATERIAL.PLATE_WIDTH + '×' + MATERIAL.PLATE_HEIGHT + 'mm. Se acepta bajo responsabilidad del taller.')
    }
  }

  if (Array.isArray(design.nesting)) {
    for (const n of design.nesting) {
      // El fondo de 6mm es una pieza chica en una placa propia: la eficiencia baja
      // es normal y no es un problema de fabricación. No se avisa por ese espesor.
      if (n.thickness !== 6 && n.overallEfficiency !== undefined && n.overallEfficiency < 0.5 && n.plateCount > 0) {
        warnings.push('Eficiencia baja (' + Math.round(n.overallEfficiency * 100) + '%) para placas de ' + n.thickness + 'mm.')
      }
    }
  }

  return {
    status: errors.length > 0 ? 'RECHAZADO' : 'VALIDADO',
    errors,
    warnings,
    summary: errors.length > 0
      ? (errors.length + ' error(es) crítico(s). Corrija antes de producir.')
      : warnings.length > 0
        ? ('Base con regrueso aprobada con ' + warnings.length + ' aviso(s). Revise antes de cortar.')
        : 'Base con regrueso válida. Lista para producción.',
  }
}

function validateDesign(design) {
  const errors   = []
  const warnings = []
  const { configuration: cfg, pieces } = design

  // ★ ADITIVO F2 2026-10-29 — cortocircuito por topología: el panel no pasa por
  //   las reglas de carcasa. Sin esto, un panel recibiría errores de "módulo
  //   cerrado" (puertas/vanos) que no le corresponden.
  if (cfg && cfg.moduleType === 'panel') return validatePanelDesign(design)
  // ★ ADITIVO 2026-10-29 — plantilla de taller con regrueso espejado.
  if (cfg && cfg.moduleType === 'base_regrueso') return validateBaseRegrueso(design)

  // 0. Hard sanity guards — geometry impossibilities
  if (cfg.thickness === undefined || cfg.thickness === null || isNaN(cfg.thickness)) {
    errors.push('Espesor no definido o inválido. Especifique un valor entre 15mm y 25mm.')
    return { status: 'RECHAZADO', errors, warnings, summary: errors.length + ' error(es) crítico(s). Corrija antes de producir.' }
  }
  if (cfg.thickness <= 0) {
    errors.push('Espesor (' + cfg.thickness + 'mm) inválido — debe ser mayor que 0mm. Geometría imposible.')
    return { status: 'RECHAZADO', errors, warnings, summary: errors.length + ' error(es) crítico(s). Corrija antes de producir.' }
  }
  // ★ 2026-10-18 — puertas elevables (pistón neumático): reglas en liftDoorRules.js
  if (cfg.doorType === 'lift') {
    const lift = checkLiftModule(cfg, pieces)
    errors.push(...lift.errors)
    warnings.push(...lift.warnings)
  }
  // ★ 2026-10-18 — PUERTAS ABATIBLES (hinged): coherencia de hojas y altura mínima.
  //   Criterio de taller: una puerta abatible de menos de 250mm es tira, no puerta.
  //   La altura mínima es regla de negocio del usuario, no de catálogo de herraje.
  //   Las anchuras grandes solo avisan: no bloquean (muchos diseños válidos tienen hoja única ancha).
  if (cfg.hasDoors && !cfg.ovenPanel && (cfg.doorType || 'hinged') === 'hinged' && (cfg.numDoors || 0) > 0) {
    const leaves = pieces.filter(p => p.type === 'standard_door')
    const expected = Math.min(HARDWARE.MAX_HINGED_DOORS, Math.max(1, cfg.numDoors || 1))
    // Sin altura libre el motor omite la hoja a propósito (p.ej. escritorio con gavetas): aviso, no bloqueo.
    if (leaves.length !== expected) {
      warnings.push('Puertas abatibles: ' + expected + ' solicitada(s) y ' + leaves.length + ' generada(s). Sin altura libre para hoja.')
    }
    for (const leaf of leaves) {
      if (leaf.height < 250) {
        // Pura puerta (sin gavetas): tira sin función → bloquea. Con gavetas: decisión de producto pendiente → aviso.
        const msg = 'Puerta abatible "' + leaf.name + '" de ' + leaf.height + 'mm de alto: mínimo de referencia 250mm (menos es tira).'
        if ((cfg.numDrawers || 0) === 0) errors.push(msg)
        else warnings.push(msg)
      }
      if (leaf.width > 900) {
        warnings.push('Hoja abatible "' + leaf.name + '" de ' + leaf.width + 'mm de ancho: revisar peso y bisagras (referencia 900mm por hoja).')
      }
    }
  }
  // ★ RULES 2026-07-22 — aserciones estructurales del diccionario paramétrico.
  //   El motor ya fuerza/lanza estas condiciones; el validador las RE-VERIFICA como
  //   segunda barrera independiente (payloads que no pasaron por generateFurniture:
  //   imports, ediciones manuales, versiones viejas persistidas en Supabase).
  if (!MATERIAL.THICKNESS_ALLOWED.includes(cfg.thickness)) {
    errors.push('Espesor ' + cfg.thickness + 'mm fuera del catálogo [' +
      MATERIAL.THICKNESS_ALLOWED.join(', ') + ']mm.')
  }
  if (cfg.moduleType === 'aereo') {
    // Invariante absoluto: aéreo sin zócalo — se verifica sobre las PIEZAS, no la config.
    const bbPieces = pieces.filter(p => p.type === 'baseboard').length
    if (bbPieces > 0) {
      errors.push('INVARIANTE VIOLADO: módulo aéreo con ' + bbPieces +
        ' pieza(s) de zócalo. Un mueble colgado NUNCA lleva rodapié.')
    }
    if ((cfg.backThickness || 6) < MATERIAL.BACK_AEREO_STRUCTURAL) {
      errors.push('Fondo de aéreo (' + (cfg.backThickness || 6) + 'mm) por debajo del mínimo ESTRUCTURAL de ' +
        MATERIAL.BACK_AEREO_STRUCTURAL + 'mm. El fondo atornillado transmite la carga al riel — ' +
        'riesgo de arrancamiento.')
    }
    // ★ AUDIT-FIX 2026-12-21 — constantes AEREO que antes eran decorativas, ahora se hacen cumplir.
    //   Altura de instalación (piso → borde inferior). null = no especificado (el motor
    //   resuelve 1450); solo se valida un valor numérico explícito.
    if (cfg.mountHeight !== null && cfg.mountHeight !== undefined && Number.isFinite(Number(cfg.mountHeight))) {
      const mh = Number(cfg.mountHeight)
      if (mh < AEREO.MIN_MOUNT_HEIGHT || mh > AEREO.MAX_MOUNT_HEIGHT) {
        errors.push('Altura de instalación del aéreo (' + mh + 'mm) fuera de rango [' +
          AEREO.MIN_MOUNT_HEIGHT + '–' + AEREO.MAX_MOUNT_HEIGHT + ']mm.')
      }
    }
    // Profundidad: ninguna tipología de aéreo (cocina ≤400, living ≤450, baño ≤180) admite más
    //   de AEREO.LIVING_DEPTH_MAX. REVISAR: el diseño no declara ambiente (cocina/baño/living),
    //   así que el rango de cocina [250, 400] y el despeje ≥450 sobre mesada NO son verificables.
    if (cfg.depth > AEREO.LIVING_DEPTH_MAX) {
      errors.push('Profundidad de aéreo (' + cfg.depth + 'mm) supera el máximo de ' +
        AEREO.LIVING_DEPTH_MAX + 'mm para mueble colgado (riesgo de arrancamiento y choque de cabeza).')
    }
    // Fondo obligatorio (AEREO.BACK_PANEL_REQUIRED): transmite la carga a la pared.
    if (AEREO.BACK_PANEL_REQUIRED && !pieces.some(p => p.type === 'fondo')) {
      errors.push('Aéreo sin fondo: el fondo estructural es obligatorio (transmite la carga al riel).')
    }
    // Anclaje a pared: mínimo AEREO.WALL_PLUG_MIN tarugos. REVISAR: la separación ≤600mm no es
    //   verificable — el BOM da cantidad, no posiciones de los tarugos.
    if (Array.isArray(design.hardware)) {
      const plugs = design.hardware.filter(h => /Taco/i.test(h.type || '')).reduce((a, h) => a + (h.quantity || 0), 0)
      if (plugs < AEREO.WALL_PLUG_MIN) {
        errors.push('Aéreo con ' + plugs + ' tarugo(s) de anclaje: mínimo ' + AEREO.WALL_PLUG_MIN + '.')
      }
    }
  } else if (cfg.backThickness && cfg.backThickness < 15 && (cfg.backThickness < MATERIAL.BACK_GROOVED_MIN || cfg.backThickness > MATERIAL.BACK_GROOVED_MAX)) {
    warnings.push('Fondo de ' + cfg.backThickness + 'mm fuera del rango ranurado típico (' +
      MATERIAL.BACK_GROOVED_MIN + '-' + MATERIAL.BACK_GROOVED_MAX + 'mm).')
  }

  // 1. External dimensions
  if (cfg.width > MATERIAL.PLATE_WIDTH) {
    warnings.push(`Ancho total (${cfg.width}mm) excede la placa (${MATERIAL.PLATE_WIDTH}mm). Dividí en módulos.`)
  }
  if (cfg.height > STRUCTURAL_LIMITS.MAX_MODULE_HEIGHT) {
    warnings.push(`Altura (${cfg.height}mm) por encima de ${STRUCTURAL_LIMITS.MAX_MODULE_HEIGHT}mm recomendado para montaje en obra.`)
  }
  // La regla de profundidad mínima es de mueble BASE. Un aéreo de cocina son
  // 320mm y uno de baño 150mm: avisar ahí era un FALSO POSITIVO que ensuciaba
  // todos los planos de aéreos y restaba credibilidad a los avisos reales.
  if (cfg.moduleType === 'aereo') {
    if (cfg.depth < 100) {
      warnings.push(`Profundidad (${cfg.depth}mm) muy escasa para un aéreo. Mínimo: 100mm.`)
    }
  } else if (cfg.depth < 300) {
    warnings.push(`Profundidad (${cfg.depth}mm) muy escasa. Mínimo recomendado: 400mm.`)
  }

  // 2. Individual piece size
  for (const piece of pieces) {
    const maxDim = Math.max(piece.width, piece.height)
    const minDim = Math.min(piece.width, piece.height)

    // Fundo/Fondo pode ser unido em 2 partes - apenas aviso
    // BUG FIX: engine uses Spanish "Fondo", validator was only checking Portuguese "fundo"
    const pieceLower = piece.name ? piece.name.toLowerCase() : ''
    if (pieceLower.includes('fundo') || pieceLower.includes('fondo')) {
      if (maxDim > MATERIAL.PLATE_WIDTH || minDim > MATERIAL.PLATE_HEIGHT) {
        warnings.push(
          'Panel de fondo (' + piece.width + 'x' + piece.height + 'mm) no cabe en una sola placa. ' +
          'Cortar en 2 partes y unir con regla de MDF.'
        )
      }
      continue
    }

    if (maxDim > MATERIAL.PLATE_WIDTH) {
      errors.push('Pieza "' + piece.name + '" (' + maxDim + 'mm) excede el largo máximo de la placa (' + MATERIAL.PLATE_WIDTH + 'mm).')
    }
    if (minDim > MATERIAL.PLATE_HEIGHT) {
      errors.push('Pieza "' + piece.name + '" (' + minDim + 'mm) excede el ancho máximo de la placa (' + MATERIAL.PLATE_HEIGHT + 'mm).')
    }
    if (piece.width <= 0 || piece.height <= 0) {
      errors.push('Pieza "' + piece.name + '" tiene dimensión inválida (<= 0mm).')
    }
  }

  // 3. Internal width — minimum structural viability
  const internalWidth = cfg.width - 2 * cfg.thickness
  if (internalWidth <= 0) {
    errors.push('Ancho interno (' + internalWidth + 'mm) negativo o cero. Espesor mayor que la mitad del ancho — geometría imposible.')
  } else if (internalWidth < STRUCTURAL_LIMITS.MIN_INTERNAL_WIDTH) {
    errors.push('Ancho interno (' + internalWidth + 'mm) insuficiente. Mínimo estructural: ' + STRUCTURAL_LIMITS.MIN_INTERNAL_WIDTH + 'mm (ancho actual ' + cfg.width + 'mm con espesor ' + cfg.thickness + 'mm).')
  } else {
    // ADITIVO 2026-07-19: el vao efectivo descuenta los divisores (cada montante
    // central divide la luz). Antes un modulo de 1600mm con 2 divisores (vaos
    // reales de ~509mm) recibia un falso "supera 900mm". Con numDividers=0 el
    // comportamiento y los mensajes son identicos a los historicos.
    const nDivs = cfg.numDividers || 0
    // ADITIVO 2026-07-19: en 'desk' el vano central es espacio de piernas por diseño
    // (sin estantes cargados); el tampo de 25mm apoya en 3 puntos (2 laterales + pedestal).
    const isDeskKneeSpace = cfg.moduleType === 'desk'
    // ADITIVO 2026-07-19: 2 columnas de gavetas llevan montante central (DIV-GAV,
    // generado por el engine) → el vao efectivo del tampo/base se reduce a la mitad.
    // ADITIVO 2026-07-19: drawerColumns (N columnas) genera cols−1 montantes DIV-GAV
    const dCols = (cfg.drawerColumns >= 2 && cfg.drawerColumns <= 4 && (cfg.numDrawers || 0) > 1)
      ? Math.floor(cfg.drawerColumns)
      : ((cfg.drawerLayout === 'horizontal' && (cfg.numDrawers || 0) > 1) ? 2 : 1)
    let effectiveSpan = isDeskKneeSpace ? 0 : (nDivs > 0
      ? Math.round((internalWidth - nDivs * cfg.thickness) / (nDivs + 1))
      : internalWidth)
    if (dCols > 1) effectiveSpan = Math.min(effectiveSpan, Math.round((internalWidth - (dCols - 1) * cfg.thickness) / dCols))
    if (effectiveSpan > STRUCTURAL_LIMITS.MAX_SHELF_SPAN) {
      // REVISAR: rules §3 / CLAUDE.md piden RECHAZO con estantes (>900 sin apoyo). Escalarlo
      //   rompe 8 tests de producto (ropero 1800, pia 1200 del PDF de taller 12/10, fallback IA).
      //   Pendiente de decisión de producto — ver AUDIT_FIX_REPORT.md (T7).
      warnings.push(
        'Vano interno (' + effectiveSpan + 'mm' + (nDivs > 0 ? ' por compartimento' : '') + ') supera ' +
        STRUCTURAL_LIMITS.MAX_SHELF_SPAN + 'mm. Agregue un montante central divisorio.'
      )
    } else if (effectiveSpan > 800) {
      warnings.push('Vano interno (' + effectiveSpan + 'mm' + (nDivs > 0 ? ' por compartimento' : '') + ') próximo al límite. Monitore deformación en estantes con carga.')
    }
  }

  // 4. Drawers
  // ADITIVO 2026-07-19: en 'desk' las gavetas viven en el pedestal (pedestalWidth),
  // no en el ancho interno total; el engine ya hace auto-fit de la pila.
  const drawerZoneWidth = cfg.moduleType === 'desk'
    ? (cfg.pedestalWidth || 400) - 2 * cfg.thickness
    : internalWidth
  if (cfg.numDrawers > 0) {
    const boxWidth = drawerZoneWidth - HARDWARE.DRAWER_SLIDE_TOTAL  // 13mm per side × 2
    if (boxWidth < 100) {
      errors.push('Cajón muy estrecho (' + boxWidth + 'mm) tras descuento de las correderas. Mínimo: 100mm.')
    }
    if (cfg.drawerHeight < 80) {
      errors.push('Altura del cajón (' + cfg.drawerHeight + 'mm) muy pequeña. Mínimo: 80mm.')
    }
    // ★ FIX 2026-07-20 (auditoría estructural): faltaba por completo la regla de
    //   PROFUNDIDAD. El motor emitia cajas de 250mm en muebles de 150mm de fondo
    //   y esto se daba por VALIDADO. Por debajo de 250mm de fondo util no existe
    //   corredica telescopica comercial → gaveta no fabricable.
    const usableDepth = cfg.depth - (cfg.backThickness || 6) - HARDWARE.DRAWER_BOX_REAR_GAP
    if (usableDepth < HARDWARE.SLIDE_LENGTH_MIN) {
      errors.push(
        'Profundidad útil (' + usableDepth + 'mm) insuficiente para corredera telescópica comercial ' +
        '(mínima: ' + HARDWARE.SLIDE_LENGTH_MIN + 'mm). Aumente la profundidad a >=' +
        (HARDWARE.SLIDE_LENGTH_MIN + (cfg.backThickness || 6) + HARDWARE.DRAWER_BOX_REAR_GAP) +
        'mm o remueva los cajones.'
      )
    }
    // ADITIVO 2026-07-19: drawerColumns también aplica al cálculo de pila
    const vCols = (cfg.drawerColumns >= 2 && cfg.drawerColumns <= 4) ? Math.floor(cfg.drawerColumns) : null
    const isHorizontal = (cfg.drawerLayout === 'horizontal' && cfg.numDrawers > 1) || (vCols !== null && cfg.numDrawers > 1)
    // ★ 2026-10-18: mismo número de columnas que el motor (cfg._autoCols lo fija el auto-fit).
    //   Antes fijo en 2 → una pila de 4 gavetas horizontales se leía como 2 filas y RECHAZABA un diseño válido.
    const autoCols = cfg._autoCols || Math.min(cfg.numDrawers, 4, Math.max(2, Math.floor((((cfg.width || 0) - 2 * (cfg.thickness || 18)) + (cfg.thickness || 18)) / (200 + (cfg.thickness || 18)))))
    const cols = (vCols !== null && cfg.numDrawers > 1) ? vCols : (isHorizontal ? autoCols : 1)
    // ★ 2026-10-15: ancho de UNA caja por vano/columna. Con divisores el motor reparte las
    //   gavetas en (numDividers+1) columnas (ver closetEngine), así que se valida el vano real.
    const boxCols = (vCols === null && !isHorizontal && cfg.moduleType !== 'desk' && (cfg.numDividers || 0) > 0 && cfg.numDrawers > 1 && cfg.numDividers + 1 <= 4)
      ? cfg.numDividers + 1 : cols
    const spanBoxW = Math.round((drawerZoneWidth - (boxCols - 1) * cfg.thickness) / boxCols - HARDWARE.DRAWER_SLIDE_TOTAL)
    if (spanBoxW > STRUCTURAL_LIMITS.DRAWER_BOX_WIDTH_MAX) {
      errors.push('Caja de gaveta de ' + spanBoxW + 'mm supera el máximo de ' + STRUCTURAL_LIMITS.DRAWER_BOX_WIDTH_MAX +
        'mm de una corredera telescópica comercial. Agregue divisores/columnas de gavetas.')
    } else if (spanBoxW > STRUCTURAL_LIMITS.DRAWER_BOX_WIDTH_WARN) {
      warnings.push('Caja de gaveta de ' + spanBoxW + 'mm supera ' + STRUCTURAL_LIMITS.DRAWER_BOX_WIDTH_WARN +
        'mm: riesgo de alabeo del frente. Considere dividir en columnas.')
    }
    const drawersPerCol = Math.ceil(cfg.numDrawers / cols)
    // BUG FIX: Each drawer needs its nominal height PLUS top clearance for the slide
    // mechanism (DRAWER_TOP_CLEARANCE = 16mm). Without this, 20×100mm drawers in
    // a 2264mm cabinet appeared valid (2000 < 2037 threshold) but physically don't fit
    // when slide clearance is added (20 × 116mm = 2320mm > 2264mm → STRUCTURAL_FAIL).
    // ★ FIX 2026-07-23 (falso RECHAZADO del escritorio → bloqueaba la Galería):
    //   en 'desk' las gavetas viven en el pedestal y el MOTOR hace auto-fit
    //   determinista (dh calculado para llenar exactamente bajo el travesaño), y
    //   el escritorio NO tiene zócalo. La regla de pila vertical del armario no
    //   aplica y daba un falso RECHAZADO (descontaba un baseboard inexistente).
    //   Se exime al desk; los demás tipos conservan la validación intacta.
    if (cfg.moduleType !== 'desk') {
      const slotHeight = cfg.drawerHeight + STRUCTURAL_LIMITS.DRAWER_TOP_CLEARANCE
      const drawerStack = drawersPerCol * slotHeight
      const availableHeight = cfg.height - (cfg.baseboard ? (cfg.baseboardHeight || BASEBOARD.DEFAULT_HEIGHT) : 0) - (2 * cfg.thickness)
      if (drawerStack > availableHeight) {
        errors.push(
          'Cajones acumulados (' + drawersPerCol + ' × ' + slotHeight + 'mm c/holgura = ' + drawerStack + 'mm) ' +
          'excede la altura interna útil (' + availableHeight + 'mm).'
        )
      } else if (drawerStack > availableHeight * 0.85 && (cfg.numShelves > 0 || cfg.numDividers > 0)) {
        // El usuario pidió estantes/divisores ADEMÁS de gavetas, pero la pila los
        // deja sin espacio → error de diseño real.
        errors.push(
          'Cajones acumulados (' + drawerStack + 'mm) ocupa ' +
          Math.round(drawerStack/availableHeight*100) + '% de la altura interna — sin espacio para estantes o separador.'
        )
      } else if (drawerStack > availableHeight * 0.85) {
        // [2026-07] Cômoda pura (numShelves === 0, sem divisores): llenar 85-100%
        // con gavetas ES el diseño buscado. Que quepa físicamente ya lo garantiza
        // el `if` inicial (drawerStack > availableHeight) → aviso, no rechazo.
        warnings.push(
          'Cajones acumulados ocupa ' + Math.round(drawerStack/availableHeight*100) +
          '% de la altura interna (cómoda de cajones — sin estantes).'
        )
      } else if (drawerStack > availableHeight * 0.7) {
        warnings.push('Cajones acumulados (' + drawerStack + 'mm) ocupa más del 70% de la altura interna.')
      }
    }
  }

  // 4c. Drawer Top Covering Rule — ★ Ronda 2B corrección (determinismo): el validador es de SÓLO LECTURA.
  //   Antes hacía `cfg.topShelf = true` sobre design.configuration (el objeto que se guarda y se reenvía al
  //   motor al editar): la lista pasaba de 25 a 26 piezas «sola». La estructura ya la resuelve el motor al
  //   generar (travesaños/tapa); el validador no escribe estado derivado ni emite el aviso «forzada», que
  //   describía un cambio que nunca se aplicó a las piezas.

  // 4b. Dividers — compartment width minimum
  if (cfg.numDividers > 0 && internalWidth > 0) {
    const compartmentWidth = internalWidth / (cfg.numDividers + 1)
    if (compartmentWidth < 150) {
      errors.push(
        'Compartimento (' + Math.round(compartmentWidth) + 'mm) muy estrecho con ' + cfg.numDividers +
        ' divisores en ' + internalWidth + 'mm interno. Mínimo: 150mm por compartimento.'
      )
    } else if (compartmentWidth < 250) {
      warnings.push(
        'Compartimento (' + Math.round(compartmentWidth) + 'mm) estrecho. Considere reducir el número de divisores.'
      )
    }
  }

  // 5. Baseboard
  if (cfg.baseboard) {
    const bh = cfg.baseboardHeight || BASEBOARD.DEFAULT_HEIGHT
    if (bh < STRUCTURAL_LIMITS.BASEBOARD_MIN_HEIGHT) {
      errors.push('Zócalo (' + bh + 'mm) debajo del mínimo de ' + STRUCTURAL_LIMITS.BASEBOARD_MIN_HEIGHT + 'mm.')
    }
    if (bh > STRUCTURAL_LIMITS.BASEBOARD_MAX_HEIGHT) {
      warnings.push('Zócalo (' + bh + 'mm) por encima de ' + STRUCTURAL_LIMITS.BASEBOARD_MAX_HEIGHT + 'mm.')
    }
  }

  // 5b. ADITIVO 2026-07-19 — Deteccion de colisiones geometricas entre piezas
  // estructurales (divisores vs estantes/separadores). El caso que motiva esto:
  // el engine generaba estantes de ancho completo atravesando divisores y este
  // validador lo aprobaba. Interseccion AABB en los ejes X (ancho) e Y (altura).
  if (pieces && pieces.length > 1) {
    const dividers = pieces.filter(p => p.type === 'divider')
    const horizontals = pieces.filter(p => p.type === 'repisa' || p.type === 'shelf')
    for (const d of dividers) {
      for (const s of horizontals) {
        const sHalfW = Math.max(s.width, s.height) / 2
        const dHalfH = d.height / 2
        const overlapX = Math.abs((d.x || 0) - (s.x || 0)) < (sHalfW - 1)   // -1mm tolerancia
        const overlapY = Math.abs((d.y || 0) - (s.y || 0)) < (dHalfH - 1)
        if (overlapX && overlapY) {
          errors.push(
            'COLISIÓN: "' + s.name + '" atraviesa "' + d.name + '" (x=' + d.x + ', y=' + s.y + '). ' +
            'Pieza horizontal debe ser generada por compartimento. Diseño no armable.'
          )
        }
      }
    }
  }

  // 6. Material efficiency
  if (design.nesting && design.nesting.length > 0) {
    for (const n of design.nesting) {
      if (n.overallEfficiency < 0.5) {
        warnings.push('Eficiencia baja (' + Math.round(n.overallEfficiency * 100) + '%) para placas de ' + n.thickness + 'mm.')
      }
    }
  }

  const status = errors.length > 0 ? 'RECHAZADO' : 'VALIDADO'

  return {
    status,
    errors,
    warnings,
    summary: errors.length > 0
      ? (errors.length + ' error(es) crítico(s). Corrija antes de producir.')
      : warnings.length > 0
        ? ('Diseño aprobado con ' + warnings.length + ' aviso(s). Revise antes de cortar.')
        : 'Diseño estructuralmente válido. Listo para producción.',
  }
}

module.exports = { validateDesign }
