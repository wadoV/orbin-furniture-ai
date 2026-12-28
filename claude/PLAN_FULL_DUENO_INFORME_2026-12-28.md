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
