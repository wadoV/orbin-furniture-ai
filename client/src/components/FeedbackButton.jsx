/**
 * Fase 5 · T4 — Botón de feedback de la beta, siempre visible en la cabecera (junto al sello BETA).
 * Abre FeedbackModal; la nota «qué es esta beta» lo abre con el evento `orbin:open-feedback`.
 */
import { useEffect, useState } from 'react'
import { MessageSquare } from 'lucide-react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import FeedbackModal from './FeedbackModal.jsx'

export const OPEN_FEEDBACK_EVENT = 'orbin:open-feedback'

export default function FeedbackButton() {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_FEEDBACK_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_FEEDBACK_EVENT, onOpen)
  }, [])

  return (
    <>
      <button type="button" data-testid="beta-feedback-btn" onClick={() => setOpen(true)}
        title={t('beta_fb_button_title')} aria-label={t('beta_fb_button_title')} aria-haspopup="dialog"
        className="flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-surface-3/60 px-2.5 text-[10px] font-black uppercase tracking-widest text-white/80 transition-colors hover:border-primary/30 hover:bg-primary/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-8">
        <MessageSquare size={13} aria-hidden="true" />
        <span className="hidden xl:inline">{t('beta_fb_button')}</span>
      </button>
      {open && <FeedbackModal onClose={() => setOpen(false)} />}
    </>
  )
}
