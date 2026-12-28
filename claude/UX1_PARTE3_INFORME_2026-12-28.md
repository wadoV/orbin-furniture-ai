# UX-1 PARTE 3 — Una sola tarjeta para la Galería · Informe 2026-12-28

Solo presentación. Motor, servidor, datos guardados de la galería, acciones, orden, filtros y buscador: **sin tocar** (`git diff 6177ab4 -- server` vacío; no se tocó `client/src/engine`). **Sin push.** Informe sin commitear.

## Commits (locales)
| Commit | Qué |
|---|---|
| `f272f8e` | 12 claves i18n de la tarjeta (PT/ES/EN) |
| `09b903e` | componente único `GalleryCard.jsx` |
| `016f569` | `GalleryCatalog` usa `GalleryCard` para las dos variantes; textos al catálogo; grilla con breakpoints de la casa |
| `9242dc1` | candado `galleryCard.test.mjs` |

## Paso 0 — Inventario (antes de tocar)
| # | Variante | Dónde | Qué difería del sistema |
|---|---|---|---|
| 1 | **Plantilla de taller** (despiece literal) | sección superior de `GalleryCatalog.jsx` | Fila ancha propia (`border-primary/25 bg-primary/5`); título 13 px black; botón «Cargar en el visor» 10 px con `px-4 py-2` propio; **píldora turquesa `sky`** («Modelo en producción»); lista de notas con bordes/texto `sky-400/60`/`sky-200/80`; botón de notas 9 px `bg-white/5`; textos fijos en español («módulos», «piezas», «notas técnicas») |
| 2 | **Diseño viable** (modelos guardados + semillas) | grilla principal | `bg-surface-3/40 border-white/5`; título 12 px black; escudo `emerald-400/80`; **categoría como píldora `rounded-full bg-primary/10` de 8 px**; `module_type` en otra píldora 8 px; meta 10 px; botones Copiar/Usar/Eliminar de ~32–36 px de alto (bajo 44); «Usar» en tinte ámbar translúcido; confirmación de borrado en `rose-500/300` con «Sí» y `aria-label` fijos en español; detalle «gav · puertas · horizontal/vertical · con/sin rodapié» fijo en español |
| — | **Propuesta de IA** | — | **No comparte superficie con la galería** (vive en el visor/chat, `lib/proposalView.js`); no hay tarjeta de propuesta en la Galería. Fuera de alcance por no existir ahí |
| — | Buscador y chips de filtro | barra de herramientas | No son tarjetas; sin cambios (chips siguen en 9 px — ver hallazgos) |

Radios: `rounded-2xl` (tarjeta) con `rounded-lg`/`rounded-xl`/`rounded-full` mezclados dentro. Sombras: ninguna en tarjetas (solo borde). Grilla: `sm:2 / lg:3`, fuera de los breakpoints de la casa.

## Qué convergió
**Todo converge en un único `GalleryCard`** (ambas variantes usan el mismo componente; el candado exige exactamente 2 usos).
- Estructura: miniatura → nombre (+ escudo «verificado») → etiquetas sobrias → meta → acciones.
- Tokens de la casa: `bg-surface` / `hover:bg-surface-2`, `border-border`, `hover/focus-within:border-primary/40`, `text-muted`, `text-success`, `text-danger-fg`, `.btn-primary` / `.btn-secondary`. **Cero colores fuera de paleta** (se fueron `sky`, `emerald`, `rose`).
- Categoría = etiqueta sobria (`border-border bg-surface-3 text-muted`), igual que `module_type` y «en producción»: ya no hay píldora de otro color.
- Foco: anillo ámbar global de `index.css` (`:focus-visible`) + borde ámbar de la tarjeta con `focus-within`.
- Táctil: todas las acciones `min-h-[44px]`; eliminar/cancelar `w-11` (44 px).
- Texto: nada por debajo de `text-muted` (#A0A0A0, ≥4.5:1, ya garantizado por `uxTokens.test`); tamaños ≥10 px en etiquetas, 12 px en meta.
- Grilla: `1 col <768 · 2 cols 768–1279 · 3 cols ≥1280` con las pantallas `tablet`/`desktop` de `breakpoints.js`.
- **Miniatura** (decisión a revisar): los datos de la galería no guardan imagen. Se dibuja una silueta frontal esquemática (SVG) **derivada de ancho/alto/gavetas/puertas/disposición ya guardados**, con una sola escala para x e y → siempre en su proporción real. No agrega datos nuevos.

## Idiomas
- Las categorías ya salían del catálogo (`tr('cat_' + …)`): verificado, la tarjeta las consume de ahí.
- **12 claves nuevas por idioma** (`gal_card_modules/pieces/notes/drawers/doors/horizontal/vertical/baseboard/no_baseboard`, `gal_confirm_yes`, `gal_confirm_delete_named`, `gal_delete_named`). **Catálogo: 820 → 832 en PT, ES y EN (paridad total).**
- EN **a revisar por Jess**: «{n} modules / pieces / technical notes / drawers / doors», «with baseboard / no baseboard», «Yes», «Confirm deleting {name}», «Delete {name}».
- Cambio visible de texto (misma información, ahora localizada): «gav» → «gavetas / cajones / drawers»; antes se veía español en PT y EN.
- Etiquetas largas: nombre con 2 líneas (`line-clamp-2`), etiquetas y meta con `break-words`; verificado con un nombre de 100 caracteres y EN/ES.

## Lo que NO cambió
Acciones Copiar / Usar / Eliminar (confirmación en dos pasos) / Cargar en el visor / notas técnicas: mismos handlers. Mismo orden, filtros por categoría y buscador. Mismos datos por tarjeta: nombre, categoría, `module_type`, medidas, gavetas, puertas, disposición, rodapié; en taller: medidas, módulos, piezas, origen, notas. **Precio:** la galería no tiene precio en sus datos hoy, por eso no se muestra (el briefing lo mencionaba como meta posible).
Único cambio de layout con efecto: los puntos de quiebre de la grilla pasan a los de la casa (640–767 pasa de 2 a 1 columna; 1024–1279 pasa de 3 a 2).

## Candados y verificación
- Dorado ($180,71 / 25 piezas) y fixture «QA CÉU UX1 verificada»: sin cambios (no se tocó motor, servidor ni datos). La reapertura en vivo la hace Céu.
- **Cliente: 138/138** (133 + 5 nuevos de `galleryCard.test.mjs`: tarjeta única, sin colores fuera de paleta, táctil ≥44, claves/placeholders en 3 idiomas, proporción de la miniatura).
- **Integridad:** `verify-integrity.cjs` OK. **Build cliente:** OK.
- **Servidor:** **864 tests · 856 pasan · 8 fallan** (corrido en 3 tandas de archivos por lentitud del disco). Los 8 son los conocidos de `base_regrueso` (generador, motor, par espejado, armado, exportAdapters); el servidor no tiene ningún cambio en esta parte, así que fallan igual en HEAD. El caso dorado (`i18nAcceptance`, 25 piezas / $180,71) **pasa**.
- Render propio (Chromium headless contra el componente real, mismos datos): `claude/evidencia_parte3/`
  - `ANTES_PT_{585,768,escritorio}.png`, `ANTES_ES_585.png`
  - `DESPUES_PT_{585,768,escritorio}[_tarjetas].png`, `DESPUES_ES_{585,768}[_tarjetas].png`, `DESPUES_EN_{585,escritorio}[_tarjetas].png`
  - `DESPUES_{ES,EN}_585_textos_largos.png` (nombre largo + etiquetas ES/EN)
  - Cada `DESPUES_*` sin sufijo = parte superior (taller); `_tarjetas` = grilla de modelos.
  - Nota: las capturas «antes» incluyen la grilla en 3 columnas con botones de ~32 px; no hay captura «antes» en EN/ES-768 (el antes en ES/PT muestra el mismo layout).

## Hallazgos fuera de alcance (no tocados)
1. Pie de la galería y vacíos con texto fijo: «plantilla(s)» (`13 / 13 PLANTILLAS` sale en ES aunque la UI esté en PT/EN), «Aún no hay plantillas verificadas», «Sin resultados para este filtro», «No pudimos cargar / eliminar…». No son la tarjeta; el barrido `noHardcodedUi` no los ve (están en expresiones).
2. Plurales: «1 puertas / 1 gavetas» (el catálogo no tiene plural; igual que antes).
3. Los chips de categoría y el buscador siguen en 9–12 px y bajo 44 px de alto táctil.
4. El buscador no filtra las plantillas de taller (comportamiento previo).
5. La línea de detalle conserva «—» cuando no hay gavetas (comportamiento previo: «0 gavetas · 2 portas · — · sem rodapé»).
6. Antes de mi cambio, el `git commit` en la carpeta compartida dejaba `.lock` huérfanos; borré los míos (`HEAD.lock`, `next-index-4.lock`) tras recibir permiso de borrado.
