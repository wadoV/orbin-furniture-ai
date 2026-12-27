# AUDIT FIX REPORT — SSOT de parámetros de Orbin Furniture AI

> **Fecha:** 2026-12-21 · **Base:** HEAD `4535674` · **Estado:** cambios en el working tree, **sin commitear**
> **Origen:** prompt maestro de Kira (auditoría 2026-12-20)

## 0. Veredicto

El prompt maestro se escribió sobre una **versión vieja del repo**. Varias premisas ya no eran ciertas: el motor no tenía un `MATERIAL` local, el servidor ya descontaba el canto, el BOM ya usaba el catálogo de correderas y el vano ya se calculaba por compartimento. Además, el dato central de la placa era **falso**.

Siguiendo la regla del propio prompt ("si encontrás una contradicción, frená y listala"):

- **Se aplicaron** la Tarea 1 (sin la placa), la 2, la 3, la 5, la 8 y la 9, el caso dorado y la Tarea 11 en lo que no depende de lo bloqueado.
- **No se aplicaron** la placa 1850, la Tarea 4, la Tarea 6, la Tarea 7 (revertida) y la Tarea 10. Cada una contradice una regla dura o una decisión de taller posterior. Esas decisiones quedan pendientes en la §4.

## 1. Tests

| Momento | Tests | Pass | Fail | Todo |
|---|---|---|---|---|
| Línea base (antes de tocar) | 698 | 690 | 8 | 0 |
| Final | 714 | 705 | **8 (los mismos)** | 1 |

- **Los 8 fallos son preexistentes**, todos de `base_regrueso` (trabajo del último commit). No hay ninguna regresión nueva: el diff de fallos contra la línea base salió vacío después de cada tarea.
- **El `todo` es intencional:** es el cajón 3 del caso dorado (ver §5.1). Se ve en el reporte de tests pero no rompe el build.
- **Tests del cliente** (`export.test.mjs`, `exportLayers.test.mjs`): 16/16.
- **`npm run build` del cliente:** OK (10,3 s). Se corrió con el workaround del sandbox: copia fuera del montaje y `npm install` limpio, porque en el montaje Vite da EMFILE.
- **`node scripts/verify-integrity.cjs`:** OK. Se probó también en negativo: falla si el kerf del cliente diverge o si aparece una constante física fuera de la SSOT.

## 2. Antes → después

| Archivo | Antes | Después |
|---|---|---|
| `server/src/engine/constants.js` | `SAW_KERF 3.2`, `NESTING_MARGIN 50` | `SAW_KERF 4`, `NESTING_MARGIN 10` (rules §4); nueva `resolvePlate(sheetSize)`; nuevo `STRUCTURAL_LIMITS.MIN_INTERNAL_WIDTH 100` |
| `server/src/engine/constants.js` | `PLATE_HEIGHT 1840` | **sin cambio**, marcado `CAMPO:` (ver §4.1) |
| `server/src/engine/closetEngine.js` | `MAX_MODULE_WIDTH` = 2650 | 2730, derivado de la SSOT |
| `server/src/engine/closetEngine.js` | `estimateNesting(cutList)` con placa global | `estimateNesting(cutList, sheetSize)`: placa del material si viene, si no la SSOT. Los avisos `PIECE_EXCEEDS_PLATE` y `BACK_PANEL_SPLIT` informan la placa efectiva |
| `server/src/engine/closetEngine.js` | fallbacks de ranura `|| 8` (×3) | `|| HARDWARE.BACK_GROOVE_DEPTH` (6) |
| `server/src/engine/closetEngine.js` | guarda `internalWidth < 50` | `< STRUCTURAL_LIMITS.MIN_INTERNAL_WIDTH` (100), con el mismo texto que el validador |
| `server/src/engine/closetEngine.js` | BOM correderas: `numDrawers * 2` con unidad `par` | 1 par por frente de gaveta **generado** |
| `server/src/engine/closetEngine.js` | BOM bisagras: `numDoors` o `ceil(width/600)` | por cada hoja abatible **generada**, según su propia altura (regla de taller existente: ≤900→2, ≤1600→3, >1600→4) |
| `server/src/engine/closetEngine.js` | BOM confirmat: 24 fijo | 4 × piezas de carcasa fija, mínimo 12 (ver §5.4) |
| `server/src/engine/validator.js` | ancho interno mínimo 100 literal | lee la SSOT |
| `server/src/engine/validator.js` | aéreo: solo valida zócalo y espesor de fondo | + altura de montaje [400, 2400], + profundidad ≤450, + fondo obligatorio, + mínimo 2 tarugos |
| `server/src/ai/furnitureMathSpecs.js` | `thicknessOptions [15, 18]` | `MATERIAL.THICKNESS_ALLOWED` = [15, 18, 25] |
| `server/src/ai/furnitureMathSpecs.js` | `groovedWidth` con default 8 | default 6 (SSOT) |
| `server/src/ai/furnitureMathSpecs.js` | `groovePosition = T + 5` | eliminado: ningún módulo lo usaba |
| `server/src/ai/paramContract.js` | `thickness [6, 30]` | rango [15, 25] + ajuste a **set cerrado** {15, 18, 25} con `NLP_VALUE_CLAMPED` |
| `server/src/ai/paramContract.js` | `mountHeight [0, 2400]` para todos | en aéreos, ajuste a [400, 2400] con aviso |
| `client/src/engine/constants.js` | no existía | espejo de la SSOT + `resolvePlate` |
| `client/src/engine/exportAdapters.js` | `2440×1830`, kerf 4, margen 10 (hoja imperial) | importa de la SSOT: 2750×1840, kerf 4, margen 10 |
| `client/src/engine/designAnalyzer.js` | `2440×1830`, sobremedida sin rotación | SSOT + `plateOverflow` con rotación libre (antes un lateral de 600×2400 contaba como sobremedida) |
| `client/src/engine/plateFit.js`, `adjustmentMessages.js` | 2750 / 1840 literales | SSOT |
| `client/src/components/ChatPanel.jsx` | prompt a la IA con hojas de "2440×1830mm" | placa de la SSOT |
| `scripts/verify-integrity.cjs` | — | chequeo 4: paridad servidor=cliente; chequeo 5: constante física fuera de la SSOT → falla |
| `server/src/engine/manufacturing.test.js` | comentarios 2650 / 1740 | 2730 / 1820 (solo comentarios) |
| `server/src/engine/GOLDEN_CASE.md` + `golden.test.js` | — | caso dorado (16 tests) |
| `README.md` | "14 piezas · frente 758 neto" | 19 piezas / 25 filas · 760 bruto → 759 (0,5) / 756 (ABS) |
| `PROJECT_SNAPSHOT.md` | — | nota sobre la entrada vieja + entrada 2026-12-21 |
| Blog (`ComoFazerListaCorte.jsx`, `DisenoParametricoMuebles.jsx`) | kerf 3,2, margen 50, "2800×2070 formato maior" | kerf 4, refilo 10 por borda; frase de formato quitada |
| `rules/parametric_constraints.md` | ya decía 1840 / kerf 4 / margen 10 | sin cambio (ya coincide con el código) |

### Premisas del prompt que ya estaban resueltas en el código

| Tarea | El prompt decía | Realidad en HEAD |
|---|---|---|
| T1 | `closetEngine` tiene `MATERIAL = {2800, 2070, 3.2, 50}` local | ya importaba de `constants` |
| T2 | el validador no fuerza el espesor | ya rechazaba (`validator.js:187`) y el motor lanzaba error |
| T4 | el servidor no descuenta canto; el cliente usa `|| 1` | el servidor descuenta (`netCutWidth`); el cliente usa 0,5 |
| T7 | el vano se calcula sobre el ancho interno total | ya se calculaba por compartimento y por columnas de gaveta |
| T9 | el BOM redondea la corredera con una fórmula propia | ya usa el catálogo y el mismo despeje que el despiece |

## 3. Marcas pendientes

### `// CAMPO:` (datos que solo puede dar el taller o el proveedor)

- `constants.js` (servidor y cliente) `PLATE_WIDTH` / `PLATE_HEIGHT`: placa del proveedor real de Palhoça.
- `constants.js` (servidor y cliente) `SAW_KERF`: kerf de la hoja real de la sierra.

Cambiarlos requiere editar **ambos** archivos. Si no se hace, `verify-integrity` falla.

### `// REVISAR:`

1. **`closetEngine.js` (fondo ranurado):** el motor usa `grooveDepth` también como **retranqueo** del fondo desde el canto trasero (`fondoZ = grooveDepth + BT/2`). Las reglas (§2) dicen ranura a **20 mm** del borde (`BACK_GROOVE_FROM_EDGE`). Corregirlo mueve el fondo y el despeje de las gavetas.
2. **`validator.js` (aéreos):** el diseño no declara el ambiente (cocina, baño, living). Por eso no se pueden verificar el rango de profundidad de cocina [250, 400] ni el despeje ≥450 sobre la mesada. Se valida la envolvente máxima (≤450).
3. **`validator.js` (aéreos):** la separación de tarugos ≤600 no es verificable porque el BOM da cantidades, no posiciones. Además, la fórmula del BOM (`ceil(W/600)` por fila, con los tarugos en los extremos) da 800 mm de separación en un aéreo de 800.
4. **`validator.js` (T7):** ver §4.4.
5. **Altura de caja de cajón:** la heurística del motor (`frente − 5`) no tiene fuente de fabricante. No se tocó.

## 4. Decisiones pendientes (no aplicadas)

### 4.1 Placa 1850 (T1/T11) — premisa falsa

El prompt afirma que los catálogos cargados usan 1850 × 2750. No es así:

| Catálogo | `sheetSize` | Materiales |
|---|---|---|
| Guararapes, Berneck, Eucatex | 1850 × 2750 | 30 |
| Duratex | **1840** × 2750 | 14 |
| Arauco | **1830** × 2750 | 14 |

Subir el default a 1850 contradice la regla dura de CLAUDE.md y `rules/execution_directives.md` ("never relax constants"). También dejaría validar piezas de 1841–1850 que no se cortan en placa Duratex ni Arauco.

**Resuelto de otra forma:** el nesting ya acepta `sheetSize` del material. **Falta** que el cliente o la ruta envíen `sheetSize` en los parámetros: hoy ningún llamador lo pasa.

### 4.2 T4 — Tapacanto

El 2026-10-17 se decidió, por criterio de taller, descontar **el espesor real de la cinta** (0,5 por defecto, configurable entre 0,1 y 5; lo cubre `edgeBandThickness.test.js`). El prompt pide volver a dos valores fijos (0,45 sin descuento y 2,0 con descuento), lo que contradice esa decisión.

El caso ABS = **756** ya se reproduce. El "PVC fino 760 sin descuento" requeriría revertir la decisión de octubre.

### 4.3 T6 — Retranqueo del zócalo

`BASEBOARD.INSET = 100` es una decisión del 2026-07-20, basada en ergonomía (el pie tiene que entrar; el mínimo citado en EE. UU. es 76 mm). El prompt pide 30–50 con 50 por defecto (rules §3 dice "sugerido 30–50").

Hay que elegir cuál manda. Si se elige 50, también hay que parametrizar `baseboardSetback`.

### 4.4 T7 — Vano >900 con estantes → rechazo (implementado y revertido)

Escalarlo de aviso a rechazo (solo cuando hay estantes) cumple la aceptación (1000 sin divisor → RECHAZADO; 1200 con divisor → sin aviso). Pero rompe **8 tests de producto**:

- ropero estándar de 1800 con 2 estantes;
- auto-split de 3200;
- **pia de 1200 del PDF de taller del 12/10** ("agrega una repisa interna");
- tamponado / `baseType` (3 casos);
- puerta elevable de 1800;
- fallback de IA para "pia".

La física da la razón a la regla: un estante de 1764 o 1164 mm en MDF 18 pandea. Pero es un cambio de producto que afecta a los pilotos. El parche está en `_plan_review/t7_span_reject.patch`.

### 4.5 T10 — Holguras de frente

`rules/execution_directives.md` dice textualmente que **no se cambie `DOOR_GAP_W = 2.5`** ("governs MDF for every existing test"). El prompt pide unificar en 2 por lado. Una regla del repo contradice directamente al prompt, así que no se aplicó.

## 5. Hallazgos nuevos (fuera del alcance del prompt)

### 5.1 Clamp G1-G3 (commit `4535674`) — cajón superior de 61 mm

En el caso dorado (un base común, sin cava), la caja del cajón 3 sale con **500 × 61 bajo un frente de 193**. El clamp limita la cara superior de la caja a `H − 70 − 1` pero **conserva el centro** de la caja (`y = 618,5`), así que la altura queda en 61. Si en cambio se baja la caja hasta el borde inferior de su frente, entra una de ≈126.

El comentario del código dice que el clamp es para cava 45°, pero se aplica a todo `useTieRails`. Queda como test `todo` en `golden.test.js`.

### 5.2 README "14 piezas"

El módulo del caso dorado genera **19 piezas** (25 filas de corte). El blog repite "14 peças" para un armario de 800 × 2200 × 600; ese caso no se verificó.

### 5.3 Profundidad de caja del prompt

El prompt fijaba la caja en `D − 50 = 530`. Es un error: la caja **es** el largo de su corredera (500). El motor ya usa el despeje preciso de 2026-07-22. Queda documentado en `GOLDEN_CASE.md`.

### 5.4 Confirmat y minifix a la vez

Con la fijación por defecto, el BOM pide Minifix **y** Confirmat; esto ya pasaba antes del cambio. Además, la fórmula del prompt contaba las repisas, pero en el motor las `repisa` son regulables sobre pinos (el BOM ya les agrega "Pino para Prateleira"). Por eso se cuentan solo la carcasa fija y `shelf` (la repisa separadora fija).

## 6. Cómo revisar y commitear

No se hizo commit. `rules/execution_directives.md` pide una tarea por commit, en una rama de feature y con rutas explícitas. Además, en este entorno git no puede borrar sus propios archivos `.lock` sin permiso de borrado. Comandos sugeridos:

```bash
git checkout -b fix/ssot-parametros-2026-12-21
node scripts/verify-integrity.cjs && npm test --prefix server
git add server/src/engine/constants.js client/src/engine/constants.js scripts/verify-integrity.cjs \
  server/src/engine/closetEngine.js server/src/engine/validator.js server/src/ai/furnitureMathSpecs.js \
  server/src/ai/paramContract.js server/src/engine/manufacturing.test.js \
  server/src/engine/GOLDEN_CASE.md server/src/engine/golden.test.js \
  client/src/engine/exportAdapters.js client/src/engine/designAnalyzer.js client/src/engine/plateFit.js \
  client/src/engine/adjustmentMessages.js client/src/components/ChatPanel.jsx \
  client/src/pages/blog/ComoFazerListaCorte.jsx client/src/pages/blog/DisenoParametricoMuebles.jsx \
  README.md PROJECT_SNAPSHOT.md AUDIT_FIX_REPORT.md
git commit -m "fix(ssot): kerf 4/margen 10, espesores cerrados, ranura 6, aéreos, BOM, caso dorado"
```

No se hizo deploy. No se tocaron `.env`, credenciales, precios ni planes.
