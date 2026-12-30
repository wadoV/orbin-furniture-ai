/**
 * Fase 5 · T2 — ESTAMPA DE VERSIÓN DE PRUEBA en todo documento que Orbin genera.
 * ─────────────────────────────────────────────────────────────────────────────
 * Los documentos de Orbin van a una sierra: mientras el producto se prueba (beta 0.9.0), cada documento
 * declara que es una versión de prueba. Texto único en el catálogo i18n (`beta_stamp`, PT/ES/EN) — el idioma es
 * el DEL DOCUMENTO (el mismo que ya usan sus encabezados), nunca uno fijo.
 *
 * PURO (sin DOM ni React): lo consumen CSV, etiquetas, BOM, folha, planos, DXF/DAE/OBJ/glTF y G-code.
 * Este módulo no toca medidas, totales ni el despiece: sólo AGREGA una línea de texto en cada formato.
 */
import { dt, normDocLang } from './shopDocs.js'

/** Texto de la estampa en el idioma del documento (PT por defecto, igual que el resto de los documentos). */
export const betaStamp = (lang) => dt(lang, 'beta_stamp')

/** Versión sólo ASCII (formatos de texto heredados: DXF R12, G-code): sin acentos y con «-» en vez de la raya. */
export const betaStampAscii = (lang) =>
  betaStamp(lang).replace(/[—–]/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?')

/** Idioma que se usa para estampar un documento generado por un adaptador de exportación. */
export const stampLangOf = (options = {}) => normDocLang(options.docLang || options.lang)

/** Color de la estampa en los documentos en papel (rojo oscuro: legible en B/N y en color). */
export const STAMP_RGB = [160, 24, 24]
export const STAMP_HEX = '#a01818'
/** Variante clara para fondos oscuros (ficha técnica y capturas del visor, que se dibujan sobre #0D0D0D). */
export const STAMP_HEX_DARK = '#ff6b5e'
