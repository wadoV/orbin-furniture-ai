# Fase 4 · Ronda 4B — Persistencia de los diseños del dueño en el servidor

Rama `fase4-ronda4b-persistencia` (desde main) · Modelo: Sonnet 5.5 · Push: NO (lo hace Eduardo).

## 1. Diagnóstico (T1) — causa raíz

**Resumen:** el servidor está bien. Con una cuenta real guarda con su `user_id`, lista solo lo propio y borra solo lo propio (probado con 5 tests nuevos, sin tocar `server/src`). Las roturas están en el cliente y en la configuración con la que se guardó en octubre.

| # | Rotura | Dónde | Evidencia |
|---|--------|-------|-----------|
| R1 | **Fallo silencioso**: ante 401 / 503 / red / 500, `saveViable` guardaba un registro `local:<ts>:<rand>` en `localStorage` y lo devolvía como éxito. Viewer3D mostraba «Guardado en la Galería». | `client/src/api/viableStore.js` (`saveViable`, bloque `catch`, comentario «503 / red / 500 → fallback de transporte a localStorage») | Los 5 diseños propios del dueño tienen id `local:` y el servidor tiene 0 filas suyas: es exactamente la huella de este camino. |
| R2 | **Dos caminos de guardado distintos**: `ResultPanel.handleSave` llamaba a `api.saveViableDesign` directo (sin pasar por el store). | `client/src/components/ResultPanel.jsx` (`handleSave`) | Un camino guardaba con fallback local y el otro no. |
| R3 | **Octubre se guardó con el modo demo activo**: `VITE_DEMO_MODE=true` / `DEMO_MODE=true`. Sin sesión Supabase, el token es `demo-local-token` → el servidor lo mapea a `dev-local-user` → `user_id = NULL` (`design.js`, `record.user_id = … !== 'dev-local-user' ? req.user.id : null`). Por eso las 36 filas legado no tienen dueño, y por eso `GET /viable` con la sesión real del dueño devuelve `designs: []` (filtra `eq('user_id', req.user.id)`). | `client/src/config/demoMode.js`, `client/src/api/client.js` (rama `DEMO_MODE`), `server/src/middleware/auth.js` (`demoBypassAllowed`), `server/src/routes/design.js` (POST `/save-viable`, GET `/viable`) | El informe del 2026-12-28 (`PLAN_FULL_DUENO`) documenta ambos flags en `true`; hoy `client/.env` tiene `VITE_DEMO_MODE=false` y `server/.env` `DEMO_MODE=false` con `SUPABASE_ANON_KEY` presente. |
| R4 | **`localStorage` es por navegador, no por cuenta**: lo guardado en `local:` nunca viajó al servidor, y no hay mecanismo para subirlo. | `viableStore.js` (`readLocal`/`writeLocal`) | — |

**No es causa** (verificado): la tabla (`viable_designs`: FK `user_id → auth.users ON DELETE SET NULL`, `user_id` nullable, CHECK `geometry_sane` y `status`; RLS con acceso solo vía service key) acepta filas con `user_id` real; el borrado está acotado por dueño; el demo sigue sin filtrar.

**¿Cambia el alcance de T2/T3?** No. El servidor no necesita cambios; T2 es cliente + candados de servidor; T3 es una subida desde el cliente.

Límite conocido (no tocado): `GET /viable` tiene `.limit(50)`; con más de 50 diseños propios la lista se corta.

## 2. Fix (T2)

- `saveViable` (`viableStore.js`) ahora **solo** devuelve una fila que el servidor confirmó (con `id`). Todo fallo de transporte lanza `ViableSaveError` (código `AUTH_EXPIRED` / `STORAGE_UNAVAILABLE` / `NETWORK` / `SAVE_FAILED`), traducido ES/PT/EN en `engine/apiErrors.js`, con texto explícito «NO se guardó». El rechazo del guard (400 / NOT_VIABLE) sigue siendo `ViabilityError`, como antes.
- Camino único: `ResultPanel` pasa por `saveViable`; `Viewer3D` muestra el error localizado en vez de «Guardado».
- El servidor se guarda con el `user_id` de la cuenta, parametric + snapshot + metadata (mismo contrato que las filas legado: sin cambios en `server/src`).
- **Decisión:** lo guardado en el servidor **no se copia** a `localStorage`. El almacenamiento local es por navegador y mezclaría cuentas en un equipo compartido. `localStorage` queda como caché de lo que ya había (semillas, `local:`) y como respaldo de lectura si el servidor no responde. Nada local se borra ni se pisa.
- Perfil demo: sin cambios (sigue sin filtro por usuario y ve las 36 filas legado; cubierto por test).
- Lógica pura en `client/src/lib/viableSync.js` (testeable sin red).

## 3. Subida única de lo local (T3)

Acción **explícita y visible**: en la Galería aparece una franja que distingue los dos grupos («Hay 8 diseño(s) para subir: 5 tuyo(s), guardados solo en este navegador, y 3 ejemplo(s) antiguo(s) que adoptás como tuyo(s)») con el botón **Subir a mi cuenta** (no corre sola en el login: subir datos sin que el dueño lo vea es la opción más frágil). Idempotente por dos vías: (a) mapa `orbin:viableUploadMap` `{id local → id servidor}`, persistido tras cada subida; (b) si el mapa se perdió y el servidor ya tiene la misma fila (nombre + parámetros), la adopta sin duplicar. El id local queda registrado en el mapa y la entrada local no se borra (solo se oculta del listado una vez subida, para no verla doble).

| Grupo | Cantidad | Qué hace la subida | Recomendación |
|-------|----------|--------------------|---------------|
| Diseños propios `local:` (octubre 2026) | 5 | **Se suben como suyos** | Subir. |
| Semillas de código (catálogo) | 9 | **No se suben**: son catálogo, no diseños del usuario | No subir como filas del dueño. |
| Semillas legado `demo-seed-v1` (Balcão Cozinha 1200, Aéreo Banheiro 600, Ropero Casal 900) | 3 | **Se suben como suyas** (ajuste del 2026-12-29, ver «Decisión del dueño»). Antes de la decisión no se subían | Resuelto: el dueño las adopta. |

Si el servidor rechaza alguno (p. ej. el guard lo considera no viable hoy), queda en «fallidos», no se pierde y se puede reintentar.

## 4. Pruebas y gates (T4)

- Servidor, nuevo `server/src/routes/viablePersistencia.test.js` (5): sin sesión → 401; cuenta A guarda (con su `user_id`, `parametric_json` y `snapshot_json`); A lo lista y B no; B no puede borrar lo de A, A sí; el perfil demo ve el legado y no borra filas de cuentas reales.
- Cliente, nuevo `client/src/lib/viableSync.test.mjs` (14): fallo no silencioso (401/503/red/500/sin id), rechazo del guard intacto, mensajes ES/PT/EN, clasificación 5 propios + 3 legado subibles / 9 catálogo fuera, subida idempotente (8 filas, no 16), adopción del gemelo, reintento tras fallo parcial.

| Gate | Resultado |
|------|-----------|
| Servidor | **943/943** (938 + 5), 0 fallos, 0 conocidos (por tramos: ai+health 67 · routes 129 · engine 439 + 308) |
| Cliente | **258/258** (244 + 14) |
| Candados `formularioTopologia` + `determinismoEdicion` | 13/13 |
| Dorado $ 256,15 / $ 292,14 | intacto: no se tocó motor ni servidor; los tests de precio pasan dentro de los 258 |
| `verify-integrity` | BLINDAJE OK |
| Build | OK |

## 5. Verificación en vivo (para Céu con el dueño)

Requisito: `client/.env` con `VITE_DEMO_MODE=false` y `server/.env` con `DEMO_MODE=false` + `SUPABASE_ANON_KEY`; entrar con la cuenta del dueño.

1. Abrir la Galería. **Se espera:** la franja anuncia **8 para subir: 5 tuyos + 3 ejemplos antiguos adoptados**.
2. En la consola del navegador, con la sesión del dueño: `GET /api/designs/viable`. **Se espera:** `designs: []` (el punto de partida: 0).
3. Pulsar **Subir a mi cuenta**. **Se espera:** mensaje «8 diseño(s) subidos a tu cuenta» y la franja desaparece por completo (el aviso de ejemplos antiguos ya no aparece).
4. Repetir el paso 2. **Se espera:** `designs` con **8** filas (N = 8).
5. Pulsar **Subir** otra vez o recargar. **Se espera:** no hay botón (0 pendientes) y el paso 2 sigue devolviendo 8 (sin duplicados).
6. Abrir un diseño en el visor y guardarlo con un nombre nuevo. **Se espera:** «Guardado en la Galería»; el paso 2 devuelve 9.
7. Recargar la app (F5) y abrir la Galería. **Se espera:** los 9 aparecen (vienen del servidor).
8. Cerrar sesión, entrar con **otra** cuenta y abrir la Galería. **Se espera:** no ve los 9 del dueño.
9. Prueba de fallo no silencioso: con la sesión del dueño, cortar el servidor (o poner el navegador en offline) e intentar guardar. **Se espera:** mensaje rojo «NO se guardó»; no aparece nada nuevo en la Galería.
10. Borrar uno de los 6 desde la Galería y repetir el paso 2. **Se espera:** 8 filas; las 36 filas legado siguen en la tabla.

## Decisión del dueño (2026-12-29)

El dueño adopta como **suyas** las 3 semillas legado `demo-seed-v1` (Balcão Cozinha 1200, Aéreo Banheiro 600, Ropero Casal 900), igual que los 5 diseños `local:`. La subida de la Galería las incluye en la misma tanda (**8 en total**); la franja distingue «tuyos guardados en local» de «ejemplos antiguos que adoptás como tuyos» antes de subir. Misma idempotencia (mapa local→servidor + adopción del gemelo), nada local se borra, y la entrada local se oculta una vez subida. Las 9 semillas de código siguen fuera. El servidor no cambia (943).

Nota: la clasificación toma como «legado» toda entrada local que no sea `local:` ni una semilla de código vigente. La franja se calcula al abrir la Galería, antes de que `ensureDemoSeed` reescriba el almacenamiento local.

## 6. Observaciones fuera de alcance

- Supabase advisor: `b2b_leads`, `nurture_tasks`, `rrss_pillars`, `rrss_posts` tienen RLS desactivado y son accesibles con la clave anónima. No se tocó; conviene una ronda aparte.
- `GET /viable` con `.limit(50)` (ver §1).
- Los archivos sueltos de siempre quedan fuera de todo commit.
