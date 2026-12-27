/**
 * Orbin — Health check por servicio (2026-12-21).
 *
 * /api/health respondía {status:'ok'} con solo estar el proceso vivo: no decía nada
 * de Supabase ni de Gemini, y el frontend no podía distinguir QUÉ faltaba.
 *
 * Contrato (estable, lo consume client/src/hooks/useConnectionStatus.js):
 *   {
 *     status: 'ok' | 'degraded',            // 'ok' solo si los tres servicios responden
 *     service, version, timestamp,          // back-compat (Railway/Docker healthcheck)
 *     uptimeSec, nodeEnv,
 *     services: {
 *       api:      { ok: true },
 *       supabase: { ok, configured, latencyMs, error?, checkedAt },
 *       gemini:   { ok, configured, latencyMs, error?, checkedAt },
 *     }
 *   }
 *
 * Reglas:
 *   - El endpoint SIEMPRE devuelve 200 si el proceso atiende: "API caída" la detecta el
 *     cliente por ausencia de respuesta. Así Railway/Docker no reinician el contenedor
 *     porque Gemini tuvo un hipo.
 *   - Sondas baratas y sin consumo de tokens:
 *       Supabase → GET {SUPABASE_URL}/auth/v1/health (apikey anon)
 *       Gemini   → GET generativelanguage.googleapis.com/v1beta/models?pageSize=1
 *                  (la key va en header, nunca en la URL → no queda en logs)
 *   - Cache por servicio (Supabase 20 s, Gemini 60 s) + deduplicación de sondas en vuelo:
 *     el cliente puede consultar cada 5 s sin multiplicar llamadas externas.
 *   - Nunca se devuelve ningún valor de credencial; solo `configured: true|false`.
 */

const SUPABASE_TTL_MS = 20_000
const GEMINI_TTL_MS   = 60_000
const PROBE_TIMEOUT_MS = 3_500
const GEMINI_MODELS_URL = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1'

function createHealthChecker({ env = process.env, fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  const cache = { supabase: null, gemini: null }
  const inflight = { supabase: null, gemini: null }

  async function timedFetch(url, headers) {
    const t0 = now()
    const res = await fetchImpl(url, { method: 'GET', headers, signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) })
    return { res, latencyMs: now() - t0 }
  }

  function describeError(err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return `sin respuesta en ${PROBE_TIMEOUT_MS} ms`
    const code = err?.cause?.code || err?.code
    return code ? `red: ${code}` : (err?.message || 'error desconocido').slice(0, 160)
  }

  async function probeSupabase() {
    const url = env.SUPABASE_URL
    const key = env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_KEY || env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) return { ok: false, configured: false, error: 'SUPABASE_URL / SUPABASE_ANON_KEY no configuradas en server/.env' }
    try {
      const { res, latencyMs } = await timedFetch(url.replace(/\/+$/, '') + '/auth/v1/health', { apikey: key })
      if (res.ok) return { ok: true, configured: true, latencyMs }
      return { ok: false, configured: true, latencyMs, error: `HTTP ${res.status}` }
    } catch (err) {
      return { ok: false, configured: true, error: describeError(err) }
    }
  }

  async function probeGemini() {
    const key = env.GEMINI_API_KEY || env.GOOGLE_API_KEY
    if (!key) return { ok: false, configured: false, error: 'GEMINI_API_KEY no configurada en server/.env' }
    try {
      const { res, latencyMs } = await timedFetch(GEMINI_MODELS_URL, { 'x-goog-api-key': key })
      if (res.ok) return { ok: true, configured: true, latencyMs }
      const hint = res.status === 400 || res.status === 403 ? ' (key inválida o sin permisos)'
                 : res.status === 429 ? ' (cuota agotada)' : ''
      return { ok: false, configured: true, latencyMs, error: `HTTP ${res.status}${hint}` }
    } catch (err) {
      return { ok: false, configured: true, error: describeError(err) }
    }
  }

  async function cached(name, ttl, probe, force) {
    const hit = cache[name]
    if (!force && hit && now() - hit.at < ttl) return hit.value
    if (inflight[name]) return inflight[name]
    inflight[name] = (async () => {
      try {
        const value = { ...(await probe()), checkedAt: new Date(now()).toISOString() }
        cache[name] = { at: now(), value }
        return value
      } finally {
        inflight[name] = null
      }
    })()
    return inflight[name]
  }

  async function check({ force = false } = {}) {
    const [supabase, gemini] = await Promise.all([
      cached('supabase', SUPABASE_TTL_MS, probeSupabase, force),
      cached('gemini',   GEMINI_TTL_MS,   probeGemini,   force),
    ])
    const services = { api: { ok: true }, supabase, gemini }
    return {
      status: supabase.ok && gemini.ok ? 'ok' : 'degraded',
      services,
    }
  }

  return { check }
}

module.exports = { createHealthChecker, SUPABASE_TTL_MS, GEMINI_TTL_MS }
