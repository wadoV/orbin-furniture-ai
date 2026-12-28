/**
 * Orbin AI — API Client v2
 * Adds chat, projects and billing endpoints.
 */
import { supabase } from '../lib/supabase.js'
import { DEMO_MODE, DEMO_TOKEN } from '../config/demoMode.js'

const BASE_URL = import.meta.env.VITE_API_URL || '/api'

// FIX #8 (QA 2026-06-26): la UI mostraba texto técnico crudo al usuario
// ("El servidor devolvió una respuesta inválida (HTTP 500). Revisa los logs
// del servidor.", "HTTP 500", etc). Ahora todo error lanzado por `request()`
// tiene un mensaje en español apto para mostrar directo en la UI, y además
// `.code` / `.status` para que el código que llama pueda distinguir casos
// (red caída vs. error de servidor) sin parsear el texto del mensaje.
class ApiError extends Error {
  constructor(message, { code, status, serverCode, details } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code     // 'NETWORK' | 'SERVER' | 'CLIENT'
    this.status = status // HTTP status, si aplica
    // ★ 2026-07-26: código de DOMINIO del backend ('BAD_INPUT', 'NOT_VIABLE',
    //   'ENGINE_FAIL', 'STORAGE_UNAVAILABLE', 'PLAN_LIMIT_REACHED').
    this.serverCode = serverCode || null
    this.details = details || null
  }
}

function friendlyMessageForStatus(status) {
  if (status === 401) return 'Tu sesión expiró. Volvé a iniciar sesión.'
  if (status === 403) return 'No tenés permiso para realizar esta acción.'
  if (status === 404) return 'No encontramos lo que buscabas.'
  if (status === 429) return 'Demasiadas solicitudes. Esperá un momento e intentá de nuevo.'
  if (status >= 500) return 'El servidor tuvo un problema inesperado. Intentá de nuevo en unos segundos.'
  if (status >= 400) return 'No pudimos procesar la solicitud.'
  return 'Ocurrió un error inesperado.'
}

async function request(method, path, body) {
  let res
  try {
    // RECOVERY [2026-06-26]: requireAuth en projects.js/billing.js espera
    // Authorization: Bearer <token>, pero el cliente nunca lo enviaba — en
    // producción (Supabase configurado) esto rompía /projects/* y /billing/checkout
    // con 401 silencioso. Se adjunta el access_token de la sesión activa si existe;
    // no afecta rutas con optionalAuth ni el fallback DEV_USER en local.
    const headers = { 'Content-Type': 'application/json' }
    if (DEMO_MODE) {
      // Piloto: nunca tocar Supabase (sin red = sin latencia ni 401). El server
      // acepta este token solo con DEMO_MODE=true o fuera de producción.
      headers['Authorization'] = `Bearer ${DEMO_TOKEN}`
    } else try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`
    } catch {}
    if (!headers['Authorization'] && import.meta.env?.DEV) {
      headers['Authorization'] = 'Bearer dev-token'
    }

    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (networkErr) {
    console.error(`[api] Network error on ${method} ${path}:`, networkErr)
    throw new ApiError('No se puede conectar al servidor. Verificá que el servidor esté activo.', { code: 'NETWORK' })
  }
  let data
  try {
    data = await res.json()
  } catch (parseErr) {
    console.error(`[api] Non-JSON response on ${method} ${path}: HTTP ${res.status} ${res.statusText}`, parseErr)
    throw new ApiError(friendlyMessageForStatus(res.status), { code: 'SERVER', status: res.status })
  }
  if (!res.ok || !data.success) {
    console.error(`[api] Request failed on ${method} ${path}: HTTP ${res.status}`, data)
    // data.error ya viene en español y apto para el usuario (lo garantiza el backend);
    // si no vino, usamos un mensaje genérico en vez de exponer "HTTP 500" crudo.
    throw new ApiError(data?.error || friendlyMessageForStatus(res.status), { code: 'SERVER', status: res.status, serverCode: data?.code, details: data })
  }
  return data
}

export const api = {
  // Design engine
  generateDesign: (payload)  => request('POST', '/design/generate', payload),
  parseNL:        (text)     => request('POST', '/design/parse', { text }),
  // ★ 2026-12-27 — aviso en vivo del formulario: ¿los cajones dejan lugar a la repisa pedida?
  preflightDesign: (params)  => request('POST', '/design/preflight', { params }),
  getDefaults:    ()         => request('GET',  '/design/defaults'),
  health:         ()         => request('GET',  '/health'),

  // Chat (AI-powered design)
  chatDesign:     (message, sessionId, ctx = {}) => request('POST', '/chat/design', { message, sessionId, ...ctx }),
  chatParse:      (text)     => request('POST', '/chat/parse', { text }),

  // Projects (persistence)
  saveProject(design, label, lang) {
    // ★ FIX 2026-10-10: antes un módulo suelto se enviaba como { design: { design: mod } }
    //   → el server no veía `design.id` y respondía 400 (todo guardado desde el chat se
    //   perdía en silencio). El server ya acepta ambas formas: { id, modules:[…] } o un
    //   módulo con `id` (lo envuelve en [design]). Se envía tal cual.
    return request('POST', '/projects/save', { design, label, lang });
  },
  listProjects:   ()         => request('GET',  '/projects'),

  // Biblioteca Verificada (viable_designs) — solo diseños VALIDADO.
  // El server REGENERA y REVALIDA con closetEngine + validator antes de guardar:
  // lo que se manda es la configuración paramétrica, no la geometría derivada.
  saveViableDesign: (designName, params, category = null) =>
    request('POST', '/designs/save-viable', { design_name: designName, params, category }),
  listViableDesigns: ()      => request('GET',  '/designs/viable'),
  deleteViableDesign: (id)   => request('DELETE', `/designs/viable/${encodeURIComponent(id)}`),

  getProject:     (id)       => request('GET',  `/projects/${id}`),
  deleteProject:  (id)       => request('DELETE', `/projects/${id}`),

  // Billing (checkout real Stripe/MercadoPago)
  createCheckout: (planId, provider, region) => request('POST', '/billing/checkout', { planId, provider, region }),
  // SECURITY [2026-06-27]: el grant de plan (promo code y downgrade) ahora pasa
  // siempre por el server (service_role escribe app_metadata) — ver
  // server/src/routes/billing.js. El cliente ya no puede otorgarse un plan
  // directamente vía supabase.auth.updateUser().
  redeemPromo:    (code)     => request('POST', '/billing/redeem-promo', { code }),
  downgradeFree:  ()         => request('POST', '/billing/downgrade-free'),
  // RECOVERY [2026-06-27] Tarea #5 Layer 3: Stripe Customer Portal real (ver
  // server/src/routes/billing.js POST /billing/portal). Devuelve {success,url}
  // o 400 con mensaje en español si la cuenta no tiene stripe_customer_id
  // (usuarios MP/BR o código promocional — ver SettingsModal en Header.jsx).
  openBillingPortal: ()      => request('POST', '/billing/portal'),

  // Vision (imagen → diseño paramétrico)
  // FIX #8 (QA 2026-06-26): ImageToParametricPanel.jsx llamaba a `api.post(...)`,
  // un método que nunca existió en este cliente → TypeError silencioso, capturado
  // y mal mostrado como "No se pudo conectar con el servidor de IA Visión." La
  // función de Visión por IA estaba 100% rota desde el cliente, no por el backend.
  analyzeSpace: (imageBase64, userPrompt, mimeType) =>
    request('POST', '/vision/analyze-space', { imageBase64, userPrompt, mimeType }),
}
