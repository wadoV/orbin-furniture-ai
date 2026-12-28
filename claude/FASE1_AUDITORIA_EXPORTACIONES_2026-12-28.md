# FASE 1 — Auditoría de exportaciones y planos (2026-12-28)

**Alcance:** solo auditoría. Sin cambios de código del producto, sin commit, sin push. Scripts de generación en `claude/evidencia_fase1/_harness/` (material de auditoría).
**Base:** `main` @ `1ab0caa` (Fase 0 cerrada). Caso dorado: Balcão Base 800×720×580, MDF 18, sin puertas, 3 gavetas de 180, 0 repisas → 25 piezas, **$180,71** (verificado de nuevo: `computeDesignTotals` = 180.71).

## 0. La verdad incómoda (primero)

1. **[Seguro] Un carpintero que reciba los documentos del dorado no puede cortar sin preguntar.** Ninguna superficie declara si sus medidas son netas o brutas; las pantallas y los CSV dan NETO (579,5 × 720) y las etiquetas, el CNC, el plano y el DXF dan BRUTO (580 × 720). Faltan chapa, kerf, refilo, espesor de canto por borde y material consistente.
2. **[Seguro] La unidad y el idioma elegidos no gobiernan los exports.** Con PT + pulgadas, solo el PDF de la tabla y su CSV pasan a pulgadas; CSV de panel, etiquetas, plano ejecutivo, CNC y DXF siguen en mm. El CSV "adapter" sale en español aun con UI en inglés o portugués. Los tipos (`lateral`, `tie_strip`, `drawer_box`…) y veta (`vertical`…) salen como tokens crudos del motor en todos los idiomas, incluso en pantalla.
3. **[Seguro] Funciones anunciadas que no existen:** vista isométrica del plano de montaje (se anuncia "3 vistas", se dibuja 2), "QR Ready" de las etiquetas (es un rectángulo rayado con el texto "QR CODE"), y no hay export de BOM/herrajes (solo en pantalla).
4. **[Seguro] La encimera se cobra y no se fabrica**, y en `standard` ni siquiera aparece como línea de herraje (ver §4.3).

Los números del dorado cierran: 25 piezas en pantalla, CSV panel, CSV tabla, CSV adapter, etiquetas y CNC (25/25), cero diferencias de medida entre pantalla y los dos CSV de la UI. El problema no es la geometría, es el **contrato de documento**.

---

## 1. Inventario de formatos (Paso 0)

Todos se generan **en el cliente** (no hay endpoints de export en el servidor). El motor `generateProject` solo entrega piezas + `cutList` + herrajes.

| # | Formato | Dónde se genera | Consume | Idioma/unidad que respeta | Plan |
|---|---|---|---|---|---|
| 1 | Plano Ejecutivo 2D (PDF vectorial, A4 apaisado) | `ExportPanel.jsx` `generatePlanoPDF`/`drawExecutivePage` (jsPDF) | `mod.configuration`, piezas | Idioma sí; **unidad no** (siempre mm) | pro |
| 2 | Plano de Montaje (PDF, rasterizado JPEG) + "Folha de corte" + conjunto si >1 módulo | `ExportPanel.jsx` `handlePlanoPro` → `planGenerator.js` (SVG→canvas→JPEG→jsPDF) | piezas BRUTAS | Idioma sí; unidad no verificada visualmente (raster) | pro |
| 3 | Lista de Cortes CSV (botón del panel) | `ExportPanel.jsx` `handleCSVCutlist` | `m.cutList` NETO | Encabezados localizados; **valores siempre mm** (el encabezado dice "(mm)", es veraz pero ignora la unidad) | pro |
| 4 | Tabla en pantalla + "Exportar CSV" + "Exportar PDF" | `CutListTable.jsx` | `design.cutList` NETO | Idioma sí, **unidad sí** (in) | pro |
| 5 | Etiquetas térmicas 60×40 PDF | `ExportPanel.jsx` `generateEtiquetasPDF` | piezas BRUTAS | Idioma sí; unidad no | enterprise |
| 6 | DXF (alzado frontal) | `exportAdapters.js` `DXFAdapter` | cajas de pieza BRUTAS | Nombres en español; mm | pro |
| 7 | SketchUp DAE | `DAEAdapter` | cajas 3D | Nombres en español; metadatos genéricos | pro |
| 8 | CNC G-code | `CNCAdapter` | rectángulos BRUTOS | Español; mm | enterprise |
| 9 | Nesting | `nestPieces` | — | solo pantalla (no exporta) | — |
| 10 | OBJ, glTF, CSV de fábrica (`generateFactoryCutlist`) | `exportAdapters.js` | — | **No expuestos en la UI** (el CSV de fábrica solo es fallback legacy) | — |
| 11 | PNG del visor, PNG ViralShare, JSON de proyecto | `Viewer3D`, `ViralShare`, `App.jsx:999` | — | no son documentos de taller | — |
| — | **BOM / herrajes exportable** | **no existe** | — | herrajes solo en pantalla (`ResultPanel`); el flag enterprise `exportBOM` solo habilita las etiquetas | — |

**Hallazgos de inventario:** (a) "QR Ready" en etiquetas es falso; (b) 3 vistas anunciadas, 2 dibujadas; (c) no hay export de herrajes aunque el taller lo necesita para comprar; (d) 3 formatos (OBJ/glTF/CSV fábrica) existen en código sin salida en la UI.

---

## 2. Cómo se probó (Paso 1)

Se montó la UI **real** (`ExportPanel`, `CutListTable`, `Viewer3D`) en un arnés con Chromium headless, con stub de `UserContext` (plan enterprise, empresa "Marcenaria Demo Taller"), alimentado con la respuesta del handler real de `/api/design/generate` (sin pasar por auth/plan). Se pulsó cada botón y se capturó cada descarga. Cada archivo se abrió y se leyó (texto con `pdftotext`, páginas con `pdftoppm` y revisión visual).

Corridas: **PT/mm** (completa, con planos), **ES/mm**, **EN/mm**, **PT/pulgadas** (CSV, PDF tabla, etiquetas, CNC, DXF, DAE y plano ejecutivo + montaje). ES y EN **sin** planos (solo ES ejecutivo); el plano de montaje no se revisó en ES/EN.

Evidencia en `claude/evidencia_fase1/{PT_mm,ES_mm,EN_mm,PT_in}/` con nombre `golden_{IDIOMA}_{unidad}__{formato}.{ext}`; JSON de respuesta del motor en `_harness/`.

---

## 3. Reconciliación (Paso 2)

### 3.1 Conteo
| Superficie | Filas/piezas | ¿25? |
|---|---|---|
| Pantalla (tabla) | 25 | sí |
| CSV panel | 25 | sí (idéntico a pantalla) |
| CSV tabla / PDF tabla | 25 | sí |
| CSV adapter | 25 | sí (todas "Cantidad 1": las copias ya vienen como `(1/2)`, no agrupa) |
| Etiquetas | 25 páginas | sí |
| CNC | 25 piezas | sí |
| Plano de montaje | 25 piezas agrupadas en 11 cortes únicos | sí (agrupado) |
| DXF | **10 capas de pieza** | **no, por diseño:** alzado frontal; se omiten `drawer_box`, `drawer_bottom` y `fondo` |
| DAE / OBJ / glTF | cajas 3D por pieza | no reconciliado pieza a pieza (ver §8, pendiente) |

### 3.2 Medidas, pieza por pieza (neto vs bruto)
Diferencias pantalla ↔ CSV panel ↔ CSV tabla: **0 de 25**. Diferencia neto ↔ bruto: **22 de 25 piezas**; solo coinciden los 3 Fondos de Cajón de 6 mm (sin canto).

| # | ID | Pieza | Pantalla / CSV panel / CSV tabla / CSV adapter (NETO, mm) | Etiquetas / CNC / plano / DXF (BRUTO, mm) | Δ |
|---|---|---|---|---|---|
| 1 | LAT-L-001 | Lateral Izquierdo | 579.5 × 720 | 580 × 720 | +0.5 / +0 |
| 2 | LAT-R-002 | Lateral Derecho | 579.5 × 720 | 580 × 720 | +0.5 / +0 |
| 3 | TRAV-B-003 | Travesaño Trasero | 764 × 69.5 | 764 × 70 | +0 / +0.5 |
| 4 | BASE-004 | Base Inferior | 764 × 579.5 | 764 × 580 | +0 / +0.5 |
| 5 | FUNDO-005 | Fondo | 764 × 531.5 | 764 × 532 | +0 / +0.5 |
| 6 | RODAPIE-FRONTAL-006 | Zócalo Frontal | 764 × 99.5 | 764 × 100 | +0 / +0.5 |
| 7 | RODAPIE-TRASERO-007 | Zócalo Trasero | 764 × 99.5 | 764 × 100 | +0 / +0.5 |
| 8 | GAV-FF-008 | Frente Gaveta 1 | 759 × 192 | 760 × 193 | +1 / +1 |
| 9 | GAV-LAT-009-1 | Lateral Cajón 1 (1/2) | 500 × 191.5 | 500 × 192 | +0 / +0.5 |
| 10 | GAV-LAT-009-2 | Lateral Cajón 1 (2/2) | 500 × 191.5 | 500 × 192 | +0 / +0.5 |
| 11 | GAV-EST-010-1 | Frente/Trasera Cajón 1 (1/2) | 702 × 191.5 | 702 × 192 | +0 / +0.5 |
| 12 | GAV-EST-010-2 | Frente/Trasera Cajón 1 (2/2) | 702 × 191.5 | 702 × 192 | +0 / +0.5 |
| 13 | GAV-FUNDO-011 | Fondo Cajón 1 | 738 × 500 | 738 × 500 | +0 / +0 |
| 14 | GAV-FF-012 | Frente Gaveta 2 | 759 × 192 | 760 × 193 | +1 / +1 |
| 15 | GAV-LAT-013-1 | Lateral Cajón 2 (1/2) | 500 × 191.5 | 500 × 192 | +0 / +0.5 |
| 16 | GAV-LAT-013-2 | Lateral Cajón 2 (2/2) | 500 × 191.5 | 500 × 192 | +0 / +0.5 |
| 17 | GAV-EST-014-1 | Frente/Trasera Cajón 2 (1/2) | 702 × 191.5 | 702 × 192 | +0 / +0.5 |
| 18 | GAV-EST-014-2 | Frente/Trasera Cajón 2 (2/2) | 702 × 191.5 | 702 × 192 | +0 / +0.5 |
| 19 | GAV-FUNDO-015 | Fondo Cajón 2 | 738 × 500 | 738 × 500 | +0 / +0 |
| 20 | GAV-FF-016 | Frente Gaveta 3 | 759 × 192 | 760 × 193 | +1 / +1 |
| 21 | GAV-LAT-017-1 | Lateral Cajón 3 (1/2) | 500 × 191.5 | 500 × 192 | +0 / +0.5 |
| 22 | GAV-LAT-017-2 | Lateral Cajón 3 (2/2) | 500 × 191.5 | 500 × 192 | +0 / +0.5 |
| 23 | GAV-EST-018-1 | Frente/Trasera Cajón 3 (1/2) | 702 × 191.5 | 702 × 192 | +0 / +0.5 |
| 24 | GAV-EST-018-2 | Frente/Trasera Cajón 3 (2/2) | 702 × 191.5 | 702 × 192 | +0 / +0.5 |
| 25 | GAV-FUNDO-019 | Fondo Cajón 3 | 738 × 500 | 738 × 500 | +0 / +0 |

Lectura de la tabla:
- **Criterio neto** = bruto − canto por borde con canto (0,5 mm): lateral 580→579,5; frente 760→759 (todo el perímetro, −1) y 193→192.
- **Criterio bruto** = medida de la pieza antes de descontar canto.
- **Ninguna superficie declara cuál usa.** Con ABS 2 mm, la evidencia previa del repo da 756 (neto) para el mismo frente: el espesor de canto no viaja a ninguna superficie salvo "L1:0.5mm" en las etiquetas.
- **Orden de ejes distinto para la misma pieza:** lateral = 579,5 × 720 (Largura × Altura, pantalla), 720 × 580 (C × L, plano de montaje), 580 × 720 (etiqueta, CNC), 720 × 579,5 (CSV adapter, Largo × Ancho). Un taller que lea dos documentos verá "720 × 579,5" y "579,5 × 720" y tendrá que adivinar cuál es el sentido de veta.
- **Redondeo:** etiquetas y CNC redondean el bruto a entero (69,5 → 70).

### 3.3 Canto y letras
- `L1/L2/A1/A2` del CSV adapter y de las etiquetas **no coinciden con el canto físico**: en "Base Inferior" el canto frontal sale como `A1`, mientras en panel/tabla sale `F`. La asignación L/A del generador de cortes de fábrica parece invertida respecto del borde físico **[Probable]**, hay que confirmarlo con una pieza real.
- El **Fondo de 6 mm declara canto frontal** (`edgeBanding.front:true`, neto 531,5; la etiqueta imprime "L1:0.5mm"): un fondo de 6 mm que va ranurado no lleva canto. **[Probable]** error del motor; **decisión de socios**.
- Los laterales de gaveta declaran canto solo en el borde superior ("T"); los "Frente/Trasera" en el frontal ("F"). Consistente entre superficies de UI.

### 3.4 Datos de fabricación: qué falta para cortar sin preguntar
| Dato | Pantalla | CSV panel | CSV tabla | Etiquetas | Plano montaje | CNC | DXF |
|---|---|---|---|---|---|---|---|
| Chapa 2750×1840 | — | — | — | — | — | cabecera sí | — |
| Kerf (4) / refilo (10) | — | — | — | — | — | kerf sí | — |
| Material por pieza | — | **no** | **no** | "MDP" | "MDF 18 mm" | "MDP" | — |
| Espesor de canto por borde | — | letra | letra | "L1:0.5mm" | "frente · vertical" | — | — |
| Sentido de veta (qué dimensión) | token | token | token | no | no | no | no |
| Proyecto / cliente / revisión | — | — | — | solo empresa | cajetín vacío | "Orbin Project" | genérico |

**Material inconsistente [Seguro]:** el mismo mueble sale "MDF 18 mm" en el plano y "MDP" en etiquetas, CSV adapter y CNC (fallback `cfg.materialId || 'MDP'`; el motor no emite `materialId`). Las piezas de 6 mm también dicen "MDP".

### 3.5 Idioma y unidad (PT + mm, y las otras corridas)
| Superficie | PT/mm | ES/mm | EN/mm | PT/in |
|---|---|---|---|---|
| Encabezados CSV panel | PT | ES | EN | PT, **valores mm** |
| Nombres de pieza CSV panel/tabla | PT | ES | EN | PT |
| Columna Tipo / Veta / Bordos | **tokens crudos** (`lateral`, `tie_strip`, `piso`, `fondo`, `baseboard`, `drawer_box`, `drawer_bottom`; `vertical/horizontal/none`; `All`) — solo `drawer_front` está localizado | igual | igual | igual |
| CSV tabla / PDF tabla | PT | ES | EN | PT **en pulgadas (0,71 / 22,81 / 28,35)** |
| Etiquetas | PT | ES | EN | PT, **mm** |
| Código de etiqueta | `LAT-01` | — | **`SID-01`** | `LAT-01` |
| Plano ejecutivo | PT | ES | no revisado | PT, **mm** |
| CSV adapter | **español** | español | **español** | español |
| CNC / DXF / DAE | español, genérico | idem | idem | idem, mm |

Hallazgo nuevo: **el código de etiqueta de una misma pieza cambia con el idioma** (`LAT-01` en PT, `SID-01` en EN) porque `pieceAbbr` se deriva del texto del nombre traducido.

---

## 4. Los tres sospechosos (Paso 3)

### 4.1 Fallo conocido de `exportAdapters` — **adaptador inocente, test desactualizado**
- Test: `server/src/engine/exportAdapters.test.js :: CSV: cada eje descuenta su canto…` (línea 257).
- Resultado real: `'509.0' !== '510.0'` en **Lateral Izquierdo (base_regrueso)**, ancho.
- Salida real del adaptador: `"Lateral Izquierdo",1,705.0,509.0,"mdf_15","","","",""`; la pieza del motor mide 509 × 705 y **no tiene canto** (`edgeBanding:{}`), así que el adaptador la deja nominal (509), como debe.
- **[Seguro]** el adaptador no pierde, altera ni redondea nada en este caso; **[Probable]** la expectativa 510 quedó vieja cuando el Piece Frame cambió la profundidad del lateral corto (`shortSideDepth = D − BT − T`, commit `b976715`).
- Acción: corregir el valor esperado en el test (510→509) **tras confirmar con el taller** que 509 es la medida correcta. Es 1 de los 8 del trinquete; ver Fix F-07.
- Lo que el CSV adapter sí hace mal (no es este test): orden Largo × Ancho invertido respecto de pantalla, nombres en español, material fallback "MDP", letras L/A.

### 4.2 Puerta fantasma 798×253 — **no es fantasma; es una puerta real que sale en todos los exports de ese caso. No aparece en el dorado.**
- **Reproducción [Seguro]:** caso `qa-ceu-2-cajones-2-puertas-travessa-2026-12-21` con `numDoors:1` (el caso original trae 2 puertas de 398×253). El motor emite `PORTA-018 'Puerta 1' standard_door 798×253`, y=229, z=571 (zona 102–356; las gavetas empiezan en 362 → 6 mm de luz, no se pisan).
- Con `numDoors:1` + 3 gavetas: 798×178. Con `numDoors:2` y 0 gavetas: 398×598.
- **Aparece en:** cutList (**797×252** neto), CSV panel/tabla, CSV adapter, DAE, CNC (`; Puerta 1 (798x253)`), DXF (capa `M1-PTA-1`) y etiquetas. Es consistente (neto = bruto − 1 mm por canto en todo el perímetro).
- **En el dorado:** 0 puertas en `pieces`, `cutList` y en las 25 etiquetas. No hay puerta fantasma ahí.
- **Lo que sí es un problema de producto [Probable]:** una hoja única de 798 mm de ancho es inusual (bisagras/peso), y el motor la genera sin aviso. **Decisión de socios:** advertencia o forzar 2 hojas sobre cierto ancho.

### 4.3 Encimera cobrada y no construida — **confirmado, en `standard` y en `base`**
- `DEFAULTS.hasCountertop = true` viaja siempre. El toggle "¿Lleva cubierta?" solo se dibuja para `moduleType === 'base'` (`InputPanel.jsx:643`), así que **en `standard` (clóset) el usuario no puede verlo ni apagarlo**.
- Medido con el motor y `computeDesignTotals` (800×720×580, 3 gavetas, 0 repisas):
  - `standard` con encimera: **$177,95**; sin ella: **$141,98** → **$35,97 de diferencia**.
  - `base` dorado: **$180,71** vs **$144,74** sin tampo → **$35,97** (0,46 m² × tarifa $20,88 + overhead + margen).
  - Despiece idéntico con y sin el flag: 19 piezas, mismos nombres. **La encimera no está en `pieces`, ni en el `cutList`, ni en ningún export.**
  - Herrajes: `base` lista "Bancada (externa) ×1" (solo pantalla; ningún export de BOM). **`standard` ni siquiera lista esa línea**: el cobro aparece solo en el precio.
- **[Seguro]** en el módulo `base` es "por diseño" (bancada externa, la elige el cliente), pero el precio la incluye aunque `countertopMaterial` sea `external`. **En `standard` es un cobro silencioso.** Decisión de socios: ¿se cobra la bancada externa?; en `standard`, quitar el flag por defecto.

---

## 5. El plano como documento (Paso 4)

### Plano Ejecutivo 2D — 1 página (revisado)
| # | Defecto | Pág. |
|---|---|---|
| E1 | **Cadena de cotas derecha incoherente:** 200 / 200 / 207 / 59 suman **666 ≠ 720** y no coinciden con los tramos dibujados (~191 / 192 / 192 / 123); la cadena se detiene sobre el piso. Es un error de correctitud, no estético. | 1 |
| E2 | Carátula: PROYECTO fijo "Orbin AI Modular System"; **sin responsable/proyectista**, sin cliente/proyecto real ni revisión. | 1 |
| E3 | Una sola vista (alzado frontal); sin planta ni corte. | 1 |
| E4 | Escala impresa "E 1:8" por `Math.round`; medida real ≈ 1:7,6. | 1 |
| E5 | Unidad fija en mm aunque el usuario elija pulgadas. | 1 |
| E6 | Texto en PT correcto; fecha 28/12/2026. | — |

### Plano de Montaje — 2 páginas (revisado)
| # | Defecto | Pág. |
|---|---|---|
| M1 | **Vista isométrica anunciada y no dibujada:** `captures`/`isoDataURL` llegan a `planGenerator` y se ignoran. | 1 |
| M2 | Planta superior muestra una caja "fundo 6 mm" con solo la cota 580 (sin ancho). | 1 |
| M3 | En la carátula "MDF 18 mm" se superpone al valor de "PEÇAS 25"; SETOR vacío. | 1 |
| M4 | Lista de cortes en BRUTO y agrupada, con "frente · vertical" en lugar del espesor de canto. | 1–2 |
| M5 | Hoja "Folha de corte": cajetín vacío (sin empresa/fecha/proyecto) y ~60 % en blanco. | 2 |
| M6 | Orden de ejes 720 × 580 distinto del de pantalla. | 1–2 |

### Otros PDF
- **Etiquetas (25 p.):** QR falso ("QR CODE" + trama); pie "Módulo: ORB-…" se superpone al código inferior; **códigos duplicados/erróneos** — "Rodapé Frontal" sale `FFR-01` (abreviatura de frente de gaveta), "Frente Gaveta 1" `FFR-02`, "Rodapé Traseiro" `ZÓC-01`, laterales de gaveta reutilizan `LAT-03/04`; imprime BRUTO.
- **PDF de tabla (2 p.):** la tabla ocupa ~2/3 del ancho, líneas de marco cruzan la tabla, nombres truncados ("Frente/Traseira Gaveta…"), IDs partidos (`RODAPIE-FRONTA/L-006`), tokens crudos.

### CNC (viabilidad)
Sin arranque de husillo (M3/S), sin compensación de herramienta, **profundidad Z−20 constante** (también para 6 mm), 18 mm y 6 mm mezclados en la misma chapa, contornos de rectángulo BRUTO, "SHEET 2" distinto del nesting de la UI (2 placas, 47,7 %). **No es un G-code ejecutable [Seguro]**; hoy es un esquema.

---

## 6. Veredicto por formato

| Formato | Veredicto |
|---|---|
| Pantalla / CSV panel | **Correcto en medidas netas** (25/25). Con errores de presentación: tokens crudos, unidad ignorada en el CSV, no declara neto/bruto, sin material. |
| CSV/PDF tabla | Correcto en medidas netas y unidad. Errores: tokens crudos, maquetación del PDF (§5). |
| CSV adapter (no en UI) | **Con errores:** español forzado, orden L×A invertido, letras L/A, material "MDP" por fallback. |
| Etiquetas | **Con errores:** QR falso, códigos erróneos y dependientes del idioma, superposición de pie, bruto sin declarar, unidad ignorada. |
| Plano ejecutivo | **Con errores:** cadena de cotas (E1), carátula, escala redondeada. |
| Plano de montaje | **Con errores:** isométrica ausente, superposición de carátula, material distinto. |
| DXF | **Correcto como alzado** (diseño), incompleto como despiece; nombres en español. |
| DAE | Geometría no reconciliada; metadatos genéricos. **No verificable** pieza a pieza (ver §8). |
| CNC | **No ejecutable** (ver arriba). |
| OBJ / glTF | No expuestos en la UI. |
| BOM/herrajes | **No existe.** |
| Nesting | Solo pantalla. |

---

## 7. Lista de fixes priorizada (propuesta; nada aplicado)

Marcas: **[P]** decisión de socios · **[T]** técnico directo

**Correctitud (primero)**
1. **F-01 [T]** Cadena de cotas del plano ejecutivo: calcular desde posiciones reales y cerrar la suma en 720. (E1)
2. **F-02 [P]** **Un solo criterio neto/bruto y declararlo en cada documento**: propuesta = el taller recibe bruto + espesor de canto por borde, o neto con la leyenda "medida final de corte". Hoy hay dos criterios en 7 superficies sin declararlo.
3. **F-03 [T/P]** Material único por pieza y por documento (MDF vs MDP) y columna de material en el CSV panel.
4. **F-04 [T]** Respetar el idioma en tipos, veta y letras de canto (`All`→PT/ES/EN); unificar el CSV adapter o retirarlo.
5. **F-05 [T]** Respetar la unidad elegida en CSV panel, etiquetas y planos (o declarar "mm" de forma explícita en la UI).
6. **F-06 [T/P]** Códigos de etiqueta estables (derivados del `type`, no del nombre traducido) y sin colisiones (`FFR`, `ZÓC`, `LAT`).
7. **F-07 [T]** Corregir el test `exportAdapters` (510→509) después de confirmar la medida con el taller; reduce el trinquete de 8 a 7.
8. **F-08 [P]** Encimera: ¿cobrar bancada externa?; ocultar/quitar el flag por defecto en `standard`; agregar línea "Bancada (externa)" al BOM de `standard` si se mantiene.
9. **F-09 [P]** Fondo 6 mm con canto frontal: confirmar con el taller y corregir el motor.
10. **F-10 [T]** Datos de taller en cabecera de cada documento: chapa, kerf, refilo, sentido de veta (qué dimensión), canto por borde y espesor, revisión.
11. **F-11 [P]** Hoja única >600 mm (puerta 798): advertir o forzar 2 hojas.

**Producto anunciado vs real**
12. **F-12 [P]** QR: implementarlo (¿qué codifica?) o retirar "QR Ready" y el dibujo.
13. **F-13 [T]** Isométrica del plano de montaje (o dejar de anunciar 3 vistas).
14. **F-14 [P]** Export de BOM/herrajes (CSV/PDF).
15. **F-15 [P]** CNC: o se hace ejecutable (M3, compensación, Z por espesor, una hoja por espesor) o se rotula "croquis" / se oculta del plan enterprise.

**Estética**
16. **F-16 [T]** Carátula: proyecto/cliente/responsable reales (hoy "Orbin AI Modular System"), cajetín de la "Folha de corte", superposición "MDF 18 mm"/"PEÇAS", pie de etiquetas, ancho y marco del PDF de tabla, nombres/IDs truncados.
17. **F-17 [T]** Escala impresa exacta (no `Math.round`).

---

## 8. Límites de esta auditoría (lo que NO se verificó)
- DAE/OBJ/glTF no se reconciliaron pieza a pieza; DXF solo el alzado.
- Plano de montaje solo revisado en PT (mm); en ES/EN y en pulgadas no se revisó visualmente (es raster).
- Caso con más de un módulo ("conjunto", "Hoja i/N") no generado.
- No se imprimió ni se probó en máquina CNC; no se midió una pieza física. El arnés usa Chromium headless: la rasterización de jsPDF/fuentes puede diferir marginalmente del navegador del usuario. **Jess y Céu deben hacer la revisión final sobre el PDF real.**
- El arnés no pasa por auth/plan: la lógica de gating (`PLANS`) se leyó, no se ejercitó.

## 9. Evidencia
`claude/evidencia_fase1/` → `PT_mm/`, `ES_mm/`, `EN_mm/`, `PT_in/` (archivos por formato), `PT_mm/render/` (PNG de páginas), `_harness/*.response.json` (respuestas del motor), `_harness/suspects.cjs`, `s2.cjs`, `s2b.cjs` (reproducciones de §4). `_tabla25.md` genera la tabla de §3.2. Carpetas `out_PT_mm_golden/` es una corrida previa de prueba (puede descartarse).

Nota de higiene (sin tocar): en la raíz del repo hay archivos sin trackear con pinta sensible (`client_secret_…json`, `recovery-codes-VERCEL.txt`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`, `_arrancar_*.bat`). Conviene confirmar que están en `.gitignore` antes de cualquier push.
