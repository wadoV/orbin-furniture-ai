# Caso dorado — Módulo base de cocina 800 × 720 × 580

> Creado 2026-12-21 (AUDIT-FIX). Test permanente: `server/src/engine/golden.test.js`.
> Regla: si el motor deja de reproducir este cálculo, **se corrige el motor, no el papel**.
> Excepción: un error demostrado en el papel, que se corrige dejando escrito el porqué.

## Entrada

```js
{ moduleType: 'base', width: 800, height: 720, depth: 580, thickness: 18, backThickness: 6,
  numDrawers: 3, numShelves: 1, hasDoors: false, numDoors: 0, hasCountertop: true,
  baseboard: true, baseboardHeight: 100 }
```

Símbolos: `W=800 · H=720 · D=580 · T=18 · Tb=6 · BH=100 · Vw = W − 2T = 764`.

Valores de la SSOT (`server/src/engine/constants.js`) que usa el cálculo:

| Constante | Valor | Estado |
|---|---|---|
| Placa | 2750 × 1840 | `CAMPO:` confirmar con el proveedor |
| Kerf | 4 | `CAMPO:` confirmar con la sierra del taller |
| Margen de refilado | 10 por lado | rules §4 |
| Holgura de corredera | 13 por lado (26) | rules §2 |
| Holgura de frente | 2 por lado (`DRAWER_FRONT_GAP`) | — |
| Junta entre frentes | 3 (`FLUSH_GAP` / gap de pila) | motor |
| Retranqueo de zócalo | 100 (`BASEBOARD.INSET`) | **conflicto T6** (el prompt pedía 50) |
| Canto por defecto | 0,5 con descuento (`EDGE_BANDING.DEFAULT_MM`) | **conflicto T4** |
| Despeje trasero de gaveta | `T + Tb (+ ranura) + 10` | `DRAWER_REAR_CLEARANCE` |

## Despiece a mano (19 piezas)

| # | Pieza | Fórmula | Bruto (mm) |
|---|---|---|---|
| 1–2 | Lateral Izq./Der. | DNA V1, laterales al suelo: `D × H` (el zócalo va ENTRE laterales, no debajo) | 580 × 720 |
| 3 | Travesaño Trasero | base con tampo → sin techo; travesaño `Vw × 70` | 764 × 70 |
| 4 | Base Inferior | `Vw × D`, apoyada sobre el zócalo (`y = BH + T/2 = 109`) | 764 × 580 |
| 5 | Fondo (clavado, embutido) | ancho `Vw`; alto `H − BH − T − 70 = 532` | 764 × 532 |
| 6–7 | Zócalo Frontal/Trasero | `Vw × BH`; retranqueo `min(100, ⌊(D − T − 50)/2⌋ = 256) = 100` | 764 × 100 |
| 8, 12, 16 | Frente Gaveta 1–3 | zona `H − BH − T − 3 − 2×3 = 593`; paso `⌊593/3⌋ = 197`; frente `197 − 2×2` | 760 × 193 |
| 9, 13, 17 | Lateral Cajón ×2 | largo = corredera; alto = **frente − 40** = `193 − 40` (T1 2026-12-31; antes `197 − 5 = 192`) | 500 × **153** (*) |
| 10, 14, 18 | Frente/Trasera Cajón ×2 | `(Vw − 26) − 2T = 738 − 36`; alto = frente − 40 | 702 × **153** (*) |
| 11, 15, 19 | Fondo Cajón | `(Vw − 26) × corredera` | 738 × 500 |

Ancho de frente: `Vw − 2×2 = 760`.

Corredera y profundidad de caja: despeje `T + Tb + 10 = 34`, así que el fondo útil es `580 − 34 = 546`. El mayor largo comercial ≤ 546 en `HARDWARE.SLIDE_LENGTHS` es **500**, y la caja mide lo mismo que su corredera: 500.

> **Corrección al prompt maestro (error demostrado):** el prompt fijaba la caja en `D − 50 = 530`.
> Una caja más larga que su corredera no existe en el catálogo: la caja ES el largo de la
> corredera (500). Además, el motor ya no usa `D − 50` sino el despeje preciso de 2026-07-22,
> que no deja que la caja pise el frente.

(*) **Cajón 3 — RESUELTO 2026-12-21.** Antes el motor emitía su caja en **500 × 61**. El clamp
G1-G3 (commit `4535674`) limitaba la cara superior de la caja a `H − 70 − 1 = 649` **conservando
el centro** (`y = 618,5`): `2 × (649 − 618,5) = 61`. En general el recorte era
`2·(tieH + 1 − FLUSH_GAP) − 5 = 2·68 − 5 = 131 mm`, independiente de H (2700 → 853/853/722).
Era un falso positivo: con gavetas a ras del tampo (`drawerTopFlush`) **no hay TRAV-F**, y el
TRAV-B (z ∈ [6, 24]) queda detrás de la caja (z ∈ [43, 543]). Ahora el techo de caja sólo existe
si un travesaño real se cruza en Z con la caja, la caja queda apoyada en su cara inferior y el
recorte se registra (`DRAWER_BOX_CLAMPED_TIE_RAIL`). Caja 3 = **500 × 192** → desde T1 (2026-12-31) **500 × 153**, igual a las cajas 1 y 2.
Invariante: `server/src/engine/drawerBoxInvariant.test.js`.

### Medidas netas de corte (canto descontado)

| Pieza | Canto | Default 0,5 | ABS 2,0 (`edgeBandingType: 'thick'`) |
|---|---|---|---|
| Frente de gaveta | 4 bordes | 759 × 192 | **756 × 189** |
| Lateral | frontal | 579,5 × 720 | 578 × 720 |

El valor 756 del prompt se reproduce con ABS 2 mm. El "PVC fino 0,45 sin descuento" (760) **no
existe** en el motor actual: el 2026-10-17 se decidió por taller descontar siempre el espesor
real de la cinta (conflicto T4, pendiente de decisión).

## Herrajes (BOM)

| Ítem | Fórmula | Cantidad |
|---|---|---|
| Correderas 500 mm | 1 par por frente de gaveta generado | **3 pares** |
| Bisagras | hojas abatibles reales | **0** |
| Confirmat | 4 × piezas de carcasa fija (2 laterales + base + travesaño), mín. 12 | **16** |

## Nesting (placa 2750 × 1840, kerf 4, margen 10)

| Espesor | Placas |
|---|---|
| 18 mm | 1 |
| 6 mm | 1 |

## Recuento de piezas

El motor genera **19 piezas** (25 filas de corte, porque laterales y testeras de cajón van ×2).
El README afirmaba 14: ese número no corresponde a este módulo y se corrige.

## Variante ranurada (T3)

Con `backStyle: 'grooved'`, el fondo mide `Vw + 2 × 6 = 776` de ancho.

## Revisión T1 — altura de caja de gaveta (2026-12-31, rama `parametros-taller`)

> **Estado: RATIFICADO el 2026-12-31 por delegación de Eduardo — decisión de Céu como marceneiro.** Dorado 800×720×580: 25 piezas, cajas 153, **$244,66 sin bancada / $280,63 con bancada** (la baja es material que la regla deja de gastar). Candado 5-A ($206 en 18 mm / $196 en 15 mm) y fixtures actualizados quedan ratificados como consecuencia.
> Cambio pedido por Eduardo tras revisar la Galería «con ojo de carpintero».
> Excepción a «se corrige el motor, no el papel»: aquí lo que cambia es la **regla de taller**, y el papel se corrige dejando escrito el porqué.

**Por qué.** Antes la caja de la gaveta medía `paso − 5` y quedaba prácticamente a la altura del frente (frente 193 / caja 192). Estándar de taller
verificado: la caja va **40–60 mm más baja que el frente (40 con correderas laterales)**. Regla del motor ahora:

    altura de caja = altura REAL del frente − DRAWER_SYSTEM.BOX_HEIGHT_DEDUCTION (40 mm)     [mínimo 40 mm]

- El apoyo de la caja no cambia (cara inferior donde estaba); la holgura nueva se abre por **arriba**.
- **Cajas parejas por módulo:** gavetas con el mismo frente tienen la misma caja, aunque una de ellas tope con el travesaño frontal
  (antes el Balcão 1200 salía 172/106). El recorte propio se declara con `DRAWER_BOX_CLAMPED_TIE_RAIL` (warning) y la igualación del resto con
  `DRAWER_BOX_EQUALIZED` (info), ambos con texto ES/PT/EN.

**Dorado nuevo (800×720×580, 3 gavetas):** 25 piezas (sin cambio) — cambian sólo las 6 filas de caja de gaveta:

| Pieza | Antes | Ahora |
|---|---|---|
| Lateral Cajón 1–3 (×2 c/u) | 500 × 192 | 500 × **153** |
| Frente/Trasera Cajón 1–3 (×2 c/u) | 702 × 192 | 702 × **153** |

Materiales: sin cambio de tableros (1 placa de 18 + 1 de 6). Precio (PricingEngine, desde el despiece):

| Concepto | Ratificado 2026-12-29 | Nuevo (T1) |
|---|---|---|
| Materiales | 58,72 | **54,50** |
| Canto | 13,94 | 13,94 |
| Herrajes | 33,90 | 33,90 |
| Mano de obra | 42,10 | **39,65** |
| **Precio sin bancada** | 256,15 | **244,66** |
| **Precio con bancada** | 292,14 | **280,63** |

### Adenda T1 (2026-12-31) — la caja manda, se mueve la obstrucción
Decisión de Céu como marceneiro (ratificada por delegación de Eduardo): **no se igualan cajas hacia abajo**; una caja de 106 detrás de un frente de 173 se ve rota y
desperdicia la gaveta. Cada caja = frente − 40. Lo que se mueve es la obstrucción: si el travesaño frontal real cruzaría la caja en altura, la caja se asienta
**entre** el travesaño trasero y el frontal (centrada en el hueco) y, si la corredera comercial no cabe, se usa la inmediata menor (Balcão Cozinha 1200: 500 → 450).
Todas las cajas del módulo usan la misma profundidad. Igualar/recortar queda **sólo** si no hay hueco para una corredera ≥ 300 mm, con su aviso
(`DRAWER_BOX_CLAMPED_TIE_RAIL` / `DRAWER_BOX_EQUALIZED`). El dorado no cambia (153, $244,66 / $280,63). Fixture `qa-ceu-2-cajones-2-puertas-travessa`: cajas 106/106 → **133/133**.

## Revisión 2027-01-02 — fondo de cajón encastrado (T1) + travesaño frontal de apoyo de la piedra (T2) (rama `fondo-encastrado`)

**Estado: PENDIENTE de re-ratificación de Eduardo.** No se re-ratificó nada en silencio.

**T1 — Fondo de cajón en ranura.** Ranura 7 ancho × 6 prof. a 12 mm del borde inferior (`DRAWER_SYSTEM.BOTTOM_GROOVE_*`, `constants.js`).
Medida del fondo = abertura interior + 2×(6 − 1) por eje (ranura menos luz de 1 mm por lado), espesor 6. Dorado: abertura 702×464 →
**712×474** (antes 738×500 clavado por debajo). Regla única: `drawerBottomFor()` en `closetEngine.js`. Si el estilo es `screwed_15mm`
o la geometría no admite la ranura (pared < 6 mm tras la ranura, caja < 25 mm) queda a huella completa **con aviso**
`DRAWER_BOTTOM_NOT_SLOTTED`; si se encastra, `DRAWER_BOTTOM_SLOTTED` (info). Ambos ES/PT/EN en `adjustmentMessages.js`.

**T2 — Travesaño frontal de apoyo.** Con «piedra declarada» (`moduleType==='base' && hasCountertop && countertopMaterial!=='mdf'`, misma
definición que el BOM «Bancada (externa)») y gavetas a ras del tope, el motor agrega `Travesaño Frontal` (`TRAV-F`, estructura, oculto tras
los frentes). Sobre la caja de la gaveta superior caben 43 mm (frente−40 + junta 3), así que el alto pedido (70) baja a 43 y se DECLARA
(`STONE_FRONT_RAIL_REDUCED`, warning). Si no llegara a `STONE_SUPPORT_RAIL.MIN_HEIGHT` (30, criterio provisorio del motor) no se emite y
se declara `STONE_FRONT_RAIL_OMITTED`. Sin piedra no cambia nada.

| | Antes (main, ratificado 2026-12-31) | Después |
|---|---|---|
| Dorado **sin bancada** — filas de despiece | 25 | 25 |
| Dorado **sin bancada** — Fondo Cajón ×3 | 738×500×6 | 712×474×6 |
| Dorado **con bancada (piedra)** — filas | 25 | **26** (+ `Travesaño Frontal 764×43×18`) |
| Precio cliente (PricingEngine) sin bancada | $244,66 | $242,25 |
| Precio cliente con bancada | $280,63 | $280,62 |
| Total servidor (`computeDesignTotals`, con bancada) | 25 pz · $233,94 | 26 pz · $233,92 |
| Fondos HDF (m²) | 1,5134 | 1,4189 |

Fixtures tocados (`golden_cases/`): `2-cajones-2-puertas-travessa`, `closet-900x2200`, `nordica` (cava45) y `prueba-b` (3 cajones con piedra);
cada uno con `revisions` del 2027-01-02. Sin cambio: `aereo-800`, `balcao-1200`, `duo-1200`.
