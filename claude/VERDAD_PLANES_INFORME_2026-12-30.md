---
fecha: 2026-12-30
rama: verdad-de-planes (desde main 57c6a3f)
push: NO — lo hace Eduardo
---
# Ronda «Verdad de planes» — informe

Decisiones del dueño tomadas por Céu (CEO), delegadas por Eduardo el 2026-12-30. Seis tareas, un commit por tarea, sin tocar el motor de precios.

| Tarea | Commit | Resultado |
|---|---|---|
| T1 cuota real | `c99e991` | La RPC registra filas, el contador incrementa, free recibe 403 al superar el límite |
| T2 BOM completo | `2b1abed` | Todo el herraje del diseño; sin precio marcado y fuera del total |
| T3 fondo honesto | `6990123` | «Montaje del fondo» ya no agrega paneles de tamponamiento |
| T4 compuertas CAD | `7b67baa` | DXF y SketchUp/DAE exigen Pro+ en la capa de capacidades |
| T5 visión | `4cdc3f4` | Mismo gate de cuota que el resto de la IA (ver matiz) |
| T6 higiene | `529d200` | `.gitignore`: `*.patch`, `*.bundle`, `_arrancar_*.bat` |

## T1 · Cuota real — salida elegida y por qué

**Estado real verificado (solo lectura sobre la base `orbin`):** tabla `ai_usage(id, user_id, day_key, request_count, created_at, updated_at)`, PK `id`, `UNIQUE (user_id, day_key)`, FK a `auth.users ON DELETE CASCADE`, RLS activa, **0 filas**. Función `increment_ai_usage(p_user_id uuid, p_day_key date)` con `search_path=''` (015). `get_ai_usage` no existe.

**Salida elegida: la migración redefine la función sobre la tabla real; la 008 queda superada.**
Motivo: la forma real ya está en producción, sin datos. Adoptar la forma de la 008 habría exigido renombrar columnas y rehacer PK y constraints en caliente por un beneficio nulo.

- `server/supabase/migrations/016_ai_usage_quota_truth.sql`: única definición versionada. Hace `CREATE TABLE IF NOT EXISTS` con la forma real, activa RLS, borra la sobrecarga fantasma `(uuid, date, text)` de la 008, define `increment_ai_usage(uuid, date)` y `get_ai_usage(uuid, date)` como `SECURITY DEFINER` con `search_path = ''`, y `REVOKE … FROM PUBLIC, anon, authenticated` + `GRANT EXECUTE … TO service_role`.
- `008_create_ai_usage.sql`: queda como stub documental (`SELECT 1;` + explicación de que está superada). Nunca se aplicó en producción, así que reescribirla no altera ningún historial real.
- `planLimits.js`: la llamada usa los parámetros reales (`p_user_id`, `p_day_key`). La etiqueta de la feature ya no viaja a la base (la función real no la tiene); queda en el log.
- **Nada de silencio:** todo fallo escribe en el log del servidor: `RPC_FAIL` (error de la RPC con código y mensaje), `RPC_BAD_RESULT` (respuesta nula o no entera; antes `Number(null)` contaba 0 y pasaba), `COUNTER_FAIL`, `NO_STORE` (antes `console.warn`, ahora `error`). El fail-open se conserva solo para esos errores inesperados.
- **Candado nuevo** `quotaTruth.test.js`: (a) compara los nombres de parámetros del código contra el SQL versionado; (b) un cliente falso que rechaza parámetros inexistentes (como PostgREST) alimenta el store real: el contador incrementa por uso, el free recibe 403 en el uso `LIMIT+1`, y el otro usuario arranca en 1; (c) los fallos quedan logueados. Los tests viejos inyectaban el contador ya resuelto, por eso el bug nunca se vio.
- **Validación del SQL:** la 016 se ejecutó en PGlite (Postgres WASM) partiendo del estado de producción (tabla y función reales, 015 aplicada) y partiendo de una base nueva (008 stub + 016): idempotente (dos pasadas), `increment` 1→2, `get_ai_usage` = 2, una sola fila, EXECUTE solo `service_role`, `search_path=""`. **No se aplicó a Supabase.**

⚠ **Aplicar la 016 y desplegar el servidor es lo que enciende el 403 para los free** (límite vigente: 5 por día UTC, sin cambios). Como la función desplegada ya tiene la firma real, el solo deploy del servidor ya activa el contador; la 016 deja el repo y la base como una sola verdad. Ambos pasos son de Eduardo/Céu.
Rollback: `git revert c99e991`; la base no cambia hasta que se aplique la 016, y aplicarla sobre producción solo redefine las funciones con el mismo cuerpo.

## T2 · BOM completo (D1)

El BOM exportaba 4 líneas (bisagras, correderas, manijas, pinos); el motor pide mucho más (`mod.hardware`).

- `bomData` mantiene `lines` (con precio, suman el total) y agrega `unpriced` (todo `mod.hardware` restante, agregado entre módulos por tipo+descripción+unidad). `bomRows`/CSV/PDF las muestran con «sin precio» (PT «sem preço», EN «no price») en precio unitario y total, y la nota del documento aclara que quedan fuera del total.
- **Total sin cambios:** sigue siendo `quote.hardware.total`. Dorado: $ 33,90 de herrajes, mismas líneas (3 correderas + 3 manijas), más confirmat ×24 marcado «sin precio».
- Decisiones de borde: `Puxador Barra` no se repite (ya lo cuenta la línea de manijas); `Bancada (externa)` (línea propia del presupuesto), `Canto ABS 2mm` (tapacanto) y `Usinagem CNC` (operación de taller) no son herraje y no entran.
- Gate del BOM sin cambios: Industrial (D2).

## T3 · Fondo honesto (D3)

`backMount: 'tamponamiento'` forzaba `tamponado:'both'` (dos paneles laterales). Ahora solo fija `backStyle:'nailed'` (fondo sobrepuesto) y **no agrega piezas**. Si el usuario no eligió tamponado, el fondo lleva tapacanto (regla existente) y el aviso `BACK_MOUNT_TAMPONAMIENTO_SIN_TAMPONADO` (ES/PT/EN, junto al control) lo explica y dice cómo cerrar el canto con «Tamponado». Si el usuario sí lo eligió, respeta su elección y el canto queda cerrado. Etiqueta de la opción actualizada en los 3 idiomas.
Aceptación cubierta por test: las 4 opciones sobre el mismo diseño dan el mismo conteo de piezas por tipo (25 en el dorado, ningún `tamponado`); lo único que cambia es la pieza del fondo (y, en `ranurado`, el despeje de correderas por la ranura, comportamiento previo). El dorado (`auto`) no se movió.
Cambio de contrato: el código de ajuste `BACK_MOUNT_TAMPONADO_ADDED` ya no existe; lo reemplaza el nuevo.

## T4 · Compuertas CAD

- Capa única: `client/src/config/planCapabilities.js` (módulo puro; `PLANS` se movió ahí y `UserContext` lo re-exporta). `exportDXF` y `exportDAE`: free ✗, pro ✓, enterprise ✓. BOM, CNC y etiquetas siguen solo en enterprise. Cuenta del dueño (enterprise): todo abierto, sin tocar planes de cuenta.
- Aplicación: botones bloqueados en `ExportPanel` (`LockedBtn`, nivel Pro) y `assertExportAllowed` dentro de `exportDesign` (sin plan = free, falla cerrado; cubre el alias `skp`).
- **Solo-front, y por qué:** DXF y DAE se generan por completo en el navegador y el servidor no expone ningún endpoint de exportación (ni DXF, DAE, BOM, CSV ni CNC). No hay punto del servidor donde poner la compuerta. Límite honesto: un usuario técnico puede saltarse una compuerta de cliente. Cerrarla de verdad exige que el servidor genere esos archivos; queda fuera de esta ronda.
- Tests existentes de exportación ahora pasan `plan: 'pro'`.

## T5 · La visión también cuenta

`/api/vision/analyze-space` ahora monta `requireAuth → checkPlanLimit('vision.analyze-space') → handler`: mismo store, mismo límite, mismo 403.
**Matiz que el brief no recogía:** hoy esa ruta devuelve 503 («en desarrollo para la V2.0») sin llamar a ningún proveedor; no consumía IA, solo estaba sin gate. Descontar cuota por un 503 sería cobrar por nada (misma regla que `/design/parse`), así que el gate descuenta solo cuando la ruta está activa (`setVisionEnabled(true)`, a encender junto con el handler al reactivar la V2.0). El candado `visionQuota.test.js` ata las dos cosas: sin consumo con la ruta apagada; con la ruta activa, descuento y 403 al superar el límite.

## T6 · Higiene

`.gitignore` suma `*.patch`, `*.bundle`, `_arrancar_*.bat`. Quedan fuera de todo commit: `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`, `_arrancar_api_node.bat`, `_arrancar_client.bat` (ahora ignorados) y la modificación suelta de `claude/evidencia_fase1/_harness/door798.response.json` (sin tocar).

## Gates

| Gate | Antes | Después |
|---|---|---|
| Servidor (`test:ci`) | 955 tests · 0 fallos · 0 conocidos | **968 · 0 · 0** (+13: quotaTruth 9, visionQuota 3, fondo +1) |
| Cliente (`npm test`) | 258 · 0 | **269 · 0** (+11: bomCompleto 6, planCapabilities 5) |
| Candados formularioTopologia + determinismoEdicion | 13/13 | **13/13** |
| `verify-integrity` | OK | **OK** |
| Build cliente | — | **OK** (`vite build`, 51 s) |
| Dorado | $ 256,15 / $ 292,14 | **intacto** (verificado en `labelsBom.test.mjs`) |

- `server/known-failures.json`: `minTests` 955 → 968 (el gate no puede retroceder).
- El build se corrió sobre una copia local sin `node_modules`: en el montaje de Windows de esta VM, Tailwind agota los descriptores de archivo (`EMFILE`). No es un fallo del código.

## Pendiente para Eduardo / Céu

1. Revisar y hacer push de la rama `verdad-de-planes`.
2. Aplicar la 016 en Supabase y desplegar el servidor: a partir de ahí los free reciben 403 tras 5 usos de IA por día.
3. Tras el deploy, comprobar que `select count(*) from ai_usage` deja de ser 0 con un uso real.
4. Decisión futura: ¿exportaciones DXF/DAE servidas por el servidor para una compuerta dura?
