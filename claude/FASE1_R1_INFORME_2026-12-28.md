# Fase 1 · Ronda 1 — Informe (2026-12-28)

Rama `fix/fase1-documentos` (4 commits: 69a39fd, 2ed1a1b, 51a7b91, 58b2f1c). **Sin push.**
Gates: `verify-integrity` OK · client 152/152 · server 864 tests, 8 fallos = los 8 conocidos (ratchet sin tocar) · `npm run build` OK.
Golden intacto: 25 piezas, mismas medidas físicas, geometría y precio no tocados (computeDesignTotals sigue en su test verde).

## Por punto
| Punto | Qué cambió | Cómo verificar |
|---|---|---|
| F-01 | `elevationModel.chainSegments` (cadena telescópica desde bordes reales) + `planRenderer` la usa. Golden: 100 · 22,5 · 193 · 200 · 204,5 = 720 | `client/src/engine/elevationChain.test.mjs` |
| A1/F-02 | Bruto = medida principal en pantalla, CSV de pantalla, CSV de taller, etiquetas y planos; «Final con canto» como columna secundaria; criterio «Medidas de corte (bruto) · canto indicado por borde» en 1.ª fila de CSV, plano y etiquetas. Fuente única `engine/cutListTable.js` | `shopDocs.test.mjs`; server `cutlistParity`/`golden` (ahora leen columnas netas del CSV nuevo) |
| A2/F-03 | `closetEngine` emite `materialId`/`materialName` (`resolveDesignMaterial`); clientes usan `materialInfo/materialLabel`; sin fallback 'MDP'/'HDF'; se eliminó el override `companySettings.material` del cajetín | `shopDocs.test.mjs` |
| F-04 | 28 claves i18n (paridad 867/867/867); tipos, veta y canto localizados vía `shopDocs`; CSV de taller con `lang` y ejes en orden de pantalla (ancho, alto) | `shopDocs.test.mjs`, `i18nParity` |
| F-05 | Unidad elegida en tabla PDF/CSV, etiquetas y CSV de taller; CNC/DXF siguen en mm. **Pendiente:** los planos (ejecutivo y de montaje) dibujan cotas en mm y lo declaran «Unidade: mm»; convertir cotas del dibujo queda para otra ronda | — |
| F-06 | Códigos por TIPO (`LABEL_PREFIX`), iguales en PT/ES/EN, sin colisiones (`ZOC` rodapié ≠ `FGV` frente) | `shopDocs.test.mjs` |
| F-10/F-17 | Cajetín ejecutivo: proyecto real (sin texto fijo), cliente si existe, fecha, material+espesor; cajetín de montaje con texto que se achica (sin truncar ni pisar «PEÇAS»), SETOR/EMPRESA con defaults; escala real sin redondear (`1:7.6`) o «sin escala» | `shopDocs.test.mjs` (escala) + abrir PDFs |
| F-13 | **Pendiente (con motivo):** el isométrico del plano de montaje fue retirado por decisión 2026-07-23 (layout sin espacio). Se corrigió el texto anunciado a «2 vistas (alçado, planta)» en PT/ES/EN. `captures.iso` sigue sin dibujarse | `exp_assembly_plan_desc` |
| F-16 | Tabla PDF: se quitaron las 3 cajas que la cruzaban, ancho completo, sin truncar ni partir IDs; solapes del cajetín corregidos | abrir PDF de lista de corte |
| A9 | Ver abajo (no se corrige) | — |

## Conciliación golden (PT / mm, bruto declarado)
Balcão Base 800×720×580, 25 piezas. Pantalla = CSV de pantalla = CSV de taller (agrupado) = mismas medidas brutas (comprobado en script: `true`). Ej.: Lateral 580 × 720 (final con canto 579,5 × 720), Travessa 764 × 70 (764 × 69,5). Códigos de etiqueta: M1-LAT-01, M1-LAT-02, M1-TRA-01, M1-PIS-01, M1-FND-01, M1-ZOC-01.

## Diagnóstico del 509 (no corregido)
Causa raíz: `server/src/engine/baseRegrueso.js:241` → `const shortSideDepth = D - BT - T` = 530−6−15 = **509** (comentario «FIX R1: deja BT mm al fondo para no colisionar con BR-013», commit b976715). El adaptador de exportación es inocente: sólo reproduce la pieza (el CSV imprime 509 porque la pieza ya mide 509).
Llevarlo a 510 implica quitar `− T` (o `− BT`) de `shortSideDepth`, que además alimenta la posición `BASE_REGRUESO_FRONT_SETBACK + shortSideDepth/2` del lateral corto y la capa `regrueso` (líneas 283–290), y reabre la colisión con BR-013 que ese fix evitaba. Toca geometría de base_regrueso (7 tests conocidos del par + canto) → se deja para Ronda 2 con decisión sobre BR-013. La expectativa 510 del test se mantiene; el ratchet sigue en 8.

## Notas
- Diseños sin `materialId` ahora derivan el id por espesor (15→mdf_15); la UI siempre lo envía, el golden no cambia. Revisar precio si algún cliente llegara sin id con espesor 15.
- Separador decimal: punto en cotas y escala (consistente con pantalla/CSV); antes el plano ejecutivo usaba coma en algunas cotas.
- Los tests de servidor del CSV de taller se adaptaron al contrato bruto/neto (columnas), sin cambiar la expectativa 510.
