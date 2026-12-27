/**
 * useConnectionStatus — ÚNICO estado global de conexión (2026-12-21).
 *
 * Antes convivían tres indicadores independientes ("ONLINE & READY" fijo en el chat,
 * "Servidor sem conexão" en Parámetros, "motor offline" en la lista de corte) que se
 * contradecían. Ahora todos leen ESTE estado, derivado de GET /api/health, que reporta
 * API, Supabase y Gemini por separado (server/src/health/serviceHealth.js).
 *
 *   api: 'checking' | 'up' | 'down'
 *     - 'down' = /api/health no respondió (proceso caído o colgado). Es lo único que
 *       bloquea generar: sin API no hay motor de despiece.
 *   supabase / gemini: { ok, configured, error } | null (null = desconocido: API caída)
 *
 * Sondeo: cada 5 s (con todo arriba y mientras algo falte),
 * y al volver el foco a la pestaña. Un fallo de red en una petición real (report(false))
 * marca la API caída al instante y fuerza un re-chequeo; un éxito (report(true)) solo
 * dispara re-chequeo — nunca afirma por su cuenta que Supabase/Gemini estén bien.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

// 2026-12-21 (QA Windows): 10 s daba 7,4 s de detección medida; 5 s cumple el criterio ~6 s.
//   Barato: el server cachea las sondas externas (Supabase 20 s, Gemini 60 s).
const POLL_OK_MS   = 5_000
const POLL_DOWN_MS = 5_000
// El server puede tardar hasta ~3.5 s en una sonda externa sin cache: margen holgado
// para no confundir "Gemini lento" con "API caída".
const HEALTH_TIMEOUT_MS = 6_000

const INITIAL = { api: 'checking', supabase: null, gemini: null, checkedAt: null, downSince: null }

export function deriveIssues(state) {
  if (state.api === 'down') return ['api']
  const issues = []
  if (state.supabase && !state.supabase.ok) issues.push('supabase')
  if (state.gemini && !state.gemini.ok) issues.push('gemini')
  return issues
}

export function useConnectionStatus() {
  const [state, setState] = useState(INITIAL)
  const [tick, setTick] = useState(0)          // +1 en cada health OK (reintentos de despiece)
  const timerRef = useRef(null)
  const inflightRef = useRef(null)
  const mountedRef = useRef(true)

  const check = useCallback((force = false) => {
    if (inflightRef.current) return inflightRef.current
    inflightRef.current = (async () => {
      let next
      try {
        const res = await fetch('/api/health' + (force ? '?force=1' : ''), {
          method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
        })
        // Vite devuelve 502/504 desde el proxy cuando la API no escucha
        if (!res.ok) throw new Error('HTTP ' + res.status)
        const body = await res.json()
        const s = body?.services || {}
        next = {
          api: 'up',
          supabase: s.supabase || null,
          gemini: s.gemini || null,
          checkedAt: Date.now(),
          downSince: null,
        }
      } catch {
        next = { api: 'down', supabase: null, gemini: null, checkedAt: Date.now() }
      } finally {
        inflightRef.current = null
      }
      if (!mountedRef.current) return
      setState(prev => ({ ...next, downSince: next.api === 'down' ? (prev.downSince || Date.now()) : null }))
      if (next.api === 'up') setTick(n => n + 1)
      return next
    })()
    return inflightRef.current
  }, [])

  // Sondeo adaptativo
  useEffect(() => {
    mountedRef.current = true
    let cancelled = false
    const loop = async () => {
      const r = await check()
      if (cancelled) return
      const allOk = r && r.api === 'up' && r.supabase?.ok !== false && r.gemini?.ok !== false
      timerRef.current = setTimeout(loop, allOk ? POLL_OK_MS : POLL_DOWN_MS)
    }
    loop()
    const onFocus = () => check()
    window.addEventListener('focus', onFocus)
    return () => {
      cancelled = true
      mountedRef.current = false
      clearTimeout(timerRef.current)
      window.removeEventListener('focus', onFocus)
    }
  }, [check])

  // Señal desde peticiones reales (chat, generar, recálculo de despiece)
  const report = useCallback((ok) => {
    if (!ok) setState(prev => prev.api === 'down' ? prev
      : { api: 'down', supabase: null, gemini: null, checkedAt: Date.now(), downSince: Date.now() })
    check()
  }, [check])

  const retry = useCallback(() => check(true), [check])

  return useMemo(() => {
    const issues = deriveIssues(state)
    return {
      ...state,
      tick,
      issues,
      // 'checking' cuenta como online para no bloquear el primer render
      engineOnline: state.api !== 'down',
      allOk: issues.length === 0 && state.api === 'up',
      report,
      retry,
    }
  }, [state, tick, report, retry])
}
