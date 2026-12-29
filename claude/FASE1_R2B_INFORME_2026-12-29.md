# Fase 1 · Ronda 2B — Informe (2026-12-29)

Rama `fase1-r2b` (desde `main` @ dad4960). **Sin push** (lo hace Eduardo). Commits por tarea: `5a07803` (T3+T5) · `23a9801` (T1+T2) · `24362d8` (T4) · `f6de5d2` (T6) + el commit de este informe y la evidencia regenerada.
**Dorado intacto:** Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas = **25 piezas · $ 191,43 sin bancada · $ 227,42 con bancada** (test `labelsBom.test.mjs` + camino del formulario `formularioTopologia.test.js`).

## Resultado de las suites
| Suite | Resultado |
|---|---|
| Cliente `npm test` | **197 / 197** verde |
| Servidor | **910 tests · 908 ok · 2 fallos = exactamente los 2 conocidos** (`base_regrueso · armado de una unidad`: DERECHO e IZQUIERDO, «falso regrueso… 35 mm de rodapié»). Se corrió en 4 tandas porque la corrida única excede el tiempo del shell de este montaje. |
| `server/src/routes/formularioTopologia.test.js` (candado del dorado por el camino del formulario) | corre y pasa (3/3) |
| `scripts/verify-integrity.cjs` | OK |
| Build cliente (`vite build`) | OK. Se construyó sobre una copia fuera del montaje: en el montaje Windows `vite build` muere con `EMFILE` (límite de archivos del entorno, no del código). |

## T3 — Un código por pieza física (primero, como pedía el brief)
**Gramática:** `M{n}-{TIPO}[-{L|R}]-{NN}`
- `M{n}`: posición del módulo en el proyecto. `TIPO`: 3 letras por tipo de pieza (LAT, TRA/TRB/TRF travesaños, PIS piso, FND fondo, ZOC zócalo, FGV frente de gaveta, CGL lateral de cajón, CGE frente/trasera de cajón, FCG fondo de cajón, PTA puerta, EST estante, BNC bancada, TMP tamponado…).
- `L|R`: solo si la pieza tiene lado (izquierda ≠ derecha); sale del id del motor, del nombre (Izq/Der/Esq/Dir/left/right) o del orden en x de las copias.
- `NN`: correlativo por (módulo, tipo, lado), **una copia física = un código**. Independiente del idioma.
- Implementación: `client/src/engine/pieceCodes.js` (función pura sobre el resultado del motor: **no toca el motor ni los precios**). Se estampa una vez en `App.jsx` (pantalla + ExportPanel) y de forma idempotente en `exportDesign`, ExportPanel y la folha.
- Superficies que ya muestran el mismo código: tabla en pantalla, CSV de corte, etiquetas, folha de corte, capas/bloques DXF, componentes DAE (verificado por test: `pieceCodes.test.mjs`, `labelsBom.test.mjs`, y por parseo en `verificar_cad.salida.txt`).
- Nota: OBJ/glTF **no** se renombraron (no son superficie de la app y sus tests fijan los nombres viejos).

### Tabla del dorado (25 piezas)
Etiqueta vieja: el prefijo real era `ORB-<id del módulo>-`; abajo `…`. El DXF viejo agrupaba por abreviatura (1 capa por grupo, y no exportaba laterales/frentes/fondos de cajón ni fondo); el DAE viejo nombraba cada nodo por el nombre de la pieza (con duplicados, p. ej. dos «Lateral Cajón 1»).

| # | Código nuevo (único, 6 superficies) | Pieza | id viejo pantalla/CSV | etiqueta vieja | capa DXF vieja | nodo DAE viejo |
|---|---|---|---|---|---|---|
| 1 | **M1-LAT-L-01** | Lateral Izquierdo | LAT-L-001 | …-LAT-01 | M1-LAT-1 | Lateral Izquierdo |
| 2 | **M1-LAT-R-01** | Lateral Derecho | LAT-R-002 | …-LAT-02 | M1-LAT-2 | Lateral Derecho |
| 3 | **M1-TRB-01** | Travesaño Trasero | TRAV-B-003 | …-TRA-01 | M1-TRA-1 | Travesaño Trasero |
| 4 | **M1-PIS-01** | Base Inferior | BASE-004 | …-PIS-01 | M1-BASE-1 | Base Inferior |
| 5 | **M1-FND-01** | Fondo | FUNDO-005 | …-FND-01 | — (no se exportaba) | Fondo |
| 6 | **M1-ZOC-01** | Zócalo Frontal | RODAPIE-FRONTAL-006 | …-ZOC-01 | M1-ZOC-1 | Zócalo Frontal |
| 7 | **M1-ZOC-02** | Zócalo Trasero | RODAPIE-TRASERO-007 | …-ZOC-02 | M1-ZOC-2 | Zócalo Trasero |
| 8 | **M1-FGV-01** | Frente Gaveta 1 | GAV-FF-008 | …-FGV-01 | M1-FFR-1 | Frente Gaveta 1 |
| 9 | **M1-CGL-L-01** | Lateral Cajón 1 (1/2) | GAV-LAT-009-1 | …-CGV-01 | — (no se exportaba) | Lateral Cajón 1 |
| 10 | **M1-CGL-R-01** | Lateral Cajón 1 (2/2) | GAV-LAT-009-2 | …-CGV-02 | — (no se exportaba) | Lateral Cajón 1 |
| 11 | **M1-CGE-01** | Frente/Trasera Cajón 1 (1/2) | GAV-EST-010-1 | …-CGV-03 | — (no se exportaba) | Frente/Trasera Cajón 1 |
| 12 | **M1-CGE-02** | Frente/Trasera Cajón 1 (2/2) | GAV-EST-010-2 | …-CGV-04 | — (no se exportaba) | Frente/Trasera Cajón 1 |
| 13 | **M1-FCG-01** | Fondo Cajón 1 | GAV-FUNDO-011 | …-FCG-01 | — (no se exportaba) | Fondo Cajón 1 |
| 14 | **M1-FGV-02** | Frente Gaveta 2 | GAV-FF-012 | …-FGV-02 | M1-FFR-2 | Frente Gaveta 2 |
| 15 | **M1-CGL-L-02** | Lateral Cajón 2 (1/2) | GAV-LAT-013-1 | …-CGV-05 | — (no se exportaba) | Lateral Cajón 2 |
| 16 | **M1-CGL-R-02** | Lateral Cajón 2 (2/2) | GAV-LAT-013-2 | …-CGV-06 | — (no se exportaba) | Lateral Cajón 2 |
| 17 | **M1-CGE-03** | Frente/Trasera Cajón 2 (1/2) | GAV-EST-014-1 | …-CGV-07 | — (no se exportaba) | Frente/Trasera Cajón 2 |
| 18 | **M1-CGE-04** | Frente/Trasera Cajón 2 (2/2) | GAV-EST-014-2 | …-CGV-08 | — (no se exportaba) | Frente/Trasera Cajón 2 |
| 19 | **M1-FCG-02** | Fondo Cajón 2 | GAV-FUNDO-015 | …-FCG-02 | — (no se exportaba) | Fondo Cajón 2 |
| 20 | **M1-FGV-03** | Frente Gaveta 3 | GAV-FF-016 | …-FGV-03 | M1-FFR-3 | Frente Gaveta 3 |
| 21 | **M1-CGL-L-03** | Lateral Cajón 3 (1/2) | GAV-LAT-017-1 | …-CGV-09 | — (no se exportaba) | Lateral Cajón 3 |
| 22 | **M1-CGL-R-03** | Lateral Cajón 3 (2/2) | GAV-LAT-017-2 | …-CGV-10 | — (no se exportaba) | Lateral Cajón 3 |
| 23 | **M1-CGE-05** | Frente/Trasera Cajón 3 (1/2) | GAV-EST-018-1 | …-CGV-11 | — (no se exportaba) | Frente/Trasera Cajón 3 |
| 24 | **M1-CGE-06** | Frente/Trasera Cajón 3 (2/2) | GAV-EST-018-2 | …-CGV-12 | — (no se exportaba) | Frente/Trasera Cajón 3 |
| 25 | **M1-FCG-03** | Fondo Cajón 3 | GAV-FUNDO-019 | …-FCG-03 | — (no se exportaba) | Fondo Cajón 3 |

## T1 (A6) — Logo en etiquetas, sin QR
- QR y su recuadro **eliminados** (también el texto `etiquetas_qr_placeholder` y el tag «QR Ready»). Dibujo extraído a `client/src/engine/labelsPdf.js`.
- Subida de logo en «Datos de Emisión» (PNG/JPG ≤ 2 MB, se reduce a ≤ 400 px, fondo blanco). Persiste como **predeterminado de la cuenta** (`orbin-company-logo-v1:{usuario}`, `lib/companyLogo.js`), en toda sesión y proyecto, y sale **en el lugar del QR** en cada etiqueta. Con logo se puede quitar.
- Sin logo: no se dibuja nada (ni QR ni recuadro, ni divisor) y la columna de datos usa todo el ancho.
- Pie sin solapes: criterio+unidad (≤ 2 líneas, ancho completo) → separador → fila [módulo | código]. Revisado en imagen a 300 dpi.
- Código impreso = código único de T3.
- Evidencia: `etiquetas_dorado_con_logo.pdf` / `etiquetas_dorado_sin_logo.pdf` (25 etiquetas c/u, logo de prueba `logo_prueba.png`).

## T2 (A7) — BOM de herrajes
- `client/src/engine/bomExport.js`: sale de `calculateQuote(modules).hardware` (**la misma fuente del cobro de T6/2A**); el total del documento es `quote.hardware.total` y la suma de líneas coincide al centavo (test). Por línea: nombre, cantidad, unidad, precio unitario, total; más total general. Formatos CSV y PDF A4 (cabecera ámbar, tabla en grilla, igual criterio que los otros documentos).
- Ubicación: panel «Exportación» junto a CSV/etiquetas, botones «Descargar CSV» / «Imprimir PDF».
- **Dorado:** 3 pares de correderas $25,50 + 3 manijas $8,40 = **$33,90** (coincide con el cobro). Evidencia: `bom_dorado.csv`, `bom_dorado.pdf`.
- Decisiones a confirmar por Eduardo: (1) solo lista lo que se **cobra** (bisagras, correderas, manijas, pinos); minifix/confirmat del BOM del motor no tienen precio en el catálogo, así que no entran. (2) Uso el mismo permiso que las etiquetas (`canExportBOM`, plan Industrial), como el resto de los documentos de taller. (3) La bancada es línea propia del presupuesto, no herraje. (4) Si el diseño es antiguo y no trae BOM, el documento lo avisa («cantidades estimadas»).

## T4 (D4) — Montaje del fondo
Nuevo control en el formulario: **Automático** (por defecto = comportamiento de siempre) / **Sobrepuesto** / **Ranurado-embutido** / **Con tamponamiento** (`backMount`; registrado en `DEFAULTS`, contrato de parámetros y motor). El canto del fondo en despiece y documentos sale de la pieza, así que responde solo (`t4_fondo.salida.txt`):

| montaje | piezas | fondo (mm) | canto |
|---|---|---|---|
| auto | 25 | 764×532×6 | sin canto |
| sobrepuesto | 25 | 798×532×6 | 4 lados |
| ranurado | 25 | 776×544×6 | sin canto |
| con tamponamiento | 27 | 762×532×6 | sin canto (lo cierra el tamponado) |

⚠️ «Con tamponamiento» **agrega tamponado en ambos laterales** si el mueble no tenía (suma 2 piezas y por tanto costo); se informa como ajuste (`BACK_MOUNT_TAMPONADO_ADDED`, ES/PT/EN). Solo ocurre si el usuario lo elige. En aéreos el fondo estructural de 15 mm sigue mandando (regla existente).

## T5 — Bloque CAD editable
Verificado **parseando** los archivos generados con los exportadores reales (`verificar_cad.py` → `verificar_cad.salida.txt`, ALL OK):
- **DXF:** `$INSUNITS = 4` (mm); 25 BLOCKs nombrados por código con geometría real (3DFACE, espesores 6 y 18); modelo ensamblado = 1 INSERT por pieza en capa `3D-{código}`; **despiece plano** con las 25 piezas a tamaño **bruto** real (p. ej. LAT 580×720, FGV 760×193, FND 764×532, PIS 764×580, CGL 500×192, CGE 702×192, FCG 738×500), una capa por pieza con su código, rótulo «código · medidas · canto», **0 solapes**, distribución tipo plano de corte (no nesting). Cotas en planta y rótulo de módulo/proyecto.
- **DAE (SketchUp):** unidad mm; 25 componentes nombrados por código, con materiales («MDF 18 mm», «MDF 6 mm»); dos grupos: «MODELO 3D» y «DESPIECE PLANO» (componentes por código a espesor real); 0 solapes.
- Nota sobre `$INSUNITS`: el brief decía que «hoy sale 13»; en el repo ya se escribía 4 en el HEADER. El formato es R12 (AC1009), que formalmente no define esa variable; se escribe igual y `ezdxf` la lee como 4. Si Eduardo ve 13 en su CAD, es la versión del archivo que abre, no esta.
- Cambio deliberado: las cotas del viejo alzado frontal se reemplazaron por cotas en planta.

## T6 — Residuos
- (a) Botón CSV ya no dice «medidas líquidas/netas»: dice que son medidas de corte (bruto) con el canto por lado y un código único por pieza (ES/PT/EN).
- (b) Cajetín del plano de montaje: el campo del dibujante (x 832, ancho 86 → 918) pisaba el de la fecha (x 902). Ahora termina en 896 (test `cajetinSolape.test.mjs`).
- (c) Consumidores del cliente que leían placa/kerf globales ahora leen el taller (espejo cliente de `resolveWorkshopPlate`/`resolveKerf`, verificado igual al servidor por test): CNC y nesting (hoja y kerf), aviso «excede placa» de la tabla de corte y del resultado, análisis de diseño (hojas/desperdicio) y el prompt de optimización del chat. **Sin cambiar:** `workshopTemplates.js` (validaciones de plantillas fijas) sigue con la placa global.

## Límites declarados (no verificables sin la sesión real)
1. **Logo:** persiste por cuenta **en el navegador** (localStorage). Otro navegador/dispositivo no lo ve; eso exigiría guardarlo en servidor.
2. **Folha:** lleva la columna de códigos (una sola columna a todo el ancho, códigos comprimidos `M1-CGE-01…06`, nunca truncados). La banda-resumen del plano (≤ 6 filas) y el plano ejecutivo 2D **no** muestran códigos.
3. Las etiquetas/PDF/CSV se generaron con los módulos reales vía Node (jsPDF); la descarga por el navegador, el selector de archivo del logo y la apertura en AutoCAD/SketchUp **no** se probaron en un navegador ni en esos programas.

## Pasos para que Eduardo verifique en su app
1. Diseñar el dorado (Base 800×720×580, MDF 18, 3 gavetas, sin puertas, bancada apagada → **$191,43**; con bancada → **$227,42**; 25 piezas).
2. Pestaña de despiece: la primera columna muestra `M1-LAT-L-01`, `M1-LAT-R-01`, … `M1-FCG-03`, todos distintos. El CSV de corte trae los mismos.
3. Exportación → «Datos de Emisión» → subir un logo PNG/JPG; recargar la página y comprobar que sigue ahí. Descargar **Etiquetas térmicas**: logo donde iba el QR, sin QR, sin textos pisados, y el código igual al de la pantalla. Quitar el logo y repetir: el hueco queda limpio.
4. **Lista de Herrajes**: CSV y PDF con 3 pares de correderas y 3 manijas, total $33,90 (= herrajes del presupuesto).
5. DXF: abrir en AutoCAD/LibreCAD → unidades mm, capas/bloques con los códigos, despiece plano abajo del modelo, 25 rectángulos sin cruzarse con su rótulo. DAE: abrir en SketchUp → 25 componentes con el código, y los grupos «MODELO 3D» / «DESPIECE PLANO».
6. Formulario → «Montaje del fondo»: cambiar entre las 4 opciones y ver cómo cambia la medida y el canto del fondo en despiece, CSV, etiqueta y folha. «Con tamponamiento» muestra el aviso de que agregó tamponado.
7. Plano de montaje: en el cajetín, el nombre del dibujante y la fecha ya no se pisan. Con una placa de taller distinta (p. ej. preset EE.UU.), el nesting y el aviso «excede placa» usan esa placa.

## Archivos de evidencia (`claude/evidencia_ronda2b/`)
`etiquetas_dorado_con_logo.pdf`, `etiquetas_dorado_sin_logo.pdf`, `logo_prueba.png`, `bom_dorado.csv`, `bom_dorado.pdf`, `folha_dorado_1.svg`, `dorado.dxf`, `dorado.dae`, `dorado.cutlist.json`, `verificar_cad.py` + `verificar_cad.salida.txt`, `t4_fondo.mjs` + `t4_fondo.salida.txt`, y los generadores `gen_cad.mjs`, `gen_docs.mjs` (re-ejecutables con `node`).
