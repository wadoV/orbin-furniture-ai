# Plan completo para la cuenta del dueño — informe

Fecha: 2026-12-28 · Alcance: Tarea 1 (mapa), Tarea 2 (desbloqueo), Tarea 3 (tests en vivo) · Push: NO

## 0. Resumen ejecutivo

- **La cuenta real del dueño ya está en `enterprise`.** `ejvm280890@gmail.com` tiene `app_metadata.plan = enterprise` en Supabase (la base tiene 3 usuarios: 2 `free`, 1 `enterprise`; **no existe ningún usuario `pro`**).
- **El «PRO» que bloquea Etiquetas y G-code no es una cuenta**: es el perfil `Demo Taller` (plan `pro`, rol `admin`), que se activa porque `client/.env` tiene `VITE_DEMO_MODE=true` y `server/.env` tiene `DEMO_MODE=true`. No tiene fila en Supabase.
- Decisión de Eduardo (2026-12-28): **cuenta real, sin tocar código ni planes**. No se modificó ninguna compuerta ni ningún dato de plan.
- Los tests en vivo se hicieron con la sesión real del dueño sobre la app real: las 8 exportaciones se generaron y están en `claude/evidencia_plan_full/`. El perfil Pro sigue viendo Etiquetas y G-code cerrados.
- Hallazgo de producto principal: **todas las compuertas de exportación son solo visuales** (§1.3).

## 1. Tarea 1 — Mapa de compuertas por plan

### 1.1 Fuente única de la verdad

| Pieza | Dónde | Qué hace |
|---|---|---|
| Dato del plan | Supabase `auth.users.app_metadata.plan` (`free` / `pro` / `enterprise`) | Solo escribible con service_role. Nunca `user_metadata`. |
| Lectura en cliente | `client/src/context/UserContext.jsx` → `planFromSession()` | Plan desconocido o sin sesión = `free`. |
| Tabla de beneficios | `client/src/context/UserContext.jsx` → constante `PLANS` | Define `maxModules`, `aiChat`, `thicknesses`, `exportPDF`, `exportCSV`, `exportCNC`, `exportBOM`. Los flags `canExportPDF/CSV/CNC/BOM`, `canUseChat`, `canAddModule`, `allowedThicknesses`, `isFree/isPro/isEnterprise` salen de aquí. |
| Lectura en servidor | `server/src/middleware/auth.js` → `requireAuth` / `optionalAuth` | `req.user.plan = app_metadata.plan \|\| 'free'`, validando el JWT contra Supabase en cada request. |
| Escritura del plan | `server/src/routes/billing.js` → `upgradeUserPlan()` (webhook Stripe/MP, `/redeem-promo`, `/downgrade-free`) y `server/scripts/set-user-plan.js` | Mismo efecto: merge en `app_metadata.plan` vía service_role. |
| Perfil demo (cliente) | `client/src/config/demoMode.js` → `DEMO_TALLER_USER` | `plan: 'pro'`, `role: 'admin'`; sin Supabase. |
| Perfil demo (servidor) | `server/src/middleware/auth.js` → `DEV_USER` | `plan: 'pro'`, `role: 'admin'`; con `DEMO_MODE=true` o fuera de producción. |

### 1.2 Mapa: función → nivel → dónde se controla → visual o servidor

| Función | Nivel mínimo | Dónde se controla | ¿Visual o servidor? |
|---|---|---|---|
| Plano Ejecutivo 2D (PDF) | Pro | `PLANS.*.exportPDF` → `canExportPDF`; `ExportPanel.jsx` L827 | **Solo visual** (PDF generado en el navegador con jsPDF) |
| Plano de Montaje y Plano de conjunto (PDF) | Pro | `canExportPDF`; `ExportPanel.jsx` L853 | **Solo visual** |
| Lista de Cortes (CSV) | Pro | `PLANS.*.exportCSV` → `canExportCSV`; `ExportPanel.jsx` L883 | **Solo visual** |
| Etiquetas térmicas 60×40 con QR | Enterprise | `PLANS.*.exportBOM` → `canExportBOM`; `ExportPanel.jsx` L906 (`LockedBtn tier="Enterprise"`) | **Solo visual** |
| G-code CNC | Enterprise | `PLANS.*.exportCNC` → `canExportCNC`; `ExportPanel.jsx` L972 (en Pro se pinta un `<div>` sin acción) | **Solo visual** (`CNCAdapter` en `engine/exportAdapters.js`, cliente) |
| BOM | Enterprise (nominal) | `exportBOM`. **No existe una exportación BOM propia en el código**: el flag solo protege el botón de Etiquetas. Lo más parecido a un BOM es la Lista de Cortes CSV (Pro). | **Solo visual** |
| DXF, SketchUp (.dae) | Ninguno | `ExportPanel.jsx` L934 y L949, sin condición | **Sin compuerta, ni en `free`** |
| Optimizar Nesting (estadística en pantalla) | Ninguno | `ExportPanel.jsx` L986, sin condición | **Sin compuerta, ni en `free`** |
| Chat con IA (panel) | Pro | `PLANS.*.aiChat` → `canUseChat`; `App.jsx` L1178 → `ChatPanel.jsx` L140 (`planLocked`) | Panel: **visual**. Backend: cuota diaria (fila siguiente) |
| Cuota de IA por día | `free` = 5/día; Pro y Enterprise ilimitado | `server/src/middleware/planLimits.js` (`PLAN_LIMITS`), montado en `routes/design.js` L36 (solo si hay lenguaje natural), `routes/chat.js` L107 y L394; contador en Supabase (RPC `increment_ai_usage`) | **Servidor** (fail-open si el contador cae) |
| Análisis de espacio por visión (`/api/vision/analyze-space`) | Ninguno | `routes/vision.js` L8: solo `requireAuth` | **Sin compuerta de plan** (solo rate-limit por IP) |
| Límite de módulos (`free` ≤ 3) | Pro | Cliente: `canAddModule` en `App.jsx` L411, L646, L675. Servidor: `routes/projects.js` L80 | Cliente **visual**; servidor **real pero solo en `POST /projects/save`** (`generate` no cuenta módulos) |
| Espesores 15 y 25 mm (`free` solo 18) | Pro | `PLANS.*.thicknesses`; `InputPanel.jsx` L543 y L626 (`isFree`) | **Solo visual**: no hay control de servidor |
| Insignia de plan, aviso «exclusivos do plano Industrial/Empresa», menú de upgrade | — | `ExportPanel.jsx` L731, `Header.jsx` L98 y L332, `UpgradePrompt.jsx` | Visual (informativo) |
| Cambio de plan (checkout, promo, downgrade) | — | `routes/billing.js` | Servidor |
| Modo demo | — | `VITE_DEMO_MODE` (cliente) y `DEMO_MODE` (servidor) | Sustituye al usuario por el perfil Demo Taller (Pro) |

### 1.3 Riesgo de producto (anotado, sin reescribir el modelo de planes)

1. **Las compuertas de PDF, CSV, Etiquetas y G-code son puramente visuales.** Todo ese código corre en el navegador del cliente; el servidor no participa en la exportación. Un cliente con conocimientos mínimos puede llamar a `exportDesign` o `generateEtiquetasPDF` desde la consola y saltarse el plan. Cerrar esto de verdad exigiría mover la generación al servidor con `req.user.plan`, que es un cambio de arquitectura fuera de esta tarea.
2. **DXF, SketchUp y Nesting no tienen compuerta**: un usuario `free` ya los obtiene hoy. Decisión de negocio pendiente: ¿es intencional?
3. **Espesores y chat dependen casi por completo del cliente** (solo la cuota de IA diaria es de servidor).
4. **`/api/vision/analyze-space` consume IA sin cuota de plan.**

## 2. Tarea 2 — Desbloqueo: mecanismo usado y cuenta

### 2.1 Cuenta del dueño (identificada desde el sistema)

| Campo | Valor |
|---|---|
| Email | `ejvm280890@gmail.com` (la misma que la memoria de auth de Orbin documenta como la cuenta de pruebas de Eduardo) |
| User id | `170da6d6-05c8-4700-93df-b8b3541cd358` |
| Proveedores | email y Google |
| `app_metadata.plan` | **`enterprise`** (ya lo era antes de esta tarea) |
| Stripe | sin suscripción ni customer: no hay un webhook que pueda bajarla de plan |
| Creada | 2026-06-27 |

Conteo de usuarios en el proyecto Supabase que usan client y server (mismo proyecto): 3 en total, `free` 2, `enterprise` 1.

### 2.2 Qué se hizo y qué no

- **Mecanismo: opción 1 (el plan es un dato).** La cuenta ya estaba en el nivel máximo por el camino real (`app_metadata.plan`, que escribe `upgradeUserPlan()` / `set-user-plan.js`). No hizo falta ninguna escritura.
- **No se tocó ninguna compuerta, constante, `.env` ni fila de Supabase.** No se agregó ninguna «anulación de dueño» ni puerta trasera.
- **Por qué no se hizo la anulación para el perfil demo:** `Demo Taller` es el perfil que ven los talleres en las demos del piloto. Darle `enterprise` cambiaría lo que ven los clientes. Eduardo eligió la opción de cuenta real (decisión del 2026-12-28).

### 2.3 Cómo ver todo desbloqueado en la app local

La causa del bloqueo es el modo demo, no el plan. Para entrar como dueño hay que apagar el demo y autenticarse con la cuenta real:

1. `client/.env`: `VITE_DEMO_MODE=false`.
2. `server/.env`: `DEMO_MODE=false` **y agregar `SUPABASE_ANON_KEY`** (mismo valor público que `VITE_SUPABASE_ANON_KEY`). Hoy falta en `server/.env` (sí figura en `.env.example`): con demo apagado, `requireAuth` responde 503 «Servicio de autenticación no disponible» a todo lo autenticado.
3. Iniciar sesión con `ejvm280890@gmail.com` (Google o email).

> Regla de equipo: **avisar a Jess antes de cambiar valores en `server/.env`.** En esta tarea no se editó ningún `.env`; las pruebas pasaron esas variables solo al proceso.
> Al volver a activar `DEMO_MODE=true` el piloto vuelve a Pro, que es lo esperado.

## 3. Tarea 3 — Tests en vivo (míos)

### 3.1 Método

- App real: servidor Express (puerto 3003) + cliente Vite, **con el modo demo apagado solo por variables de proceso** (`DEMO_MODE=false`, `VITE_DEMO_MODE=false`; ningún `.env` editado) y contra el Supabase real. Se ejecutó en una copia de trabajo de `client/` y `server/` (el repo no se tocó); código idéntico al commit actual.
- Navegador: Chromium headless (Playwright). Sesión: se generó una sesión de `ejvm280890@gmail.com` con el service_role (`generateLink` + `verifyOtp`, sin enviar email ni teclear contraseña; los tokens no se imprimieron ni se guardaron en el repo). Esto registra un inicio de sesión en esa cuenta.
- El navegador de la app de escritorio no puede abrir un `localhost` levantado por Claude, por eso se usó el Chromium headless.
- Flujo: abrir `/app` → insignia **ENTERPRISE** visible → generar 2 módulos con el motor real → pestaña Exportar → clic en cada exportación y captura de la descarga.

### 3.2 Archivos de exportación reales (cuenta del dueño, plan enterprise)

Carpeta: `claude/evidencia_plan_full/` (hashes SHA-256 en `_MANIFIESTO_sha256.txt`).

| Función | Archivo | Tamaño | Verificación del contenido | Resultado |
|---|---|---|---|---|
| Plano Ejecutivo 2D (PDF) | `01_plano_ejecutivo__plano-ejecutivo-proyecto-2mod-1798487370953.pdf` | 17.653 B | PDF válido. 2 pág. | OK |
| Plano de Montaje (PDF) | `02_plano_montaje__orbin-plano-module-1798487390128.pdf` | 415.604 B | PDF válido. 3 pág. | OK |
| Plano de conjunto (PDF) | `03_plano_conjunto__orbin-plano-conjunto-1798487408742.pdf` | 437.096 B | PDF válido. 2 pág. | OK |
| Lista de Cortes (CSV) | `04_lista_cortes_csv__lista-de-corte-orbin-1798487420291.csv` | 2.312 B | 22 líneas (cabecera + 20 piezas) | OK |
| Etiquetas térmicas 60×40 (PDF) | `05_etiquetas_termicas__etiquetas-termicas-ORB-6818EF48-1798487430766.pdf` | 89.801 B | PDF válido. 20 pág. | OK |
| DXF (AutoCAD) | `06_dxf__orbin-cad-1798487439154.dxf` | 6.265 B | DXF con SECTION/EOF. 84 entidades | OK |
| SketchUp (.dae) | `07_sketchup_dae__orbin-sketchup-1798487443386.dae` | 20.250 B | COLLADA válido. 20 geometrías | OK |
| G-code CNC (.cnc) | `08_gcode_cnc__orbin-cnc-1798487456388.cnc` | 2.649 B | 216 líneas. 161 movimientos G0–G3. cierra con M5/M30 | OK |
| Optimizar Nesting | `09_nesting_resultado_pantalla.txt` | — | 2 chapas necesarias · 51,4 % de aprovechamiento · 20 piezas · 48,6 % de desperdicio | OK |

Capturas: `dueno_enterprise_panel_exportar.png`, `dueno_enterprise_tras_exportar.png`, `dueno_enterprise_5_modulos_y_chat.png`. Resultados crudos: `_resultados_dueno.json`, `_resultados_otras_funciones_dueno.json`.

### 3.3 Otras funciones restringidas por el mapa (misma sesión)

| Función | Resultado |
|---|---|
| Espesores | El selector ofrece 15mm, 18mm, 25mm; con 25 mm el motor recibió espesor 25 en los 5 módulos |
| Más de 3 módulos | 5 módulos generados con 200 (contador en pantalla: 5 MÓD); sin modal de upgrade |
| Chat con IA (cuota de servidor) | Panel sin candado; `POST /api/chat/design` → 200, respuesta del agente recibida, sin cabeceras de límite (ilimitado) |

### 3.4 Contraste: perfil Pro (el «PRO» que bloqueaba) sigue cerrado

Misma app con el demo activo (`DEMO_MODE=true` / `VITE_DEMO_MODE=true`, como está hoy en tus `.env`), sin sesión Supabase:

| Elemento | Perfil Pro | Dueño enterprise |
|---|---|---|
| Insignia de cabecera | PRO | ENTERPRISE |
| Etiquetas térmicas | **Bloqueada** (`Etiquetas de Corte Térmicas — disponível no plano Enterprise`); el clic no descarga nada: True | Descarga PDF de 20 pág. |
| G-code CNC | **Cerrado**: solo aparece el bloque «CNC Ent.» sin acción; botón de exportar presente: False | Descarga `.cnc` |
| Aviso «exclusivos del plan Industrial/Empresa» | visible: True | no aparece |
| Plano PDF, CSV, DXF, DAE | habilitados (Pro) | habilitados |

Evidencia: `contraste_pro_panel_exportar.png`, `_resultados_contraste_pro.json`. No se pudo contrastar con una cuenta `free` real: las 2 cuentas `free` de la base no son de esta prueba y no se usaron.

### 3.5 Hallazgos de las pruebas

1. **Primer request autenticado en frío → 401.** `requireAuth` corta `supabase.auth.getUser` a los 3000 ms (`AUTH_TIMEOUT_MS`); desde este entorno la primera llamada lo excedió y el servidor respondió «sesión expirada»; el reintento pasó. En una red lenta un usuario real vería ese error.
2. **`server/.env` no define `SUPABASE_ANON_KEY`** (ver §2.3): con demo apagado todo lo autenticado devuelve 503 hasta agregarla. Verificar que el entorno de deploy sí la tenga.
3. **G-code con caracteres no ASCII en comentarios** (`·`, `Ó` en las líneas `;`). Algunos controladores CNC los rechazan; conviene normalizarlos a ASCII.
4. `server/.env` local trae `NODE_ENV=production` + `DEMO_MODE=true`: si ese archivo llegara a un deploy, cualquiera con `Bearer demo-token` sería `admin`/Pro. Confirmar que el deploy real tiene `DEMO_MODE` apagado o es intencional.

### 3.6 Candados

- **No se modificó ningún archivo fuente**, por lo que las suites quedan como estaban. Línea base medida antes de empezar: cliente **152/152 en verde**; servidor **864 tests, 8 fallos, exactamente los 8 conocidos** (`base_regrueso` ×7 y `exportAdapters` CSV ×1), `test-gate OK`.
- El dorado y las exportaciones de la Ronda 1 no cambian de comportamiento (no se tocó código).
- Sin claves i18n nuevas, por lo tanto sin paridad PT/ES/EN pendiente.
- Sin secretos en este informe ni en los commits. Los resultados JSON contienen el email de la cuenta y el id de usuario, que no son secretos.
- Push: **NO**.
