/**
 * Fase 5 · T1/T3 — Sello «BETA» de la interfaz (abre la nota «qué es esta beta»).
 * Siempre visible junto a la marca: NO depende del plan, del rol ni del modo demo
 * (la cuenta del dueño también lo ve).
 */
import { useState } from 'react'
import { usePreferences } from '../context/PreferencesContext.jsx'
import { APP_VERSION } from '../config/version.js'
import BetaNoteModal from './BetaNoteModal.jsx'

export default function BetaBadge({ className = '' }) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const title = t('beta_badge_title').replace('{v}', APP_VERSION)
  return (
    <>
      <button
        type="button"
        data-testid="beta-badge"
        title={title}
        aria-label={title}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-[44px] items-center rounded-md px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-h-0 ${className}`}
      >
        <span className="select-none rounded-md border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none tracking-[0.2em] text-primary">
          {t('beta_badge')}
        </span>
      </button>
      {open && <BetaNoteModal onClose={() => setOpen(false)} />}
    </>
  )
}
