const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createHealthChecker, GEMINI_TTL_MS } = require('./serviceHealth')

const ENV = { SUPABASE_URL: 'https://x.supabase.co/', SUPABASE_ANON_KEY: 'anon-test', GEMINI_API_KEY: 'gem-test' }

function fakeFetch(routes, calls = []) {
  return async (url, opts) => {
    calls.push({ url, headers: opts.headers })
    const r = Object.entries(routes).find(([k]) => url.includes(k))?.[1]
    if (r instanceof Error) throw r
    return { ok: r >= 200 && r < 300, status: r }
  }
}

test('todo arriba → status ok y los tres servicios ok', async () => {
  const h = createHealthChecker({ env: ENV, fetchImpl: fakeFetch({ supabase: 200, generativelanguage: 200 }) })
  const r = await h.check()
  assert.equal(r.status, 'ok')
  assert.equal(r.services.api.ok, true)
  assert.equal(r.services.supabase.ok, true)
  assert.equal(r.services.gemini.ok, true)
})

test('Supabase caído → degraded y dice cuál', async () => {
  const err = Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND' } })
  const h = createHealthChecker({ env: ENV, fetchImpl: fakeFetch({ supabase: err, generativelanguage: 200 }) })
  const r = await h.check()
  assert.equal(r.status, 'degraded')
  assert.equal(r.services.supabase.ok, false)
  assert.match(r.services.supabase.error, /ENOTFOUND/)
  assert.equal(r.services.gemini.ok, true)
})

test('Gemini sin key → configured:false, sin sonda externa', async () => {
  const calls = []
  const h = createHealthChecker({ env: { ...ENV, GEMINI_API_KEY: '' }, fetchImpl: fakeFetch({ supabase: 200 }, calls) })
  const r = await h.check()
  assert.equal(r.services.gemini.ok, false)
  assert.equal(r.services.gemini.configured, false)
  assert.ok(!calls.some(c => c.url.includes('generativelanguage')))
})

test('Gemini 403 → error con pista de key inválida', async () => {
  const h = createHealthChecker({ env: ENV, fetchImpl: fakeFetch({ supabase: 200, generativelanguage: 403 }) })
  const r = await h.check()
  assert.match(r.services.gemini.error, /HTTP 403.*key inválida/)
})

test('la key de Gemini viaja en header, nunca en la URL; no se devuelve ninguna credencial', async () => {
  const calls = []
  const h = createHealthChecker({ env: ENV, fetchImpl: fakeFetch({ supabase: 200, generativelanguage: 200 }, calls) })
  const r = await h.check()
  const g = calls.find(c => c.url.includes('generativelanguage'))
  assert.ok(!g.url.includes('gem-test'))
  assert.equal(g.headers['x-goog-api-key'], 'gem-test')
  const body = JSON.stringify(r)
  assert.ok(!body.includes('gem-test') && !body.includes('anon-test'))
})

test('cache: dentro del TTL no repite la sonda; force=true sí', async () => {
  let t = 1_000_000
  const calls = []
  const h = createHealthChecker({ env: ENV, now: () => t, fetchImpl: fakeFetch({ supabase: 200, generativelanguage: 200 }, calls) })
  await h.check(); await h.check()
  assert.equal(calls.filter(c => c.url.includes('generativelanguage')).length, 1)
  t += GEMINI_TTL_MS + 1
  await h.check()
  assert.equal(calls.filter(c => c.url.includes('generativelanguage')).length, 2)
  await h.check({ force: true })
  assert.equal(calls.filter(c => c.url.includes('generativelanguage')).length, 3)
})
