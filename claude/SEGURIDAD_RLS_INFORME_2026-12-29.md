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

## 2. Migración y cómo se aplicó

- Archivo versionado: `server/supabase/migrations/014_rls_b2b_rrss_lockdown.sql` (commit `4ab6a36`), idempotente.
- Aplicada el 2026-12-29 a la base real (proyecto `orbin`) con la herramienta de migraciones de Supabase, con el mismo SQL del archivo (sin comentarios). Resultado: `success`.
- Qué hace, por cada una de las 4 tablas: `ENABLE ROW LEVEL SECURITY`; `REVOKE ALL … FROM anon, authenticated` (tabla y secuencia identity); política `service_role_all` (`FOR ALL TO service_role USING (true) WITH CHECK (true)`).

## 3. Políticas resultantes y rollback

| Tabla | RLS | Política | `anon` | `authenticated` | `service_role` |
|-------|-----|----------|--------|-----------------|----------------|
| `b2b_leads` | sí | `service_role_all` | sin acceso | sin acceso | completo |
| `nurture_tasks` | sí | `service_role_all` | sin acceso | sin acceso | completo |
| `rrss_pillars` | sí | `service_role_all` | sin acceso | sin acceso | completo |
| `rrss_posts` | sí | `service_role_all` | sin acceso | sin acceso | completo |

Medido tras aplicar (`has_table_privilege`): `anon` SELECT/INSERT = false, `authenticated` SELECT = false, `service_role` SELECT = true; las 7 filas de `b2b_leads` siguen intactas (la migración no toca datos).

Rollback por tabla: `ALTER TABLE public.<tabla> DISABLE ROW LEVEL SECURITY; GRANT ALL ON public.<tabla> TO anon, authenticated;`

Riesgo residual: las automatizaciones externas (n8n u otras) deben usar la clave de servicio. Si alguna usa la anónima, dejará de escribir. **Paso manual de Eduardo:** verificar que la credencial `supabaseApi` de n8n use la clave de servicio.

## 4. Pruebas

- `server/src/routes/rlsMigration.test.js` (5, en el gate normal): cubre las 4 tablas, RLS + revoke, ninguna política ni GRANT para anon/authenticated/PUBLIC, `service_role` completo, y que migraciones posteriores no reabran las tablas.
- `server/src/integration/rls.integration.js` (8, opt-in; `npm run test:integration` con `RLS_INTEGRATION=1`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`): SELECT e INSERT con la clave anónima contra las 4 tablas. Los INSERT llevan payload inválido (NOT NULL / FK) para no escribir nunca.
  - Antes de aplicar: SELECT → 200 (expuesto); INSERT → 400/409 (llegaba a las restricciones).
  - Después de aplicar: **8/8 rechazados con 401/403**.

## 5. Advisor tras aplicar (2026-12-29)

Ya no hay hallazgos CRITICAL ni ninguno sobre `b2b_leads`, `nurture_tasks`, `rrss_pillars` ni `rrss_posts`. Quedan 5 avisos fuera de esta ronda (4 WARN + 1 INFO): `rls_enabled_no_policy` (INFO: `ai_usage`, `promo_redemptions`), `function_search_path_mutable` (`set_updated_at`, `increment_ai_usage`, `set_feedback_user_id`), `anon_security_definer_function_executable` y `authenticated_security_definer_function_executable` (`increment_ai_usage`, `set_feedback_user_id`), `auth_leaked_password_protection`.

A destacar para la revisión del laboratorio: `increment_ai_usage(p_user_id, p_day_key)` es SECURITY DEFINER y ejecutable con la clave anónima vía `/rest/v1/rpc/…`; cualquiera podría incrementar el contador de IA de otro usuario.

## 6. Gates

| Gate | Resultado |
|------|-----------|
| Servidor | **948** tests · 0 fallos · 0 conocidos (943 + 5 nuevos; por tramos: 138 + 271 + 354 + 185) |
| Cliente | sin cambios (no se tocó) |
| Candados `formularioTopologia` + `determinismoEdicion` | 13/13 |
| Dorado ($ 256,15 / $ 292,14) | intacto: no se tocó motor ni cliente; solo migración SQL y tests |
