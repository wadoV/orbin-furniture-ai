/**
 * Fase 5 · T3 — Nota «qué es esta beta», en lenguaje llano (PT/ES/EN por el catálogo i18n).
 * Texto corto y honesto: qué hace Orbin, qué está probado y qué debe verificar el usuario antes de cortar.
 * Sin promesas comerciales. Se abre desde el sello BETA de la cabecera.
 */
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { APP_VERSION } from '../config/version.js'
import { OPEN_FEEDBACK_EVENT } from './FeedbackButton.jsx'

export default function BetaNoteModal({ onClose }) {
  const { t } = usePreferences()
  const closeRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    if (closeRef.current) closeRef.current.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const sections = [
    ['beta_note_does_title', 'beta_note_does'],
    ['beta_note_tested_title', 'beta_note_tested'],
    ['beta_note_verify_title', 'beta_note_verify'],
  ]

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="beta-note-title" data-testid="beta-note"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-surface-2 p-5 shadow-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 id="beta-note-title" className="text-base font-black text-white">{t('beta_note_title')}</h2>
            <p data-testid="beta-note-version" className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-primary">
              {t('beta_note_version').replace('{v}', APP_VERSION)}
            </p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t('beta_note_close')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 transition hover:border-white/30 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-8 md:w-8">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
        <p className="mb-4 text-sm leading-relaxed text-white/80">{t('beta_note_intro')}</p>
        {sections.map(([title, body]) => (
          <section key={title} className="mb-3">
            <h3 className="mb-1 text-[11px] font-black uppercase tracking-widest text-primary">{t(title)}</h3>
            <p className="text-sm leading-relaxed text-white/80">{t(body)}</p>
          </section>
        ))}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" data-testid="beta-note-feedback"
            onClick={() => { onClose(); window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT)) }}
            className="h-11 rounded-xl border border-primary/40 bg-primary/15 px-4 text-xs font-black uppercase tracking-widest text-primary transition hover:bg-primary/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-9">
            {t('beta_note_feedback_cta')}
          </button>
          <button type="button" onClick={onClose}
            className="h-11 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-black uppercase tracking-widest text-white transition hover:border-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-9">
            {t('beta_note_close')}
          </button>
        </div>
      </div>
    </div>
  )
}
