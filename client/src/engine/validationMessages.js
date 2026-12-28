/**
 * UX-1 P2 fixes · Fix 2 — avisos del validador del servidor (español + valores embebidos).
 * El servidor NO traduce (contrato i18n): el cliente reconoce la plantilla y la muestra en el idioma activo.
 * Lo que no calza (mensaje nuevo o raro) pasa SIN CAMBIOS — el español es el fallback seguro.
 * Cobertura declarada: ver VALIDATION_TEMPLATES. Un mensaje del validador sin plantilla se muestra en español.
 */
import { localizePieceName } from './pieceNames.js'

const NAMED = new Set(['val_leaf_wide','val_piece_over_plate','val_piece_too_long','val_piece_too_wide'])
export const VALIDATION_TEMPLATES = [
  ['val_sum_errors', /^(\d+) error\(es\) crítico\(s\)\. Corrija antes de producir\.$/],
  ['val_sum_approved', /^Diseño aprobado con (\d+) aviso\(s\)\. Revise antes de cortar\.$/],
  ['val_sum_panel_ok', /^Panel plano válido\. Listo para producción\.$/],
  ['val_sum_ok', /^Diseño estructuralmente válido\. Listo para producción\.$/],
  ['val_eff_low', /^Eficiencia baja \((\d+)%\) para placas de (\d+)mm\.$/],
  ['val_width_over_plate', /^Ancho total \((\d+)mm\) excede la placa \((\d+)mm\)\. Dividí en módulos\.$/],
  ['val_height_over', /^Altura \((\d+)mm\) por encima de (\d+)mm recomendado para montaje en obra\.$/],
  ['val_depth_low_wall', /^Profundidad \((\d+)mm\) muy escasa para un aéreo\. Mínimo: 100mm\.$/],
  ['val_depth_low', /^Profundidad \((\d+)mm\) muy escasa\. Mínimo recomendado: 400mm\.$/],
  ['val_span_near', /^Vano interno \((\d+)mm\) próximo al límite\. Monitore deformación en estantes con carga\.$/],
  ['val_span_near_c', /^Vano interno \((\d+)mm por compartimento\) próximo al límite\. Monitore deformación en estantes con carga\.$/],
  ['val_span_over', /^Vano interno \((\d+)mm\) supera (\d+)mm\. Agregue un montante central divisorio\.$/],
  ['val_span_over_c', /^Vano interno \((\d+)mm por compartimento\) supera (\d+)mm\. Agregue un montante central divisorio\.$/],
  ['val_drawers_stack_70', /^Cajones acumulados \((\d+)mm\) ocupa más del 70% de la altura interna\.$/],
  ['val_drawers_stack_pct', /^Cajones acumulados ocupa (\d+)% de la altura interna \(cómoda de cajones — sin estantes\)\.$/],
  ['val_compartment_narrow_w', /^Compartimento \((\d+)mm\) estrecho\. Considere reducir el número de divisores\.$/],
  ['val_drawer_box_warp', /^Caja de gaveta de (\d+)mm supera (\d+)mm: riesgo de alabeo del frente\. Considere dividir en columnas\.$/],
  ['val_plinth_high', /^Zócalo \((\d+)mm\) por encima de (\d+)mm\.$/],
  ['val_plinth_low', /^Zócalo \((\d+)mm\) debajo del mínimo de (\d+)mm\.$/],
  ['val_doors_count', /^Puertas abatibles: (\d+) solicitada\(s\) y (\d+) generada\(s\)\. Sin altura libre para hoja\.$/],
  ['val_leaf_wide', /^Hoja abatible "(.+)" de (\d+)mm de ancho: revisar peso y bisagras \(referencia 900mm por hoja\)\.$/],
  ['val_top_shelf_forced', /^Repisa superior de cierre forzada \(DRAWER TOP COVERING RULE\) para proteger estructura\.$/],
  ['val_piece_over_plate', /^Pieza "(.+)" \((\d+)×(\d+)mm\) excede la chapa (\d+)×(\d+)mm\. Se acepta bajo responsabilidad del taller\.$/],
  ['val_back_one_plate', /^Panel de fondo \((\d+)x(\d+)mm\) no cabe en una sola placa\. Cortar en 2 partes y unir con regla de MDF\.$/],
  ['val_back_groove_range', /^Fondo de (\d+)mm fuera del rango ranurado típico \((\d+)-(\d+)mm\)\.$/],
  ['val_piece_too_long', /^Pieza "(.+)" \((\d+)mm\) excede el largo máximo de la placa \((\d+)mm\)\.$/],
  ['val_piece_too_wide', /^Pieza "(.+)" \((\d+)mm\) excede el ancho máximo de la placa \((\d+)mm\)\.$/],
  ['val_drawer_narrow', /^Cajón muy estrecho \((\d+)mm\) tras descuento de las correderas\. Mínimo: 100mm\.$/],
  ['val_drawer_short', /^Altura del cajón \((\d+)mm\) muy pequeña\. Mínimo: 80mm\.$/],
]

const SLOTS = ['{a}', '{b}', '{c}', '{d}', '{e}']

/** @param {string} msg  @param {(k:string)=>string} t  @param {string} lang */
export function localizeValidationMessage(msg, t, lang) {
  if (typeof msg !== 'string') return msg
  for (const [key, re] of VALIDATION_TEMPLATES) {
    const m = re.exec(msg)
    if (!m) continue
    let out = t(key)
    if (!out || out === key) return msg
    m.slice(1).forEach((v, i) => {
      const val = (i === 0 && NAMED.has(key)) ? localizePieceName(v, lang) : v
      out = out.split(SLOTS[i]).join(val)
    })
    return out
  }
  return msg
}
