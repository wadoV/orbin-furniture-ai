# UX-1 PARTE 3 · MICRO-RONDA — La destacada converge y residuos de la Galería · 2026-12-28

Solo presentación. Datos, comportamientos, motor y servidor: **sin tocar**. **Sin push.** Informe sin commitear.

## Commits (locales)
| Commit | Qué |
|---|---|
| `182fb01` | Fix 2 — 6 claves i18n (pie, vacíos, errores) |
| `ccc9011` | Fix 3 — mapa código de tipo → clave del formulario |
| `854b848` | Fix 1 + 3 + 4 y uso de las claves del Fix 2 en `GalleryCard`/`GalleryCatalog` + candados |
Nota: el componente y el catálogo comparten archivos entre fixes, por eso 1/3/4 (y el uso de las claves del 2) van en un solo commit.

## Fix 1 — Diagnóstico de «Ilha Comercial»
**Qué la generaba:** un **slot fijo del código**, no una marca en los datos ni un tipo especial. `GalleryCatalog` tenía un bloque `<section>` dedicado a `WORKSHOP_TEMPLATES.filter(t => t.viewerReady)` (hoy solo `wt-ilha-solo-gosa-02` cumple), fuera de la grilla de diseños, con título de sección propio. Mi inventario de la Parte 3 la vio porque está en el código, pero la vi mal en una cosa que debo declarar: **en el repo, desde `016f569` esa tarjeta ya se dibujaba con `GalleryCard`** (en una columna de la grilla, no a ancho completo). Lo que Céu ve en vivo (ancho completo, encabezado propio, «15 notas técnicas» con el estilo viejo) corresponde al render **anterior** a `016f569`: sospecho una compilación/servidor de desarrollo sin refrescar, pero no puedo verificarlo desde aquí. Conviene que Céu recargue con el build actual antes de reabrir.

**Cómo quedó (convergencia real):**
- Ya no hay bloque ni título de sección aparte: **una sola grilla y un solo `.map` de `GalleryCard`**. Las plantillas de taller (guiadas por datos: `viewerReady`) van primero; luego los diseños viables. Siguen siendo locales: no dependen de la carga ni del filtro/buscador (igual que antes).
- Slot nuevo, **guiado por datos**, en el componente compartido: `notes` + `notesLabel`. Cualquier tarjeta con notas muestra el desplegable; `GalleryCard` no conoce nombres ni IDs (candado lo verifica). El estado abierto/cerrado vive ahora dentro de la tarjeta (se quitó `openAudit` del catálogo).

| Dato / acción de la destacada | Dónde quedó |
|---|---|
| Nombre «Ilha Comercial — Moveis Solo Gosa 02» | título de la tarjeta |
| «Modelo em produção · Oficina Brasil» | etiqueta sobria (con icono martillo) |
| Medidas `3010 × 1000 × 490 mm` | línea de meta (mono) |
| «3 módulos · 47 peças · Lista de corte manuscrita + plano de ensamble del taller (2026-10-10)» | línea de meta (los dos primeros ya localizados; el origen es el dato `source`) |
| «15 notas técnicas» + su lista | slot `notes` (desplegable, mismo contenido y filtro de observaciones) |
| **CARREGAR NO VISOR** | **se conserva con su etiqueta y handler**: hace algo distinto de «USAR» (carga el despiece literal en el visor con `onLoadWorkshopTemplate`; «USAR» hidrata parámetros con `onUseTemplate`), así que no se unificó |
Perdido a propósito: el **título de sección** «Modelos de oficina · lista de corte real» (la clave `gal_workshop_title` queda en el catálogo sin uso; el mismo significado lo lleva la etiqueta «en producción · Oficina»). Decisión a confirmar con Jess; si se quiere volver, es un rótulo condicionado a los datos.
No tiene Copiar/Eliminar (no los tenía).

## Fix 2 — Pie y estados al catálogo
6 claves nuevas por idioma: `gal_count` («{shown} / {total} modelos» · «plantillas» · «templates»), `gal_count_one` (singular), `gal_empty_none`, `gal_empty_filter`, `gal_load_error`, `gal_delete_error`. Se reutilizaron `gal_empty_hint` y `gal_error`. PT ahora dice «13 / 13 MODELOS». (Extra de 1 línea: `text-error`, clase inexistente en Tailwind, pasó a `text-danger-fg` en el título de error.) EN a revisar por Jess: «templates», «No verified templates yet», «No results for this filter», «We couldn’t load the Gallery.», «We couldn’t delete the design.».
**Catálogo: 832 → 838 en PT, ES y EN (paridad total).**

## Fix 3 — Píldora de tipo localizada
`MODULE_TYPE_KEYS` (en `data/galleryCategories.js`) usa **las mismas claves del selector «Tipo de Módulo»** del formulario: `standard`, `base`, `aereo`, `desk`, `module_panel`, `module_base_regrueso`. **Todas ya existían en los 3 idiomas: 0 claves agregadas.** Ejemplos: PT «Balcão (Base)», ES «Bajo (Cocina)», EN «Base (Kitchen)»; `base_regrueso` → «Balcão com reforço» / «Bajo con regrueso» / «Base with doubler». Un código sin clave se muestra tal cual (no se inventa nombre). Un test verifica que cada clave exista en el formulario y en los 3 idiomas.

## Fix 4 — Escudo «Verificado»
`text-success` (verde) → `text-primary` (ámbar de la casa). Mismo icono, mismo `aria-label` («Verificado»). Ya no queda ningún color fuera de paleta en la tarjeta.

## Verificación
- **Cliente: 141/141** (138 + 3 candados nuevos: tipo localizado, pie/estados por catálogo, escudo ámbar + notas guiadas por datos sin casos por nombre/ID). **Integridad OK. Build OK.**
- **Servidor: 864 tests · 856 pasan · 8 fallan** (3 tandas por lentitud del disco): los 8 conocidos de `base_regrueso`, sin cambios en servidor → fallan igual en HEAD. Dorado ($180,71 / 25 piezas, `i18nAcceptance`): sin regresión (incluido en las tandas verdes).
- **Render propio** (mismos datos simulados de la Parte 3: 13 plantillas, no las 59 reales): `claude/evidencia_parte3_micro/MICRO_{PT,EN}_{585,escritorio}[_tarjetas].png`. Muestra la destacada como primera tarjeta de la misma grilla, píldoras de tipo localizadas, escudo ámbar y pie «13 / 13 MODELOS» (PT) / «TEMPLATES» (EN). **La verificación contra las 59 reales es de Céu.**

## Pendiente / fuera de alcance (sigue igual)
Plurales «1 puertas / 1 gavetas»; chips de categoría y buscador por debajo de 44 px táctil; el buscador no filtra las plantillas de taller; línea de detalle con «—» sin gavetas; `error` del servidor (si responde con mensaje propio) se muestra sin traducir.
