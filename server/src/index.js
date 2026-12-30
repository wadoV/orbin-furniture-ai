/**
 * Orbin AI — Express Server
 * Motor paramétrico de design de móveis com IA.
 */

require('dotenv').config()

// ─── JWT_SECRET Guard ─────────────────────────────────────────────────────────
// Must run BEFORE the server binds to any port.
// Skipped in test environments so unit/integration suites can run without a real secret.
if (process.env.NODE_ENV !== 'test') {
  const JWT_PLACEHOLDER = 'orbin-dev-secret-change-in-production'
  let jwtSecret = process.env.JWT_SECRET

  if (!jwtSecret || jwtSecret.trim() === '' || jwtSecret === JWT_PLACEHOLDER || jwtSecret.length < 32) {
    // ★ 2026-10-09 (piloto industrial): el servidor NUNCA aborta por falta de secreto.
    //   Antes el fallback era un string fijo commiteado en el repo (= secreto público,
    //   falsificable). Ahora es aleatorio por arranque (96 hex chars): mismo efecto de
    //   resiliencia, sin secreto predecible. Para producción definí JWT_SECRET real.
    process.env.JWT_SECRET = require('crypto').randomBytes(48).toString('hex')
    console.warn('[Orbin] JWT_SECRET ausente/débil → secreto efímero aleatorio generado (válido solo para este proceso).')
  }
}


const express        = require('express')
const cors           = require('cors')
const http           = require('http')
const { Server }     = require('socket.io')
const rateLimit      = require('express-rate-limit')
const designRouter     = require('./routes/design')
const chatRouter       = require('./routes/chat')
const projectsRouter   = require('./routes/projects')
const visionRouter     = require('./routes/vision')
const billingRouter    = require('./routes/billing')
// stressTest loaded only in non-production environments
const stressTestRouter = process.env.NODE_ENV !== 'production' ? require('./routes/stressTest') : null

const app  = express()
const server = http.createServer(app)

const PORT = process.env.PORT || 3003

// ─── Rate Limiters ──────────────────────────────────────────────────────────

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Limit each IP to 200 requests per 15 minutes
  message: { success: false, error: 'Demasiadas solicitudes desde esta IP, intente de nuevo en 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  // ★ 2026-12-21 (QA Windows): el health NO consume cupo. Antes el sondeo de la UI (5 s) y el
  //   watchdog del supervisor (10 s) agotaban los 200/15 min en ~5 min → 429 en TODO (también
  //   generar) y el watchdog mataba la API cada ~309 s. El health no toca DB ni IA y sus sondas
  //   externas están cacheadas en serviceHealth.js.
  skip: (req) => req.path === '/api/health' || req.path === '/health',
})

const aiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 15, // Limit each IP to 15 AI generations per minute to prevent heavy cost/abuse
  message: { success: false, error: 'Has superado el límite de peticiones de IA. Por favor, espera un minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
})

// ─── Middleware ───────────────────────────────────────────────────────────────

const allowedOrigins = [
  'https://orbin.app',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'http://localhost:5177',
  'http://localhost:5178',
  'http://localhost:5179',
  'http://localhost:5180',
]

if (process.env.CLIENT_URL) {
  allowedOrigins.push(process.env.CLIENT_URL)
}
if (process.env.N8N_URL) {
  allowedOrigins.push(process.env.N8N_URL)
}

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true)
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true)
    }
    
    // [2026-07 seguridad] Comodines de túneles/previews SOLO fuera de producción.
    // En prod, con credentials:true, permitir *.ngrok / *.loca.lt / *.vercel / *.railway
    // sería un vector de exfiltración de datos con credenciales. En producción solo
    // se acepta el allowlist explícito (orbin.app vía CLIENT_URL). Para un preview
    // puntual, agregar su origen exacto a CLIENT_URL.
    if (process.env.NODE_ENV !== 'production') {
      if (/\.vercel\.app$/.test(origin) || /\.railway\.app$/.test(origin) ||
          /\.ngrok(-free)?\.app$/.test(origin) || /\.loca\.lt$/.test(origin)) {
        return callback(null, true)
      }
    }
    
    return callback(new Error('CORS blocked (Orbin Strict Policy)'))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
}

app.use(cors(corsOptions))
app.use(apiLimiter) // Apply global rate limiting to all requests

// ─── Security Headers ────────────────────────────────────────────────────────
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-XSS-Protection', '0') // Modern CSP supersedes; disable to avoid false positives
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  // La API solo devuelve JSON → CSP mínima bloquea ejecución de cualquier contenido inyectado.
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  next()
})

app.use(express.json({
  limit: '50mb',
  verify: (req, res, buf) => { req.rawBody = buf; }
}))
app.use(express.urlencoded({ extended: true, limit: '50mb' }))

const path = require('path')
app.use(express.static(path.join(__dirname, '../public')))

// Request logger (dev only)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`)
    next()
  })
}

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use('/api/design',       aiLimiter, designRouter)
app.use('/design',           aiLimiter, designRouter)
// Alias plural — Biblioteca Verificada: POST /api/designs/save-viable, GET /api/designs/viable
app.use('/api/designs',      aiLimiter, designRouter)
app.use('/designs',          aiLimiter, designRouter)
app.get('/api/prices',       designRouter.getPrices)
app.get('/prices',           designRouter.getPrices)
app.use('/api/chat',         aiLimiter, chatRouter)
app.use('/chat',             aiLimiter, chatRouter)
app.use('/api/projects',     projectsRouter)
app.use('/projects',         projectsRouter)
app.use('/api/vision',       aiLimiter, visionRouter)
app.use('/vision',           aiLimiter, visionRouter)
app.use('/api/billing',      billingRouter)
app.use('/billing',          billingRouter)
// ⚠ Stress-test endpoint: development/QA only — NEVER exposed in production
if (stressTestRouter) {
  app.use('/api/v1/stress-test', stressTestRouter)
  app.use('/v1/stress-test',     stressTestRouter)
  console.log('[Dev] Stress-test route active at /api/v1/stress-test')
}

// ★ 2026-10-15: alias /health (sondas de Railway/uptime sin prefijo /api)
// ★ 2026-12-21: health por servicio (API / Supabase / Gemini). Siempre 200 si el proceso
//   atiende; el detalle de cada dependencia va en `services`. Ver health/serviceHealth.js.
//   ?force=1 salta la cache (lo usa el botón "Reintentar" del cliente).
const { createHealthChecker } = require('./health/serviceHealth')
const healthChecker = createHealthChecker()
const BOOTED_AT = Date.now()
app.get(['/api/health', '/health'], async (req, res) => {
  const base = {
    service:   'orbin-api',
    version:   require('../package.json').version,   // Fase 5 · T3: una sola fuente (package.json)
    timestamp: new Date().toISOString(),
    uptimeSec: Math.round((Date.now() - BOOTED_AT) / 1000),
    nodeEnv:   process.env.NODE_ENV || 'development',
  }
  res.set('Cache-Control', 'no-store')
  // ?live=1 → solo "el proceso atiende" (watchdog del supervisor; sin sondas externas)
  if (req.query.live === '1') return res.json({ status: 'alive', ...base })
  try {
    const { status, services } = await healthChecker.check({ force: req.query.force === '1' })
    res.json({ status, ...base, services })
  } catch (err) {
    res.json({ status: 'degraded', ...base, services: { api: { ok: true } }, error: err.message })
  }
})

// ─── Client Error Reporting ──────────────────────────────────────────────────
// Receives ErrorBoundary reports from the React client (best-effort, no auth required)
app.post('/api/errors', (req, res) => {
  const { message, stack, componentStack, url, ts } = req.body || {}
  console.error('[ClientError]', JSON.stringify({ message, url, ts, stack: stack?.slice(0, 400), componentStack: componentStack?.slice(0, 200) }))
  res.json({ received: true })
})

// ─── Dev-only: guardar capturas del canvas 3D en marketing/captures ──────────
// Solo desarrollo. Recibe {name, dataURL} y escribe el PNG/JPG. Nombre sanitizado.
if (process.env.NODE_ENV !== 'production') {
  const fs = require('fs'); const path = require('path')
  const capDir = path.resolve(__dirname, '../../marketing/captures')
  app.post('/api/dev/capture', (req, res) => {
    try {
      const { name, dataURL } = req.body || {}
      if (!dataURL || typeof dataURL !== 'string') return res.status(400).json({ success: false, error: 'dataURL requerido' })
      const m = dataURL.match(/^data:image\/(png|jpeg);base64,(.+)$/)
      if (!m) return res.status(400).json({ success: false, error: 'formato inválido' })
      const ext = m[1] === 'jpeg' ? 'jpg' : 'png'
      const safe = String(name || 'capture').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60)
      fs.mkdirSync(capDir, { recursive: true })
      const file = path.join(capDir, safe + '.' + ext)
      fs.writeFileSync(file, Buffer.from(m[2], 'base64'))
      res.json({ success: true, file })
    } catch (e) { res.status(500).json({ success: false, error: e.message }) }
  })
  console.log('[Dev] Capture route active at /api/dev/capture -> marketing/captures')
}

// ─── 404 & Error Handlers ────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({ success: false, error: `Ruta no encontrada: ${req.method} ${req.path}` })
})

// FIX #8 (QA 2026-06-26): este handler global ya no leía/lanzaba err.message
// hacia el cliente, pero quedaba en portugués ("Erro interno do servidor"),
// inconsistente con el resto de la copy (CLAUDE.md exige español en UI).
const IS_DEMO_MODE = process.env.DEMO_MODE === 'true' || process.env.NODE_ENV !== 'production'
const { apiErrorHandler } = require('./middleware/errorHandler')
// ★ 2026-10-12: handler extraído a middleware/errorHandler.js (testeable). Respeta err.status
//   (body-parser 400 ya no se disfraza de 500) y las rutas de chat nunca devuelven 500.
app.use(apiErrorHandler)

// ★ 2026-10-09: una promesa rechazada sin catch (ej. Supabase caído) no debe tumbar
//   el proceso en plena demo. Se loguea y el servidor sigue atendiendo.
process.on('unhandledRejection', (reason) => {
  console.error('[Orbin] unhandledRejection (proceso sigue vivo):', reason?.message || reason)
})
// ★ 2026-12-21: una excepción no capturada SÍ termina el proceso (estado inconsistente),
//   pero antes deja la causa con marca de hora en stderr. scripts/supervise-api.js la
//   captura en logs/api-supervisor.log y relanza la API.
process.on('uncaughtException', (err) => {
  console.error(`[Orbin] FATAL uncaughtException ${new Date().toISOString()}:`, err?.stack || err)
  process.exit(1)
})


// ─── Socket.IO Collaboration ───────────────────────────────────────────────────

const io = new Server(server, {
  cors: corsOptions,
  // Railway uses HTTP/1.1 — WebSocket upgrades work but polling must be available as fallback.
  // Order matters: try WebSocket first (lower latency), fall back to long-polling if the
  // Railway proxy or client network blocks the upgrade (corporate firewalls, etc.).
  transports: ['websocket', 'polling'],
  // Required for Railway: allow the proxy to forward the upgrade request.
  allowEIO3: true,
  // Ping/pong tuning for Railway's 30s idle timeout on the shared pooler.
  pingInterval: 25000,
  pingTimeout:  20000,
})

io.on('connection', (socket) => {
  // Join a collaborative room
  socket.on('join-room', (roomId, userProfile) => {
    // Validate roomId to prevent injection / abuse
    if (typeof roomId !== 'string' || roomId.length < 1 || roomId.length > 128 || !/^[\w\-:.]+$/.test(roomId)) {
      return socket.emit('error', { message: 'Room ID inválido.' })
    }
    // Limit rooms per socket to prevent resource exhaustion
    if (socket.rooms.size > 5) {
      return socket.emit('error', { message: 'Límite de salas alcanzado.' })
    }
    socket.join(roomId)
    socket.roomId = roomId
    // Sanitize profile: only allow name string, truncate to 50 chars
    const safeName = (typeof userProfile?.name === 'string' ? userProfile.name : 'Anónimo').slice(0, 50)
    socket.userProfile = { name: safeName }
    
    // Broadcast to others in room that a user joined
    socket.to(roomId).emit('user-joined', { id: socket.id, profile: socket.userProfile })
  })

  // Broadcast cursor movement
  socket.on('cursor-move', (data) => {
    if (!socket.roomId) return
    // Validate cursor data types to prevent arbitrary payloads
    const x = typeof data?.x === 'number' && isFinite(data.x) ? data.x : 0
    const y = typeof data?.y === 'number' && isFinite(data.y) ? data.y : 0
    socket.to(socket.roomId).emit('cursor-update', {
      id: socket.id,
      x,
      y,
      name: socket.userProfile?.name
    })
  })

  // Broadcast state changes (parametric modifications)
  socket.on('state-change', (modulesState) => {
    if (!socket.roomId) return
    socket.to(socket.roomId).emit('state-change', modulesState)
  })

  // Disconnect cleanup
  socket.on('disconnect', () => {
    if (socket.roomId) {
      socket.to(socket.roomId).emit('user-left', socket.id)
    }
  })
})

// ─── Start ───────────────────────────────────────────────────────────────────

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Orbin] Server running on port ${PORT} (${process.env.NODE_ENV || 'development'})`)
  console.log(`   Supabase: ${process.env.SUPABASE_URL ? '✓' : '✗'}  Gemini: ${process.env.GEMINI_API_KEY ? '✓' : '✗'}`)
})

module.exports = app
// trigger-reload 1783809999
