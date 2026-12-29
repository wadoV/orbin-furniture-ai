# Seguridad · RLS en las 4 tablas expuestas de Supabase (2026-12-29)

Rama `seguridad-rls-tablas` (desde main) · Modelo: Sonnet 5.5 · Push: NO (lo hace Eduardo).
Alcance: SOLO los 4 CRITICAL «RLS Disabled in Public» (`b2b_leads`, `nurture_tasks`, `rrss_pillars`, `rrss_posts`).

## 1. Mapa de accesos (T1) — antes de tocar nada

Estado medido en la base (proyecto `orbin`, solo lectura):

| Tabla | RLS | Políticas | Privilegios de `anon` | Privilegios de `authenticated` | Filas |
|-------|-----|-----------|----------------------|-------------------------------|-------|
| `b2b_leads` | **no** | 0 | SELECT + INSERT (y el resto) | SELECT + INSERT | 7 |
| `nurture_tasks` | **no** | 0 | ídem | ídem | 3 |
| `rrss_pillars` | **no** | 0 | ídem | ídem | 3 |
| `rrss_posts` | **no** | 0 | ídem | ídem | 0 |

Es decir: con la clave anónima (la que viaja en el cliente) se podía **leer y escribir** todo, incluidos los datos de contacto de `b2b_leads`.

Quién las usa **dentro del repo** (búsqueda en todo lo versionado, `git grep`): **nadie**. Las únicas menciones son las migraciones que las crean (`009`–`012`) y, en `claude/`, este tema.

| Superficie | Lee / escribe estas tablas | Clave |
|------------|---------------------------|-------|
| `server/src` (rutas, jobs, middleware) | No | — |
| `client/src` (incl. `LandingPage.jsx`: sin formulario de captura hacia Supabase) | No | — |
| `.github/workflows/backup-db.yml` | `pg_dump` de toda la base por `DB_URL` (conexión directa de Postgres, no pasa por la API REST) | rol de Postgres, no afectado por RLS |
| `server/n8n_pricing_workflow.json` | No toca estas tablas (flujo de precios; usa credencial `supabaseApi` para otra cosa) | — |
| Logs de la API de Supabase (últimas 24 h) | 0 peticiones a estas tablas | — |

Interpretación: el esquema `b2b_leads` → `nurture_tasks` (nurture / listener) y `rrss_*` (marketing) corresponde a automatizaciones **externas al repo** (n8n u otro orquestador) que escriben con la clave de servicio. **No se puede demostrar desde el código** con qué clave lo hacen: es el único riesgo residual (ver §2) y se verifica con un chequeo manual de la credencial de n8n.

Conclusión T1: no hay ningún flujo público legítimo que necesite `anon`, ni ningún uso con sesión de usuario. Por tanto: **anon sin ningún acceso, authenticated sin ningún acceso, service role con acceso completo**.

Destino propuesto (no se borra nada en esta ronda): estas 4 tablas son backend de marketing/ventas sin consumidor en la app. Cuando se confirme qué automatización las usa, moverlas a un esquema no expuesto por la API (p. ej. `private`) para que dejen de ser superficie REST.
