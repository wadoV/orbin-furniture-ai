import { Lock } from 'lucide-react'

// Kit de estados · deshabilitado SIEMPRE con motivo visible (icono + frase).
// Mismo patrón que el aviso de repisa y «Salvar Design». Solo presentación.
export default function DisabledReason({ children, tone = 'muted', testId, className = '' }) {
  if (!children) return null
  const color = tone === 'danger' ? 'text-danger-fg' : 'text-muted'
  return (
    <p data-testid={testId} role="status" aria-live="polite"
       className={`mt-2 flex items-start justify-center gap-1.5 text-[11px] font-bold leading-snug ${color} ${className}`}>
      <Lock size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
