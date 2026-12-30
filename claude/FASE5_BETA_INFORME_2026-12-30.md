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

## Pendientes para Eduardo
1. `git push` (no lo hice).
2. Subir `claude/evidencia_fase5/` al chat para Céu.
3. `claude/evidencia_fase1/_harness/door798.response.json` sigue modificado y fuera de todos los commits.
4. Decisión abierta: RLS de `beta_feedback` (insert anónimo sin límite) → revisión semanal del lab.
