/**
 * Fase 5 · T1 — Sello «BETA» de la interfaz.
 * Siempre visible junto a la marca: NO depende del plan, del rol ni del modo demo
 * (la cuenta del dueño también lo ve). Es una pieza de presentación pura.
 */
import { usePreferences } from '../context/PreferencesContext.jsx'

export default function BetaBadge({ className = '' }) {
  const { t } = usePreferences()
  return (
    <span
      data-testid="beta-badge"
      role="note"
      title={t('beta_badge_title')}
      aria-label={t('beta_badge_title')}
      className={`inline-flex items-center select-none rounded-md border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none tracking-[0.2em] text-primary ${className}`}
    >
      {t('beta_badge')}
    </span>
  )
}
