---
tags: [orbin, fase3, ronda3a, presupuesto, ratificado]
fecha: 2026-12-29
rama: fase3-ronda3a-precios
base: 73f5329
---

# Fase 3 · Ronda 3A — informe de ajustes (dorado RATIFICADO 2026-12-29)

**Rama:** `fase3-ronda3a-precios` (sobre `73f5329`) · **Push:** NO · Este informe **sustituye los números** de `FASE3_R3A_INFORME_2026-12-29.md` (que queda como historia de la propuesta: $356,66 / $392,63).

## 0. Resultado

**Dorado definitivo: $ 256,15 sin bancada · $ 292,14 con bancada** (antes de la ronda: $ 191,43 / $ 227,42).

Contraste con la auditoría de Céu: sin bancada coincide al centavo (**256,15**). Con bancada mi motor da **292,14** y Céu anotó 292,12: **2 centavos de diferencia**, no una discrepancia de método. Causa: el motor redondea cada componente a centavos una sola vez y suma desde esos centavos (regla de R2A·T6, que hace que el desglose cuadre al centavo). Recomputo exacto sin redondeos intermedios (`dorado_derivacion.json`): 292,1384 con bancada y 256,1606 sin ella; el valor del motor es el que se muestra al cliente y es el que fijan los tests. Si prefieres 292,12, hay que cambiar la regla de redondeo (no lo hice).

## 1. Los tres ajustes aplicados

**Ajuste 1 · Los fondos se cobran como fondo.** `isBackPanelPiece` (`engine/pieceCosting.js`): pieza de fondo = tipo `fondo` o `drawer_bottom` **y** espesor ≤ 6 mm. Esas piezas se cobran a `HARDWARE_MATRIX.back_panel` («Fondo HDF», 6 USD/m²) en una fila propia de materiales (`Fondo HDF`); el resto, al material del diseño. Si el precio de fondo falta en el catálogo → `MATERIAL_UNPRICED` (`materialId: 'fondo'`), `complete: false` y esas piezas no suman costo (sin fallback al MDF; test lo prueba).
Decisión de detalle a confirmar: el criterio incluye el espesor porque el **fondo del aéreo es de 15 mm estructural** (MDF del diseño, no HDF); sin esa condición se habría cobrado a 6 USD/m² un panel de 15 mm. Test dedicado.

**Ajuste 2 · Mano de obra 8,73 USD/m².** Constante `LABOR_PER_M2 = 8.73` en `PricingEngine.js` (SSOT) con el comentario del ancla: calibrada para conservar la mano de obra del dorado ($ 42,11) al pasar de envolvente a despiece; recalibrar con datos de taller en Fase 4. Se aplica sobre el área del despiece. Decisión de detalle: los **módulos sin despiece** (proyectos viejos, camino de envolvente) conservan 18 USD/m² (`LABOR_PER_M2_ENVELOPE`), porque ahí la base sigue siendo la envolvente para la que 18 estaba calibrada; así esos proyectos no cambian de precio.

**Ajuste 3 · Desperdicio: NO se agrega.** Decisión del dueño: sin línea de desperdicio por ahora. Un % plano sin datos de nesting real distorsiona la comparación entre módulos; se calibra en la Fase 4 con el consumo real de placas del taller. (Asentado solo aquí, no en el código.)

## 2. Dorado definitivo, línea por línea

Caso físico de siempre: Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas, 25 piezas (19 filas). Área total del despiece 4,8228 m²: **3,3093 m² de cuerpo** (MDF 18) + **1,5134 m² de fondos de 6 mm** (fondo del módulo 0,4064 + 3 fondos de gaveta 3×0,3690). Canto: 17,426 m. Detalle pieza por pieza con material y costo: `claude/evidencia_ronda3a/dorado_piezas_con_bancada.csv`.

| Línea | Cálculo | Sin bancada | Con bancada |
|---|---|---:|---:|
| Materiales — MDF 18 | 3,3093 m² × 15 USD/m² | 49,64 | 49,64 |
| Materiales — Fondo HDF | 1,5134 m² × 6 USD/m² | 9,08 | 9,08 |
| **Materiales** | | **58,72** | **58,72** |
| Tapacanto | 17,426 m × 0,80 USD/m | 13,94 | 13,94 |
| Herrajes | BOM: 3 pares × 8,50 + 3 manijas × 2,80 | 33,90 | 33,90 |
| Bancada (externa) | 0,46 m² × 45 USD/m² | 0,00 | 20,88 |
| Mano de obra | 4,8228 m² × 8,73 USD/m² | 42,10 | 42,10 |
| **Subtotal** | | 148,66 | 169,54 |
| Overhead 12 % | | 17,84 | 20,35 |
| **Costo base** | | 166,50 | 189,89 |
| Margen 35 % | costo base / 0,65 − costo base | 89,65 | 102,25 |
| **PRECIO DEFINITIVO** | | **256,15** | **292,14** |
| *Propuesta anterior* | | *356,66* | *392,63* |
| *Antes de la ronda (envolvente)* | | *191,43* | *227,42* |

Valores esperados por Céu (materiales 58,72 · canto 13,94 · herrajes 33,90 · mano de obra 42,10): **idénticos** línea a línea. Un test fija exactamente esa cadena.

## 3. Batería recomputada (antes = envolvente de `main` · definitivo = despiece + ajustes)

Mismas condiciones que en el informe anterior (motor real + `calculateQuote` real; «antes» = copia exacta del motor de `main`). Evidencia: `bateria.mjs` → `bateria.json`.

### 1 dorado (balcão 800×720×580, 3 gavetas, bancada)

25 piezas · 4.823 m² de despiece (envolvente anterior 2.34 m²) · 17.43 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 58.72 | +23.63 |
| tapacanto | 0.00 | 13.94 | +13.94 |
| herrajes | 33.90 | 33.90 | +0.00 |
| bancada | 20.88 | 20.88 | +0.00 |
| mano de obra | 42.11 | 42.10 | -0.01 |
| subtotal | 131.98 | 169.54 | +37.56 |
| overhead | 15.84 | 20.35 | +4.51 |
| costo base | 147.82 | 189.89 | +42.07 |
| margen | 79.60 | 102.25 | +22.65 |
| **PRECIO** | **227.42** | **292.14** | **+64.72** |

Materiales: Fondo HDF 1.51 m² × 6 = 9.08 · MDF 18mm 3.31 m² × 15 = 49.64 · total = suma de líneas: 169.54 + 20.35 + 102.25 = 292.14 · advertencias: ninguna

### 1b dorado sin bancada

25 piezas · 4.823 m² de despiece (envolvente anterior 2.34 m²) · 17.43 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 58.72 | +23.63 |
| tapacanto | 0.00 | 13.94 | +13.94 |
| herrajes | 33.90 | 33.90 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 42.11 | 42.10 | -0.01 |
| subtotal | 111.10 | 148.66 | +37.56 |
| overhead | 13.33 | 17.84 | +4.51 |
| costo base | 124.43 | 166.50 | +42.07 |
| margen | 67.00 | 89.65 | +22.65 |
| **PRECIO** | **191.43** | **256.15** | **+64.72** |

Materiales: Fondo HDF 1.51 m² × 6 = 9.08 · MDF 18mm 3.31 m² × 15 = 49.64 · total = suma de líneas: 148.66 + 17.84 + 89.65 = 256.15 · advertencias: ninguna

### 2 dorado con 2 puertas (en vez de gavetas)

10 piezas · 2.380 m² de despiece (envolvente anterior 2.34 m²) · 9.24 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 32.04 | -3.05 |
| tapacanto | 0.00 | 7.39 | +7.39 |
| herrajes | 19.60 | 19.60 | +0.00 |
| bancada | 20.88 | 20.88 | +0.00 |
| mano de obra | 42.11 | 20.77 | -21.34 |
| subtotal | 117.68 | 100.68 | -17.00 |
| overhead | 14.12 | 12.08 | -2.04 |
| costo base | 131.80 | 112.76 | -19.04 |
| margen | 70.97 | 60.72 | -10.25 |
| **PRECIO** | **202.77** | **173.48** | **-29.29** |

Materiales: Fondo HDF 0.41 m² × 6 = 2.44 · MDF 18mm 1.97 m² × 15 = 29.60 · total = suma de líneas: 100.68 + 12.08 + 60.72 = 173.48 · advertencias: ninguna

### 3 repisas en módulo con vano (abierto, 2 repisas)

10 piezas · 2.819 m² de despiece (envolvente anterior 2.34 m²) · 6.78 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 38.63 | +3.54 |
| tapacanto | 0.00 | 5.43 | +5.43 |
| herrajes | 2.40 | 2.40 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 42.11 | 24.61 | -17.50 |
| subtotal | 79.60 | 71.07 | -8.53 |
| overhead | 9.55 | 8.53 | -1.02 |
| costo base | 89.15 | 79.60 | -9.55 |
| margen | 48.00 | 42.86 | -5.14 |
| **PRECIO** | **137.15** | **122.46** | **-14.69** |

Materiales: Fondo HDF 0.41 m² × 6 = 2.44 · MDF 18mm 2.41 m² × 15 = 36.19 · total = suma de líneas: 71.07 + 8.53 + 42.86 = 122.46 · advertencias: ninguna

### 4 aéreo 800×700×350, 2 puertas, 1 repisa

8 piezas · 2.325 m² de despiece (envolvente anterior 1.61 m²) · 8.06 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 24.15 | 34.87 | +10.72 |
| tapacanto | 0.00 | 6.45 | +6.45 |
| herrajes | 20.80 | 20.80 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 28.98 | 20.30 | -8.68 |
| subtotal | 73.93 | 82.42 | +8.49 |
| overhead | 8.87 | 9.89 | +1.02 |
| costo base | 82.80 | 92.31 | +9.51 |
| margen | 44.58 | 49.71 | +5.13 |
| **PRECIO** | **127.38** | **142.02** | **+14.64** |

Materiales: MDF 18mm 2.32 m² × 15 = 34.87 · total = suma de líneas: 82.42 + 9.89 + 49.71 = 142.02 · advertencias: ninguna

### 5 módulo de pileta (base 1000, 2 puertas, bancada; sin tipo propio en el motor)

10 piezas · 2.786 m² de despiece (envolvente anterior 2.72 m²) · 10.64 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 40.73 | 37.18 | -3.55 |
| tapacanto | 0.00 | 8.51 | +8.51 |
| herrajes | 19.60 | 19.60 | +0.00 |
| bancada | 26.10 | 26.10 | +0.00 |
| mano de obra | 48.87 | 24.32 | -24.55 |
| subtotal | 135.30 | 115.71 | -19.59 |
| overhead | 16.24 | 13.89 | -2.35 |
| costo base | 151.54 | 129.60 | -21.94 |
| margen | 81.60 | 69.78 | -11.82 |
| **PRECIO** | **233.14** | **199.38** | **-33.76** |

Materiales: Fondo HDF 0.51 m² × 6 = 3.08 · MDF 18mm 2.27 m² × 15 = 34.10 · total = suma de líneas: 115.71 + 13.89 + 69.78 = 199.38 · advertencias: ninguna

### 6 módulo de horno (base 600, ovenPanel, puerta falsa)

8 piezas · 1.618 m² de despiece (envolvente anterior 1.96 m²) · 4.26 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 29.45 | 21.57 | -7.88 |
| tapacanto | 0.00 | 3.41 | +3.41 |
| herrajes | 0.00 | 0.00 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 35.34 | 14.13 | -21.21 |
| subtotal | 64.79 | 39.11 | -25.68 |
| overhead | 7.77 | 4.69 | -3.08 |
| costo base | 72.56 | 43.80 | -28.76 |
| margen | 39.07 | 23.58 | -15.49 |
| **PRECIO** | **111.63** | **67.38** | **-44.25** |

Materiales: Fondo HDF 0.3 m² × 6 = 1.80 · MDF 18mm 1.32 m² × 15 = 19.77 · total = suma de líneas: 39.11 + 4.69 + 23.58 = 67.38 · advertencias: ninguna

### 7 armario/closet 1200×2200×580, 2 puertas, 4 repisas

13 piezas · 11.594 m² de despiece (envolvente anterior 6.58 m²) · 24.40 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 98.76 | 152.28 | +53.52 |
| tapacanto | 0.00 | 19.52 | +19.52 |
| herrajes | 38.40 | 38.40 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 118.51 | 101.21 | -17.30 |
| subtotal | 255.67 | 311.41 | +55.74 |
| overhead | 30.68 | 37.37 | +6.69 |
| costo base | 286.35 | 348.78 | +62.43 |
| margen | 154.19 | 187.80 | +33.61 |
| **PRECIO** | **440.54** | **536.58** | **+96.04** |

Materiales: Fondo HDF 2.4 m² × 6 = 14.41 · MDF 18mm 9.19 m² × 15 = 137.87 · total = suma de líneas: 311.41 + 37.37 + 187.80 = 536.58 · advertencias: ninguna

### 8 proyecto de 3 módulos mezclados (dorado + aéreo + armario)

46 piezas · 18.741 m² de despiece (envolvente anterior 10.53 m²) · 49.89 m de canto

| Línea | Antes (envolvente, main) | Definitivo (despiece + ajustes) | Δ |
|---|---:|---:|---:|
| materiales | 158.00 | 245.88 | +87.88 |
| tapacanto | 0.00 | 39.91 | +39.91 |
| herrajes | 93.10 | 93.10 | +0.00 |
| bancada | 20.88 | 20.88 | +0.00 |
| mano de obra | 189.60 | 163.61 | -25.99 |
| subtotal | 461.58 | 563.38 | +101.80 |
| overhead | 55.39 | 67.61 | +12.22 |
| costo base | 516.97 | 630.99 | +114.02 |
| margen | 278.37 | 339.76 | +61.39 |
| **PRECIO** | **795.34** | **970.75** | **+175.41** |

Materiales: Fondo HDF 3.92 m² × 6 = 23.50 · MDF 18mm 14.83 m² × 15 = 222.38 · total = suma de líneas: 563.38 + 67.61 + 339.76 = 970.75 · advertencias: ninguna

**Lectura de la batería.** Los módulos con gavetas o muchas piezas (dorado, closet, proyecto mixto, aéreo) suben porque su despiece real pesa más que la carcasa que se cobraba. Los módulos **sin gavetas** (2 puertas, vano, pileta, horno) **bajan** (−$ 15 a −$ 44): su despiece ≈ envolvente, así que lo que mueve su precio es que la mano de obra pasa de 18 a 8,73 USD/m² y los fondos a HDF. Es consecuencia directa de la tarifa ratificada (ancla = mano de obra del dorado); queda para la recalibración con datos de taller de Fase 4. El horno baja más (−40 %) porque además su despiece tiene menos área que la carcasa supuesta.

## 4. Tests y suites

- Los valores dejan de ser «PROPUESTO» y quedan como **RATIFICADO 2026-12-29** (comentario en cada test): `labelsBom.test.mjs` (dorado 256,15 / 292,14), `designTotals.test.mjs` (candado 5-A rehecho: 209 en 18 mm · 198 en 15 mm), `i18nAcceptance.test.js` (caso con 1 repisa: $ 245,43), `precioDesdeDespiece.test.mjs` (derivación cuerpo/fondo/canto/mano de obra, cadena de Céu, pieza de fondo ≤ 6 mm, fondo de aéreo 15 mm, precio de fondo ausente, tarifa de envolvente conservada).
- Cliente **213/213** · servidor 920 tests con **exactamente los 2 conocidos** (`baseRegruesoPair` rodapié 65≠35, DERECHO e IZQUIERDO) · candados `formularioTopologia` + `determinismoEdicion` **13/13** (determinismo 10/10) · `verify-integrity` OK · build OK (copia temporal; el directo falla por EMFILE del entorno).

## 5. Verificación en la app (precios definitivos)

1. `git checkout fase3-ronda3a-precios`, arranca cliente y API.
2. Dorado (Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas): bancada activada → encabezado **$ 292,14**; desactivada → **$ 256,15**.
3. Desglose del encabezado (con bancada): Materiales **$ 58,72** (MDF 18 y **Fondo HDF** 1,51 m² = $ 9,08) · Tapacanto 17,43 m **$ 13,94** · Herrajes **$ 33,90** · Bancada **$ 20,88** · Mano de obra **$ 42,10** · Gastos generales **$ 20,35** · Costo base **$ 189,89** · Margen **$ 102,25**.
4. Pestaña **CUSTOS**: mismas líneas y mismo total **$ 292,14**.
5. Pasa a 2 gavetas: el precio baja y la lista de corte pierde las piezas de una gaveta; vuelve a 3 → $ 292,14.
6. Cambia solo la bancada: se mueve únicamente esa línea (± $ 35,99 de precio final).
7. Aéreo 800×700×350 con 2 puertas y 1 repisa → **$ 142,02**; closet 1200×2200×580 → **$ 536,58** (el aéreo no muestra fila «Fondo HDF»: su fondo es de 15 mm).
8. Proyecto viejo sin despiece: aviso de estimación por envolvente en CUSTOS y mismo precio que antes.
9. BOM de herrajes exportado: total = línea de herrajes del encabezado.

## 6. Notas

- Commits sobre la misma rama; **push: NO**. Archivos sin seguimiento ajenos a la ronda y `door798.response.json` siguen sin tocarse.
- Dos puntos a confirmar cuando puedas: (a) el criterio «fondo = tipo fondo/fondo de gaveta y ≤ 6 mm»; (b) los 2 centavos con bancada (292,14 del motor vs 292,12 de Céu).
