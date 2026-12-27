/**
 * Orbin AI — Generador de PANEL PLANO SUELTO (ADITIVO F2, 2026-10-29)
 * ─────────────────────────────────────────────────────────────────────────────
 * Topología `moduleType: 'panel'`: una única pieza rectangular de MDF, sin
 * carcasa, sin puertas, sin gavetas y sin validaciones de módulo cerrado.
 *
 * CONTRATO CON EL MOTOR
 *   Devuelve exactamente la misma forma que `generateFurniture()`:
 *   `{ pieces, config, internalDimensions }`. Por eso `generateProject()` puede
 *   reutilizar sin cambios el corte de cinta, `generateCutList`, `estimateNesting`
 *   y `generateHardwareBOM` (que para un panel devuelve []).
 *
 * REGLAS DURAS
 *   · Espesor: SOLO 15 / 18 / 25 mm (MATERIAL.THICKNESS_ALLOWED). Un valor fuera
 *     de catálogo se ajusta al más cercano y se declara en `specAdjustments` —
 *     nunca en silencio.
 *   · Dimensiones: cualquier valor > 0. Si no cabe en la chapa no se rechaza:
 *     `estimateNesting` emite PIECE_EXCEEDS_PLATE y el taller decide.
 *   · Canto: 0 (interno), 1 (un borde visto) o 4 (todos). Default 0.
 */

const { MATERIAL } = require('./constants')

const PANEL_THICKNESSES = Array.isArray(MATERIAL.THICKNESS_ALLOWED)
  ? MATERIAL.THICKNESS_ALLOWED.slice()
  : [15, 18, 25]

const PANEL_EDGE_SIDES = [0, 1, 4]

const PANEL_DEFAULTS = { width: 600, height: 400, thickness: 18, panelEdgeSides: 0 }

/** mm → entero. Acepta string con unidad explícita; sin unidad NO infiere metros. */
function toMm(v, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v)
  if (typeof v === 'string') {
    const m = v.trim().toLowerCase().match(/^(-?\d+(?:[.,]\d+)?)\s*(mm|cm|m)?$/)
    if (m) {
      const n = parseFloat(m[1].replace(',', '.'))
      if (Number.isFinite(n)) {
        if (m[2] === 'm') return Math.round(n * 1000)
        if (m[2] === 'cm') return Math.round(n * 10)
        return Math.round(n)
      }
    }
  }
  return fallback
}

/** Espesor de catálogo más cercano (empate → el menor). */
function nearestThickness(value) {
  const n = toMm(value, PANEL_DEFAULTS.thickness)
  let best = PANEL_THICKNESSES[0]
  for (const t of PANEL_THICKNESSES) {
    if (Math.abs(t - n) < Math.abs(best - n)) best = t
  }
  return best
}

/**
 * Genera el despiece de un panel plano suelto.
 * @param {object} [params] configuración (width, height, thickness, panelEdgeSides, material…)
 * @returns {{ pieces:Array, config:object, internalDimensions:object }}
 */
function generateLoosePanel(params = {}) {
  const specAdjustments = Array.isArray(params.specAdjustments) ? [...params.specAdjustments] : []

  const width = Math.max(1, toMm(params.width, PANEL_DEFAULTS.width))
  const height = Math.max(1, toMm(params.height, PANEL_DEFAULTS.height))

  const requestedThickness = toMm(params.thickness, PANEL_DEFAULTS.thickness)
  const thickness = nearestThickness(requestedThickness)
  if (thickness !== requestedThickness) {
    specAdjustments.push({
      code: 'NLP_VALUE_CLAMPED',
      severity: 'warning',
      field: 'thickness',
      message: `"thickness" solicitado en ${requestedThickness}mm no está en el catálogo del panel ` +
               `(${PANEL_THICKNESSES.join(', ')}mm). Se ajustó a ${thickness}mm.`,
    })
  }

  const rawEdgeSides = params.panelEdgeSides
  let edgeSides = PANEL_DEFAULTS.panelEdgeSides
  if (rawEdgeSides !== undefined && rawEdgeSides !== null && rawEdgeSides !== '') {
    const n = typeof rawEdgeSides === 'number' ? rawEdgeSides : parseInt(rawEdgeSides, 10)
    if (PANEL_EDGE_SIDES.includes(n)) edgeSides = n
    else {
      specAdjustments.push({
        code: 'NLP_ENUM_INVALID',
        severity: 'warning',
        field: 'panelEdgeSides',
        message: `"panelEdgeSides" = "${rawEdgeSides}" no es válido. Admitidos: ${PANEL_EDGE_SIDES.join(', ')}. Se usó ${PANEL_DEFAULTS.panelEdgeSides} (sin canto).`,
      })
    }
  }

  // 0 lados → sin canto · 1 lado → un borde visto · 4 lados → todo el perímetro.
  const edgeBanding = edgeSides === 4 ? { all: true } : (edgeSides === 1 ? { front: true } : {})
  const grainDirection = width >= height ? 'horizontal' : 'vertical'

  // Config NEUTRALIZADA: el panel no hereda puertas/gavetas/zócalo de DEFAULTS.
  const config = {
    ...params,
    moduleType: 'panel',
    width,
    height,
    depth: thickness,
    thickness,
    backThickness: 0,
    numShelves: 0,
    numDrawers: 0,
    numDividers: 0,
    hasDoors: false,
    numDoors: 0,
    doorType: 'none',
    baseboard: false,
    baseboardHeight: 0,
    baseType: 'none',
    legHeight: 0,
    hasCountertop: false,
    hasPedestal: false,
    panelEdgeSides: edgeSides,
    specAdjustments,
  }

  const pieces = [{
    id: 'PANEL-001',
    name: 'Panel MDF',
    type: 'panel',
    width,
    height,
    thickness,
    quantity: 1,
    x: Math.round(width / 2),
    y: Math.round(height / 2),
    z: Math.round(thickness / 2),
    orientation: 'z',  // ★ Etapa 0.B — Piece Frame v1 (espesor en Z)
    grainDirection,
    edgeBanding,
    notes: `Pieza suelta ${width}×${height}×${thickness}mm · canto ${edgeSides} lado(s)`,
    frontType: null,
  }]

  return {
    pieces,
    config,
    internalDimensions: { width, height, depth: thickness },
  }
}

module.exports = {
  generateLoosePanel,
  nearestThickness,
  PANEL_THICKNESSES,
  PANEL_EDGE_SIDES,
  PANEL_DEFAULTS,
}
