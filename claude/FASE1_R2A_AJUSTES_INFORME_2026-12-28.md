# Fase 1 · Ronda 2A · Ajustes por dictamen del dueño — Informe (2026-12-28)

Rama `feat/fase1-ronda2a-motor`, commits nuevos sobre T7 (`346d9cc`/`6957076`). **Sin push.** Método de medición = el de la Ronda 2A: motor real (`/api/design/generate`, handler final) + `calculateQuote` real (`claude/evidencia_ronda2a/medir.cjs`). **La sesión en vivo sigue siendo de Eduardo** (no puedo iniciar sesión por él).

## 1. Ajuste 1 (D3) — la base sin bancada cierra con travessas
**Cambio** (`closetEngine.js`): `countertopTies` ya no depende de `hasCountertop`. Toda base (no `standard`) cierra arriba con travessas; el techo de MDF queda solo para el módulo independiente (`standard`, etc.). `hasCountertop` ahora solo agrega la línea «Bancada (externa)» (y la pieza si es MDF). NL: «pia/fregadero/horno/forno» ya nace con el default general (apagada); **ningún test lo impidió** (`ovenModule.test.js` verde), no hubo razón geométrica.

**Dorado SIN bancada, antes → después** (800×720×580, MDF 18, 3 gavetas de 180, sin puertas):
| | Antes (T1) | Ahora |
|---|---|---|
| Lateral | 580×702 | **580×720** |
| Frentes de gaveta | 760×188 | **760×193** |
| Cajas de gaveta | alto 187 | **alto 192** |
| Fondo | 764×584 | **764×532** |
| Pieza de techo | Techo 800×580 | **ninguna** |
| Travessa | — | **Travesaño Trasero 764×70** |
| Piezas / lista de corte | 19 / 25 | **19 / 25** |

Lista completa (archivo `evidencia_ronda2a/dorado_sin_bancada_piezas.txt`): Lateral Izq/Der 580×720×18 · Travesaño Trasero 764×70×18 · Base Inferior 764×580×18 · Fondo 764×532×6 · Zócalo Frontal/Trasero 764×100×18 · 3 × (Frente 760×193×18, Laterales Cajón 500×192×18 ×2, Frente/Trasera Cajón 702×192×18 ×2, Fondo Cajón 738×500×6).

**Desvío de la expectativa — travessa frontal AUSENTE.** Se esperaba «travessa frontal superior presente»; el motor real da **solo la trasera**. Causa: la regla `drawerTopFlush` (FIX 2026-10-15, ya existente) — base + gavetas **sin puertas** llegan hasta el tope y el travesaño frontal asomaría por el hueco sobre el último frente, por eso queda solo el trasero oculto tras los frentes. Es exactamente la misma geometría que el dorado con bancada (comparado pieza a pieza: **idéntica**, test `baseCierreTravessas.test.js`). Con puertas la base sin bancada lleva **frontal + trasero** (probado). No se tocó esa regla; si el dueño quiere frontal también en el dorado, es otra decisión.

**Precio candado (dorado sin bancada): $ 191,43** — el mismo número que antes del ajuste. No es coincidencia: `calculateQuote` cobra el material por la **envolvente del módulo** (no por el despiece), así que cambiar techo→travessa no mueve el precio. Desglose: material 35,09 · herrajes 33,90 · mano de obra 42,11 · subtotal 111,10 · overhead 13,33 · costo base 124,43 · **final 191,43**. **Dorado CON bancada: $ 227,42, sin moverse** (verificado).
Pasaron a otro camino estos tests, que asumían techo en base: `specCompletion` (referencia nueva 720/193/192/532), `ultimoCajonTravesa` caso «sin travesa» y `drawerBoxClampVisibility` (ahora con `moduleType:'standard'`, el módulo independiente), `manufacturing` (base lateral 700 en vez de 682) y `carpentry` (nicho de horno medido desde travesaño 70: 230 en vez de 282). Nuevo: `baseCierreTravessas.test.js` (4).

## 2. Ajuste 2 (D2) — BR-013: 510 con la junta declarada
- `baseRegrueso.js`: `shortSideDepth = D − BASE_REGRUESO_FRONT_SETBACK` = 530 − 20 = **510** (antes 509); su posición y la de la capa de regrueso se derivan de él. La nota de la pieza declara la ranura.
- `pieceFrame.invariants.test.js`: lateral corto y regrueso lateral × Fondo pasan a **junta declarada** (`DECLARED_JOINTS`, solape máx. 6 mm = espesor del fondo); `BR-002|BR-013` y `BR-003|BR-013` **salen de `KNOWN_VIOLATIONS`**. No usé `isGrooveJoint` (solo reconoce `backStyle:'grooved'`, que no aplica a esta plantilla); la junta se declara por el mecanismo `DECLARED_JOINTS` que ya usa `base_regrueso`.
- Medido: BR-002 y BR-003 = 510×705 (corte 510×705 y 509,5×705 la capa con canto), 19 piezas; solape con BR-013: 509 → 5 mm, **510 → 6 mm (junta)**.
- **`server/known-failures.json`** (trinquete), nota explícita `_nota_2026-12-28` en el archivo: salen **6** — 3 de `baseRegrueso.test.js` (lateral 770×524/510×705; regrueso lateral; canto frontal), 2 de `baseRegruesoPair.test.js` («19 piezas con las medidas de taller» DERECHO/IZQUIERDO) y 1 de `exportAdapters.test.js` (CSV). Quedan **2** sin relación: «el falso regrueso de la base está al frente y deja 35 mm de rodapié» (DERECHO e IZQUIERDO).

**Estado final del trinquete:** `npm run test:ci` → 901 tests · **2 fallan (los 2 conocidos)** · ✅ sin regresiones nuevas. (`npm test` plano muestra esos mismos 2.) `minTests` 848 sin cambio.

## 3. Ajuste 3 (D5) — preset de placa de Brasil 2750×1850
`PLATE_PRESETS.br` = 2750×**1850** (servidor) y etiqueta del selector (cliente). Medido: `{platePreset:'br'}` → placa 2750×1850 (origen «workshop»); sin preset sigue 2750×1840 (default SSOT, **no se tocó**: `MATERIAL.PLATE_HEIGHT` servidor/cliente, regla `CLAUDE.md`/`rules/parametric_constraints.md`). No se tocó el catálogo.
**Dónde sigue viviendo el 1840:**
- **Catálogo (tamaño propio del material):** `Duratex` — los **14** materiales con `sheetSize 1840×2750`. (Otros: Arauco 14 × 1830; Berneck 10, Eucatex 10, Guararapes 10 × 1850.) Un diseño con material Duratex y sin preset usa 1840 por catálogo; con `platePreset` del taller, el preset gana.
- **SSOT/default:** `server/src/engine/constants.js` (`PLATE_HEIGHT`), `client/src/engine/constants.js` (espejo, lo verifica `verify-integrity`), valor inicial del campo «largura» custom en `InputPanel.jsx`/`formState.js` (1840).
- **Reglas/comentarios/otros:** `CLAUDE.md` y `rules/parametric_constraints.md` («2750 × 1840»), `kitchenComposition.js` (`MAX_PLATE_WIDTH = 1840`), `plateFit.js`/`designAnalyzer.js`, `GOLDEN_CASE.md`. Son dato de reglas/ley de chapa, se tratan aparte (2B).

## 4. Explicación pedida — la deriva de 2 centavos de la bancada
**Es redondeo, no error de cálculo; se documenta y no se toca.** Medición (`centavos.cjs`, salida en `centavos.salida.txt`):
- Sin bancada: costo base 124,43 → final **191,43** (exacto 191,43077).
- Con bancada: línea 20,88 → subtotal 131,98 · overhead 15,84 (exacto 15,8376) · costo base 147,82 → final **227,42** (exacto 227,41538).
- La bancada «como diferencia de precio» exacta es 20,88×1,12/0,65 = **35,9778** (≈35,98; sin redondear los finales: 35,98462). El sistema redondea **cada precio final por separado** a centavos (191,43077→191,43, −0,0008; 227,41538→227,42, +0,0046) y la resta de dos redondeos puede errar hasta ±0,01. Da **35,99**.
- El «35,97» previo es el mismo fenómeno sobre otra base (144,74 vs 180,71, antes de T6 los herrajes valían 6,80); con otra base el residuo de redondeo cae del otro lado. [Probable]: no recalculé la ronda anterior con el motor viejo, pero la cuenta exacta (35,98) queda dentro de ±0,01 de ambos. La **línea** «Bancada (externa)» es 20,88 y no se mueve; solo la diferencia de finales deriva.

## 5. Gates
| Gate | Resultado |
|---|---|
| `verify-integrity` | ✅ OK |
| Servidor `test:ci` | ✅ 901 tests, solo los 2 conocidos fallan |
| Cliente `npm test` | ✅ 166/166 |
| Build cliente | ✅ OK (compilado desde copia en `/tmp`, 39 s; `npm run build` dentro de la carpeta montada falla por `EMFILE` del sandbox, no del código) |

## 6. Pasos de verificación en la app (Eduardo, sesión real)
1. Balcão base 800×720×580, MDF 18, 3 gavetas, sin puertas, **bancada apagada**: despiece = laterales 720, frentes 193, fondo 764×532, un «Travesaño Trasero» 764×70 y **sin** pieza «Techo»; precio **$191,43**. Encender bancada: línea «Bancada (externa)» 20,88 y **$227,42**; el despiece no cambia.
2. Agregar 2 puertas (sin gavetas): ahora aparecen «Travesaño Frontal» y «Travesaño Trasero».
3. Prompt «módulo para horno»: no debe nacer con bancada encendida; se genera con travessas.
4. Plantilla `base_regrueso` (1550×770×530): lateral corto = **510×705** en el CSV; el invariante de choques no marca BR-013.
5. «Chapa da oficina» → Brasil: placa 2750×1850; «Del material (predeterminada)» con Duratex sigue 1840.
