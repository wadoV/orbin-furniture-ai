#!/usr/bin/env node
/**
 * Orbin — supervisor local de la API (2026-12-21).
 *
 * Problema: en QA la API levantada a mano murió sola entre 09:06 y 09:53 sin aviso
 * ni recuperación. nodemon tampoco estaba instalado.
 *
 * Qué hace (sin dependencias, solo Node):
 *   1. Lanza `node src/index.js` en server/ (el mismo comando que Procfile/Railway).
 *   2. Si el proceso termina → registra hora, código/señal, uptime y la causa (últimas
 *      líneas de stderr, priorizando la línea FATAL) en logs/api-supervisor.log y lo
 *      relanza con backoff (1 s → 2 → 4 … máx 30 s; se reinicia a 1 s tras 60 s estable).
 *   3. Watchdog: si el proceso sigue vivo pero /api/health?live=1 no responde 3 veces
 *      seguidas (event loop colgado), lo mata y lo relanza — también queda en el log.
 *   4. Ctrl+C / cerrar la ventana → detiene la API sin relanzar.
 *
 * Uso: node scripts/supervise-api.cjs   (lo invoca start-orbin.bat)
 */
const { spawn } = require('child_process')
const fs   = require('fs')
const path = require('path')
const http = require('http')

const ROOT       = path.resolve(__dirname, '..')
const SERVER_DIR = path.join(ROOT, 'server')
const LOG_DIR    = path.join(ROOT, 'logs')
const LOG_FILE   = path.join(LOG_DIR, 'api-supervisor.log')
const PORT       = Number(process.env.PORT) || 3003

const BACKOFF_MIN_MS   = 1_000
const BACKOFF_MAX_MS   = 30_000
const STABLE_AFTER_MS  = 60_000
const WATCHDOG_EVERY_MS = 10_000
const WATCHDOG_TIMEOUT_MS = 5_000
const WATCHDOG_MAX_MISSES = 3
const BOOT_GRACE_MS    = 20_000
const STDERR_TAIL      = 40

let child = null
let startedAt = 0
let backoff = BACKOFF_MIN_MS
let stopping = false
let stderrTail = []
let watchdogMisses = 0
let killedByWatchdog = false
let restarts = 0

function stamp() {
  // Hora local legible (el log lo lee una persona en el taller, no una máquina)
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function log(line) {
  const msg = `[${stamp()}] ${line}`
  console.log(`[supervisor] ${msg}`)
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true })
    fs.appendFileSync(LOG_FILE, msg + '\n')
  } catch (e) {
    console.error('[supervisor] no se pudo escribir el log:', e.message)
  }
}

function causeFromTail(tail, code) {
  const text = tail.join('\n')
  // Windows: TerminateProcess desde fuera (Administrador de tareas, taskkill /F, Stop-Process)
  // deja code=1 o 0xFFFFFFFF sin nada en stderr.
  if ((code === 4294967295 || code === -1) && !/FATAL|Error:/.test(text)) return 'terminado a la fuerza desde fuera (Administrador de tareas / taskkill / cierre de la ventana)'
  if (/EADDRINUSE/.test(text)) return `puerto ${PORT} ocupado por otro proceso (¿otra API abierta?)`
  if (/JWT_SECRET/.test(text) && /FATAL/.test(text)) return 'JWT_SECRET inválido o ausente en server/.env'
  if (/Cannot find module/.test(text)) {
    const m = text.match(/Cannot find module '([^']+)'/)
    return `dependencia faltante ${m ? m[1] : ''} — ejecutar npm install en server/`
  }
  if (/heap out of memory|JavaScript heap/i.test(text)) return 'sin memoria (heap de Node agotado)'
  const fatal = tail.filter(l => /FATAL|Error:/.test(l)).slice(-1)[0]
  if (fatal) return fatal.trim().slice(0, 300)
  const last = tail.filter(l => l.trim()).slice(-1)[0]
  return last ? `última salida: ${last.trim().slice(0, 300)}` : 'sin salida en stderr (proceso terminado externamente o cierre limpio)'
}

function start() {
  stderrTail = []
  watchdogMisses = 0
  killedByWatchdog = false
  startedAt = Date.now()
  child = spawn(process.execPath, ['src/index.js'], {
    cwd: SERVER_DIR,
    env: process.env,
    stdio: ['ignore', 'inherit', 'pipe'],
    windowsHide: false,
  })
  log(`API iniciada (pid ${child.pid}, puerto ${PORT})${restarts ? ` — reinicio #${restarts}` : ''}`)

  child.stderr.on('data', buf => {
    process.stderr.write(buf)
    for (const line of buf.toString().split(/\r?\n/)) {
      if (!line) continue
      stderrTail.push(line)
      if (stderrTail.length > STDERR_TAIL) stderrTail.shift()
    }
  })

  child.on('exit', (code, signal) => {
    const uptimeSec = Math.round((Date.now() - startedAt) / 1000)
    child = null
    if (stopping) { log(`API detenida por el usuario (uptime ${uptimeSec}s)`); return }
    const cause = killedByWatchdog
      ? `watchdog: /api/health sin respuesta ${WATCHDOG_MAX_MISSES} veces seguidas (proceso colgado)`
      : causeFromTail(stderrTail, code)
    if (Date.now() - startedAt > STABLE_AFTER_MS) backoff = BACKOFF_MIN_MS
    const wait = /EADDRINUSE/.test(stderrTail.join('\n')) ? Math.max(backoff, 10_000) : backoff
    log(`CAÍDA de la API — code=${code} signal=${signal || '-'} uptime=${uptimeSec}s — causa: ${cause}. Relanzando en ${Math.round(wait / 1000)}s`)
    restarts++
    setTimeout(() => { if (!stopping) start() }, wait)
    backoff = Math.min(backoff * 2, BACKOFF_MAX_MS)
  })
}

function probeLive() {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: '/api/health?live=1', timeout: WATCHDOG_TIMEOUT_MS }, res => {
      res.resume()
      // Cualquier respuesta HTTP (incluso 429/500) prueba que el event loop atiende: no es
      // un cuelgue. Matar por un 429 fue el bug del 2026-12-21 (reinicio cada ~309 s).
      resolve(true)
    })
    req.on('timeout', () => { req.destroy(); resolve(false) })
    req.on('error', () => resolve(false))
  })
}

setInterval(async () => {
  if (!child || stopping || Date.now() - startedAt < BOOT_GRACE_MS) return
  const ok = await probeLive()
  if (ok) { watchdogMisses = 0; return }
  watchdogMisses++
  if (watchdogMisses >= WATCHDOG_MAX_MISSES && child) {
    killedByWatchdog = true
    log(`watchdog: API sin respuesta (${watchdogMisses}/${WATCHDOG_MAX_MISSES}) — matando pid ${child.pid}`)
    child.kill()
  }
}, WATCHDOG_EVERY_MS).unref()

function shutdown() {
  if (stopping) return
  stopping = true
  if (child) child.kill()
  setTimeout(() => process.exit(0), 1500).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
process.on('SIGHUP', shutdown)   // Windows: cerrar la ventana de consola

log(`supervisor iniciado — log: ${path.relative(ROOT, LOG_FILE)}`)
start()
