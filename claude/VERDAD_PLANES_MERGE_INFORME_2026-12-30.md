# Merge de la ronda «Verdad de planes» a main + aplicación de la migración 016

**Fecha:** 2026-12-30 · **Push:** NO (lo hace Eduardo) · **Estado:** merge hecho, 016 aplicada y verificada.

## 1. Merge

| Dato | Valor |
|---|---|
| Merge commit | `f9091e2` — «merge: Verdad de planes (cuota de IA real, BOM completo, fondo honesto, compuertas CAD)» |
| Padre 1 (main previo) | `57c6a3f` |
| Padre 2 (verdad-de-planes) | `b7bb9d1` |
| Respaldo | rama `backup/main-pre-merge-verdad-planes-2026-12-30` → `57c6a3f` |
| Conflictos | ninguno |
| Diff | 25 archivos, +742 / −154 (el declarado) |

Incidente de proceso (sin efecto en el resultado): el primer `git checkout main` dejó el árbol a medio cambiar porque esta máquina no permite que git borre archivos hasta que se aprueba. Se aprobó el borrado para el repo, se verificó por hash que los 7 archivos sobrantes eran idénticos a los commiteados en la rama, se restauró main limpio con `reset --hard` (todo estaba commiteado) y el merge se hizo desde `57c6a3f` exacto. El suelto `claude/evidencia_fase1/_harness/door798.response.json` se guardó antes y se restauró después tal cual.

## 2. Gates sobre el árbol mergeado (HEAD = `f9091e2`)

| Gate | Resultado | Dónde corrió |
|---|---|---|
| Servidor `test:ci` | **968 tests · 0 fallos · 0 conocidos** (minTests 968) | copia local `git archive` de `f9091e2` |
| Cliente `npm test` | **269/269** | repo |
| Candados formularioTopologia + determinismoEdicion | **13/13** | repo |
| `verify-integrity` | **OK** | repo |
| Build estándar (`vite build`) | **OK** | copia local |

Nota: el mount de Windows es demasiado lento para el gate del servidor (>180 s por llamada), así que ese gate y el build corrieron sobre una exportación limpia del commit mergeado, con el esbuild de Linux y `client/node_modules` enlazado. Un primer intento sin esbuild dio 944 tests (falla de entorno, no de código); con el entorno completo da 968/0/0.

## 3. Migración 016 (`ai_usage_quota_truth`) — proyecto `orbin` (`fqbqdsmwnulvbysqukam`)

Aplicada con `apply_migration` (versión `20261230150315`), mismo método que 014/015.

| Verificación | Resultado |
|---|---|
| (a) `increment_ai_usage(p_user_id uuid, p_day_key date)` y `get_ai_usage(p_user_id uuid, p_day_key date)` con la definición de la 016, `SECURITY DEFINER`, `search_path=""` | ✅ ambas, devuelven integer y usan `request_count` |
| (b) `has_function_privilege` | ✅ anon = falso, authenticated = falso, service_role = verdadero (en ambas) |
| (c) sobrecarga fantasma `(uuid, date, text)` | ✅ ya no existe (solo queda la firma de 2 parámetros) |
| (d) Advisor | ✅ sin hallazgos nuevos. Seguridad: los mismos 3 de antes (RLS sin políticas en `ai_usage` y `promo_redemptions`, protección de contraseñas filtradas). Rendimiento: mismos 4 tipos y mismos conteos (4 · 8 · 11 · 1), ninguno sobre `ai_usage` |

Antes de aplicar, `get_ai_usage` no existía en la base real y `increment_ai_usage` ya tenía la firma de 2 parámetros (creada a mano), por eso la RPC del código fallaba y la cuota no regía.

## 4. Lo que falta (Eduardo)

1. `git push` de main.
2. Reiniciar/desplegar los procesos del servidor: **hasta ese deploy el código viejo sigue corriendo y la cuota no rige**. A partir de él: free = 5 usos de IA por día UTC, después 403.
3. Rollback de la 016: ver `claude/VERDAD_PLANES_INFORME_2026-12-30.md` §T1.

## 5. Fuera de todo commit

Sueltos intactos: `claude/evidencia_fase1/_harness/door798.response.json` (modificado), `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.
