/**
 * Fase 5 · T4 — Formulario de feedback de la beta. Inserta en `beta_feedback` (lib/feedback.js).
 * No toca la política RLS: sólo usa el INSERT que la tabla ya permite.
 */
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { useUser } from '../context/UserContext.jsx'
import { supabase } from '../lib/supabase.js'
import { FEEDBACK_MAX, sendFeedback } from '../lib/feedback.js'

export default function FeedbackModal({ onClose }) {
  const { t, lang } = usePreferences()
  const { user } = useUser()
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState((user && user.email) || '')
  const [status, setStatus] = useState('idle')   // idle | sending | sent | empty | too_long | send_failed
  const areaRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    if (areaRef.current) areaRef.current.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = async (e) => {
    e.preventDefault()
    if (status === 'sending' || status === 'sent') return
    setStatus('sending')
    const res = await sendFeedback(
      (row) => supabase.from('beta_feedback').insert(row),
      { message, email, page: window.location.pathname, lang, userAgent: navigator.userAgent },
    )
    setStatus(res.ok ? 'sent' : res.reason)
  }

  const note = status === 'sent' ? t('beta_fb_sent')
    : status === 'empty' ? t('beta_fb_empty')
    : status === 'too_long' ? t('beta_fb_too_long').replace('{n}', String(FEEDBACK_MAX))
    : status === 'send_failed' ? t('beta_fb_error') : ''

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form role="dialog" aria-modal="true" aria-labelledby="beta-fb-title" data-testid="beta-feedback" onSubmit={submit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-surface-2 p-5 shadow-2xl">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 id="beta-fb-title" className="text-base font-black text-white">{t('beta_fb_title')}</h2>
          <button type="button" onClick={onClose} aria-label={t('beta_fb_close')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:border-white/30 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-8 md:w-8">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
        <p className="mb-3 text-sm leading-relaxed text-white/80">{t('beta_fb_intro')}</p>
        <label htmlFor="beta-fb-message" className="mb-1 block text-[11px] font-black uppercase tracking-widest text-primary">{t('beta_fb_message_label')}</label>
        <textarea id="beta-fb-message" ref={areaRef} value={message} rows={5} maxLength={FEEDBACK_MAX + 200}
          onChange={(e) => { setMessage(e.target.value); if (status !== 'idle' && status !== 'sent') setStatus('idle') }}
          placeholder={t('beta_fb_message_ph')}
          className="mb-3 w-full resize-y rounded-xl border border-white/10 bg-surface-3/60 p-3 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        <label htmlFor="beta-fb-email" className="mb-1 block text-[11px] font-black uppercase tracking-widest text-primary">{t('beta_fb_email_label')}</label>
        <input id="beta-fb-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"
          className="mb-3 h-11 w-full rounded-xl border border-white/10 bg-surface-3/60 px-3 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-9" />
        <p data-testid="beta-fb-status" role="status" aria-live="polite" className={`min-h-[1.25rem] text-sm ${status === 'sent' ? 'text-white' : 'text-primary'}`}>{note}</p>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onClose}
            className="h-11 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-black uppercase tracking-widest text-white hover:border-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-9">
            {t('beta_fb_close')}
          </button>
          <button type="submit" disabled={status === 'sending' || status === 'sent'}
            className="h-11 rounded-xl border border-primary/40 bg-primary/15 px-4 text-xs font-black uppercase tracking-widest text-primary hover:bg-primary/25 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-9">
            {status === 'sending' ? t('beta_fb_sending') : t('beta_fb_send')}
          </button>
        </div>
      </form>
    </div>
  )
}
