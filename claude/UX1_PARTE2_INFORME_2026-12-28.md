# UX-1 PARTE 2 — Multilenguaje completo (PT/ES/EN sin mezclas) · Informe 2026-12-28

Solo presentación e i18n. Motor, precios, SSOT (mm) y comportamiento funcional: **sin tocar**. **Sin push** (pushea Jess). Informe sin commitear.

## Commits (locales, sin push)
| Commit | Bloque |
|---|---|
| `46a953b` | B — helper de formato por idioma + autodetección + unidad `in` en PreferencesContext |
| `2be5140` | C — cotas del visor en mm/cm/in |
| `0ac5b69` | A — barrido de textos fijos (catálogo, componentes, servidor) + lista de corte/Header/Formulario en unidades |
| `354af8e` | D — candados |

Nota: los commits son por bloque pero el código de A, B y C comparte archivos (Header, CutListTable, InputPanel…); cada archivo mixto quedó en el primer commit donde ya compila. Cada commit deja el árbol construible.

## Bloque A — barrido de textos fijos
**Archivos tocados:** `i18n.js`, `App.jsx`, `api/client.js`, `ChatPanel`, `CutListTable`, `ExportPanel`, `GalleryCatalog`, `Header`, `ImageToParametricPanel`, `InputPanel`, `PresentationMode`, `PricingDisplay`, `ProjectsPanel`, `ResultPanel`, `UnsavedDesignModal`, `Viewer3D` (ficha PNG y snapshot), servidor: `routes/projects.js` + nuevo `utils/defaultProjectName.js`.

**Nombre por defecto «Proyecto Modular …»:** sale del catálogo (`project_default_name`, `project_label_modules`) con la fecha en el idioma activo. El cliente SIEMPRE manda `label` ya traducido y ahora también `lang` (`api.saveProject(design, label, lang)`).
**Criterio en servidor** (fallback solo si el cliente no manda `label`): 1) `lang` del body → 2) `Accept-Language` → 3) PT. El servidor no traduce nada más: una tabla de 3 plantillas + locale de fecha, que un test obliga a ser igual al catálogo del cliente.

**Hallazgo (no pedido, corregido):** 20 claves del formulario de gavetas (`drawer_*`, `cava_cnc_*`) se llamaban con `t('clave','fallback en español')` pero **no existían en el catálogo** → en PT y EN se veía español. Ahora existen en los 3 idiomas (ES quedó idéntico al fallback anterior).

**Claves nuevas: 140 por idioma** (catálogo: 624 → **764** en PT, ES y EN; paridad total). Texto EN **«a revisar» por Jess**:

| Clave | EN (a revisar) |
|---|---|
| `project_default_name` | Modular Project {date} |
| `project_label_modules` | {n} module(s) — {date} |
| `app_err_visual_engine` | Visual Engine Error |
| `app_panel` | Panel |
| `app_see3d` | View 3D |
| `app_panel_aria` | Work panel |
| `app_toggle_lists` | Open/Close Lists and Documents |
| `undo_title` | Undo (Ctrl+Z) |
| `paste` | Paste |
| `app_loading3d` | Loading 3D... |
| `app_3d_disabled` | 3D disabled |
| `app_activate_viewer` | Activate viewer |
| `app_module_deleted` | Module deleted |
| `app_ai_obstacles` | The AI noticed the following obstacles: |
| `app_cutlist_recalc_save` | Cut list is recalculating — wait a second and save again. |
| `app_saved_local` | Saved to local disk: {file} |
| `app_saved_storage` | Saved ({storage}) |
| `app_storage_server` | server |
| `app_save_failed` | The project could not be saved. |
| `app_template_unavailable` | Template not available for the viewer. |
| `app_workshop_template_loaded` | Workshop template loaded · {m} modules · {n} pieces (workshop cut list) |
| `app_room_link_copied` | Room link copied to the clipboard! |
| `btn_close` | Close |
| `hdr_redirecting` | redirecting… |
| `hdr_home_aria` | Orbin AI — go to home |
| `hdr_paste_title` | Paste module from the clipboard |
| `hdr_unit_aria` | Unit |
| `hdr_lang_aria` | Language |
| `hdr_gallery` | Gallery |
| `hdr_gallery_title` | Verified template gallery |
| `hdr_user_menu` | User menu |
| `gal_subtitle` | Verified templates |
| `gal_close` | Close gallery |
| `gal_search_ph` | Search by name… |
| `gal_loading` | Loading templates… |
| `gal_error` | Error |
| `gal_verified` | Verified |
| `gal_copy_title` | Copy design (Ctrl+C) — paste it with Ctrl+V on the canvas |
| `gal_copied` | Copied |
| `gal_copy` | Copy |
| `gal_load_title` | Load this template on the canvas |
| `gal_confirm_delete` | Confirm deletion |
| `gal_cancel` | Cancel |
| `gal_cancel_delete` | Cancel deletion |
| `gal_delete_title` | Delete from the Gallery |
| `gal_copy_hint` | Copy → Ctrl+V on the canvas |
| `img_title` | AI Spatial Architect |
| `img_subtitle` | Upload a photo of your space to generate a parametric design. |
| `img_drop` | Click or drag an image |
| `img_formats` | Formats: JPG, PNG, WebP (max. 10MB) |
| `img_prompt_ph` | E.g.: I want a TV unit that fills the whole wall |
| `img_analyzing` | Analyzing the space... |
| `img_generate` | Generate Parametric Design |
| `img_err_type` | Please select a valid image file. |
| `img_err_size` | The image must not exceed 10MB. |
| `sliding_leaves` | Sliding leaves |
| `handle_cava45` | Cove 45° pull (CNC) |
| `back_rail_height` | Back Rail Height |
| `fld_invalid` | Invalid value — restored {value} |
| `fld_adjusted_min` | Adjusted to the minimum {limit} |
| `fld_adjusted_max` | Adjusted to the maximum {limit} |
| `pm_subtitle` | Architectural Proportions & PBR Visualization |
| `pm_exit` | EXIT SHOWROOM |
| `pm_engine` | Orbin · Parametric Engine |
| `pm_precision` | Precision ±0.5mm · PBR |
| `unsaved_title` | You have an unsaved design |
| `pd_calculating` | calculating… |
| `pd_pieces_short` | pcs |
| `w_cm` | Width (cm) |
| `h_cm` | Height (cm) |
| `w_in` | Width (in) |
| `h_in` | Height (in) |
| `cl_table_aria` | Cut list table |
| `cl_col_visibility` | Visibility |
| `cl_col_delete` | Delete |
| `cl_edge_f` | Front |
| `cl_edge_v` | Back |
| `cl_edge_t` | Top |
| `cl_edge_b` | Bottom |
| `cl_edge_ed` | Left/Right |
| `grain_horizontal` | horizontal |
| `grain_vertical` | vertical |
| `cl_generated` | Generated |
| `cl_total_pieces` | Total pieces |
| `cl_page` | Page |
| `cl_col_name` | Name |
| `cl_col_type` | Type |
| `cl_col_thick` | Thick. (mm) |
| `ficha_title` | ORBIN AI · WORKSHOP TECHNICAL SHEET |
| `ficha_front` | FRONT ELEVATION |
| `ficha_side` | SIDE PROFILE (view from the right) |
| `ficha_modules` | Modules |
| `ficha_rotation` | rotation |
| `ficha_runs` | Runs |
| `ficha_tops` | Countertops |
| `ficha_note` | Dimensions in mm · orthographic projection · verify on site before cutting. |
| `ficha_at` | at |
| `snap_meta_modules` | {n} module(s) |
| `viewer_presentation_mode` | Presentation Mode (turntable) |
| `viewer_presentation_aria` | Activate presentation mode |
| `save_viable_name_ph` | Kitchen Cabinet 1200 |
| `export_err_no_pieces` | No pieces |
| `export_err_plan` | PLAN ERROR: {msg} |
| `export_err_labels` | LABELS ERROR: {msg} |
| `unsaved_body_one` | There is {n} module on the current canvas that is not in your gallery yet. If you start a new design without saving, it will be lost. |
| `unsaved_body_many` | There are {n} modules on the current canvas that are not in your gallery yet. If you start a new design without saving, they will be lost. |
| `unsaved_save` | Save and continue |
| `unsaved_saving` | Saving… |
| `unsaved_discard` | Discard and start over |
| `unsaved_cancel` | Cancel |
| `pm_play` | PLAY CINEMATIC |
| `pm_pause` | PAUSE CINEMATIC |
| `img_preview_alt` | Space preview |
| `drawer_front_style` | Front Style / Pull |
| `drawer_flat` | Standard (External pull) |
| `drawer_cava_cnc` | Central CNC Cove (Router Recess) |
| `drawer_cava45` | Cove Bevel 45° |
| `drawer_internal` | Internal Drawer (Inset) |
| `cava_cnc_width` | Recess width (mm) |
| `cava_cnc_depth` | Recess depth (mm) |
| `drawer_system_config` | Advanced drawer configuration |
| `drawer_stack_alignment` | Stack alignment |
| `drawer_align_auto` | Automatic by type |
| `drawer_align_top` | Top (Kitchen) |
| `drawer_align_bottom` | Bottom (Closet) |
| `drawer_distribution` | Front distribution |
| `drawer_dist_equal` | Equal heights |
| `drawer_dist_custom` | Custom heights |
| `drawer_dist_kitchen` | Kitchen standard (2 × 150 + rest) |
| `drawer_dist_closet` | Closet standard (bottom) |
| `drawer_bottom_style` | Bottom construction |
| `drawer_bottom_grooved` | Grooved 6mm (standard) |
| `drawer_bottom_screwed` | Screwed 15mm (heavy load) |
| `gal_workshop_title` | Workshop templates · real cut list |
| `gal_load_in_viewer` | Load in viewer |
| `gal_in_production` | Template in production · Brazil workshop |
| `gal_empty_hint` | Save a VALIDATED design with “Save as Viable Design” to populate it. |
| `gal_use` | Use |
| `img_change_photo` | Change photo |
| `app_plan_free` | Free |

Excepciones declaradas (no se tradujeron): `ErrorBoundary` de `App.jsx` (class component, no puede usar el hook), nombres de marca (`Orbin`, `ORBIN SHOWROOM`, `Furniture Engine`), nombres de plan (`PRO CAD`, `Ent.`), siglas y extensiones (`CNC`, `.PDF`, `.CSV`, `.DXF`, `.DAE`).
**Límite honesto:** no se barrieron los textos armados en funciones/props JS fuera de los archivos listados, ni PDFs de cotización/ET térmica más allá de los que ya estaban localizados (`planGenerator`, cajetín del plano ya usaban `lang`). La lista de corte (tabla/CSV/PDF) ahora nombra las piezas con `localizePieceName` (coherencia de taller con plano/etiqueta).

## Bloque B — formatos con locale y autodetección
- `lib/formatLocale.js` (nuevo) + `usePreferences()` expone `fmtDate / fmtDateTime / fmtMoney / fmtNumber`. Locales: PT `pt-BR`, ES `es-CL` (números/moneda) y `es-ES` (fechas), EN `en-US`.
- Todo `toLocale*String()` sin locale desapareció del cliente (el test lo vigila). `ExportPanel` ya no fija `'pt-BR'` (la fecha del cajetín sigue al idioma del plano).
- **Moneda: NO seguía al idioma** (verificado: `$180.71` en los tres; `ResultPanel` usaba `$${v.toFixed(2)}` fijo). Ahora el locale sale del idioma elegido (moneda sigue USD): PT `$ 180,71` · ES `$180,71` · EN `$180.71`. Decimales de m² también.
- **Autodetección** (sin `orbin_lang`): `navigator.language` pt-*→PT, es-*→ES, en-*→EN, otro→PT; persiste con el mecanismo existente; lo guardado siempre gana. Verificado con render: `en-US→EN`, `es-AR→ES`, `pt-PT→PT`, `fr-FR→PT`, y guardado `PT` gana sobre navegador `en-US`.

## Bloque C — pulgadas decimales
- `PreferencesContext`: unidades `mm | cm | in` (`in`: 25,4 exacto, 2 decimales, paso 0,01). Entrada en pulgadas → mm entero al ingresar (igual que cm). Selector de Header: nueva opción `IN`.
- Aplica en: campos del formulario (`InputPanel`, `format()` en todo lo que ya lo usaba), cotas del visor (`dimText`), lista de corte (cabeceras nuevas `w_cm/h_cm/w_in/h_in`). El panel de posición del visor sigue rotulado «(mm)» (fuera de alcance).
- **Cambio de comportamiento declarado:** con unidad **cm** la lista de corte mostraba números en mm con el pie «CM» (inconsistente); ahora muestra cm. Con **mm: idéntico a hoy** (números crudos, cabecera mm).
- Render (real, `/app`, caso dorado 800×720×580): `in` → **31,50 / 28,35 / 22,83 IN** (PT) y `31.50 / 28.35 / 22.83` (EN); `cm` → 80/72/58 CM. Totales de dinero intactos. Fraccionarias 1/16″: fuera.

## Bloque D — candados
- `client/src/lib/i18nParity.test.mjs`: mismas claves PT/ES/EN (incluye las nuevas), sin valores vacíos, mismos `{placeholders}`, y todo `t('…')` de los archivos barridos existe en los 3 idiomas.
- `client/src/lib/noHardcodedUi.test.mjs`: «Proyecto Modular» fuera de ProjectsPanel/App/projects.js; sin `toLocale*()` sin locale; etiquetas del desglose fuera de `PricingDisplay`; escaneo de texto JSX (incluye multilínea) y atributos visibles en 12 archivos barridos con lista de excepciones con motivo (una excepción obsoleta también falla). **Alcance honesto:** no es un escáner general de JSX (no ve textos en props/funciones ni `Texto {x}`). Verificado por mutación: reintroducir «Cancelar» fijo hace fallar el test.
- `server/src/engine/defaultProjectName.test.js`: plantilla y locale del servidor = catálogo/formateador del cliente; criterio de idioma.
- `server/src/engine/i18nAcceptance.test.js`: **render real** (`react-dom/server`, componente de producción) del caso dorado en PT/ES/EN con la API simulada (módulos del motor, precios estáticos): 25 piezas, `$180,71`, etiquetas del desglose en su idioma, sin etiquetas de otro idioma, aviso de repisa VERBATIM, total idéntico con mm/cm/in, 25,4 mm = 1 in.
- Se agregó la prop `defaultExpanded` (default `false`, sin efecto en la app) a `PricingDisplay` solo para poder renderizar el desglose.
- Se actualizaron 2 anclas estáticas de `viewerLayout.test.mjs` (`aria-label="Panel de trabajo"` → `t('app_panel_aria')`).

## Evidencia de aceptación por idioma (render en Chrome, API simulada, `claude/evidencia_parte2/`)
| Idioma | Total | Contador | Desglose |
|---|---|---|---|
| PT | $ 181 → PREÇO VENDA **$ 180,71** | 1 MÓD · 25 PÇ | MATERIAIS · FERRAGENS · Mão de obra · Custos gerais (12%) · Custo base · Margem (35%) |
| ES | $181 → PRECIO VENTA **$180,71** | 1 MÓD · 25 PZ | MATERIALES · HERRAJES · Mano de obra · Gastos generales (12%) · Costo base · Margen (35%) |
| EN | $181 → SALE PRICE **$180.71** | 1 MOD · 25 PCS | MATERIALS · HARDWARE · Labor · Overhead (12%) · Base cost · Margin (35%) |
Capturas: `PT_mm.png`, `ES_mm.png`, `EN_mm.png`, `PT_in.png`, `EN_in.png`. Nada de «MATERIALES» en modo PT.

## Candados generales
- Caso dorado en mm idéntico en los 3 idiomas: **25 piezas, $180,71**.
- Textos del aviso de repisa aprobados por Jess: **intactos verbatim** (los 12 valores están fijados en el test de aceptación).
- **Suite cliente: 117/117** (era 107; +10 nuevos). 
- **Suite servidor: 864 tests · 856 ok · 8 fallan** (`base_regrueso`: `baseRegrueso.test.js`, `baseRegruesoPair.test.js`, `exportAdapters.test.js`). **Son preexistentes:** fallan igual en un checkout limpio de `HEAD` anterior a mis cambios (96 tests, 8 fallas); no toqué motor ni esas rutas. Los 16 tests nuevos del servidor pasan (12 aceptación + 4 nombre por defecto).
- Claves del catálogo: **PT 764 · ES 764 · EN 764**.
- `git status`: limpio salvo untracked conocidos (`_arrancar_*.bat`, `backup_pre_ai_fix.patch`, `claude/`, `orbin-tarea3.bundle`). **Sin push.**

## Pendiente / a revisar por Jess
1. Revisión del EN de las 140 claves (tabla arriba) y de los ES/PT de las 20 `drawer_*` (ES se dejó igual al fallback previo, que ya estaba en portugués para `drawer_front_style` / `drawer_internal`).
2. Las 8 fallas de `base_regrueso` (preexistentes).
3. Decisión de producto: moneda USD fija (`Header` pasa `currency="USD"`); solo cambió cómo se escribe.
