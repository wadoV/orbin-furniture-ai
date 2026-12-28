---
name: UX0_AUDITORIA_ESCRITORIO_2026-12-27
description: Fase UX-0 Orbin — auditoría de escritorio y accesibilidad desde el código (solo lectura). Contraste WCAG, layout ≥1280, foco, táctiles, truncados, checklist en vivo.
tipo: informe
fecha: 2026-12-27
---

# UX-0 — Auditoría de escritorio y accesibilidad (desde el código)

## 0. Base y método

- **Base verificada:** rama `main`, HEAD `90e1a6b` (`merge: fix/ci-blindaje-2026-12-27 (3feaec9) into main (9c0f911) — Tarea 9`). El repo estaba en `main`; no hizo falta frenar.
- **Árbol de trabajo:** 4 archivos sin seguimiento ya existentes y ajenos a esta fase (`_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`). No se tocó nada del repo. Este informe es la única escritura y **queda sin commitear**.
- **Contraste:** fórmula WCAG 2.x. Luminancia `L = 0.2126·R + 0.7152·G + 0.0722·B` con linealización sRGB (`c/12.92` si `c ≤ 0.03928`, si no `((c+0.055)/1.055)^2.4`). Ratio `(L1+0.05)/(L2+0.05)`. Los colores con alfa (`text-white/50`, `text-muted/60`, `bg-danger/10`) se mezclan antes sobre la superficie: `C = a·fg + (1−a)·bg`. Umbrales: 4.5:1 texto normal, 3:1 texto grande (≥24 px, o ≥18.66 px en negrita) y UI/componentes.
- **Tailwind:** `^3.4.4` (`client/package.json`). Tokens en `client/tailwind.config.js:7-16` y `client/src/index.css`.
- **Límites:** nada se ejecutó en navegador. Los tamaños táctiles son estimaciones por clases Tailwind (ícono + 2×padding, o `w-/h-` explícitos). Lo que depende de render real va a la checklist como «a verificar en vivo».
- **Superficie efectiva de cada texto:** el ratio depende del fondo real (anidación de `bg-*/NN`). Cuando un par aparece en un rango, la superficie exacta se confirma en vivo.

---

## 1. Contraste medido (WCAG)

### 1.1 Tokens reales

| Token | Hex | Origen |
|---|---|---|
| body | `#0D0D0D` | `index.css:9` |
| surface | `#1A1A1A` | `tailwind.config.js:7` |
| surface-2 | `#212121` | `tailwind.config.js:7` |
| surface-3 | `#2A2A2A` | `tailwind.config.js:7` |
| border | `#2E2E2E` | `tailwind.config.js:8` |
| primary / hover / dark | `#F5A623` / `#E8951A` / `#C47A0F` | `tailwind.config.js:9` |
| success / danger / warning | `#22C55E` / `#EF4444` / `#F59E0B` | `tailwind.config.js:10-12` |
| muted | `#6B6B6B` | `tailwind.config.js:13` |

**Hallazgo de tokens:** `bg-surface-1` (3 usos: `AIVisualStylist.jsx:34`, `ExportPanel.jsx:1019`, `ImageToParametricPanel.jsx:76`) y `bg-surface-4` (5 usos: `InputPanel.jsx:239,1182,1204`, `ResultPanel.jsx:209,260`) **no existen** en `tailwind.config.js:7`, que solo define `DEFAULT`, `2` y `3`. Tailwind no genera la clase: el elemento queda sin ese fondo (p. ej. el track de la barra de `ResultPanel.jsx:209`, el `hover:` de `InputPanel.jsx:239`). La superficie efectiva de esos textos es la del padre.

### 1.2 Texto atenuado `#6B6B6B` (`text-muted`) — FALLA en las 4 superficies

| Par | Ratio | Dónde se usa | ≥4.5:1 | ≥3:1 |
|---|---|---|---|---|
| `#6B6B6B` / `#0D0D0D` | **3.65** | 167 `text-muted`. Mayor uso: `ResultPanel` 21, `Header` 17, `AuthPages` 13, `InputPanel` 12, `GalleryCatalog` 11, `CutListTable` 11 | NO | sí |
| `#6B6B6B` / `#1A1A1A` | **3.27** | `.label` (`index.css:51`), `placeholder:text-muted` (`index.css:36`), títulos de tarjeta `.card` | NO | sí |
| `#6B6B6B` / `#212121` | **3.02** | `bg-surface-2` (14 usos) | NO | sí (justo) |
| `#6B6B6B` / `#2A2A2A` | **2.69** | pestañas inactivas `App.jsx:1322` (sobre `bg-surface-3`), chips y botones sobre `bg-surface-3` (27 usos) | NO | **NO** |
| `#6B6B6B` / `#353535` (surface-3 + `white/5`) | **2.30** | tabs inactivas `Header.jsx:312` y controles sobre `bg-white/5` | NO | NO |
| `#6B6B6B` / `#222222` (`surface-3/50` sobre surface) | **2.99** | `bg-surface-3/50` (12 usos) | NO | NO |

El criterio de «texto grande» no aplica: la app usa `text-[8px]` ×20, `text-[9px]` ×92, `text-[10px]` ×160 y `text-[11px]` ×80 (conteo global de clases, no solo de muted).

### 1.3 Variantes con alfa de muted y grises zinc (peores del sistema)

| Par | Ratio sobre `#0D0D0D` / `#1A1A1A` / `#2A2A2A` | Dónde |
|---|---|---|
| `muted/40` | 1.54 / 1.53 / 1.47 | `ChatPanel.jsx:335` (placeholder del input) |
| `muted/50` | 1.76 / 1.73 / 1.62 | `ExportPanel.jsx:482`, `GalleryCatalog.jsx:138,274,349`, `ResultPanel.jsx:77` |
| `muted/60` | 2.03 / 2.00 / 1.81 | `AuthPages.jsx:336`, `GalleryCatalog.jsx:209,242`, `ResultPanel.jsx:358` |
| `muted/70` | 2.37 / 2.26 / 2.02 | `GalleryCatalog.jsx:200,231`, `ResultPanel.jsx:89` |
| `muted/80` | 2.73 / 2.56 / 2.21 | `GalleryCatalog.jsx:209,278` |
| `text-zinc-500` `#71717A` | 4.02 / 3.60 / 2.97 (surface-3) | 36 usos: `InputPanel` 12, `ExportPanel` 12, `OnboardingWizard` 5, `LayerTree` 5 |
| `text-zinc-600` `#52525B` | 2.51 / 2.25 / 1.86 | `ExportPanel.jsx:789`, `OnboardingWizard.jsx:175,179,183,211` (sobre `#141414`: 2.38) |
| `placeholder:text-muted/50` | 1.76 (sobre `#0D0D0D`) | `GalleryCatalog.jsx:138` |

Ningún par con alfa de `muted` llega a 3:1 en ninguna superficie.

### 1.4 Texto blanco con alfa (`text-white/NN`)

| Par | Ratio sobre `#0D0D0D` / `#1A1A1A` / `#2A2A2A` | Dónde | 4.5:1 |
|---|---|---|---|
| `white/10` | 1.27 / 1.34 / 1.36 | `Viewer3D.jsx:2755` (ícono decorativo `Box`) | NO |
| `white/15` | 1.49 / 1.58 / — | `Viewer3D.jsx:2757` (**texto** de pista del estado vacío) | NO |
| `white/20` | 1.79 / 1.90 / 1.93 | `ImageToParametricPanel.jsx:134`, `LandingPage.jsx:393` | NO |
| `white/25` | 2.19 / 2.26 / 2.25 | `Viewer3D.jsx:2986`, `LandingPage.jsx:396` | NO |
| `white/30` | 2.65 / 2.73 / 2.65 | `Viewer3D.jsx:2756` (texto del estado vacío) | NO |
| `white/35` | 3.19 / 3.22 / — | `Viewer3D.jsx:2856` | NO |
| `white/40` | 3.81 / 3.83 / 3.58 | 4 usos | NO |
| `white/50` | 5.34 / 5.18 / 4.73 | 17 usos | sí |
| `white/60` | 7.25 / 6.90 / 6.18 | 13 usos | sí |
| `white/70` | 9.58 / 8.97 / 7.81 | 16 usos | sí |
| `white/80` | 12.48 / 11.40 / 9.68 | 23 usos | sí |

### 1.5 Texto principal (`text-white`, 234 usos)

| Par | Ratio | ≥4.5:1 |
|---|---|---|
| `#FFFFFF` / `#0D0D0D` | 19.44 | sí |
| `#FFFFFF` / `#1A1A1A` | 17.40 | sí |
| `#FFFFFF` / `#212121` | 16.10 | sí |
| `#FFFFFF` / `#2A2A2A` | 14.35 | sí |
| `#FFFFFF` / `#151518` (modales `Header.jsx:293`, `Viewer3D.jsx:3135`) | 18.22 | sí |

### 1.6 Ámbar `#F5A623`

| Par | Ratio | Dónde | ≥4.5:1 |
|---|---|---|---|
| ámbar / `#0D0D0D` | 9.59 | `text-primary` ×168 | sí |
| ámbar / `#1A1A1A` | 8.59 | idem | sí |
| ámbar / `#212121` | 7.94 | idem | sí |
| ámbar / `#2A2A2A` | 7.08 | idem | sí |
| ámbar / `#30281B` (`bg-primary/10` sobre surface) | 7.17 | chips `.chip`, badges | sí |
| **negro `#000` / `#F5A623`** | **10.36** | `.btn-primary` (`index.css:25`), `bg-primary text-black` ×31 (p. ej. `App.jsx:1322`, `Header.jsx:312`) | sí |
| negro / hover `#E8951A` | 8.75 | `hover:bg-primary-hover` | sí |
| negro / active `#C47A0F` | 6.14 | `active:bg-primary-dark` | sí |
| **blanco / `#F5A623`** | **2.03** | **sin usos detectados** (grep `text-white` junto a `bg-primary`: 0). Riesgo latente | NO |
| blanco / `#E8951A` | 2.40 | idem | NO |
| blanco / `#C47A0F` | 3.42 | idem | NO (3:1 sí) |

### 1.7 Éxito / aviso / peligro

| Par | `#0D0D0D` | `#1A1A1A` | `#212121` | `#2A2A2A` | Dónde |
|---|---|---|---|---|---|
| success `#22C55E` | 8.53 | 7.64 | 7.07 | 6.30 | `ValidationReport`, `ChatPanel` |
| warning `#F59E0B` | 9.05 | 8.10 | 7.50 | 6.68 | `ValidationReport`, `ConnectionBanner` |
| **danger `#EF4444`** | 5.16 | 4.62 | **4.28** | **3.81** | `MemoryPanel` ×4, `ValidationReport` ×3, `App.jsx` ×3, `ProjectsPanel` ×2, `InputPanel.jsx:1224` |
| danger sobre `danger/10` (`#2F1E1E`) | — | **4.21** | — | — | `ConnectionBanner.jsx:32`, `App.jsx:1347` |
| red-400 `#F87171` | 7.03 | 6.29 | 5.82 | 5.19 | 21 usos |
| blue-400 `#60A5FA` | 7.64 | 6.85 | 6.33 | 5.65 | 20 usos |
| amber-400 `#FBBF24` | 11.64 | 10.43 | 9.65 | 8.60 | 15 usos |
| green-400 `#4ADE80` | 11.15 | 9.99 | 9.24 | 8.24 | 5 usos |
| warning sobre `warning/10` (`#302719`) | — | 6.84 | — | — | banners de aviso |

`text-danger` (token) falla 4.5:1 sobre surface-2, surface-3 y sobre su propio fondo tintado; `text-red-400` sí cumple. Hay dos rojos en uso para el mismo significado.

### 1.8 Foco y bordes (UI, criterio 3:1)

| Par | Ratio | Origen |
|---|---|---|
| anillo `:focus-visible` `rgba(245,166,35,.7)` / `#0D0D0D` | 5.11 | `index.css:19` |
| idem / `#1A1A1A` | 4.82 | |
| idem / `#2A2A2A` | 4.24 | |
| borde de `.input-field:focus` `primary/60` / `#1A1A1A` | 3.88 | `index.css:35` |
| borde reposo `#2E2E2E` / `#1A1A1A` | **1.28** | `border` de `.input-field`, `.card`: el borde de un campo en reposo no llega a 3:1 (WCAG 1.4.11) |

### 1.9 Resumen — los 5 peores contrastes de texto medidos

| # | Par | Ratio | Dónde |
|---|---|---|---|
| 1 | `white/15` sobre `#0D0D0D` | **1.49** | `Viewer3D.jsx:2757` |
| 2 | `muted/40` sobre `#0D0D0D` | **1.54** | `ChatPanel.jsx:335` |
| 3 | `muted/50` sobre `#1A1A1A` | **1.73** | `GalleryCatalog.jsx:138,274,349`, `ResultPanel.jsx:77`, `ExportPanel.jsx:482` |
| 4 | `zinc-600` sobre `#2A2A2A` | **1.86** (2.25 sobre surface) | `ExportPanel.jsx:789`, `OnboardingWizard.jsx:175-211` |
| 5 | `muted/60` sobre `#0D0D0D` | **2.03** | `AuthPages.jsx:336`, `GalleryCatalog.jsx:209,242`, `ResultPanel.jsx:358` |

Con mayor huella (no el peor ratio): **`#6B6B6B` sobre `#2A2A2A` = 2.69** en 167 usos de `text-muted`, incluidas las pestañas inactivas de `App.jsx:1322`.

---

## 2. Mapa del layout ancho (≥1280 px)

### 2.1 Breakpoints

`tailwind.config.js` no define `screens`: rigen los de Tailwind por defecto `sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536`. Frecuencia de variantes en `src/**/*.jsx`: `sm:` ×39, `lg:` ×31, `md:` ×14, `xl:` ×3, `2xl:` ×0. Otros cortes: `@media (max-width: 640px)` en `index.css:106-109` (solo `.btn-primary/.btn-secondary` con `min-height:44px` y `.input-field` 48 px / 16 px) y `window.innerWidth >= 1024` en `App.jsx:495`.

| Ancho | Qué cambia | Código |
|---|---|---|
| < 1024 | Una columna. Botón alternante «Ver 3D / Panel». `<aside>` se oculta si `mobileView==='viewer'`; la columna derecha se oculta si `mobileView==='panel'`. `main` con `pb-24`. | `App.jsx:1250-1258, 1260, 1417` |
| ≥ 640 (`sm`) | Padding de `main` `px-4`; etiquetas de texto en Header (`hidden sm:inline` en «Galería»). | `App.jsx:1248`, `Header.jsx:497` |
| **≥ 1024 (`lg`)** | **Split-screen:** grilla `[380px \| minmax(0,1fr)]`, `gap-4`. `main` pasa a `h-[calc(100vh-3.75rem)]` con `overflow-hidden`; cada columna con `overflow-y-auto` propio. Aparece el badge de servidor en el Header (`hidden lg:flex`). | `App.jsx:1248, 1259-1260, 1417`, `Header.jsx:477` |
| **≥ 1280 (`xl`)** | Columna izquierda `420px`, `gap-6`, `space-y-6` en la derecha. | `App.jsx:1259, 1417` |
| ≥ 1536 | `main` y Header topan en `max-w-screen-2xl` (1536 px) y se centran: a 1920 hay ~192 px de margen por lado. El visor no crece más. | `App.jsx:1248`, `Header.jsx:430` |

**Ancho útil del visor (cálculo, sin barra de scroll global porque `main` no scrollea):**

| Viewport | Contenedor (viewport − 2×16) | Columna izq. | Gap | **Ancho del visor** |
|---|---|---|---|---|
| 1024 | 992 | 380 | 16 | **596** |
| 1280 | 1248 | 420 | 24 | **804** |
| 1366 | 1334 | 420 | 24 | **890** |
| 1536 | 1504 | 420 | 24 | **1060** |
| 1920 | 1504 (tope 1536) | 420 | 24 | **1060** |

Alto del visor: tarjeta `lg:h-full` dentro de `main` (`100vh − 60 px − 32 px` de padding vertical). `style={{ minHeight: 'clamp(500px, 50vw, 600px)' }}` (`App.jsx:1423`) vale 600 px desde 1200 px de ancho. Cuando el alto de ventana es **≤ 692 px** (600 + 32 + 60), la tarjeta ya no cabe en la columna: la columna derecha pasa a hacer scroll interno y el visor se corta por abajo.

### 2.2 Estructura por pantalla (escritorio)

**Header** (`Header.jsx:429-540`): `sticky top-0 z-50`, `min-h-[3.75rem]`, `max-w-screen-2xl px-4 sm:px-6`, `flex justify-between gap-4`. Tres grupos:
- Izquierda: logo + «Furniture Engine» + botón volver (`w-8 h-8`).
- **Centro: `absolute left-1/2 -translate-x-1/2`** (`Header.jsx:455`): selector MM/CM, botón «Pegar» (condicional), badge de servidor (`hidden lg:flex`, texto `NUBE ULTRA PRO` / `MODO OFFLINE` / etiqueta de `connIssues`).
- Derecha: «Galería», `PricingDisplay` (dropdown `w-64 z-[200]`), avatar + `PlanBadge` + chevron (dropdown `w-[220px] z-[200]`), «Entrar» o «Salir».

El grupo central está **fuera del flujo**: no reserva espacio y no se adapta cuando los otros dos crecen.

**Formulario / columna izquierda** (`App.jsx:1260`): `<aside>` con scroll propio. Orden DOM: título → barra de herramientas (deshacer/rehacer/compartir sala) → `role="tablist"` 2×2 (`App.jsx:1317-1324`: Parámetros / Chat / Visión / Proyectos) → contenido de la pestaña (`InputPanel`, `ChatPanel`, `ImageToParametricPanel`, `ProjectsPanel`) → `CarpentryAdvisor` → `ExportPanel` → `LayerTree` → `DesignHealthPanel` → `MemoryPanel`. `ChatPanel` fija `h-[calc(100vh-14rem)]` (`ChatPanel.jsx:161`).

**Visor 3D** (`App.jsx:1423`): tarjeta `relative … overflow-hidden`, sin `z-index` propio. Insignia «propuesta sin confirmar» `absolute top-3 left-1/2 z-30` (`App.jsx:1426`). Dentro, `Viewer3D.jsx` pinta el HUD descrito en 2.3. Las **cotas son geometría Three.js** (`lib/dimensionOverlay.js`, separación `clamp(maxDim·0.09, 180, 420)` mm fuera del mueble), no DOM: cualquier panel HTML encima las tapa.

**Panel de resultados** (`ResultPanel`, `App.jsx:1487`): va **debajo** del visor dentro de la misma columna derecha (`overflow-y-auto`). Como el visor ocupa `h-full`, el panel de resultados solo se ve tras hacer scroll en esa columna. Pestañas con `role="tab"` en `ResultPanel.jsx:280`.

**Chat** (`ChatPanel`): vive en la pestaña «Chat» de la columna izquierda, no en una columna propia. Historial de prompts con `max-h-40 overflow-y-auto` (`ChatPanel.jsx:308`).

**Projetos** (`ProjectsPanel`, `App.jsx:1371`): pestaña de la columna izquierda. Filas `flex` con nombre `truncate` + id en mono, y dos íconos `p-1.5` (`ProjectsPanel.jsx:112-123`).

**Galería** (`GalleryCatalog.jsx:103`): modal `fixed inset-0 z-[340]`, contenido `max-w-5xl` (1024 px), cuerpo `max-h-[60vh] overflow-y-auto`, grilla `sm:grid-cols-2 lg:grid-cols-3`. A ≥1280 son 3 columnas de ~320 px.

### 2.3 Flotantes y anchos fijos dentro del visor (posiciones relativas a la tarjeta del visor)

| Elemento | Posición | z | Tamaño estimado | Riesgo | Archivo |
|---|---|---|---|---|---|
| HUD superior (tabs de vista · acciones) | `top-4 left-4 right-4` | 30 | alto ≈ 52 px, ancho completo | cubre cotas de arriba | `Viewer3D.jsx:2800` |
| Tooltip de pieza (nombre + W/H/D) | `top-4 left-4` | **10** | `p-4`, ≈ 160–220 × 110 | **queda debajo (z-30) del grupo de tabs de vista, que está en la misma esquina**: puede quedar tapado justo cuando hay hover | `Viewer3D.jsx:2763` |
| Lectura de regla | `top-16 left-1/2` | 30 | pastilla | tapa cotas superiores | `Viewer3D.jsx:2792` |
| Riel izquierdo (8 botones) | `left-4 top-1/2 -translate-y-1/2` | 30 | 54 × ≈ 406 px (8×38 + 7×12 + 16) | franja de 70 px a la izquierda; **tooltips salen a `left-14`** | `Viewer3D.jsx:2898` |
| Riel derecho (zoom, 2 botones) | `right-4 top-1/2` | 30 | 54 × ≈ 100 px | franja de 70 px a la derecha | `Viewer3D.jsx:3094` |
| Barra inferior (agregar/eliminar/presentación) | `bottom-6 left-1/2` | 20 | ≈ 170 × 54 | tapa la base del mueble | `Viewer3D.jsx:3040` |
| Panel de posición X/Y/Z | `bottom-24 right-4` | 30 | ≈ 170 × 130 (inputs `w-20`) | tapa cotas del lado derecho-inferior | `Viewer3D.jsx:3214` |
| Toast del visor | `bottom-6 left-1/2 max-w-[92%]` | **55** | variable | **se superpone a la barra inferior** (misma posición, z mayor) | `Viewer3D.jsx:3175` |
| Modal «guardar diseño» | `absolute inset-0`, caja `w-[320px] max-w-[90%]` | 50 | 320 px | cubre todo el visor | `Viewer3D.jsx:3134-3135` |
| Overlay a pantalla completa | `fixed inset-0`, botón cerrar `top-6 right-6` | 50 / 60 | — | cierre de 24–40 px | `Viewer3D.jsx:3118-3121` |
| Toasts de App | `fixed bottom-6 left-1/2` | 50 / 360 | `px-6 py-3` | cubren la barra inferior del visor | `App.jsx:1518, 1527, 1535` |

**Zona libre del visor tras restar los flotantes fijos:** ≈ ancho − 140 px (dos franjas de 70 px) × alto − ≈ 130 px. A 1280 es ≈ 664 × ≈ 470 (con alto de tarjeta 600). A 1024 es ≈ 456 de ancho.

**Componentes importados pero no montados** (no afectan el layout hoy): `ViralShare` (`top-4 right-4 z-40`, importado en `Viewer3D.jsx:25`, sin `<ViralShare`), `AIVisualStylist` (`top-4 left-4 z-40`, importado en `Viewer3D.jsx:24`, sin `<AIVisualStylist`), `UnsavedDesignModal` (sin importadores). Si se montan, chocan con el HUD superior.

### 2.4 Pila de z-index (de abajo hacia arriba)

`10` tooltip / empty state → `20` barra inferior → `30` HUD, rieles, panel XYZ, insignia → `40` (ViralShare/AIVisualStylist, no montados) → `50` **Header sticky**, `UpgradePrompt` (`UpgradePrompt.jsx:61`), overlays del visor, toast de App → `55` toast del visor → `60` cierre del overlay → `70` `UnsavedDesignModal` (no montado) → `200` dropdowns de Header (`PricingDisplay.jsx:148`, `Header.jsx:196`) → `300` modales de plan (`Header.jsx:82`), `OnboardingFlow`, `OnboardingWizard` → `340` Galería → `350` modal de ajustes (`Header.jsx:290`) → `360` toast → **`9999`** modal de recuperación de sesión (`App.jsx:1161`) y `MultiplayerLayer` (`MultiplayerLayer.jsx:80`, `pointer-events-none`).

Puntos a mirar: `UpgradePrompt` (`z-50`) está al **mismo nivel que el Header sticky** (`z-50`); el orden entre ambos lo decide el orden del DOM. Los dropdowns del Header (`z-[200]`) quedan por encima de los overlays del visor y por debajo de los modales (`z-[300+]`). `MultiplayerLayer` (`z-[9999]`) pinta cursores por encima de todos los modales, aunque sin capturar eventos.

### 2.5 Riesgos del layout ancho (1280–1920 px)

| # | Riesgo | Evidencia | Sev. |
|---|---|---|---|
| R1 | **Grupo central del Header absoluto** (`left-1/2`, sin reserva de espacio) puede pisar el grupo derecho (Galería + `PricingDisplay` + avatar + «Salir») o el izquierdo, sobre todo entre 1024 y ~1280 px y con etiquetas largas de `connIssues` | `Header.jsx:455`; el badge aparece desde `lg` (`Header.jsx:477`) | Alta |
| R2 | **`main` asume Header de exactamente 3.75 rem** (`calc(100vh-3.75rem)`) pero el Header usa `min-h-[3.75rem]`: si crece (envoltura, zoom de texto), la página suma altura y aparece scroll global con `overflow-hidden` en `main` recortando | `App.jsx:1248` vs `Header.jsx:430` | Alta |
| R3 | **Tooltip de pieza (z-10) bajo el grupo de tabs de vista (z-30)** en la misma esquina `top-4 left-4` | `Viewer3D.jsx:2763` vs `:2800` | Media |
| R4 | **Rieles y barra inferior fijos** reservan ≈ 70 px por lado y ≈ 60 px abajo; con visor de 596 px (1024) quedan ≈ 456 px útiles. Cotas a 180–420 mm del mueble pueden quedar bajo los rieles | `Viewer3D.jsx:2898, 3094, 3040`; `dimensionOverlay.js:128` | Media |
| R5 | **Altura mínima 600 px del visor** + ventana ≤ 692 px de alto: la tarjeta desborda la columna y se corta | `App.jsx:1423` | Media |
| R6 | **Resultados escondidos bajo el visor `h-full`**: el panel de resultados y el despiece requieren scroll de la columna derecha en cualquier ancho ≥1024 | `App.jsx:1417-1423` | Media |
| R7 | **Toasts centrados (z-50/55/360) cubren la barra inferior del visor** y el tooltip de la barra inferior | `App.jsx:1518-1535`, `Viewer3D.jsx:3175` | Baja |
| R8 | **≥1536 px el visor no crece** (tope 1060 px): en monitor 1920 sobran ≈ 384 px de margen | `App.jsx:1248` | Baja |
| R9 | **Tooltips centrados bajo los botones extremos del HUD superior** (`left-1/2 -translate-x-1/2`, `whitespace-nowrap`) pueden salirse del borde de la tarjeta, que es `overflow-hidden`. Verificar en vivo el último botón de la derecha y el primero de la izquierda | `Viewer3D.jsx:2844-2889`; `App.jsx:1423` | Media |

---

## 3. Teclado y foco (desde el código)

### 3.1 Definición global de foco

`index.css:19`: `:focus-visible { outline: 2px solid rgba(245,166,35,0.7); outline-offset: 2px; border-radius: 4px; }`. Contraste del anillo 4.24–5.11 según superficie (ver 1.8): cumple 3:1. Efecto lateral: el `border-radius: 4px` se fuerza sobre cualquier elemento enfocado, así que un botón `rounded-2xl` o `rounded-full` cambia de forma mientras tiene el foco.

Además hay 20 `focus-visible` explícitos (`focus-visible:ring-2 …`) en 6 archivos: `AuthPages`, `CutListTable`, `ExportPanel`, `Header`, `InputPanel`, `LayerTree`.

### 3.2 Anulaciones del foco (`outline-none`, `focus:outline-none`, `focus:ring-0`) — 35 líneas

`outline-none` en Tailwind 3 genera `outline: 2px solid transparent`, y `.focus\:outline-none:focus` tiene mayor especificidad que el `:focus-visible` global: anula el anillo ámbar.

**Sin sustituto (7) — el control enfocado no cambia de aspecto:**

| Archivo:línea | Control |
|---|---|
| `OnboardingWizard.jsx:303` | botón omitir / volver |
| `OnboardingWizard.jsx:344` | tarjetas de tipo de mueble |
| `OnboardingWizard.jsx:379` | opción de tamaño (predeterminado) |
| `OnboardingWizard.jsx:394` | opción de tamaño (personalizado) |
| `OnboardingWizard.jsx:451` | tarjetas de método |
| `Header.jsx:458` | `<select>` de unidad MM/CM (solo hay `hover:border` en el `<label>` padre) |
| `ResultPanel.jsx:59` | `<select>` de categoría |

**Reemplazo parcial (8) — solo cambio de borde/fondo con `:focus` (no distingue ratón de teclado), sin anillo:**

| Archivo:línea | Control | Indicador |
|---|---|---|
| `index.css:35` | `.input-field` (base de casi todos los inputs) | `focus:border-primary/60 focus:bg-surface-2`: borde de `#2E2E2E` a ámbar 60 % (ratio 3.88 sobre `#1A1A1A`) |
| `AuthPages.jsx:434` | input de código | borde |
| `ChatPanel.jsx:335` | textarea del chat | borde |
| `ImageToParametricPanel.jsx:134` | input | borde |
| `Viewer3D.jsx:3148, 3153` | inputs del modal «guardar diseño» | `focus:border-primary/60` |
| `Viewer3D.jsx:3209` | inputs X/Y/Z del panel de posición | `focus:border-primary/60` |
| `GalleryCatalog.jsx:138` | búsqueda | solo `focus-within:border-primary/30` en el contenedor (`:132`) |

**Con sustituto correcto (18):** `AuthPages.jsx:44`; `CutListTable.jsx:259,267,273`; `ExportPanel.jsx:472`; `Header.jsx:434`; `InputPanel.jsx:86,121,152,176,207,239,484,492,1017,1158,1204`; `LayerTree.jsx:53`.

**`focus:ring-0` en casillas (2), el outline global se conserva:** `ExportPanel.jsx:862`, `Header.jsx:368`.

### 3.3 Botones de solo ícono sin etiqueta accesible

Hay 156 `<button` en `src/**/*.jsx` y 30 `aria-label` repartidos en 9 archivos (`CutListTable` 3, `ExportPanel` 1, `GalleryCatalog` 6, `Header` 5, `InputPanel` 3, `LayerTree` 1, `OnboardingFlow` 2, `OrbinLogo` 1, `Viewer3D` 8). Inventario por script y verificación a mano de cada candidato (40 candidatos; 18 eran falsos positivos con texto visible):

**A. Sin nombre accesible (6):**

| Archivo:línea | Control |
|---|---|
| `AuthPages.jsx:46` | mostrar/ocultar contraseña (`Eye`/`EyeOff`) |
| `ChatPanel.jsx:341` | enviar mensaje (`Send`) |
| `UpgradePrompt.jsx:63` | cerrar (`X`), montado en `App.jsx:1507` |
| `UnsavedDesignModal.jsx:35` | cerrar (`X`), componente no montado |
| `InputPanel.jsx:1015` | interruptor «dividir gavetas»: `<button>` sin nombre, sin `role="switch"` ni `aria-checked`; el `<label>` de `:1011` no lo envuelve (a verificar si lo asocia por `htmlFor`) |
| `App.jsx:1541` | cerrar aviso de checkout: su nombre es el glifo `✕` |

**B. Solo `title`, sin `aria-label` (16):** `App.jsx:1294` (rehacer), `:1309` (sala compartida); `ChatPanel.jsx:183` (optimizar), `:324` (historial); `CutListTable.jsx:338` (ocultar pieza), `:349` (eliminar pieza); `Header.jsx:445` (volver); `MemoryPanel.jsx:72` (revertir); `ProjectsPanel.jsx:116` (cargar), `:123` (borrar); `ResultPanel.jsx:255` (copiar), `:265` (eliminar módulo), `:429` (eliminar pieza); `Viewer3D.jsx:3041` (agregar módulo), `:3049` (eliminar módulo); `ViralShare.jsx:33` (no montado). `title` cuenta como nombre de reserva pero no se muestra con foco de teclado ni en táctil.

**C. Nombre solo por tooltip CSS (9):** riel izquierdo del visor `Viewer3D.jsx:2900, 2915, 2932, 2949, 2964, 2997, 3010` (`:2981` sí tiene `aria-label`) y zoom `:3095, :3105`. El nombre sale de un `<span>` con `opacity-0 group-hover/btn:opacity-100`; hay 0 `group-focus`/`focus-visible` en `Viewer3D.jsx`, así que **con teclado la etiqueta nunca se ve**.

**Otros ARIA:**
- `App.jsx:1317` `role="tablist"` con 4 `<button>` sin `role="tab"`, `aria-selected` ni `aria-controls` (`:1319-1324`). `InputPanel.jsx:481-490` y `ResultPanel.jsx:280` sí los llevan.
- Toasts `App.jsx:1518, 1527, 1535` sin `role="status"`/`"alert"` (los banners de `ConnectionBanner.jsx:30` y `ChatPanel.jsx:279` sí).
- `Header.jsx:455-461`: `<select>` de unidad dentro de un `<label>` cuyo único texto visible es el valor; sin etiqueta textual.
- `<html lang="pt-BR">` (`index.html:2`); `SeoMeta.jsx:126` lo reescribe. Confirmar en vivo que el `lang` sigue al selector de idioma de la app.

### 3.4 Orden de tabulación y trampas

- **Orden DOM:** Header → `<aside>` completo (título, deshacer/rehacer/compartir, tabs, formulario de 1228 líneas, Advisor, Export, capas, salud, memoria) → controles del visor (HUD, riel izq., barra inf., riel der.) → ResultPanel. Un usuario de teclado atraviesa toda la columna izquierda antes de llegar a cualquier control del visor.
- **Diálogos con `role="dialog" aria-modal`:** `GalleryCatalog.jsx:107`, `Header.jsx:84` y `:292`, `OnboardingFlow.jsx:116`.
- **Diálogos sin rol ni `aria-modal`:** `App.jsx:1161` (recuperación de sesión), `OnboardingWizard.jsx:285`, `UpgradePrompt.jsx:61`, `Viewer3D.jsx:3118` (overlay) y `:3134` (guardar), `UnsavedDesignModal.jsx:33` (no montado).
- **Escape:** solo `GalleryCatalog.jsx:72`, `Header.jsx:27` y `:273`. Sin Escape: Wizard, `UpgradePrompt`, recuperación de sesión y los dos modales del visor.
- **Sin trampa de foco ni `inert`/`aria-hidden` en el fondo** (0 coincidencias de `FocusTrap`/`inert`; `.focus()` solo en el OTP, `AuthPages.jsx:374,380`). Con un modal abierto, Tab sale hacia el aside y el visor.
- **`tabIndex`:** solo `CutListTable.jsx:225` (fila) y `:280` (región con scroll, con `aria-label`).
- **`div` clicable sin rol ni teclado:** `LandingPage.jsx:163` (logo), `Viewer3D.jsx:3134` (fondo del modal; cierra con clic, sin Escape).
- **Skip-link: no existe.** El único «Skip link» (`OnboardingFlow.jsx:268`) salta el onboarding. `<main>` (`App.jsx:1248`) no tiene `id` al que apuntar.
- **Landmarks:** `<header>` (`Header.jsx:429`), `<main>` (`App.jsx:1248`), `<aside>` sin `aria-label` (`App.jsx:1260`). El shell de la app no tiene `<nav>`. La landing sí: `<nav>` (`LandingPage.jsx:162`) y `<footer>` (`:455`).

---

## 4. Objetivos táctiles / click (< 44 × 44 px)

**Método:** estimación por clases (ícono `size=` + 2 × `p-/px-/py-`, o `w-/h-` explícitos). `index.css:106-109` fuerza 44 px solo para `.btn-primary`/`.btn-secondary` y solo bajo 640 px de ancho; en escritorio nada impone mínimo. Resultado: **43 controles de solo ícono estimados por debajo de 44 px en al menos un eje; 10 por debajo de 24 px** (umbral AA de WCAG 2.2, criterio 2.5.8). Hay 156 `<button` en total: los botones con texto (pestañas `py-2`, «Galería» `py-1.5`, «Salir» `py-2`) no se inventariaron uno a uno y también quedan por debajo de 44 de alto.

| Tramo | Archivo:línea | Control | Tamaño est. |
|---|---|---|---|
| **< 24 px** | `AuthPages.jsx:46` | ojo contraseña | 14 × 14 |
| | `Header.jsx:91`, `:303` | cerrar modales de plan y ajustes | 16 × 16 |
| | `GalleryCatalog.jsx:124` | cerrar Galería | 18 × 18 |
| | `MemoryPanel.jsx:72` | revertir versión | 19 × 19 |
| | `CutListTable.jsx:338`, `:349` | ocultar / eliminar pieza | 20 × 20 |
| | `UnsavedDesignModal.jsx:35` (no montado), `UpgradePrompt.jsx:63` | cerrar | 20 × 20 |
| | `ResultPanel.jsx:429` | eliminar pieza | 23 × 23 |
| **24–36 px** | `ProjectsPanel.jsx:116`, `:123` | cargar / borrar proyecto (íconos de Projetos) | 24 × 24 |
| | `Viewer3D.jsx:3141` | cerrar modal de guardado | 24 × 24 |
| | `App.jsx:1294`, `:1309` | rehacer / sala compartida | 30 × 30 |
| | `ChatPanel.jsx:183`, `:324` | optimizar / historial | 30 × 30, 32 × 32 |
| | `Header.jsx:445`; `OnboardingFlow.jsx:121` | volver; saltar | 32 × 32 |
| | `GalleryCatalog.jsx:315`, `:326` | cancelar / acción de tarjeta | 36 × 28 |
| | `ResultPanel.jsx:255`, `:265` | copiar / eliminar módulo | 36 × 36 |
| **37–43 px** | `Viewer3D.jsx:2838, 2850, 2870, 2882` | HUD superior (nuevo proyecto y acciones) | 37 × 37 |
| | `Viewer3D.jsx:2900–3010` (8 botones) | **riel izquierdo** | 38 × 38 |
| | `Viewer3D.jsx:3095`, `:3105` | **zoom** | 38 × 38 |
| | `Viewer3D.jsx:3041, 3049, 3059` | barra inferior | 38 × 38 |
| | `ChatPanel.jsx:341` | enviar | 40 × 40 |
| | `InputPanel.jsx:1202` | reiniciar | 42 × 42 |
| (sin ícono) | `InputPanel.jsx:1015` | interruptor | 40 × 24 |

Separación entre controles contiguos: riel izquierdo `gap-3` (12 px), riel derecho `gap-2` (8 px), barra inferior `gap-3`. Con 38 px de destino y 8–12 px de separación el centro a centro supera 44 px, pero el área activa de cada botón no.

---

## 5. Truncados y anchos fijos con texto con significado

Hay 9 ocurrencias de `truncate`/`line-clamp`/`text-ellipsis` en 7 archivos, y ningún `text-overflow` en CSS propio.

| Archivo:línea | Mecanismo | Texto | Cómo forzarlo en vivo |
|---|---|---|---|
| `ChatPanel.jsx:313` | `truncate` | cada prompt del historial (`max-h-40`); sin `title` | prompt de más de 60 caracteres |
| `ExportPanel.jsx:1021` | `truncate` | «G-code CNC» (etiqueta de exportación) | cambiar idioma ES/PT/EN |
| `ExportPanel.jsx:1034` | `truncate` | «Nesting» | idem |
| `GalleryCatalog.jsx:260` | `line-clamp-2` | `design_name`, nombre del diseño; sin `title` | nombre largo con 3 líneas de ancho |
| `Header.jsx:198` | `truncate` | `user.email` en dropdown `w-[220px]` | email de más de ~26 caracteres |
| `LayerTree.jsx:62` | `truncate` | nombre de proyecto/módulo/pieza; hermano `ml-auto shrink-0` le quita ancho | nombres de pieza largos en aside 380 px |
| `MemoryPanel.jsx:66` | `truncate` | `v.label` (etiqueta de versión) | etiqueta larga |
| `ProjectsPanel.jsx:112` | `truncate` | `p.label` (nombre del proyecto). Justo debajo `p.id` (`text-xs font-mono`) **sin** truncado | nombre largo y id UUID (≈ 36 caracteres) en 380 px |

**Anchos fijos y recortes con texto:**

| Archivo:línea | Qué | Riesgo |
|---|---|---|
| `PricingDisplay.jsx:148` | desglose `w-64` (256 px), `absolute right-0 z-[200]` | materiales y montos sin truncado: puede partir líneas o salirse por el borde derecho |
| `Header.jsx:196` | dropdown `w-[220px] overflow-hidden` | recorte lateral de textos de plan |
| `App.jsx:1423` | tarjeta del visor `overflow-hidden` | recorta tooltips y flotantes que se extienden fuera |
| `Viewer3D.jsx` (15 `whitespace-nowrap`) | tooltips y etiquetas del HUD | no se parten: en PT/ES más largos pueden pisar otros controles |
| `Viewer3D.jsx:3135`, `:3205` | modal `w-[320px]`; inputs X/Y/Z `w-20` | valores con decimales o nombres largos |
| `ExportPanel.jsx:874, 901, 930, 953, 980, 995` | tarjetas `overflow-hidden` con título + descripción | descripciones largas |
| `ChatPanel.jsx:161` | `h-[calc(100vh-14rem)] overflow-hidden` | con ventana baja el chat recorta su contenido |
| `CutListTable.jsx:280` | región `overflow-x-auto` con `whitespace-nowrap` | medidas y nombres de pieza no se truncan: el recorte es scroll horizontal |
| `Viewer3D.jsx:2473-2494, 2610` | texto pintado en canvas con fuente fija (`font(800,32)`, `x+24`) | no se ve medición del ancho en la lectura: a verificar con un título largo en el snapshot |

**Avisos:** `ConnectionBanner.jsx:32-37`, `InputPanel.jsx:952, 957, 977, 1192` y `ValidationReport` **no** usan `truncate` (el texto fluye); su riesgo es de altura dentro del aside con scroll, no de corte.

---

## 6. Checklist para la pasada en vivo de Céu (20 ítems)

Resoluciones sugeridas: 1280×720, 1366×768, 1920×1080 y, como extremo, 1024×768. Para cada medida de color usar el cuentagotas/DevTools sobre el píxel real: el código da los hex; lo que hay que confirmar es la superficie efectiva.

**Header**
1. [ ] **1024–1366 px:** ¿el grupo central (MM/CM · «Pegar» · badge de servidor) toca el logo o el grupo derecho? Probar con «Pegar» visible y con el badge en su texto más largo (`connIssues`). *(R1, `Header.jsx:455`)*
2. [ ] **Altura del Header = 60 px.** Si es mayor, ¿aparece scroll global y se recorta el pie de `main`? *(R2, `App.jsx:1248`)*
3. [ ] Dropdown de precio (`w-64`) y menú de usuario (`w-[220px]`): ¿se cortan por el borde derecho a 1280? ¿el email largo se trunca bien? *(`PricingDisplay.jsx:148`, `Header.jsx:196`)*

**Formulario (columna izquierda)**
4. [ ] **Contraste en pantalla:** pestañas inactivas Parámetros/Chat/Visión/Proyectos (esperado 2.69), `.label` (3.27), placeholder `muted/50` (1.76). Confirmar los hex y la superficie.
5. [ ] **Tab por las 4 pestañas:** ¿se ve el anillo ámbar? ¿el lector anuncia «pestaña»? (no tienen `role="tab"`, `App.jsx:1319`).
6. [ ] **Tab por el formulario:** foco visible en inputs `.input-field` (solo cambia el borde, ratio 3.88) y en las pestañas NL/manual. Contar cuántas paradas hay hasta llegar al visor.
7. [ ] Interruptor «dividir gavetas» (`InputPanel.jsx:1015`): ¿Tab lo alcanza, tiene nombre, mide ≈ 40×24?
8. [ ] Aviso largo en PT dentro del aside de 380/420 px (banner `ConnectionBanner`, `warn-span`): sin truncado, y medir `text-danger` sobre `danger/10` (esperado 4.21).

**Visor 3D**
9. [ ] **Alto de la tarjeta** a 1366×768 y 1920×1080 (inner height, no el de pantalla). Con ventana ≤ 692 px de alto, ¿el visor se corta y la columna derecha scrollea? *(R5)*
10. [ ] **Hover sobre una pieza:** ¿el tooltip de pieza (z-10) queda tapado por las tabs de vista (z-30) en la esquina superior izquierda? *(R3, `Viewer3D.jsx:2763` vs `:2800`)*
11. [ ] **Cotas:** con un mueble ancho (≥ 3 m) en vista frontal y lateral, ¿alguna cota queda bajo el riel izquierdo/derecho (franja ≈ 70 px), la barra inferior o el panel X/Y/Z? Probar a 1024 y 1280. *(R4)*
12. [ ] **Riel izquierdo y zoom con Tab:** ¿aparece alguna etiqueta al enfocar? (el código dice que no). Medir el botón (esperado 38×38).
13. [ ] **Toast de App** con la barra inferior visible: ¿la tapa? *(R7)* Tooltips de los botones extremos del HUD superior: ¿se recortan? *(R9)*

**Resultados, despiece, chat, Projetos**
14. [ ] **Panel de resultados:** ¿solo se ve tras hacer scroll en la columna derecha? Medir contraste de `muted/50-70` (`ResultPanel.jsx:77,89,358`) y tamaño de «eliminar pieza» (esperado 23×23, `:429`). *(R6)*
15. [ ] **Despiece (`CutListTable`):** Tab por filas y celdas, foco visible, scroll horizontal con nombres de pieza largos.
16. [ ] **Chat:** prompt de más de 60 caracteres en el historial (truncado sin `title`), placeholder `muted/40` (esperado 1.54), botón enviar sin nombre accesible.
17. [ ] **Projetos:** íconos cargar/borrar (≈ 24×24, solo `title`): medir y Tab; nombre largo y `p.id` UUID ¿desborda en 380 px?

**Modales y global**
18. [ ] **Galería** a 1280 y 1920: 3 columnas, `design_name` largo (`line-clamp-2`), botón cerrar (≈ 18×18). Con Tab dentro, ¿el foco escapa al fondo? Escape cierra (debería).
19. [ ] **Modal de recuperación de sesión, `UpgradePrompt` y Wizard de onboarding:** ¿Tab sale del diálogo? ¿Escape cierra? En el Wizard, ¿se ve el foco en las tarjetas de tipo/tamaño/método (outline anulado)? *(`App.jsx:1161`, `OnboardingWizard.jsx:344,379,451`)*
20. [ ] **Primera Tab desde la carga:** ¿qué recibe el foco? (no hay skip-link). Landmarks anunciados (`header`, `main`, `aside` sin nombre) y `lang` del documento al cambiar de idioma.

---

## 7. Informe pegable de cierre (para el chat con Céu)

- **Base:** `main` en `90e1a6b` (confirmada; no hubo que frenar). Solo se escribió este informe, sin commitear.
- **Los 5 peores contrastes de texto medidos:**
  1. `white/15` sobre `#0D0D0D` = **1.49** — `Viewer3D.jsx:2757`
  2. `muted/40` sobre `#0D0D0D` = **1.54** — `ChatPanel.jsx:335` (placeholder)
  3. `muted/50` sobre `#1A1A1A` = **1.73** — `GalleryCatalog.jsx:138,274,349`, `ResultPanel.jsx:77`, `ExportPanel.jsx:482`
  4. `zinc-600` sobre `#2A2A2A` = **1.86** (2.25 sobre surface) — `ExportPanel.jsx:789`, `OnboardingWizard.jsx:175-211`
  5. `muted/60` sobre `#0D0D0D` = **2.03** — `AuthPages.jsx:336`, `GalleryCatalog.jsx:209,242`, `ResultPanel.jsx:358`
  - Mayor huella: `#6B6B6B` sobre `#2A2A2A` = **2.69** en 167 `text-muted` (pestañas inactivas, `App.jsx:1322`); `#6B6B6B` falla 4.5:1 en las cuatro superficies (3.65 / 3.27 / 3.02 / 2.69). `text-danger` falla sobre surface-2 y surface-3 (4.28 / 3.81).
- **Los 5 riesgos principales del layout ancho:**
  1. Grupo central del Header en `absolute left-1/2` sin reserva de espacio: puede pisar los grupos laterales (`Header.jsx:455`).
  2. `main` asume Header de 3.75 rem exactos, el Header es `min-h`: si crece, scroll global y recorte (`App.jsx:1248`).
  3. Tooltip de pieza (z-10) bajo las tabs de vista (z-30) en la misma esquina (`Viewer3D.jsx:2763` / `:2800`).
  4. Rieles y barra inferior fijos reservan ≈ 70 px por lado y ≈ 60 px abajo; pueden tapar cotas (visor de 596 px a 1024, 804 a 1280).
  5. Alto mínimo del visor 600 px + resultados bajo el visor `h-full`: con ventana ≤ 692 px el visor se corta y el panel de resultados solo se ve con scroll (`App.jsx:1423`).
- **Accesibilidad de botones:** **6** sin nombre accesible + **16** con solo `title` (22 de solo ícono sin `aria-label`); además 9 del visor con nombre solo en tooltip de hover. **43** controles de solo ícono estimados bajo 44 px (10 bajo 24 px).
- **Foco:** 7 `outline-none` sin sustituto (5 en el Wizard), 8 con reemplazo parcial; 0 skip-links; 6 diálogos sin `role="dialog"`, solo 3 sitios con Escape, ninguna trampa de foco.
- **Tokens:** `bg-surface-1` (3 usos) y `bg-surface-4` (5 usos) no están definidos en `tailwind.config.js`.
- **Informe:** `claude/UX0_AUDITORIA_ESCRITORIO_2026-12-27.md` — **20 ítems** de checklist.
