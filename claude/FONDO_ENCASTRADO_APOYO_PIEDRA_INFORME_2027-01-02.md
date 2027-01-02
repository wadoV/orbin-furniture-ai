---
fecha: 2027-01-02
rama: fondo-encastrado (desde main @ 28be15d)
push: NO
estado: PENDIENTE de re-ratificación de Eduardo
---
# Fondo de cajón encastrado + apoyo frontal para piedra

## Veredicto corto
T1, T2 y T3 implementados en el SSOT del motor (`constants.js` + `closetEngine.js`), no por diseño. **Mueve el precio del dorado** (tabla abajo) y **cambia el conteo con bancada: 25 → 26 filas**. Nada re-ratificado: los golden quedan marcados «PENDIENTE de re-ratificación».

## Decisiones que necesito que confirmes (tres)
1. **«Piedra declarada» = `hasCountertop && countertopMaterial !== 'mdf'`** (misma definición que el BOM «Bancada (externa)» y la opción de UI «Piedra/porcelanato (externa)»). Consecuencia: el dorado «con bancada» (`hasCountertop:true`) ya cuenta como piedra → 26 filas. El «sin bancada» queda en 25 y su precio solo se mueve por T1. Alternativa: exigir un valor explícito nuevo (`'stone'`); es un cambio de una línea en `isStoneCountertop()`.
2. **El travesaño frontal baja de 70 a 43 mm**, no la caja. Por la regla de caja ratificada (frente − 40) y la junta de 3, sobre la caja superior solo quedan 43 mm (medido en barrido 720/780/900 × 1–5 gavetas × 15/18/25: siempre 43). Por eso `STONE_FRONT_RAIL_REDUCED` (warning) sale en CADA módulo de piedra con gavetas a ras. O lo bajamos a `info`, o aceptás 43 como el alto estándar. Travesaño oculto tras los frentes (Z 542–560; frentes desde 562).
3. **`STONE_SUPPORT_RAIL.MIN_HEIGHT = 30` es criterio mío, provisorio.** Por debajo se omite y se declara `STONE_FRONT_RAIL_OMITTED`. Hoy no es alcanzable (siempre 43); es red de seguridad. Que el taller lo ratifique o lo cambie.

## T1 — fondo encastrado
- Constantes en `DRAWER_SYSTEM`: ranura 7 × 6 a 12 mm del borde inferior, luz 1 mm/lado, pared mínima 6, fondo 6 mm (reconciliadas con las dos constantes viejas sin uso, 10/8).
- Medida = abertura + 2×(6−1) por eje. Dorado: **712×474×6** (antes 738×500×6).
- `drawerBottomFor()` es la única regla (carril estándar y escritorio con pedestal). No admite la ranura → huella completa + `DRAWER_BOTTOM_NOT_SLOTTED` (info si es el estilo estructural 15 mm elegido por el usuario, warning si es forzado por geometría). Nunca silencioso.
- Declarado en el despiece (nota de pieza) y en OBSERVACIONES ES/PT/EN (`DRAWER_BOTTOM_SLOTTED`).
- Efecto colateral: el pedestal de escritorio antes ignoraba `drawerBottomStyle`; ahora lo respeta.
- **Bug real que salió del suite:** el ancho exterior de caja (`drawerBox.outerWidth`, y `Viewer3D` con `bot.width`) se derivaba del ANCHO DEL FONDO; con el fondo encastrado el visor 3D dibujaba la caja 26 mm angosta. Ahora sale de la pieza Frente/Trasera + 2 laterales.

## T2 — travesaño frontal
`TRAV-F` «Travesaño Frontal», tipo `tie_strip`, 764×43×18, nota «Apoyo frontal de la encimera de piedra/porcelanato (estructura)». Aparece en despiece, plano de ensamble, BOM (4 confirmats más) y visor 3D (`tieRailPlan` espejo actualizado, con alto propio `frontHeight`). Sin piedra: nada cambia.

## T3 — evidencia
**Nuevos** (`server/src/engine/fondoEncastradoApoyoPiedra.test.js`, 14 tests): 11 de 14 FALLAN contra el motor anterior (verificado quitando `closetEngine.js`/`constants.js`); los 3 restantes son invariantes que también valían antes (sin bancada no hay frontal, etc.).
Cubren: fondo 712×474; por espesor; declaración ES/PT/EN; `screwed_15mm`, pared fina y caja baja; frontal con piedra / sin bancada / bancada MDF; REDUCED y OMITTED localizados; barrido «nunca en silencio».
**Tests existentes actualizados porque fijaban el comportamiento viejo** (cada uno con nota de fecha): golden, drawerStack, drawerBoxInvariant, baseCierreTravessas, travesaReal, fondoCantoRegla, tallerAdendaT1CajaManda, exportAdapters, determinismoEdicion, espesorFueraDeRango, projectsSave, i18nAcceptance (server); betaStamp, fase5T6/T7, labelsBom, precioDesdeDespiece, tieRailPlan (client).

### Antes / después del dorado
| | Antes (main) | Después |
|---|---|---|
| Filas sin bancada | 25 | 25 |
| Filas con bancada (piedra) | 25 | **26** |
| Fondo Cajón ×3 | 738×500×6 | 712×474×6 |
| Precio sin bancada | $244,66 | **$242,25** (−2,41) |
| Precio con bancada | $280,63 | **$280,62** (−0,01) |
| Total servidor (con bancada) | 25 pz · $233,94 | 26 pz · $233,92 |

**Por qué se mueve el precio.** Sin bancada, solo T1: −0,0945 m² de HDF (materiales 54,50 → 53,93; mano de obra 39,65 → 38,82 por m²). Con bancada, T1 resta lo mismo y T2 suma el travesaño (+0,49 material, +0,61 de canto, +0,29 de mano de obra): casi se compensan por casualidad, no por diseño. Herrajes sin cambio en ambos (33,90).

### Golden
4 fixtures cambiados (`2-cajones-2-puertas-travessa`, `closet-900x2200`, `nordica` cava45, `prueba-b`), cada uno con entrada `revisions` del 2027-01-02, estado PENDIENTE. `aereo-800`, `balcao-1200`, `duo-1200` sin cambios. `GOLDEN_CASE.md` con sección nueva.

## Despiece resultante del dorado CON bancada de piedra (26 filas) — para tu veredicto
| Id | Pieza | Medida (mm) |
|---|---|---|
| LAT-L-001 / LAT-R-002 | Laterales | 580×720×18 (×2) |
| TRAV-B-003 | Travesaño Trasero | 764×70×18 |
| BASE-004 | Base Inferior | 764×580×18 |
| FUNDO-005 | Fondo | 764×532×6 |
| RODAPIE-FRONTAL-006 / TRASERO-007 | Zócalos | 764×100×18 (×2) |
| GAV-FF-008/012/016 | Frentes de gaveta 1–3 | 760×193×18 |
| GAV-LAT-… | Laterales de cajón (×2 por cajón, 6) | 500×153×18 |
| GAV-EST-… | Frente/Trasera de cajón (×2 por cajón, 6) | 702×153×18 |
| GAV-FUNDO-011/015/019 | **Fondo Cajón 1–3** | **712×474×6** |
| TRAV-F-020 | **Travesaño Frontal (nuevo)** | **764×43×18** |

Sin bancada: las mismas 25 filas menos TRAV-F. OBSERVACIONES con piedra: `DRAWER_HEIGHT_ADJUSTED` (info), `DRAWER_BOTTOM_SLOTTED` (info), `STONE_FRONT_RAIL_REDUCED` (warning).

## Pendiente / no tocado
- `client/src/data/demoBaseModule.js` es una instantánea estática con 738×500; no se tocó.
- Nada de esto pasó por el taller todavía: la ranura 7×6 a 12 mm y el mínimo de 30 mm son tuyos para ratificar.
- Rama local, **sin push**.

## Merge a main (2027-01-02)
- Merge `--no-ff` de `fondo-encastrado` (e6389fe) en `main`: hash **7933ee0**.
- Respaldo previo: `backup/main-pre-merge-fondo-2027-01-02` = 28be15d.
- Gates sobre el árbol mergeado, clon limpio: servidor 1235/0, cliente 317/0, verify-integrity OK, build OK, test-gate OK.
- Sin push (lo hace Eduardo: main y el respaldo). Precios del dorado siguen PENDIENTES de re-ratificación.
