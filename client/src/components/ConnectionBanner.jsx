// ConnectionBanner — aviso único y preciso de qué servicio falta (2026-12-21).
// Lee el estado de useConnectionStatus (vía props): nunca un genérico "servidor sin
// conexión"; siempre nombra API, Supabase o Gemini y qué deja de funcionar.
import { usePreferences } from '../context/PreferencesContext.jsx'

const COPY = {
  api:      { title: ['conn_api_down', 'API sin conexión'],           desc: ['conn_api_down_desc', 'El motor de despiece no responde: generar está deshabilitado.'], tone: 'danger' },
  supabase: { title: ['conn_supabase_down', 'Supabase sin conexión'], desc: ['conn_supabase_down_desc', 'Inicio de sesión y guardado de proyectos no disponibles.'],     tone: 'warning' },
  gemini:   { title: ['conn_gemini_down', 'Gemini sin conexión'],     desc: ['conn_gemini_down_desc', 'El chat usa el intérprete local (sin IA).'],                     tone: 'warning' },
}

export function issueLabel(t, issue) {
  const c = COPY[issue]
  return c ? t(...c.title) : issue
}

export default function ConnectionBanner({ connection, className = '' }) {
  const { t } = usePreferences()
  if (!connection || connection.issues.length === 0) return null
  return (
    <div className={`space-y-2 ${className}`}>
      {connection.issues.map(issue => {
        const c = COPY[issue]
        const svc = connection[issue]
        const detail = issue !== 'api' && svc?.error ? ` (${svc.error})` : ''
        const danger = c.tone === 'danger'
        return (
          <div
            key={issue}
            role="alert"
            data-testid={`conn-banner-${issue}`}
            className={`rounded-xl px-4 py-3 text-sm border ${danger ? 'bg-danger/10 border-danger/30 text-danger-fg' : 'bg-warning/10 border-warning/30 text-warning'}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold uppercase text-[10px] tracking-widest mb-1">{t(...c.title)}</p>
                <p className="text-[11px] opacity-80">{t(...c.desc)}{detail}</p>
              </div>
              <button
                type="button"
                onClick={connection.retry}
                className="shrink-0 text-[10px] font-bold uppercase tracking-widest underline opacity-80 hover:opacity-100"
              >
                {t('conn_retry', 'Reintentar ahora')}
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
