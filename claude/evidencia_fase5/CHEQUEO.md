# Fase 5 · T5 — Pasada de exportación del dorado (2026-12-30)

Dorado: Balcão Base 800×720×580, MDF 18, 3 gavetas, 0 puertas, 25 piezas (idioma de los documentos: PT, unidad mm).
Origen: UI real en Chromium (harness `claude/evidencia_fase1/_harness`, reconstruido con el código de esta rama) para los PDF/CSV/CNC/OBJ/glTF;
`_gen/gen_dorado.mjs` para BOM, DXF, DAE y los SVG de plano/folha (las funciones reales del motor).

| Archivo | Págs | Estampa | Líneas con «porta/door/PTA» | 798×253 |
|---|---|---|---|---|
| despiece_CSV_panel.csv | – | 1.ª fila | 0 | 0 |
| despiece_CSV_tabla.csv | – | 1.ª fila | 0 | 0 |
| etiquetas_termicas.pdf | 25 | 25 de 25 etiquetas | 0 | 0 |
| bom.csv / bom.pdf | 1 | 1.ª fila / cada página | 0 | 0 |
| lista_de_corte_PDF.pdf | 2 | 2 de 2 páginas | 0 | 0 |
| plano_ejecutivo_2D.pdf | 1 | cabecera | 0 | 0 |
| plano_montaje_y_folha_de_corte.pdf | 2 | pie de las 2 hojas (PDF rasterizado: verificado a la vista; el texto no es extraíble) | 0 | 0 |
| plano_modulo.svg, folha_de_corte_1.svg | – | pie, `data-beta-stamp` | 0 | 0 |
| modelo.dxf | – | comentario 999 + TEXT visible (capa ORBIN-TITULO) | 0 | 0 |
| modelo.dae | – | comentario XML + `<comments>` | 0 | 0 |
| modelo.obj / modelo.gltf / cnc_gcode.cnc | – | cabecera / `asset.extras.stamp` / `;` inicial | 0 | 0 |

**Puerta fantasma (798×253): NO reproduce.** El dorado declara 0 puertas, `extractPieces` devuelve 25 piezas sin ninguna de tipo puerta ni de 798×253,
y ninguno de los documentos de arriba contiene una pieza de puerta (el BOM solo trae correderas y puxadores, sin bisagras).
Guardado por test: `client/src/engine/betaStamp.test.mjs` («T5 · el dorado declara 0 puertas…»).

Límite: en esta pasada el harness no descargó DXF/DAE por la UI (compuerta de plan en el harness); se generaron con las mismas funciones del motor y quedan cubiertos por tests.
