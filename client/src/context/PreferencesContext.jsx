import { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { translations } from '../i18n';
import { pluralText } from '../lib/plural.js';
import { resolveInitialLang, formatNumber, formatMoney, formatDate, formatDateTime } from '../lib/formatLocale.js';

// ★ UX-1 P2 · Bloque C — unidades de VISUALIZACIÓN. La SSOT y el motor siguen en mm: solo se convierte al mostrar
//   y al ingresar. Pulgadas decimales (1 in = 25,4 mm exacto, 2 decimales). Fraccionarias (1/16″): fase posterior.
export const MM_PER_INCH = 25.4;
export const UNITS = ['mm', 'cm', 'in'];
/** mm que vale 1 unidad de visualización (para pasar lo tipeado a mm). */
export const mmPerUnit = (unit) => (unit === 'cm' ? 10 : unit === 'in' ? MM_PER_INCH : 1);
/** Paso sugerido de un campo numérico en la unidad de visualización. */
export const stepForUnit = (unit) => (unit === 'cm' ? 0.1 : unit === 'in' ? 0.01 : 1);
/** mm → valor de visualización (mm: idéntico; cm: /10; in: /25,4 redondeado a 2 decimales). */
export function mmToDisplay(value, unit) {
  if (typeof value !== 'number') return value;
  if (unit === 'cm') return value / 10;
  if (unit === 'in') return Math.round((value / MM_PER_INCH) * 100) / 100;
  return value;
}
/** valor ingresado en la unidad de visualización → mm (entero, como ya hacía cm). */
export const displayToMm = (value, unit) => Math.round(Number(value) * mmPerUnit(unit));

const PreferencesContext = createContext({
  lang: 'PT',
  setLang: () => {},
  unit: 'mm',
  setUnit: () => {},
  t: (k) => k,
  convert: (v) => v,
  format: (v) => v,
  fmtDate: (d) => String(d),
  fmtDateTime: (d) => String(d),
  fmtMoney: (v) => String(v),
  fmtNumber: (v) => String(v)
});

export function PreferencesProvider({ children }) {
  const [lang, setLang] = useState(() => resolveInitialLang(localStorage, typeof navigator !== 'undefined' ? navigator : undefined));
  const [unit, setUnit] = useState(() => { const u = localStorage.getItem('orbin_unit'); return UNITS.includes(u) ? u : 'mm'; });

  const [clipboardModule, setClipboardModule] = useState(() => {
    try { return JSON.parse(localStorage.getItem('orbin_clipboard')); } catch { return null; }
  });

  useEffect(() => { localStorage.setItem('orbin_lang', lang); }, [lang]);
  useEffect(() => { localStorage.setItem('orbin_unit', unit); }, [unit]);
  useEffect(() => {
    if (clipboardModule) localStorage.setItem('orbin_clipboard', JSON.stringify(clipboardModule));
    else localStorage.removeItem('orbin_clipboard');
  }, [clipboardModule]);

  const t = useMemo(() => {
    return (key, fallback) => {
      try {
        const hit = translations[lang]?.[key];
        if (hit) return hit;
        if (fallback) return fallback;
        if (import.meta.env.DEV) console.warn('[i18n] missing key:', key, lang);
        return key;
      } catch (e) {
        console.warn('Translation error:', e);
        return key;
      }
    };
  }, [lang]);

  // Plural por clave: tn('gal_card_doors', n) → usa gal_card_doors_one cuando n === 1 (lib/plural.js).
  const tn = useMemo(() => (key, n, vars) => pluralText(translations[lang] || {}, key, n, vars), [lang]);

  // Convert internal mm value to display value (mm, cm or in)
  const convert = useMemo(() => {
    return (value) => mmToDisplay(value, unit);
  }, [unit]);

  // Format with unit suffix
  const format = useMemo(() => {
    return (value) => {
      const converted = convert(value);
      if (typeof converted !== 'number') return converted;
      // mm/cm: mismo redondeo de siempre (toLocaleString: máx. 3 decimales), ahora con el locale del IDIOMA elegido.
      // in: siempre 2 decimales.
      const txt = unit === 'in'
        ? formatNumber(converted, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : formatNumber(converted, lang);
      return `${txt}${unit.toUpperCase()}`;
    };
  }, [unit, convert, lang]);

  // Fechas / números / moneda en el idioma ELEGIDO (no el del sistema operativo).
  const fmtDate = useMemo(() => (d) => formatDate(d, lang), [lang]);
  const fmtDateTime = useMemo(() => (d) => formatDateTime(d, lang), [lang]);
  const fmtMoney = useMemo(() => (v, opts) => formatMoney(v, lang, opts), [lang]);
  const fmtNumber = useMemo(() => (n, opts) => formatNumber(n, lang, opts), [lang]);

  const value = useMemo(() => ({
    lang, setLang,
    unit, setUnit,
    clipboardModule, setClipboardModule,
    t, tn, convert, format, fmtDate, fmtDateTime, fmtMoney, fmtNumber
  }), [lang, unit, clipboardModule, t, tn, convert, format, fmtDate, fmtDateTime, fmtMoney, fmtNumber]);

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export const usePreferences = () => {
  const context = useContext(PreferencesContext);
  if (!context) {
    return {
      lang: 'PT',
      setLang: () => {},
      unit: 'mm',
      setUnit: () => {},
      clipboardModule: null,
      setClipboardModule: () => {},
      t: (k) => k,
      convert: (v) => v,
      format: (v) => v,
      fmtDate: (d) => String(d),
      fmtDateTime: (d) => String(d),
      fmtMoney: (v) => String(v),
      fmtNumber: (v) => String(v)
    };
  }
  return context;
};
