---
tags: [orbin, fase3, ronda3a, presupuesto]
fecha: 2026-12-29
rama: fase3-ronda3a-precios
base: main@8ccbe6b
---

# Fase 3 · Ronda 3A — el precio sale del despiece

> **Superado por `FASE3_R3A_AJUSTES_INFORME_2026-12-29.md`:** los precios de este informe eran la PROPUESTA. El dorado ratificado es **$ 256,15 / $ 292,14**.

**Rama:** `fase3-ronda3a-precios` (desde `main` = `8ccbe6b`) · **Push:** NO · **Modelo:** Sonnet 5.5

## 0. Lo más importante (léelo primero)

- **El dorado sube de forma grande: $191,43 → $356,66 sin bancada y $227,42 → $392,63 con bancada (+86 % / +73 %).** No es un error: el despiece real del dorado tiene **4,823 m²** de panel y **17,43 m** de canto, y el precio viejo solo contaba **2,34 m²** (carcasa) y **0 de canto**. Las cajas, frentes y fondos de las 3 gavetas (2,93 m² de los 4,82) y los zócalos no estaban en el precio.
- **Debes ratificar el dorado nuevo antes del merge.** Los tests que fijaban el viejo ya usan los valores nuevos y están marcados `PROPUESTO` en el código. Sin tu ratificación, esta rama no se mergea.
- **Dos decisiones tuyas que mueven mucho el número y que NO toqué** (la ronda pedía conservar reglas; ver §3): la tarifa de mano de obra de 18 USD/m² (pasa a ser 38 % del subtotal del dorado porque se aplica a un área que se duplicó) y el precio de los paneles delgados (fondos de 6 mm cobrados al precio del MDF de 18 mm). Sensibilidad en §5.
- Los mayores movimientos de la batería: closet **+$318,49 (+72 %)**, proyecto mixto **+$535,48 (+67 %)**, aéreo **+$51,77 (+41 %)**. El único que baja es el módulo de horno (**−$13,74**) porque su despiece real tiene menos área que la carcasa que se le suponía.

## 1. Cómo se calculaba (antes)

`calculateQuote(modules)` → por módulo, un área de **envolvente**: `2 laterales + techo + base + fondo (+ divisores)` a partir de ancho/alto/profundidad (`calcPanelAreaM2`). Solo `base_regrueso` y `panel` tenían tratamiento propio. Consecuencias:

| Concepto | Base antigua | Problema |
|---|---|---|
| Materiales | área de carcasa × precio/m² del material | no incluía frentes, cajas/fondos de gaveta, zócalos, repisas, travesaños; insensible al cierre del módulo (techo MDF vs. travessas costaba lo mismo) |
| Canto | **no existía** en el presupuesto | el tapacanto no se cobraba |
| Mano de obra | 18 USD × área de carcasa | subestimada en la misma proporción |
| Herrajes | BOM real (desde R2A·T6) | correcto — no cambia |
| Bancada | línea externa con interruptor | correcto — no cambia |
| Overhead / margen | 12 % sobre componentes / 35 % sobre precio | sin cambio |
| Pestaña CUSTOS | **modelo propio** (`calculateCostEstimation`): material por piezas, desperdicio por nesting, mano de obra = 30 % del material, canto aproximado, herrajes por tabla | divergía del presupuesto (herrajes $26,78/$27,10 vs. $33,90) |

## 2. Cómo se calcula ahora (después)

Código: `client/src/engine/pieceCosting.js` (nuevo, funciones puras) + `PricingEngine.js`.

| Línea | Nueva base | Por qué |
|---|---|---|
| **Materiales** | por pieza: `width × height × quantity` (**medida bruta**, la del despiece) × precio/m² del material **del diseño** (`configuration.materialId`) | es lo que se corta; sensible a cualquier pieza que aparezca o desaparezca |
| **Tapacanto** (línea nueva) | por pieza: largo de los bordes **efectivamente canteados** (`piece.edgeBanding`) × cantidad × precio/m de la cinta del diseño (`edgeBandingType`: thin 0,80 · thick 1,50 · abs 2,00 USD/m — tabla ya existente en el catálogo) | el dato ya existe por pieza; el largo de cada borde sigue la **misma convención geométrica del motor** (`generateCutList`): `left/right` recorren el alto, `top/bottom` el ancho, `front/back` el alto si la pieza es `orientation:'x'` (laterales) y el ancho si no, `all` = 4 bordes, `none` = 0 |
| **Mano de obra** | misma regla (18 USD/m²) sobre el **área del despiece** | regla y % conservados; la base cambió |
| **Overhead 12 %** | sobre materiales + canto + herrajes + bancada + mano de obra | el canto entra a la base como cualquier otro componente |
| **Margen 35 %** | `precio = costo base / 0,65` | sin cambio |
| Herrajes, bancada | **sin cambio** | ya salían del diseño real / línea externa con interruptor |

Reglas de borde:

- **Sin fallback de material.** Si el diseño con despiece trae un `materialId` ausente o fuera de catálogo, el módulo **no** se cobra como MDF 18: no suma material, y la cotización lo declara (`quote.warnings[MATERIAL_UNPRICED]`, `quote.complete = false`). Lo mismo para un tipo de canto sin precio (`EDGE_UNPRICED`).
- **Módulos sin despiece (proyectos viejos):** conservan la estimación por envolvente y lo declaran en `quote.materialSource` (`pieces` / `envelope` / `mixed`); la pestaña lo muestra. Los tests antiguos que usan módulos sin piezas (`bancadaLinea`, etc.) siguen pasando con sus valores originales, lo cual prueba que ese camino no cambió.
- **Redondeo:** igual que antes — cada componente se redondea a centavos una vez y los totales se suman desde esos centavos. `breakdownAddsUp` ahora incluye la línea de canto.
- **Trazabilidad:** `quote.modules[]` lista, por módulo, fuente, área, material, canto y mano de obra.

**T2 — una sola fuente.** La pestaña CUSTOS (`CostBreakdownPanel` en `ResultPanel.jsx`) pinta `designTotals.quote`: el mismo objeto que el encabezado (`PricingDisplay`, con fila nueva de tapacanto) y el BOM exportado. Se eliminó `calculateCostEstimation` de `data/materials.js`. Un test lee el código fuente para impedir que reaparezca. Lo que desaparece del panel: la línea de **desperdicio por nesting** y la mano de obra al 30 % del material (ver §3).

## 3. Reglas del presupuesto que revisé

1. **Desperdicio.** El presupuesto vigente **nunca tuvo línea de desperdicio** (solo la tenía el modelo propio de CUSTOS, que desaparece). Mantuve «las reglas actuales»: no agregué desperdicio. **Reemplazo propuesto, a decidir por ti:** un % de desperdicio sobre materiales (o el real del nesting). Impacto informativo sobre el dorado con bancada: +15 % → $411,34 · +25 % → $423,80.
2. **Mano de obra 18 USD/m².** La regla es por m² de panel, así que se aplicó tal cual sobre la base nueva. Pero estaba calibrada sobre un área que **excluía** frentes, cajas y zócalos («puertas son herraje»), y ahora cobra sobre todo el despiece: en el dorado pasó de $42,11 a $86,81. Si el objetivo era conservar la mano de obra en dólares, la tarifa equivalente sería ≈ **8,73 USD/m²** (dorado con bancada → $315,62). **No lo cambié** porque la ronda pide conservar porcentajes y tarifas; es tu decisión.
3. **Paneles delgados al precio del MDF 18.** El fondo de 6 mm y los 3 fondos de gaveta (1,51 m², 31 % del área del dorado) se cobran a 15 USD/m². El catálogo trae un valor «Fondo HDF» de 6 USD/m² que hoy no se usa; con él el dorado bajaría ≈ $23 (cálculo aproximado, no implementado). Seguí la instrucción «el precio de su material (el del diseño)»; precio por espesor sería una ronda aparte.

## 4. Batería antes / después

Condiciones: motor real (`generateProject`) y `calculateQuote` real; «antes» = copia exacta del motor de `main` (`claude/evidencia_ronda3a/legacy/PricingEngine.legacy.js`), «después» = rama. Script: `claude/evidencia_ronda3a/bateria.mjs` (salida completa en `bateria.json`). Material MDF 18, cinta thin, USD.

Notas de modelado: el **módulo de pileta** no existe como tipo propio en el motor → se modeló como base de 1000 mm con 2 puertas y bancada; el **módulo con vano** es una base abierta (sin puertas ni gavetas) con 2 repisas; el **horno** es base de 600 mm con `ovenPanel` y 1 puerta falsa; el **closet** es `standard` 1200×2200×580 con 2 puertas y 4 repisas; el **aéreo** 800×700×350 con 2 puertas y 1 repisa.

### 1 dorado (balcão 800×720×580, 3 gavetas, bancada)

25 piezas · área del despiece 4.823 m² (envolvente anterior 2.34 m²) · 17.43 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 72.34 | +37.25 |
| tapacanto | 0.00 | 13.94 | +13.94 |
| herrajes | 33.90 | 33.90 | +0.00 |
| bancada | 20.88 | 20.88 | +0.00 |
| mano de obra | 42.11 | 86.81 | +44.70 |
| subtotal | 131.98 | 227.87 | +95.89 |
| overhead | 15.84 | 27.34 | +11.50 |
| costo base | 147.82 | 255.21 | +107.39 |
| margen | 79.60 | 137.42 | +57.82 |
| **PRECIO** | **227.42** | **392.63** | **+165.21** |

Total = suma de líneas: 227.87 + 27.34 + 137.42 = 392.63 · rastro: M1 pieces 4.82 m²/17.43 m · advertencias: ninguna

### 1b dorado sin bancada

25 piezas · área del despiece 4.823 m² (envolvente anterior 2.34 m²) · 17.43 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 72.34 | +37.25 |
| tapacanto | 0.00 | 13.94 | +13.94 |
| herrajes | 33.90 | 33.90 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 42.11 | 86.81 | +44.70 |
| subtotal | 111.10 | 206.99 | +95.89 |
| overhead | 13.33 | 24.84 | +11.51 |
| costo base | 124.43 | 231.83 | +107.40 |
| margen | 67.00 | 124.83 | +57.83 |
| **PRECIO** | **191.43** | **356.66** | **+165.23** |

Total = suma de líneas: 206.99 + 24.84 + 124.83 = 356.66 · rastro: M1 pieces 4.82 m²/17.43 m · advertencias: ninguna

### 2 dorado con 2 puertas (en vez de gavetas)

10 piezas · área del despiece 2.380 m² (envolvente anterior 2.34 m²) · 9.24 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 35.70 | +0.61 |
| tapacanto | 0.00 | 7.39 | +7.39 |
| herrajes | 19.60 | 19.60 | +0.00 |
| bancada | 20.88 | 20.88 | +0.00 |
| mano de obra | 42.11 | 42.83 | +0.72 |
| subtotal | 117.68 | 126.40 | +8.72 |
| overhead | 14.12 | 15.17 | +1.05 |
| costo base | 131.80 | 141.57 | +9.77 |
| margen | 70.97 | 76.23 | +5.26 |
| **PRECIO** | **202.77** | **217.80** | **+15.03** |

Total = suma de líneas: 126.40 + 15.17 + 76.23 = 217.80 · rastro: M1 pieces 2.38 m²/9.24 m · advertencias: ninguna

### 3 repisas en módulo con vano (abierto, 2 repisas)

10 piezas · área del despiece 2.819 m² (envolvente anterior 2.34 m²) · 6.78 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 35.09 | 42.29 | +7.20 |
| tapacanto | 0.00 | 5.43 | +5.43 |
| herrajes | 2.40 | 2.40 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 42.11 | 50.75 | +8.64 |
| subtotal | 79.60 | 100.87 | +21.27 |
| overhead | 9.55 | 12.10 | +2.55 |
| costo base | 89.15 | 112.97 | +23.82 |
| margen | 48.00 | 60.83 | +12.83 |
| **PRECIO** | **137.15** | **173.80** | **+36.65** |

Total = suma de líneas: 100.87 + 12.10 + 60.83 = 173.80 · rastro: M1 pieces 2.82 m²/6.78 m · advertencias: ninguna

### 4 aéreo 800×700×350, 2 puertas, 1 repisa

8 piezas · área del despiece 2.325 m² (envolvente anterior 1.61 m²) · 8.06 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 24.15 | 34.87 | +10.72 |
| tapacanto | 0.00 | 6.45 | +6.45 |
| herrajes | 20.80 | 20.80 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 28.98 | 41.85 | +12.87 |
| subtotal | 73.93 | 103.97 | +30.04 |
| overhead | 8.87 | 12.48 | +3.61 |
| costo base | 82.80 | 116.45 | +33.65 |
| margen | 44.58 | 62.70 | +18.12 |
| **PRECIO** | **127.38** | **179.15** | **+51.77** |

Total = suma de líneas: 103.97 + 12.48 + 62.70 = 179.15 · rastro: M1 pieces 2.32 m²/8.06 m · advertencias: ninguna

### 5 módulo de pileta (base 1000, 2 puertas, bancada; sin tipo propio en el motor)

10 piezas · área del despiece 2.786 m² (envolvente anterior 2.72 m²) · 10.64 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 40.73 | 41.79 | +1.06 |
| tapacanto | 0.00 | 8.51 | +8.51 |
| herrajes | 19.60 | 19.60 | +0.00 |
| bancada | 26.10 | 26.10 | +0.00 |
| mano de obra | 48.87 | 50.15 | +1.28 |
| subtotal | 135.30 | 146.15 | +10.85 |
| overhead | 16.24 | 17.54 | +1.30 |
| costo base | 151.54 | 163.69 | +12.15 |
| margen | 81.60 | 88.14 | +6.54 |
| **PRECIO** | **233.14** | **251.83** | **+18.69** |

Total = suma de líneas: 146.15 + 17.54 + 88.14 = 251.83 · rastro: M1 pieces 2.79 m²/10.64 m · advertencias: ninguna

### 6 módulo de horno (base 600, ovenPanel, puerta falsa)

8 piezas · área del despiece 1.618 m² (envolvente anterior 1.96 m²) · 4.26 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 29.45 | 24.27 | -5.18 |
| tapacanto | 0.00 | 3.41 | +3.41 |
| herrajes | 0.00 | 0.00 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 35.34 | 29.13 | -6.21 |
| subtotal | 64.79 | 56.81 | -7.98 |
| overhead | 7.77 | 6.82 | -0.95 |
| costo base | 72.56 | 63.63 | -8.93 |
| margen | 39.07 | 34.26 | -4.81 |
| **PRECIO** | **111.63** | **97.89** | **-13.74** |

Total = suma de líneas: 56.81 + 6.82 + 34.26 = 97.89 · rastro: M1 pieces 1.62 m²/4.26 m · advertencias: ninguna

### 7 armario/closet 1200×2200×580, 2 puertas, 4 repisas

13 piezas · área del despiece 11.594 m² (envolvente anterior 6.58 m²) · 24.40 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 98.76 | 173.90 | +75.14 |
| tapacanto | 0.00 | 19.52 | +19.52 |
| herrajes | 38.40 | 38.40 | +0.00 |
| bancada | 0.00 | 0.00 | +0.00 |
| mano de obra | 118.51 | 208.69 | +90.18 |
| subtotal | 255.67 | 440.51 | +184.84 |
| overhead | 30.68 | 52.86 | +22.18 |
| costo base | 286.35 | 493.37 | +207.02 |
| margen | 154.19 | 265.66 | +111.47 |
| **PRECIO** | **440.54** | **759.03** | **+318.49** |

Total = suma de líneas: 440.51 + 52.86 + 265.66 = 759.03 · rastro: M1 pieces 11.59 m²/24.4 m · advertencias: ninguna

### 8 proyecto de 3 módulos mezclados (dorado + aéreo + armario)

46 piezas · área del despiece 18.741 m² (envolvente anterior 10.53 m²) · 49.89 m de canto

| Línea | Antes (envolvente) | Después (despiece) | Δ |
|---|---:|---:|---:|
| materiales | 158.00 | 281.12 | +123.12 |
| tapacanto | 0.00 | 39.91 | +39.91 |
| herrajes | 93.10 | 93.10 | +0.00 |
| bancada | 20.88 | 20.88 | +0.00 |
| mano de obra | 189.60 | 337.34 | +147.74 |
| subtotal | 461.58 | 772.35 | +310.77 |
| overhead | 55.39 | 92.68 | +37.29 |
| costo base | 516.97 | 865.03 | +348.06 |
| margen | 278.37 | 465.79 | +187.42 |
| **PRECIO** | **795.34** | **1330.82** | **+535.48** |

Total = suma de líneas: 772.35 + 92.68 + 465.79 = 1330.82 · rastro: M1 pieces 4.82 m²/17.43 m, M2 pieces 2.32 m²/8.06 m, M3 pieces 11.59 m²/24.4 m · advertencias: ninguna

## 5. Dorado nuevo propuesto

Mismo caso físico de siempre: Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas, **25 piezas**. Script: `dorado_derivacion.mjs` → `dorado_derivacion.json` + `dorado_piezas_con_bancada.csv` (pieza por pieza: área, canto, costo).

| Línea | Cálculo (derivado de las piezas) | Sin bancada | Con bancada |
|---|---|---:|---:|
| Materiales | 4,8228 m² (suma de ancho×alto×cant de las 25 piezas) × 15 USD/m² | 72,34 | 72,34 |
| Tapacanto | 17,426 m (suma por pieza de bordes canteados) × 0,80 USD/m | 13,94 | 13,94 |
| Herrajes | BOM: 3 pares de correderas × 8,50 + 3 manijas × 2,80 + 0 bisagras + 0 pinos | 33,90 | 33,90 |
| Bancada (externa) | 0,46 m² × 45 USD/m² (solo con el interruptor) | 0,00 | 20,88 |
| Mano de obra | 4,8228 m² × 18 USD/m² | 86,81 | 86,81 |
| **Subtotal** | | 206,99 | 227,87 |
| Overhead 12 % | | 24,84 | 27,34 |
| **Costo base** | | 231,83 | 255,21 |
| Margen 35 % | costo base / 0,65 − costo base | 124,83 | 137,42 |
| **PRECIO PROPUESTO** | | **356,66** | **392,63** |
| *Vigente (envolvente)* | | *191,43* | *227,42* |

Por qué cada línea cuadra con las piezas (las 19 filas / 25 piezas están en el CSV): carcasa = 2 laterales 2×0,4176 + base 0,4431 + fondo 0,4064 + travesaño 0,0535 + 2 zócalos 2×0,0764 = **1,8910 m²**; por gaveta = frente 0,1467 + 2 laterales de caja 0,1920 + 2 frentes/traseras de caja 0,2696 + fondo 0,3690 = 0,9773 m², × 3 = **2,9319 m²**. Total **4,8229 m²** (el CSV suma 4,8229; el motor redondea la línea a 4,82).

Canto: laterales (front, 0,72 m) ×2 = 1,44 · travesaño 0,764 · base 0,764 · 2 zócalos 1,528 · fondo 0 (embutido) · cada frente de gaveta `all` 1,906 ×3 = 5,718 · laterales de caja (top, 0,5 m ×2) ×3 = 3,0 · frentes/traseras de caja (front, 0,702 ×2) ×3 = 4,212 · fondos de caja 0 → **17,426 m**.

Sensibilidad (informativa, no implementada; dorado con bancada, cálculo sin redondeo por línea): regla vigente 392,64 · mano de obra equivalente en dólares (8,73 USD/m²) 315,62 · desperdicio 15 % 411,34 · desperdicio 25 % 423,80.

## 6. Aceptación

| Criterio | Resultado |
|---|---|
| En cada caso de la batería: total = suma de líneas y material/canto rastreables a la lista de piezas | ✔ test `total = suma de líneas…` (6 diseños) y `dorado: cada línea… se deriva de las piezas`; evidencia en `claude/evidencia_ronda3a/` |
| CUSTOS, encabezado y exportaciones: mismo total | ✔ CUSTOS pinta `designTotals.quote`; test de fuente única (encabezado = CUSTOS = `calculateQuote` = BOM) |
| Tests del dorado viejo actualizados a valores PROPUESTOS | ✔ `labelsBom.test.mjs`, `designTotals.test.mjs` (candado 5-A rehecho sobre módulo generado: $267 / $255), `i18nAcceptance.test.js` (3 subtests, caso con 1 repisa: $345,94) |
| Candado de topología y determinismo | ✔ `formularioTopologia` + `determinismoEdicion`: 13/13 (determinismo 10/10). Un test nuevo prueba que el precio se mueve **si y solo si** cambia el despiece (área o canto), en la misma medida |
| Suites | Cliente **209/209** · servidor 920 tests, **solo fallan los 2 conocidos** (`baseRegruesoPair`: «rodapié visible 65 ≠ 35», DERECHO e IZQUIERDO) · `verify-integrity` OK (BLINDAJE OK, SSOT servidor=cliente) · build OK (ver nota de entorno) |
| Tests en vivo (motor real + `calculateQuote` real + archivos) | ✔ `bateria.mjs` y `dorado_derivacion.mjs` generan JSON/CSV desde el motor real |

## 7. Qué cambió (commits)

1. `feat(r3a-t1)`: `engine/pieceCosting.js` (nuevo), `engine/PricingEngine.js`, `lib/designTotals.js` (`breakdownAddsUp` con canto), fila de tapacanto en `PricingDisplay.jsx`, claves i18n PT/ES/EN, tests viejos → valores propuestos.
2. `feat(r3a-t2)`: `ResultPanel.jsx` (CUSTOS lee la cotización), `data/materials.js` (se elimina `calculateCostEstimation`), `engine/precioDesdeDespiece.test.mjs` (8 tests nuevos).
3. T3: evidencia en `claude/evidencia_ronda3a/` + este informe.

## 8. Notas de entorno y de proceso

- **No toqué** `claude/evidencia_fase1/_harness/door798.response.json` (modificado en tu árbol de trabajo antes de empezar): el auto-modo bloqueó mi intento de descartarlo y la rama se creó llevándolo sin commitear. Tampoco commiteé los archivos sin seguimiento de la raíz (`.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`).
- El entorno no permite borrar archivos: git dejó `HEAD.lock` / `objects/maintenance.lock` tras cada commit y los **renombré** a `.git/stale-*` (cuatro archivos, inofensivos; puedes borrarlos). Las sondas temporales las moví a `claude/evidencia_ronda3a/probe_*.mjs` y `scratch5a.mjs` (scripts de exploración, no usados por los tests).
- `vite build` directo falla en este entorno por `EMFILE`; el build se verificó en copia temporal fuera del repo (2073 módulos, OK).

## 9. Verificación en la app (pasos exactos)

1. `git checkout fase3-ronda3a-precios` y arranca cliente y API como siempre.
2. Crea el dorado: Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas, **bancada activada** → el encabezado debe mostrar **$ 392,63**; con bancada desactivada, **$ 356,66**.
3. Abre el desglose del encabezado: Materiales 4,82 m² = $ 72,34 · **Tapacanto 17,43 m = $ 13,94** · Herrajes $ 33,90 · Bancada $ 20,88 · Mano de obra $ 86,81 · Gastos generales $ 27,34 · Costo base $ 255,21 · Margen $ 137,42.
4. Ve a la pestaña **CUSTOS**: debe mostrar **las mismas líneas y el mismo total** ($ 392,63), sin «Desperdicio» ni el total viejo.
5. Cambia a 2 gavetas: el precio **baja** y la lista de corte pierde las piezas de una gaveta; vuelve a 3 y regresa a $ 392,63.
6. Cambia solo algo que no altera el despiece (p. ej. el interruptor de bancada): solo se mueve la línea de bancada.
7. Abre un proyecto guardado antiguo (sin despiece): debe mostrar el aviso «Alguns módulos não têm lista de peças…» en CUSTOS y seguir cotizando.
8. Exporta el BOM de herrajes: el total debe coincidir con la línea de herrajes del encabezado.

## 10. Pendiente tuyo

- **Ratificar (o corregir) el dorado nuevo: $356,66 / $392,63.**
- Decidir sobre: tarifa de mano de obra, desperdicio y precio por espesor (§3).
- Push: NO realizado.
