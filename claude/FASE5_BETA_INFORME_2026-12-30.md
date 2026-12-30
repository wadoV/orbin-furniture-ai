# Fase 5 — BETA rotulado · Informe (2026-12-30)

Rama `fase5-beta-rotulo` (desde main b2e37c1). **Push: NO** (lo hace Eduardo). Un commit por tarea + 1 de ajuste de test del servidor + este informe.

## Resultado por tarea
| Tarea | Commit | Estado |
|---|---|---|
| T1 sello BETA en la cabecera (junto al logo, visible también para la cuenta del dueño, sin condicionales de plan/rol) | 4048b31 | hecho |
| T3 versión `0.9.0-beta` (3 package.json + lockfiles + `client/src/config/version.js`, /health, pantalla de bienvenida, pie del PDF) y nota «qué es esta beta» ES/PT/EN abierta desde el sello | 84d0295 | hecho |
| T4 canal `beta_feedback`: botón en cabecera + acceso desde la nota | a9b3e3e | hecho (ver premisa) |
| T2 estampa en todas las exportaciones | 98588b5, de80a39 | hecho |
| T5 pasada del dorado en `claude/evidencia_fase5/` + chequeo de puerta | 7315227 | hecho |

## Premisa corregida (T4)
La app **no tenía ninguna UI** para `beta_feedback` (solo existían tabla y trigger en la BD viva; no hay migración en el repo). Se construyó formulario + botón; inserta sin `.select()` y sin `user_id` (lo pone el trigger). **RLS no se tocó** (`beta_feedback_insert_anyone`, INSERT anon+authenticated, with_check true: queda para la revisión semanal del laboratorio; ojo, es abierta a cualquiera y sin límite de tasa).

## Estampa (T2) — dónde va, por formato
Texto: «VERSIÓN DE PRUEBA — verificar medidas antes de cortar» / «VERSÃO DE TESTE — …» / «TEST VERSION — verify measurements before cutting» (clave i18n `beta_stamp`, idioma del documento).
- **CSV** (despiece de fábrica, tabla, panel, adaptador, BOM): primera fila. *Cambio de contrato*: el criterio «bruto» pasa a la fila 2 y los encabezados a la 3 (se adaptaron 3 tests existentes que asumían el orden).
- **PDF**: lista de corte (cada página), BOM (cada página), etiquetas 60×40 (cada etiqueta), plano ejecutivo 2D (cabecera).
- **SVG/PDF de planos**: plano de módulo, conjunto y folha de corte llevan la estampa al pie (y=721, dentro del marco; se movió desde 716 porque chocaba con el último texto del conjunto, y=708).
- **DXF**: comentario `999` inicial + `TEXT` visible en la capa ORBIN-TITULO. **DAE**: comentario XML + `<comments>`. **OBJ / G-code**: primera línea comentario. **glTF**: `asset.extras.stamp`.
- Extra: ficha técnica PNG y captura PNG del visor (se imprimen/comparten).
- No estampado, con motivo (en la guardia del test): JSON de proyecto (dato reimportable), logo de empresa, visor AR (glb de visualización).

**Límites honestos**: DXF es ASCII R12, la estampa va sin acentos («VERSION DE PRUEBA - …»). En DAE/OBJ/glTF/G-code el aviso es comentario/metadato: COLLADA y glTF no tienen primitiva de texto visible, así que un software que no muestre comentarios no lo enseñará. El plano de montaje PDF es una imagen rasterizada (verificado a la vista, no es extraíble como texto). El idioma de DXF/DAE/OBJ/glTF/G-code sigue el idioma de la UI (`docLang`); sin él cae a PT.

## T5 — puerta fantasma: NO reproduce
El dorado (0 puertas, 25 piezas) no genera ninguna pieza de puerta ni 798×253 en ningún documento (detalle en `claude/evidencia_fase5/CHEQUEO.md`; guardado por test). Se declara muerta **para el dorado**; no se probó el caso con puertas declaradas (el fantasma original venía de `door798.response.json`, fuera de alcance aquí). DXF/DAE no los descargó el harness (compuerta de plan); se generaron con las funciones del motor (`_gen/gen_dorado.mjs`).

## Gates (medidos, no supuestos)
- Cliente: **303/303** (baseline 269 → +34: sello 3, nota 4, versión 4, feedback 10, estampa 13).
- Servidor: **968/968** (192+223+244+309; sin cambio). Una primera corrida del chunk 0 dio 1 fallo real (test de `exportAdapters` asumía `lines[0]` = criterio); corregido en de80a39 y re-corridos los 4 chunks.
- Candados 13/13 · `verify-integrity` OK · build del cliente OK.
- Dorado intacto: $256,15 (sin tampo) / $292,14 (con tampo), 25 piezas, módulos sin mutar tras exportar (test).
- `known-failures.json` sin cambios (el conteo del servidor no cambió).

## ADENDA — T6 / T7 / T8 (mismos gates, un commit por tarea: `68820a1`, `55484e8`, `a6ee765`)

### T6 — fuera el QR de la segunda vía de etiquetas
- **Qué había:** `generatePieceStickerSVG` (planGenerator.js) imprimía un recuadro punteado + el texto `QR_HOOK` + la URL de rastreo `orbin.app/track/piece?…`. La vía `labelsPdf.js` ya cumplía A6.
- **Hecho:** quitado el placeholder y la URL (era el payload del QR; sin QR ni endpoint de rastreo era un texto muerto). Nuevo 4.º parámetro opcional `logo {dataUrl,w,h}`: con logo, va en la caja de 80×80 donde estaba el QR (proporción conservada) y el texto se corre a la derecha; sin logo no se dibuja nada (ni QR ni recuadro) y el texto usa todo el ancho. Imprime el código único de pieza, igual que `labelsPdf.js`. `projectId` queda en la firma por compatibilidad.
- **Evidencia de uso (no se borra):** `git grep generatePieceStickerSVG` → solo su definición y `server/src/engine/pieceNamesI18n.test.js:153`. **Ninguna pantalla ni exportador la llama**: `ExportPanel.jsx` genera las etiquetas solo con `labelsPdf.buildEtiquetasDoc`. Es decir, hoy es código sin llamador real (lo que se ve en el video no sale de la UI actual con esta función). Se corrigió igual, como pidió el brief; la decisión de borrarla queda para Eduardo/Céu.
- **Candado** `fase5T6EtiquetaSinQR.test.mjs` (3 tests): ninguna etiqueta de las 25 piezas × 3 idiomas × con/sin logo contiene «QR», «QR_HOOK» ni la URL; el PDF térmico tampoco; el código fuente no recupera el placeholder. Contrastado contra el código anterior: falla (3/3).
- Nota: `scripts/planGenerator.cjs` es un artefacto generado e ignorado por git (`.gitignore:86`); se regenera con `plan:snapshot`.

### T7 — la bancada como referencia en el plano de montaje
- **Hecho:** en el alzado frontal, una barra **punteada sin relleno** (25 mm a escala) sobre el módulo, rotulada «bancada (externa)» / «bancada (externa)» / «countertop (external)» (ES/PT/EN, clave `countertop_ref`). En la planta, contorno punteado + el mismo rótulo. También en la vista de conjunto (rótulo solo si el ancho dibujado lo permite). Se reservan 22 px sobre el alzado del plano de módulo (escala −5 % solo en módulos base).
- **Condición:** `moduleType === 'base'` (la regla del motor: base cierra con travesaños, sin techo) y que el módulo no traiga ya una pieza real de bancada/techo.
- **No es pieza:** despiece 25 (el `data-ref` no entra a ninguna lista), la hoja de corte no lo menciona, el módulo no se muta, dorado **$256,15 / $292,14** intacto. A3 intacta.
- **Candado** `fase5T7BancadaReferencia.test.mjs` (4 tests; 2 de ellos son invariantes que pasan también con el código viejo, los otros 2 fallan contra él). Revisado a la vista renderizando los SVG (`claude/evidencia_fase5/adenda/plano_montaje_dorado_{ES,EN}.svg`, `plano_conjunto_dorado_PT.svg`).
- **Visor 3D:** no se tocó ni se verificó a la vista si el módulo base se lee «sin tampo» ahí (el mismo hueco puede existir). Queda pendiente decidir y, si se quiere, medirlo con el mismo método de T8.
- **Fuera de alcance, abierto:** el **Plano Ejecutivo PDF** (`planRenderer.drawElevation`) tiene el mismo hueco, pero su cota de alto total corre justo sobre el módulo y chocaría con la referencia; no se tocó.

### T8 — estado vacío del visor (hallazgo del video): ya está centrado en el visor
- **No reproduce en el código actual.** El síntoma (bloque en el centro de la ventana: cx 561,5 en 1124 px) es exactamente el «antes» documentado del Fix 4 de UX-1 (`bc50db5`, 2026-12-28; «cx 546» en 1093 px). El video es del 26-12, anterior a ese fix; además muestra el visor en x=340–1124, un layout que el build actual ya no tiene.
- **Medición real** (Chrome headless sobre el build compilado, `VITE_DEMO_MODE=true`, ruta `/app`; `claude/evidencia_fase5/adenda/medir_estado_vacio.cjs`, captura `estado_vacio_1124x631.png`):

| Ventana | Visor (x) | cx visor | cx bloque | Δ |
|---|---|---|---|---|
| 1124×631 | 397–1107 | 752,0 | 752,0 | **0,0 px** |
| 1366×768 | 441–1349 | 895,0 | 895,0 | 0,0 px |
| 1280×720 | 441–1263 | 852,0 | 852,0 | 0,0 px |
| 1093×631 | 397–1076 | 736,5 | 736,5 | 0,0 px |
| 900×700 | 397–883 | 640,0 | 640,0 | 0,0 px |

- Sin cambio de código. Candados ya existentes que lo guardan: `viewerLayout.test.mjs` (Fix 4) y `emptyStateLayout.test.mjs`. Si Eduardo lo sigue viendo corrido en su máquina, es una versión desplegada anterior al Fix 4: verificar que el despliegue incluya `bc50db5`.
- Límite: la medición usa el build de la fusión `f9091e2` (que ya contiene el Fix 4); T1–T5 solo tocaron 14 líneas de `Viewer3D.jsx` (captura con estampa), no su layout.

### Gates de la adenda (medidos)
- Cliente **310/310** (303 + 7: T6 3, T7 4) · servidor **968 · 0 fallos · 0 conocidos** (sin cambio) · candados **13/13** · `verify-integrity` OK · build OK · dorado intacto ($256,15 / $292,14, 25 piezas).
- Servidor, candados y build corrieron sobre una exportación limpia de `a6ee765` (el mount es lento); cliente e integridad, sobre el repo.

## Pendientes para Eduardo
1. `git push` (no lo hice).
2. Subir `claude/evidencia_fase5/` al chat para Céu.
3. `claude/evidencia_fase1/_harness/door798.response.json` sigue modificado y fuera de todos los commits.
4. Decisión abierta: RLS de `beta_feedback` (insert anónimo sin límite) → revisión semanal del lab.

## Merge a main (2026-12-30)

- Respaldo de main antes del merge: `backup/main-pre-merge-fase5-2026-12-30` → `b2e37c1`
- Merge: `c344b3b` (`git merge --no-ff fase5-beta-rotulo`, rama @ `0961bd5`)
- HEAD resultante: `c344b3b`
- Push: no realizado (lo hace Eduardo).

Gates sobre main tras el merge:

- Servidor: 968/968 (engine 748, ai 61, health 6, routes 153).
- Cliente: 310/310.
- verify-integrity: BLINDAJE OK.
- Build (`vite build`): OK. El `client/dist/index.html` que regenera el build se restauró a HEAD para no dejar cambios sueltos.
- Dorado $ 256,15 / $ 292,14: cubierto por las aserciones de cliente (`betaStamp`, `fase5T7BancadaReferencia`, `labelsBom`, `precioDesdeDespiece`), todas en verde. No se regeneró `_gen/gen_dorado.mjs` para no sobrescribir la evidencia.
- Candados: no identifiqué un script separado de candados; la cobertura es la de los tests de servidor y cliente anteriores.

Incidente en el merge: el primer intento se interrumpió a medias (index.lock y archivos que git no pudo reemplazar en la carpeta conectada). Se restauró el árbol a main, se eliminaron solo los archivos sin seguimiento que el merge fallido había creado (todos presentes en el árbol de fase5) y se reintentó el merge sin pérdida. El cambio local de `claude/evidencia_fase1/_harness/door798.response.json` (suelto, previo al merge) se conservó sin tocar.
