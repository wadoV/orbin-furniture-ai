---
name: UX1_PARTE1_INFORME_2026-12-27
description: Fase UX-1 Parte 1 Orbin — informe de cierre: tokens accesibles, header de tres grupos, esqueleto responsive y flotantes del visor. Rama ux/fundaciones-responsive-2026-12-27.
tipo: informe
fecha: 2026-12-27
---

# UX-1 · Parte 1 — Informe de cierre

**Rama:** `ux/fundaciones-responsive-2026-12-27` (desde `main` en `90e1a6b`). **Push: NO** (lo hace Jess tras la verificación en vivo de Céu).
**Commits:** A `d4ee670` · B `152c312` · C `d741b52` (mensaje corregido con `--amend`; reemplaza al primer hash `aea4da5`).

## Resultados de verificación
- Tests del cliente: **86/86** (los 80 previos + 6 nuevos en `src/lib/uxTokens.test.mjs`).
- Build del cliente: verde (compilado en copia temporal, porque el disco montado no permitía escribir `client/dist`).
- Servidor: no se tocó (gate 848/8 no corrido).
- Ningún archivo fuera de `client/` fue modificado en el código de la fase. Ningún texto de aviso del motor cambió (`i18n.js`: solo 9 líneas añadidas, claves nuevas `gen_reason_*` en PT/ES/EN).
- Caso dorado (Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas → $180,71): **no corrido en vivo**. Ningún archivo de motor, API o datos fue modificado; verificación en vivo pendiente de Céu.
- Verificación de layout automatizada (Chromium headless, build en modo demo, header con contenido de prueba de ~300 px en el centro): sin solapes entre grupos del header ni scroll horizontal a 360, 768, 1024, 1280, 1366 y 1920.

## Bloque A — tokens y kit
- **Gris de texto:** `#6B6B6B` → **`#A0A0A0`**. Ratios sobre `#0D0D0D` / `#1A1A1A` / `#212121` / `#2A2A2A`: **7.43 / 6.66 / 6.16 / 5.49** (también 4.69 sobre `#353535` y 4.83 sobre `#333333`). `#6B6B6B` queda como token `subtle`, solo bordes/decoración.
- **Textos con alfa:** `muted/40–80`, `zinc-500/600` y `white/15–45` pasan a `text-muted` o `white/60` (≥6.18). Excepciones decorativas: ícono `white/10` del visor vacío y X `white/20` de la landing.
- **Rojo de texto:** `text-danger` → `text-danger-fg` `#F87171` (≥5.19 en las 4 superficies). El `#EF4444` queda solo para fondos y bordes. (Medida adicional no pedida: `text-danger` fallaba 4.5:1 sobre surface-2/3.)
- **Tokens fantasma:** `surface-1` = `#1A1A1A` (alias de DEFAULT, escalón 1); `surface-4` = `#333333` (escalón tras surface-3, hover/relieve). Verificado que las clases se generan.
- **Un solo primario:** en Parámetros queda «ADICIONAR MÓDULO» (ámbar relleno). «VER 3D / Panel» baja a secundario sobrio (misma función). El chip «Editar módulo» activo ya no es ámbar relleno.
- **Deshabilitado con motivo:** nuevo `DisabledReason` (icono + frase) para el botón «Adicionar Módulo»: conexión, modo edición, descripción vacía y avisos bloqueantes. Los demás botones deshabilitados no se revisaron.
- **Foco:** los 7 `outline-none` sin reemplazo (5 en el Wizard, selector de unidad del Header, selector de categoría de ResultPanel) adoptan `focus-visible:ring-2` ámbar. Sin cambios de lógica.

## Bloque B — header
Layout flex de tres grupos sin `absolute`:
- **Izquierda:** marca (+ botón volver desde 640 px).
- **Centro:** «Pegar» + total con contador de módulos (`PricingDisplay`). Desaparece si está vacío.
- **Derecha:** indicador de conexión (`hdr_backend_online` / `hdr_backend_offline` + avisos de conexión), unidad MM/CM, galería, selector PT/ES/EN (`setLang`, igual que Configuración), usuario, «Salir» (secundario neutro; oculto <640 px, sigue en el menú de usuario).

| Ancho | Comportamiento |
|---|---|
| 360 | 3 filas: marca · derecha · centro (≈157 px con el centro lleno) |
| 768 | 2 filas: marca + derecha · centro debajo (≈105 px) |
| 1280 | 1 fila de 61 px |
| 1920 | 1 fila de 61 px, sin tope de ancho (alineado con el visor) |

Objetivos ≥44 px bajo `md`. La altura real del header se mide (ResizeObserver) y se publica como `--hdr-h`; el layout deja de asumir 3.75 rem.

## Bloque C — esqueleto responsive
Breakpoints en un solo lugar: `src/config/breakpoints.js` (móvil <768, tablet 768–1279, desktop ≥1280), consumido por `tailwind.config.js` (screens `tablet` / `desktop`).

| Breakpoint | Dónde vive cada panel |
|---|---|
| Móvil <768 | Vista conmutada Panel / VER 3D (sin cambios de estado) |
| Tablet 768–1279 | Visor a todo el ancho; panel como cajón superpuesto (380 px, z-40) conmutado con el botón existente |
| Desktop ≥1280 | Panel de trabajo ~400 px a la izquierda; visor flexible a la derecha (1464 px a 1920) sin tope de 1536; el alto del visor = ventana − header − 8.5 rem, sin mínimo de 600 px, y deja asomar el panel de resultados |

**Resultados vs lista de proyectos:** se eligió «resultados antes que la lista». En la pestaña Proyectos, asesor, exportación, capas, salud y memoria van antes de la lista (aplica también en móvil).

**Flotantes del visor:**
- Píldora de vistas: franja superior reservada de 4.5 rem; el lienzo 3D empieza debajo, así no tapa la cota superior.
- Riel izquierdo: arranca bajo la franja (no pisa el botón «3D»); si no cabe, se parte en 2 columnas.
- Tarjeta de pieza: esquina inferior izquierda, `z-40` (por encima de las vistas); sube sobre la barra inferior bajo 1280 px.
- Caja de selección: envuelta con el mismo desplazamiento del lienzo para conservar las coordenadas.

## Archivos tocados (30, todos en `client/`)
`src/App.jsx`, `src/components/{AuthPages, ChatPanel, ConnectionBanner, DesignHealthPanel, DisabledReason (nuevo), ExportPanel, GalleryCatalog, Header, ImageToParametricPanel, InputPanel, LandingPage, LayerTree, MemoryPanel, OnboardingWizard, PricingDisplay, ProjectsPanel, ResultPanel, UnsavedDesignModal, ValidationReport, Viewer3D, WelcomeScreen}.jsx`, `src/config/breakpoints.js` (nuevo), `src/i18n.js`, `src/index.css`, `src/lib/uxTokens.test.mjs` (nuevo), `src/pages/blog/{CaixaTecnica13mm, ComoFazerListaCorte, DisenoParametricoMuebles}.jsx`, `tailwind.config.js`.

## Hallazgos para Céu
1. `activeTab`, `mobileView` y el montaje del visor no se tocaron. En tablet el panel arranca abierto como cajón sobre el visor porque `mobileView` inicia en `'panel'`.
2. El código ya partía el layout en dos columnas desde 1024 px; la pasada en vivo vio una sola vista a ~1170 px. Confirmar que la app corre desde esta rama (posible build viejo o zoom del navegador).
3. La «píldora de presencia Céu Trabalhando…» es de la extensión de Céu, no de Orbin.
4. Fuera de esta parte (siguientes fases): botones de solo ícono sin `aria-label`, trampas de foco y Escape en modales, objetivos <44 px fuera del header, botones Carregar/Excluir de Projetos invisibles en reposo, Galería en español, avisos de motor y varios textos del header sin traducir.

## Cómo levantar la app sobre la rama
`cd client && npm run dev` (o `_arrancar_client.bat`). La rama ya está activa en la carpeta del repo.
