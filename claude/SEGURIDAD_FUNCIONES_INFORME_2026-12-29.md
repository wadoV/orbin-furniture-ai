# Seguridad — cierre de funciones SECURITY DEFINER (migración 015)

**Rama:** `seguridad-funciones-definer` (desde `main`) · **Push:** NO · **Base real:** proyecto `orbin` (fqbqdsmwnulvbysqukam) · **Aplicada:** 2026-12-29

## 1. Quién llama hoy (T1)

| Función | Llamador | Clave | ¿Anon/usuario legítimo? |
|---|---|---|---|
| `increment_ai_usage` | `server/src/middleware/planLimits.js` (`admin.rpc`), tras `requireAuth` | `SUPABASE_SERVICE_KEY` (service_role) | No. Cliente: 0 referencias |
| `set_feedback_user_id` | Trigger `trg_beta_feedback_user` sobre `beta_feedback`. Nadie la invoca por RPC | — | No. Postgres comprueba EXECUTE al CREAR el trigger, no al dispararlo |
| `set_updated_at` | Trigger (001); no es SECURITY DEFINER | — | — |

Ningún flujo legítimo usa anon/authenticated → el cierre no necesitó rediseño. GRANT final: solo `service_role` (+ dueño `postgres`).

### ⚠️ Hallazgo colateral (NO corregido, decisión tuya)
La función **desplegada no es la del repo**. Real: `increment_ai_usage(p_user_id uuid, p_day_key date)` sobre `ai_usage(day_key, request_count)`, creada a mano en el panel. Repo (`008_create_ai_usage.sql`, nunca aplicada): `(uuid, date, text)` sobre `ai_usage(day, count, last_feature)`. `planLimits.js` llama con `p_day` y `p_feature`, que no existen en la real → la RPC falla → `planLimits` entra en fail-open. `ai_usage` tiene 0 filas: **la cuota gratuita no rige hoy en producción** (ya era así antes de 015; 015 no lo cambia). Encenderla es decisión de producto (los usuarios free empezarían a recibir 403): alinear el servidor a la función real, o la función a la 008. 015 opera sobre todas las sobrecargas, así que cubre cualquiera de las dos salidas.

## 2. Migración
`server/supabase/migrations/015_security_definer_functions_lockdown.sql` (idempotente). Para las 3 funciones: `ALTER FUNCTION … SET search_path = ''` (los cuerpos ya califican `public.`/`auth.`). Para `increment_ai_usage` y `set_feedback_user_id`: `REVOKE EXECUTE … FROM PUBLIC, anon, authenticated` + `GRANT EXECUTE … TO service_role`. Se aplicó con `apply_migration` (nombre `security_definer_functions_lockdown`), tras ensayo completo dentro de una transacción revertida.

## 3. Pruebas antes / después
| Prueba | Antes | Después |
|---|---|---|
| RPC `increment_ai_usage` con clave anon (UUID inexistente) | Ejecuta: 409, FK `ai_usage_user_id_fkey` | **401 `42501 permission denied for function increment_ai_usage`** |
| `has_function_privilege` anon / authenticated / service_role | t / t / t | **f / f / t** (increment y set_feedback) |
| `proconfig` (search_path) | null en las 3 | `search_path=""` en las 3 |
| service_role `increment_ai_usage` ×2 (ensayo, revertido) | — | 1.º y 2.º → 2 ✔ con search_path vacío |
| INSERT en `beta_feedback` como authenticated (ensayo, revertido) | — | OK: el trigger sigue disparando |
| `ai_usage` filas | 0 | 0 (no quedó nada escrito) |

Sin la service key en esta sesión, el camino real del servidor se verificó como `service_role` por SQL, no por HTTP.

## 4. Advisor (seguridad, tras aplicar)
Ya no aparecen «Public Can Execute SECURITY DEFINER Function», «Signed-In Users Can Execute SECURITY DEFINER Function» ni «Function Search Path Mutable». Restan solo: `rls_enabled_no_policy` (INFO: `ai_usage`, `promo_redemptions`, intencional — solo service_role) y `auth_leaked_password_protection`, fuera de alcance.

## 5. Rollback
```sql
ALTER FUNCTION public.increment_ai_usage(uuid, date) RESET search_path;
ALTER FUNCTION public.set_feedback_user_id() RESET search_path;
ALTER FUNCTION public.set_updated_at() RESET search_path;
GRANT EXECUTE ON FUNCTION public.increment_ai_usage(uuid, date) TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_feedback_user_id() TO PUBLIC, anon, authenticated;
```
(Reabre el hallazgo; solo si algo legítimo dependiera de anon.)

## 6. Candados y gates
- `server/src/routes/functionsMigration.test.js` (7, en el gate): 3 funciones cubiertas, REVOKE, service_role conserva, ningún GRANT a anon/authenticated/PUBLIC, search_path fijo, migraciones posteriores no reabren, y toda DEFINER versionada nueva debe fijar search_path.
- `server/src/integration/functions.integration.js` (opt-in): `FUNCTIONS_INTEGRATION=1 SUPABASE_URL=… SUPABASE_ANON_KEY=… node --test src/integration/functions.integration.js` → 2/2.

| Gate | Resultado |
|---|---|
| Servidor (`test-gate`) | 950 tests · 0 fallos · 0 conocidos. `minTests` 938 → 950 en `known-failures.json` |
| `verify-integrity` | OK |
| Candados formularioTopologia + determinismoEdicion | 13/13 |
| Dorado | intacto (sin cambios en motor ni cliente) |

## 7. Nota de ramas
`main` no contiene la 014 (vive en `seguridad-rls-tablas`, sin mergear). Esta rama sale de `main` como se pidió: 015 es independiente de 014. Al mergear ambas, `minTests` y `known-failures.json` pueden pedir reconciliar el conteo (la rama RLS suma 5 tests propios).
