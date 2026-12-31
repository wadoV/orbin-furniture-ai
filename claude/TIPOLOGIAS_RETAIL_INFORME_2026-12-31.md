# Tipologías retail nuevas para la Galería — Informe (2026-12-31)

Rama `tipologias-retail` (desde `main` 28be15d) · **Push: NO** (lo hace Eduardo) · un commit por grupo coherente · los sueltos de siempre (`door798.response.json`, «Captura de pantalla 2026-12-30 203807.png») quedaron fuera de todo commit.
**Nada de esto está aprobado:** todos los fixtures llevan `verifiedBy: «Claude (PENDIENTE de revisión de Eduardo)»`; Eduardo aprueba modelo por modelo. **No se escribió nada en Supabase** (ni siquiera lecturas: la foto de la Galería usada para no repetir diseños es el respaldo `viable_designs_supabase.json` que ya estaba en el repo). Los modelos entran como fixtures/semillas del código, igual que los «QA CÉU» anteriores. Nombres propios de Orbin; ninguna marca ajena en nombres, fixtures ni código (hay un test que lo vigila).

## Resumen

| # | Modelo (fixture) | Tipo y medidas (A×H×P) | Piezas (líneas / unidades) | Precio final* | Validación | Avisos del motor |
|---|---|---|---|---|---|---|
| 1 | QA CÉU Aéreo Basculante Geladeira 800 31/12/2026 | aéreo 800×350×340 | 6 / 6 | $ 56,63 | VALIDADO | ninguno |
| 2 | QA CÉU Paneleiro Torre 700 31/12/2026 | standard 700×2220×550 | 14 / 14 | $ 390,09 | VALIDADO | ninguno |
| 3 | QA CÉU Guarda-Roupa Casal 1800 Batente 31/12/2026 | standard 1800×2070×550 | 27 / 33 | $ 781,00 | VALIDADO | ninguno |
| 4 | QA CÉU Guarda-Roupa Casal 2200 31/12/2026 | standard 2200×2400×550 | 34 / 42 | $ 1067,57 | VALIDADO | BACK_PANEL_SPLIT|warning |
| 5 | QA CÉU Armário Multiuso 600 31/12/2026 | standard 610×1800×340 | 13 / 13 | $ 248,95 | VALIDADO | ninguno |
| 6 | QA CÉU Gabinete Banheiro Suspenso 800 31/12/2026 | base suspendida 800×530×430 | 13 / 15 | $ 158,68 | VALIDADO | ninguno |
| 7 | QA CÉU Rack TV 1800 Gavetas 31/12/2026 | standard 1800×520×400 | 21 / 27 | $ 317,75 | VALIDADO | SEPARATOR_OMITTED|warning |
| 8 | QA CÉU Escrivaninha 1200 Gaveteiro 31/12/2026 | desk 1200×750×600 | 20 / 26 | $ 240,51 | VALIDADO | DRAWER_PRIVACY_PANEL|info |

\* Precio de la cotización del cliente (`calculateQuote`, margen y overhead vigentes) **sin los herrajes que el catálogo todavía no tarifa** (ver L8): el del basculante, los dos Casal y la escrivaninha son un piso, no el precio final de taller.

Cada modelo: **parámetros completos y explícitos** (las 54 llaves que guarda la Galería ∪ `ENGINE_DEFAULTS`; completar la especificación no agrega ninguna), regenera sin errores, **ancho, alto y profundidad reales = declarados** (±0,5 mm de redondeo de `makePiece`), cotización completa desde el despiece (`complete: true`, `materialSource: pieces`, cuadra al centavo), y **guardado = declarado** (JSON → motor da el mismo despiece, los mismos avisos y la misma validación; la configuración que devuelve el motor coincide campo a campo con la guardada). Reglas de taller vigentes aplicadas (caja de gaveta = frente − 40, holgura de repisa 20 mm con puerta, profundidad declarada = real, puerta overlay).

## Límites del motor y decisiones de marcenero (lo que Eduardo tiene que mirar)

**L1 · Puerta basculante: el motor SÍ la soporta, con otro nombre.** Es `doorType:"lift"` («puerta elevable», pistón a gas, hoja fija al borde superior que sube; reglas en `liftDoorRules.js`; la Galería ya trae dos aéreos con ese tipo). No hizo falta ninguna limitación de geometría ni inventé nada: 1 hoja de 797×346×18, masa estimada 4,2 kg < 8 kg del juego de pistones, altura de instalación explícita `mountHeight:1900` (mínimo del motor 1400; la hoja abierta no choca con nada; el borde inferior queda por encima de una geladeira de ≈ 1800). La fijación a pared (Riel Cabfix + tacos) y los 2 pistones salen en el BOM.

**[SUPERADO — ver Adenda T1]** **L2 · Tope silencioso de 4 puertas de batente por módulo — afecta a los dos guarda-roupas.** El retail vende el casal con 6 puertas, pero `closetEngine.js:1662` hace `Math.min(4, numDoors)` y `validator.js:166` espeja el mismo tope: pedir 6 da 4 **sin ningún `specAdjustment`** (el motor «nunca altera el pedido en silencio»: acá lo hace). No relajé ni toqué nada. Decisión: lo guardado = lo que el motor construye, y los bordes de las hojas caen sobre un divisor (si no, la bisagra no tiene dónde fijarse):
- **Casal 1800 Batente:** 2 divisores → 3 vanos de 576 mm, **3 puertas de 597** (una por vano). Con 4 hojas los bordes caerían en 450/900/1350 mm, donde no hay panel: inmontable. Con 6 (lo que vende el retail) serían 2 por vano de 297.
- **Casal 2200:** 3 divisores → 4 vanos de 527 mm, **4 puertas de 547**; los bordes (550/1100/1650) coinciden con los divisores (559/1100/1641, espesor 18).
- Hay un test «LÍMITE DEL MOTOR» que fija que pedir 6 da 4 sin aviso: si alguien levanta el tope, falla a propósito y obliga a revisar estos dos modelos. **Decisión abierta 1.**

**L3 · Casal 2200: el fondo no cabe en la placa.** Fondo 2164×2264×6 (> 1840 en las dos orientaciones): el motor avisa `BACK_PANEL_SPLIT` (warning) — «cortar en 2 partes y unir con regla de MDF». El despiece conserva UNA línea de fondo; el corte en dos y la regla de unión no están en la lista de corte ni en el costo (el costo por m² es el mismo). Declarado; es lo único del modelo que supera la placa 2750×1840.

**[PARCIALMENTE SUPERADO — ver Adenda T3]** **L4 · Guarda-roupas: sin repisas (`numShelves:0`), cabideiro sólo en BOM.** El motor reparte las repisas pedidas en TODOS los vanos (2 por vano a ~1000/1500 mm de altura) y el cabideiro es sólo una línea de BOM, sin geometría: repisas y barra en el mismo vano de 1550 mm de luz vertical se estorban. Con 0 repisas, no hay luz horizontal que vigilar (los vanos miden 576 / 527 mm, muy por debajo de `MAX_SHELF_SPAN` 900) y el «Repisa Separadora» sobre las gavetas (1762 / 2162 mm) está apoyado en 2 / 3 montantes cada ~590 / ~540 mm. **Ojo, BOM subcontado:** el motor emite UN cabideiro de largo `W − 2T` (1764 / 2164 mm) con 3 soportes; un tubo no puede cruzar los divisores: el taller necesita **un tubo por vano** (3 / 4). El motor no lo sabe. Las hojas de 1721 / 2051 mm llevan 4 bisagras cada una (regla vigente del motor: > 1600 → 4); un taller podría preferir 5 en la de 2051.

**L5 · Rack TV: `standard`, no `base`, y sin `numDividers`.**
- `base` nace sin techo (asume tampo externo: sólo travesaño trasero): un rack con la tapa abierta no es un rack. `standard` genera el **Techo macizo (1764×400, `topStyle:"inset"` entre laterales de 520)** y el zócalo recesado de 100 (en vez de pies; declarado).
- Las 3 gavetas van lado a lado con `drawerColumns:3` y `numDividers:0` (3 montantes de columna, frentes 572×380). Con `numDividers:2` el **validador RECHAZA** el mismo mueble (regla `drawerStack > 85 %` con divisores, `validator.js` ~l.388): falso positivo para gavetas en columnas; con `drawerColumns` solo, la misma pila es «cómoda pura» y sólo avisa. Declarado: aviso «Cajones acumulados ocupa 100 %» y `SEPARATOR_OMITTED` (sin espacio para separador estructural; el techo lo sostienen los montantes).
- `drawerHeight:368` explícito (el motor ajustaba 180 → 368 con `DRAWER_HEIGHT_ADJUSTED`; ahora no hace falta ajuste). Caja = frente − 40 = 340.

**L6 · Gabinete Banheiro Suspenso:** `base` sin zócalo ni patas (`baseboard:false`, `baseType:"none"`), `mountHeight:300` (borde inferior; metadato de montaje, no cambia piezas; tope superior a 830 mm del piso). Con `hasCountertop:false` el motor deja los travesaños frontal y trasero de 70 mm para apoyar una encimera/cuba **externa**: la encimera, la cuba y el sifón no están en el despiece ni en la cotización. Laterales 412 + puerta 18 = 430 declarados. 1 gaveta (frente 760×173, caja 133, corredera 350) + 2 puertas 397×343.

**L7 · Escrivaninha:** el tipo `desk` agrega siempre 4 «Pe Nivelador» al BOM aunque `baseType` sea `none` (comportamiento histórico del tipo). Aviso informativo `DRAWER_PRIVACY_PANEL` (travesaño superior de 50 mm sobre las gavetas, `drawerPrivacyPanel:true` explícito). Gaveteiro derecho de 400 mm, 3 frentes de 360×201, caja 161.

**[PARCIALMENTE SUPERADO — ver Adenda T2]** **L8 · La cotización no tarifa todo el BOM.** `PricingEngine` sólo precia bisagras, correderas, manijas y pinos (`HARDWARE_MATRIX`). Quedan sin precio: **basculante** (2 pistones a gas, herraje elevable, riel Cabfix, 4 tacos; además la hoja elevable no cuenta manija) → herrajes **$ 0,00**; **Casal ×2** (cabideiro + soportes); **escrivaninha** (4 niveladores); y en todos los módulos Minifix / Confirmat (preexistente). `complete:true` significa que el MATERIAL está completo; los herrajes sin tarifa son un piso. Hay un test que fija exactamente esa lista: si el catálogo crece, falla y obliga a actualizar precios e informe. **Decisión abierta 2.**

**L9 · Profundidades (delegación de Eduardo, Céu como marceneiro):** mercado en ancho y alto; taller en guarda-roupa y paneleiro (550, el retail se queda en 450–500); retail donde lo angosto es correcto (multiuso 340, basculante 340, gabinete suspenso 430, rack 400). En todos, laterales + puerta (overlay) = profundidad declarada.

## 1 · QA CÉU Aéreo Basculante Geladeira 800 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-aereo-basculante-geladeira-800-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=aereo · width=800 · height=350 · depth=340 · thickness=18 · backThickness=15 · numShelves=0 · numDrawers=0 · numDividers=0 · hasDoors=true · numDoors=1 · doorType=lift · doorStyle=overlay · topStyle=inset · baseboard=false · baseType=none · mountHeight=1900 · hasHangingRod=false · hasCountertop=false · drawerHeight=180 · pedestalWidth=400
- **Despiece (6 líneas, 6 piezas):** 1× Lateral Izquierdo 322×350×18; 1× Lateral Derecho 322×350×18; 1× Techo 764×322×18; 1× Base Inferior 764×322×18; 1× Fondo 764×314×15; 1× Puerta elevable 797×346×18
- **BOM del motor:** 8 Minifix, 2 Pistón a Gas, 1 Herraje Elevable, 16 Parafuso Confirmat, 1 Riel Oculto Cabfix, 4 Taco + Tirafondo
- **Cotización:** materiales 18,50 · canto 3,61 · herrajes tarifados 0,00 · mano de obra 10,76 · overhead 3,94 · margen 19,82 → **$ 56,63** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): — · avisos del validador: —

## 2 · QA CÉU Paneleiro Torre 700 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-paneleiro-torre-700-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=standard · width=700 · height=2220 · depth=550 · thickness=18 · backThickness=6 · numShelves=5 · numDrawers=0 · numDividers=0 · hasDoors=true · numDoors=2 · doorType=hinged · doorStyle=overlay · topStyle=inset · baseboard=true · baseType=recessed · mountHeight=0 · hasHangingRod=false · hasCountertop=false · drawerHeight=180 · pedestalWidth=400
- **Despiece (14 líneas, 14 piezas):** 1× Lateral Izquierdo 532×2220×18; 1× Lateral Derecho 532×2220×18; 1× Techo 664×532×18; 1× Base Inferior 664×532×18; 1× Fondo 664×2084×6; 1× Zócalo Frontal 664×100×18; 1× Zócalo Trasero 664×100×18; 5× Estante 662×506×18; 2× Puerta 347×2098×18
- **BOM del motor:** 28 Minifix, 20 Pino para Prateleira, 8 Dobradica, 16 Parafuso Confirmat
- **Cotización:** materiales 103,28 · canto 16,15 · herrajes tarifados 39,60 · mano de obra 67,36 · overhead 27,17 · margen 136,53 → **$ 390,09** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): — · avisos del validador: —

## 3 · QA CÉU Guarda-Roupa Casal 1800 Batente 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-guarda-roupa-casal-1800-batente-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=standard · width=1800 · height=2070 · depth=550 · thickness=18 · backThickness=6 · numShelves=0 · numDrawers=3 · numDividers=2 · drawerColumns=3 · hasDoors=true · numDoors=3 · doorType=hinged · doorStyle=overlay · topStyle=inset · baseboard=true · baseType=recessed · mountHeight=0 · hasHangingRod=true · hasCountertop=false · drawerHeight=180 · pedestalWidth=400
- **Despiece (27 líneas, 33 piezas):** 1× Lateral Izquierdo 532×2070×18; 1× Lateral Derecho 532×2070×18; 1× Techo 1764×532×18; 1× Base Inferior 1764×532×18; 1× Fondo 1764×1934×6; 1× Zócalo Frontal 1764×100×18; 1× Zócalo Trasero 1764×100×18; 3× Frente Gaveta 572×173×18; 6× Lateral Cajón 500×133×18; 6× Frente/Trasera Cajón 514×133×18; 3× Fondo Cajón 550×500×6; 1× Repisa Separadora (encima gavetas) 1762×506×18; 2× Montante Gavetas 526×191×18; 2× Lateral Central 526×1725×18; 3× Puerta 597×1721×18
- **BOM del motor:** 3 Corredica Telescopica, 8 Minifix, 12 Dobradica, 36 Parafuso Confirmat, 1 Cabideiro Oval, 3 Suporte Cabideiro
- **Cotización:** materiales 198,34 · canto 33,00 · herrajes tarifados 84,30 · mano de obra 137,62 · overhead 54,39 · margen 273,35 → **$ 781,00** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): — · avisos del validador: —

## 4 · QA CÉU Guarda-Roupa Casal 2200 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-guarda-roupa-casal-2200-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=standard · width=2200 · height=2400 · depth=550 · thickness=18 · backThickness=6 · numShelves=0 · numDrawers=4 · numDividers=3 · drawerColumns=4 · hasDoors=true · numDoors=4 · doorType=hinged · doorStyle=overlay · topStyle=inset · baseboard=true · baseType=recessed · mountHeight=0 · hasHangingRod=true · hasCountertop=false · drawerHeight=180 · pedestalWidth=400
- **Despiece (34 líneas, 42 piezas):** 1× Lateral Izquierdo 532×2400×18; 1× Lateral Derecho 532×2400×18; 1× Techo 2164×532×18; 1× Base Inferior 2164×532×18; 1× Fondo 2164×2264×6; 1× Zócalo Frontal 2164×100×18; 1× Zócalo Trasero 2164×100×18; 4× Frente Gaveta 524×173×18; 8× Lateral Cajón 500×133×18; 8× Frente/Trasera Cajón 466×133×18; 4× Fondo Cajón 502×500×6; 1× Repisa Separadora (encima gavetas) 2162×506×18; 3× Montante Gavetas 526×191×18; 3× Lateral Central 526×2055×18; 4× Puerta 547×2051×18
- **BOM del motor:** 4 Corredica Telescopica, 8 Minifix, 16 Dobradica, 44 Parafuso Confirmat, 1 Cabideiro Oval, 3 Suporte Cabideiro
- **Cotización:** materiales 272,50 · canto 45,16 · herrajes tarifados 112,40 · mano de obra 189,51 · overhead 74,35 · margen 373,65 → **$ 1067,57** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): BACK_PANEL_SPLIT|warning · avisos del validador: Panel de fondo (2164x2264mm) no cabe en una sola placa. Cortar en 2 partes y unir con regla de MDF.

## 5 · QA CÉU Armário Multiuso 600 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-armario-multiuso-600-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=standard · width=610 · height=1800 · depth=340 · thickness=18 · backThickness=6 · numShelves=4 · numDrawers=0 · numDividers=0 · hasDoors=true · numDoors=2 · doorType=hinged · doorStyle=overlay · topStyle=inset · baseboard=true · baseType=recessed · mountHeight=0 · hasHangingRod=false · hasCountertop=false · drawerHeight=180 · pedestalWidth=400
- **Despiece (13 líneas, 13 piezas):** 1× Lateral Izquierdo 322×1800×18; 1× Lateral Derecho 322×1800×18; 1× Techo 574×322×18; 1× Base Inferior 574×322×18; 1× Fondo 574×1664×6; 1× Zócalo Frontal 574×100×18; 1× Zócalo Trasero 574×100×18; 4× Estante 572×296×18; 2× Puerta 302×1678×18
- **BOM del motor:** 24 Minifix, 16 Pino para Prateleira, 8 Dobradica, 16 Parafuso Confirmat
- **Cotización:** materiales 55,75 · canto 12,88 · herrajes tarifados 38,40 · mano de obra 37,45 · overhead 17,34 · margen 87,13 → **$ 248,95** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): — · avisos del validador: —

## 6 · QA CÉU Gabinete Banheiro Suspenso 800 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-gabinete-banheiro-suspenso-800-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=base · width=800 · height=530 · depth=430 · thickness=18 · backThickness=6 · numShelves=0 · numDrawers=1 · numDividers=0 · hasDoors=true · numDoors=2 · doorType=hinged · doorStyle=overlay · topStyle=overlay · baseboard=false · baseType=none · mountHeight=300 · hasHangingRod=false · hasCountertop=false · drawerHeight=180 · pedestalWidth=400
- **Despiece (13 líneas, 15 piezas):** 1× Lateral Izquierdo 412×530×18; 1× Lateral Derecho 412×530×18; 1× Travesaño Frontal 764×70×18; 1× Travesaño Trasero 764×70×18; 1× Base Inferior 764×412×18; 1× Fondo 764×442×6; 1× Frente Gaveta 760×173×18; 2× Lateral Cajón 350×133×18; 2× Frente/Trasera Cajón 702×133×18; 1× Fondo Cajón 738×350×6; 1× Repisa Separadora (encima gavetas) 762×386×18; 2× Puerta 397×343×18
- **BOM del motor:** 1 Corredica Telescopica, 8 Minifix, 4 Dobradica, 24 Parafuso Confirmat
- **Cotización:** materiales 31,12 · canto 8,84 · herrajes tarifados 30,90 · mano de obra 21,23 · overhead 11,05 · margen 55,54 → **$ 158,68** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): — · avisos del validador: —

## 7 · QA CÉU Rack TV 1800 Gavetas 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-rack-tv-1800-gavetas-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=standard · width=1800 · height=520 · depth=400 · thickness=18 · backThickness=6 · numShelves=0 · numDrawers=3 · numDividers=0 · drawerColumns=3 · hasDoors=false · numDoors=0 · doorType=hinged · doorStyle=overlay · topStyle=inset · baseboard=true · baseType=recessed · mountHeight=0 · hasHangingRod=false · hasCountertop=false · drawerHeight=368 · pedestalWidth=400
- **Despiece (21 líneas, 27 piezas):** 1× Lateral Izquierdo 400×520×18; 1× Lateral Derecho 400×520×18; 1× Techo 1764×400×18; 1× Base Inferior 1764×400×18; 1× Fondo 1764×384×6; 1× Zócalo Frontal 1764×100×18; 1× Zócalo Trasero 1764×100×18; 3× Frente Gaveta 572×380×18; 6× Lateral Cajón 350×340×18; 6× Frente/Trasera Cajón 514×340×18; 3× Fondo Cajón 550×350×6; 2× Montante Gavetas 394×384×18
- **BOM del motor:** 3 Corredica Telescopica, 8 Minifix, 24 Parafuso Confirmat
- **Cotización:** materiales 80,99 · canto 15,81 · herrajes tarifados 33,90 · mano de obra 53,71 · overhead 22,13 · margen 111,21 → **$ 317,75** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): SEPARATOR_OMITTED|warning · avisos del validador: Cajones acumulados ocupa 100% de la altura interna (cómoda de cajones — sin estantes).

## 8 · QA CÉU Escrivaninha 1200 Gaveteiro 31/12/2026

- **Archivo:** `server/src/engine/golden_cases/qa-ceu-escrivaninha-1200-gaveteiro-2026-12-31.json`
- **Parámetros explícitos (claves que definen el modelo):** moduleType=desk · width=1200 · height=750 · depth=600 · thickness=18 · backThickness=6 · numShelves=0 · numDrawers=3 · numDividers=0 · hasDoors=false · numDoors=0 · doorType=hinged · doorStyle=overlay · topStyle=overlay · baseboard=false · baseType=none · mountHeight=0 · hasHangingRod=false · hasCountertop=false · drawerHeight=180 · hasPedestal=true · pedestalSide=right · pedestalWidth=400
- **Despiece (20 líneas, 26 piezas):** 1× Tampo Escritorio 1200×600×18; 1× Lateral Izquierdo 600×732×18; 1× Lateral Derecho 600×732×18; 1× Costado Pedestal 600×732×18; 1× Base Pedestal 364×594×18; 1× Fondo Pedestal 364×714×6; 1× Faldon Trasero 782×110×18; 3× Frente Gaveta 360×201×18; 6× Lateral Cajon 550×161×18; 6× Frente/Trasera Cajon 302×161×18; 3× Fondo Cajon 338×550×6; 1× Travesaño Superior 364×50×18
- **BOM del motor:** 3 Corredica Telescopica, 8 Minifix, 24 Parafuso Confirmat, 4 Pe Nivelador
- **Cotización:** materiales 55,88 · canto 13,00 · herrajes tarifados 33,90 · mano de obra 36,80 · overhead 16,75 · margen 84,18 → **$ 240,51** (completa: sí)
- **Validación:** VALIDADO · avisos del motor (`specAdjustments`): DRAWER_PRIVACY_PANEL|info · avisos del validador: —

## Gates (corridos, no asumidos) — estado ANTES de la adenda

- Servidor: engine **1104/1104** · ai+health **67/67** · routes **153/153** → **1324 tests, 0 fallos, 0 conocidos** (antes 1217: +40 de los 8 casos dorados nuevos, +67 de `tipologiasRetail.test.js`).
- Cliente: **339/339** (engine 130 + components/lib 209; antes 314: +25 de `tipologiasRetailCotizacion.test.mjs`).
- `verify-integrity`: OK. Build del cliente: **OK** (43 s, desde copia en `/tmp` por el `EMFILE` conocido del montaje).
- Candados cubiertos: parámetros explícitos (8), completar-spec idempotente (8), guardar/reabrir (8), configuración devuelta = declarada (8), medidas reales (8), sin violaciones no declaradas (8), repisas ≤ `MAX_SHELF_SPAN` y placa (8), diseños distintos a los existentes, sin marcas ajenas, nada aprobado, y los límites L1/L2/L5/L8 modelo por modelo.
- Tests nuevos «que fallan contra el código anterior»: no aplica — no se tocó el motor ni el validador ni el catálogo; son fixtures y candados de comportamiento vigente. El único test que está pensado para fallar si el motor cambia es el de L2 (tope de 4 puertas) y el de L8 (catálogo).

## Decisiones abiertas para Eduardo — lista original (las 1, 2 y 3 están resueltas en la adenda)

1. **Tope de 4 puertas de batente (L2):** ¿lo levantamos a 6? Son 1 línea en `closetEngine.js:1662`, 1 en `validator.js:166`, un aviso `DOORS_CAPPED` con ES/PT/EN para pedidos > 6, y revisar saved designs con `numDoors` 5–6 (hoy salen con 4). Con eso el Casal 1800 pasa a 6 puertas (2 por vano, el casal del retail). Hasta decidir, Casal 1800 = 3 puertas y Casal 2200 = 4, ambos declarados.
2. **Herrajes sin tarifa (L8):** pistón a gas, herraje elevable, riel Cabfix/tacos, cabideiro y soportes, niveladores. ¿Se cargan al catálogo (precios de tu proveedor) antes de mostrar estos precios a un cliente?
3. **Cabideiro por vano (L4):** ¿el motor debe emitir un tubo por vano? Hoy cuenta uno de ancho completo.
4. **Rack TV (L5):** ¿zócalo recesado de 100 (como quedó) o pies? Y el falso RECHAZADO del validador para gavetas en columnas con `numDividers`.
5. **Casal 2200 (L3):** el fondo en 2 partes con regla de MDF no está en el despiece. ¿Lo modelamos como dos piezas?
6. Aprobar o corregir cada modelo (nada está aprobado). Para guardarlos en la Galería el input de cada fixture (`input` del JSON) se re-guarda desde la app, igual que `LEEME_RE-GUARDADO.md` de la ronda anterior.

## Git

- Commits: G1 `b0b8b6a` (basculante, paneleiro, multiuso) · G2 `061700a` (casal 1800 y 2200) · G3 `5c0f7ec` (gabinete, rack, escrivaninha) · G4 (tests de candado + test de cotización + este informe). Rutas explícitas, nunca `git add -A`.
- Nota del entorno: en la carpeta montada git no puede borrar sus propios `.lock`; tras cada commit los renombré a `.git/stale-*-lock-g*` y `.git/objects/stale-maintenance-lock-g*` (no hay ningún lock vivo). Podés borrar esos archivos `stale-*` cuando quieras.
- **Push: NO.** Lo hace Eduardo.

---

# Adenda 2026-12-31 · correcciones T0–T3 (rama `tipologias-retail`, 4 commits nuevos)

Eduardo aprobó las tres correcciones que destapó la ronda, decididas con Céu, más un test que dependía de un archivo local. **Nada queda aprobado: Eduardo aprueba modelo por modelo. Push: NO.**

## T0 · El test ya no depende de la PC de Eduardo — `c84c67b`
`tipologiasRetail.test.js` leía `server/data/approved_projects/_r4a_backups_2026-12-29/viable_designs_supabase.json` (git-ignored): en clon limpio explotaba con `ENOENT`.
- Nuevo archivo **comprometido** `server/src/engine/golden_cases_galeria_firmas.json`: sólo las 23 firmas `tipo|ancho|alto|fondo` de la Galería (41 filas del respaldo), sin datos de cliente. Está fuera de `golden_cases/` para que `goldenCases.test.js` no lo tome por fixture.
- La comparación «diseños distintos a los existentes» corre SIEMPRE con esa lista. El respaldo vivo, si está en la máquina, se suma como verificación extra; si falta, avisa («AVISO: respaldo local de la Galería ausente…») y sigue. Un test que no puede correr **falla**, no se salta: si la lista comprometida está incompleta, falla.
- **Verificado en clon limpio** (`git clone` de la rama + `node_modules` enlazados, sin `server/data`): aviso emitido y 1109/1109.

## T1 · Tope de puertas de batente 4 → 6 con apoyo de bisagra — `f6786f1`
- **Una sola fuente:** `HARDWARE.MAX_HINGED_DOORS = 6` en `constants.js`; lo usan `closetEngine.js` (donde estaba `Math.min(4, …)`) y `validator.js` (donde estaba el espejo). Quedan en 4, a propósito, `base_regrueso` (plantilla fija de 4 hojas con cava) y el clamp de `paramContract.js`/`PricingEngine.js` para esa misma plantilla: no son el tope de batente general.
- **Nada de recorte silencioso.** Pedir más de 6 recorta a 6 y emite `DOOR_COUNT_CAPPED` (warning; `requested`, `applied`, `max`).
- **Regla de taller:** la hoja *i* ocupa `[i·W/n, (i+1)·W/n]`; apoya si **uno** de sus bordes cae sobre un lateral exterior o sobre un divisor que cubre ≥ 50 % de la altura de la hoja (tolerancia = espesor T). Un par de puertas que se encuentran en medio de un vano apoya cada hoja por su borde exterior. Si ninguna de las dos aristas apoya, `DOOR_HINGE_UNSUPPORTED` (warning; `doors`, `leaves`).
- **i18n:** los dos códigos tienen plantilla ES/PT/EN en `adjustmentMessages.js` (la ES replica el `message` del motor, que se conserva como fallback) y pasan `i18nContract.test.js`. Hay además un test del cliente que verifica los 3 idiomas, sin fallback y sin placeholders sin llenar.
- **Fixtures actualizados a 6 puertas:**

| | Antes (tope 4) | Ahora |
|---|---|---|
| Casal 1800 | 3 puertas 597×1721, 27 líneas / 33 piezas | **6 puertas 297×1721**, 30 líneas / 36 piezas, 24 bisagras, **sin avisos de puertas** (bordes en 0, 600, 1200, 1800 = laterales y divisores) |
| Casal 2200 | 4 puertas 547×2051, 34 líneas / 42 piezas | **6 puertas 364×2051**, 36 líneas / 44 piezas, 24 bisagras, **DOOR_HINGE_UNSUPPORTED hojas 2 y 5** (+ `BACK_PANEL_SPLIT`, ya declarado) |

- **⚠ Casal 2200 queda con un aviso declarado y es una decisión tuya.** Con 4 vanos (3 divisores) y 6 hojas iguales, los bordes caen en 367 / 733 / 1100 / 1467 / 1833 y los divisores en 559 / 1100 / 1641: sólo el de 1100 coincide. Las hojas 2 y 5 cruzan un divisor y su bisagra no tiene dónde fijarse. El motor reparte las hojas en partes iguales de `W` (no sabe poner 8 = 2 por vano; el tope es 6). Probé la alternativa **3 vanos × 2 hojas** (2 divisores): sin avisos de puertas y vanos de 733 mm (< 900), pero las 4 gavetas quedan en 3 columnas → una columna con 2 gavetas apiladas y las otras con 1, asimétrico. **No lo cambié** porque tocaría el pedido (4 gavetas, 4 columnas). Alternativas para ti/Céu: (a) dejar el Casal 2200 como está, con el aviso a la vista; (b) 3 vanos × 2 hojas con 6 gavetas (2 por columna); (c) 4 vanos con 4 hojas (ya sin aviso, pero vuelve a 4 puertas).
- **Tests que fallan contra el código anterior (verificado restaurando el motor de HEAD):** casal 1800/2200 «6 puertas = guardado», «TOPE DE PUERTAS» (6 válidas, 7 → 6 con `DOOR_COUNT_CAPPED`), «APOYO DE BISAGRA» (4 puertas sobre 3 vanos → hojas 2 y 3), y la lista de avisos declarados del Casal 2200: 5 fallos contra el código previo, 0 contra el nuevo. El candado viejo («pedir 6 da 4 sin aviso») se reemplazó por estos.
- Vanos desiguales (dato nuevo, preexistente): los divisores se ubican por centro equidistante (`T + (W−2T)/(n+1)·i`), así que la luz libre de los vanos de los extremos es 9 mm mayor que la del central (579 / 570 / 579 en el 1800). No lo toqué.

## T3 · Un tubo de cabideiro por vano — `3da53b4`
- El BOM emite **un tubo por vano** con su largo real entre caras de apoyo (lateral–divisor o divisor–divisor); un tubo de ancho completo cruzaría los divisores. Vanos = los divisores de altura completa («Lateral Central»); los montantes cortos entre gavetas no cuentan (no llegan a la zona de colgar). Soportes: 2 por tubo ≤ 900 mm, 3 por encima (regla vigente).
- Cada entrada nueva lleva `lengthMm` (campo aditivo). Descripción igual a la histórica + «(un tubo por vano)» cuando hay más de un vano. **Sin divisores el BOM no cambia** (un tubo de `W − 2T`; hay test de regresión: p. ej. 664 mm en el paneleiro con `hasHangingRod`).
- **Casal 1800:** 3 tubos (2 × 579 + 1 × 570 mm = 1,73 m), 6 soportes. **Casal 2200:** 4 tubos (2 × 532 + 2 × 523 = 2,11 m), 8 soportes. Antes: 1 × 1764 / 1 × 2164 mm con 3 soportes.
- **Repisas en vanos sin barra — límite declarado, no forcé geometría.** El motor reparte las repisas pedidas en **todos** los vanos (`Estante i (vano c)`) y ahora cada vano tiene su barra: no existe «repisa sólo en el vano sin barra». Los dos Casal siguen con `numShelves:0`. Hay un candado: pedir `numShelves:1` en el Casal 1800 da 3 estantes (uno por vano); si el motor aprende a ubicarlas por vano, el test falla a propósito para re-evaluar.
- Tests que fallan contra el código anterior: los de tubo por vano (casal 1800 y 2200) y el de regresión sin divisores (por `lengthMm`).

## T2 · Precios de los herrajes que salían en $0 — `5266817`
Cargados en `HARDWARE_MATRIX` (cliente, `PricingEngine.js`). **Esto fija precios: son referencias, no tu lista de proveedor.** Fuente: listados minoristas de Brasil consultados el 31/12/2026 (Mercado Livre, Magazine Luiza, Casas Bahia, Telhanorte, Leroy Merlin PT para contraste), en BRL ÷ **5,5 BRL/USD** (**supuesto mío, no verificado**: confirmá el cambio vigente), redondeo a 5 centavos. Precio minorista de marketplace como base de costo: conservador porque el taller compra por mayor.

| Ítem | Precio cargado | Base observada (BRL, minorista) | Confianza |
|---|---|---|---|
| Pistón a gas (40–150 N) | US$ 2,20 / un | kits de 2 a R$ 17,91–26,48 → ≈ R$ 9–13 c/u; usé R$ 12 | buena |
| Herraje elevable (juego bisagra + soportes de elevación) | US$ 2,20 / un | **sin listado directo**; referencia indirecta: kit «pistón + dobradiça» R$ 19,99 | **débil — revisar** |
| Tubo cabideiro oval 30×15 | US$ 2,50 / **metro** | kit de 50 cm con soportes R$ 13,90–14,90 → ≈ R$ 13–14/m (Leroy PT: €4–6/m) | media |
| Soporte cabideiro | US$ 0,75 / un | lateral R$ 3,6 (kit de 4 R$ 14,44) · central R$ 6,2 · unitario R$ 6,50 | buena |
| Nivelador de pata (M8 / 5-16″) | US$ 0,90 / un | kits R$ 3,4–6,3 c/u; sapata reforzada R$ 10,17 | media |

- **Alcance:** pedí tubo, herraje elevable, pistón y niveladores; **agregué el soporte de cabideiro** porque un tubo sin sus soportes no se monta (vetable: una línea). Cuantía por metro lineal real de cada tubo (`lengthMm`; para proyectos viejos sin ese campo se lee «x 1764mm» de la descripción; si no hay largo conocido queda «sin precio»).
- **Mecánica:** `quote.hardware.extras = [{type, key, qty, unit, unitPrice, cost}]`, **ya incluidos en `hardware.total`**; cada extra se redondea a centavos una vez y `breakdownAddsUp` sigue cuadrando. El BOM exportado (CSV/PDF) los lista con su precio y suman; la suma de líneas = total al centavo. La pantalla de precios no muestra una línea por cada extra (ya hoy no muestra pinos): el total sí los incluye.
- **Lo que SIGUE sin precio (listado y marcado «sin precio», fuera del total, como manda la D1 de «Verdad de planes»):** Riel Oculto Cabfix y Taco + Tirafondo (basculante), y en todos los módulos Minifix / Confirmat (preexistente). La hoja elevable sigue sin manija en la cotización.
- **Antes / después** (USD; precio final con overhead 12 % y margen 35 %; «antes» = catálogo previo con el motor ya en T1+T3):

| Modelo | Herrajes antes → después | Precio final antes → después | Extras cobrados |
|---|---|---|---|
| Aéreo Basculante Geladeira 800 | 0,00 → **6,60** | 56,63 → **68,02** | 2 pistones 4,40 · 1 herraje elevable 2,20 |
| Guarda-Roupa Casal 1800 | 134,70 → **143,52** | 881,42 → **896,62** | cabideiro 1,73 m 4,32 · 6 soportes 4,50 |
| Guarda-Roupa Casal 2200 | 146,00 → **157,28** | 1136,40 → **1155,85** | cabideiro 2,11 m 5,28 · 8 soportes 6,00 |
| Escrivaninha 1200 Gaveteiro | 33,90 → **37,50** | 240,51 → **246,71** | 4 niveladores 3,60 |
| Paneleiro, Multiuso, Gabinete, Rack | sin cambio | 390,09 · 248,95 · 158,68 · 317,75 | — |

- **Los fixtures no guardan precios** (sólo input, despiece y avisos): los precios cambian por el catálogo, no hay JSON que re-guardar. Los dos Casal subieron además por T1 (6 hojas = 24 bisagras en vez de 12/16); el «antes» de esta tabla ya incluye T1. Precios finales previos a toda la adenda: Casal 1800 $ 781,00 → $ 896,62 y Casal 2200 $ 1067,57 → $ 1155,85 (suma de T1 + T2; T3 sólo cambia el BOM de cabideiro, que ahora cobra).
- Tests: `PRECIOS_T2` fija antes/después de cada uno; el candado del catálogo (antes «sólo bisagras, correderas, manijas y pinos») pasó a fijar los precios cargados.

## Gates de la adenda (corridos en **clon limpio** de la rama, sin archivos locales no comprometidos)
- Servidor: engine **1109/1109** · ai+health **67/67** · routes **153/153** → **1329 tests, 0 fallos, 0 conocidos, 0 saltados** (antes 1324).
- Cliente: engine **134/134** · components+lib **209/209** → **343**, 0 fallos, 0 saltados (antes 339).
- `node scripts/verify-integrity.cjs`: **OK** («BLINDAJE OK»). Build del cliente: **OK** (44 s, `vite build` desde el clon limpio).
- Candados cubiertos: T0 (lista comprometida + aviso), T1 (tope 6, recorte avisado, apoyo de bisagra, i18n ×3), T3 (tubo por vano, sin divisores sin cambio, límite de repisas), T2 (precios, antes/después, BOM cuadra, sin precio marcado). Contra el código anterior fallan los de T1 (5) y T3 (3).

## Decisiones que quedan para Eduardo
1. **Casal 2200 con 6 hojas:** las hojas 2 y 5 no apoyan (opciones a/b/c en T1).
2. **Precios cargados:** confirmar el cambio BRL/USD y, sobre todo, el **herraje elevable** (referencia débil); idealmente reemplazar todo por la lista de tu proveedor. ¿Se cobran también Riel Cabfix y tacos?
3. Pendientes de la ronda anterior que siguen abiertos: Rack TV zócalo vs pies y el falso RECHAZADO del validador (L5), fondo del Casal 2200 en dos piezas (L3).
4. Aprobar o corregir cada modelo (nada está aprobado).

## Git de la adenda
- Rama `tipologias-retail`: T0 `c84c67b` · T1 `f6786f1` · T3 `3da53b4` · T2 `5266817` (+ el commit de esta adenda). Rutas explícitas; sueltos fuera de todo commit (`claude/evidencia_fase1/_harness/door798.response.json` modificado y `Captura de pantalla 2026-12-30 203807.png`).
- Eduardo concedió el borrado en la carpeta del repo durante la sesión: lo usé sólo para quitar dos archivos temporales míos y una copia duplicada del respaldo local que yo mismo había creado por error (`…/_r4a_backups_2026-12-29/_bk_hidden`, idéntica al original, verificada con `cmp`). El respaldo original está intacto.
- **Push: NO.** Lo hace Eduardo.
