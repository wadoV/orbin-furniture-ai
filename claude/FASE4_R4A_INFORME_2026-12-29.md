---
name: FASE4_R4A_INFORME_2026-12-29
description: Fase 4 Ronda 4A — saneamiento de la Galería: respaldo, chequeo de salud entrada por entrada (58 evaluadas), eliminación de 6 NO SANOS, no evaluables (cuenta real), mecanismo de migración y registro del piloto. Rama fase4-ronda4a-saneamiento, sin push.
---

# Fase 4 · Ronda 4A — saneamiento de la Galería

Rama `fase4-ronda4a-saneamiento` (desde `main` = `0eec9a1`). **Sin push.** Orden respetado: respaldo (T1) → chequeo (T2) → eliminación (T3).

## Resumen

| | |
|---|---|
| Evaluadas con el motor actual | **58** (41 filas de Supabase + 10 semillas + 7 plantillas de taller) |
| SANO / NO SANO | **45 / 13** |
| Eliminadas (borrado real) | **6**: 5 filas de Supabase + 1 semilla en código |
| NO SANAS que **no** se eliminaron | **7** plantillas de taller (6 no figuran en la lista de la Galería; 1, Gosa 02, está atada a un test del gate) — ver T3 |
| No evaluables (no se tocan) | **la cuenta real (18 modelos)** y lo que vive solo en el navegador del perfil demo — ver T3 |
| Datos de la cuenta real tocados | **ninguno** |
| Plantillas de taller SANAS (candidatas a migrar) | **0** — «Pórtico Router» y «Frigobar» **no pasan** el chequeo (faltan cotas) |

**Hallazgo que cambia el encuadre de la ronda:** los dos conjuntos no son lo que el encargo suponía. En Supabase (`viable_designs`) hay **41 filas, todas con `user_id = NULL`** (legado). La API solo las lista al perfil demo (`dev-local-user`, sin filtro por dueño); un usuario autenticado real filtra por su `user_id` y **no las ve**. La tabla tiene **0 filas con dueño**: los «18 modelos» de la cuenta real no están en este proyecto de Supabase (ver «No evaluables»). El «59» del perfil demo se reconstruye como 41 (servidor) + 10 (semillas) + 7 (plantillas de taller) = 58, **más 1** que solo puede estar en el `localStorage` de ese navegador.

## Gates

| Gate | Resultado |
|---|---|
| Cliente | **240/240** (corrido tras retirar la semilla) |
| Servidor (`test:ci`) | **No re-ejecutado en esta sesión** (el runner supera el límite de 3 min del shell: se cortó a los 170 s sin resultado). `server/` **no tiene ningún cambio** respecto de `0eec9a1`, donde el gate dio 938 tests · 0 fallan · 0 conocidos. Pendiente de confirmar con `npm run test:ci` en tu PC o en CI |
| Candados 13/13 y dorado ($ 256,15 / $ 292,14) | no se tocó código del servidor ni del motor; el dorado vive en `server/src/engine/golden_cases` y en `labelsBom/precioDesdeDespiece` (cliente 240/240, sin cambios) |

Código tocado: **un solo archivo de datos** (`client/src/data/seedViableDesigns.js`, se retira `seed-001`) y la herramienta nueva `claude/evidencia_r4a/saneamiento.mjs`. Ninguna regla de motor, test ni `minTests`.

## T1 · Respaldo

| Conjunto | Estado | Detalle |
|---|---|---|
| Demo · servidor (Supabase `viable_designs`) | **Completo y verificado** | 41 filas, fila por fila (incluye `parametric_json` y `snapshot_json`). Relectura idéntica al original (`roundtripOk: true`). 1 141 289 bytes · SHA-256 `ee9380840ff78911d946442b11f8ac9660cdd0861017da96dde2ac418c080082` |
| Demo · semillas y plantillas de taller (código) | Respaldadas por git | 10 semillas y 7 plantillas viven en `seedViableDesigns.js` / `workshopTemplates.js`, ambos en `main` (`0eec9a1`) |
| Demo · `localStorage` del navegador | **No respaldable desde aquí** | Es el almacenamiento del navegador de quien usa el perfil demo; no es accesible sin esa sesión. **Este conjunto no se tocó.** |
| Cuenta real (18 modelos, 0 proyectos) | **No respaldable desde aquí** | Sin la sesión del dueño. **No se tocó.** |

**Ruta del respaldo:** `server/data/approved_projects/_r4a_backups_2026-12-29/viable_designs_supabase.json` en la PC de Eduardo (carpeta ignorada por git: `.gitignore:89`; no se commitea). Está en el disco local y no en un repositorio remoto: conviene copiarlo fuera de la carpeta del proyecto. Restaurar = reinsertar las filas con sus `id` originales.

## T2 · Chequeo de salud

**Herramienta:** `claude/evidencia_r4a/saneamiento.mjs` (`audit`) → resultado completo en `claude/evidencia_r4a/salud.json`. Regenera cada diseño con `generateProject` real, valida con `validateDesign`, mide la geometría con la misma lógica de `pieceFrame.invariants.test.js`, cotiza con `calculateQuote` real y compara lo guardado contra lo que el motor construye hoy.

**Cómo se aplicó cada criterio** (las decisiones de interpretación están marcadas ⚑ para que las confirmes):

1. **Carga y regenera:** el motor no lanza, `validateDesign` = VALIDADO y sin ajustes `critical`.
2. **Geometría:** sin solapes no declarados, sin piezas fuera de la envolvente (tolerancia 40 mm; las puertas de correr, que van por riel delante de la carcasa, quedan exentas), sin medidas imposibles, y los invariantes de marco I1/I3/I4. ⚑ **«Declarado» = lo que ya consta en `KNOWN_VIOLATIONS`** (los solapes de 15 mm del falso regrueso y el G1 de las gavetas cava 45°) y en las uniones declaradas (fondo ranurado, muescas): no se cuentan como fallo, pero cada una queda anotada.
3. **Cotización:** `quote.complete === true`, sin `MATERIAL_UNPRICED` ni avisos, sin caer a la envolvente. ⚑ Se cotizó con la tabla de precios de respaldo del cliente (los precios en vivo no se cargan fuera del navegador); la completitud no depende del precio.
4. **Guardado = declarado:** (a) lo pedido en `parametric_json` coincide con lo construido o hay un `specAdjustment` que lo avisa; (b) `declaredSpec` consistente; (c) el despiece del `snapshot_json` guardado coincide con el que el motor construiría hoy. ⚑ **Umbral:** una pieza que falta o sobra, o una medida que cambia **más de 2 mm**, falla. Un ajuste de **≤ 2 mm** (p. ej. puertas de 398 → 397 por la holgura del motor actual) **no** falla y queda como nota; con un criterio sin tolerancia habrían salido 25 diseños más solo por esa diferencia de 1–2 mm. Las semillas no tienen snapshot: solo se verifica pedido vs. construido.

### Tabla completa (58)

| # | Nombre | Conjunto | Origen | Veredicto | Criterio que falla / nota |
|---|---|---|---|---|---|
| 1 | Mueble Base QA Test CASE A | demo | Supabase viable_designs · 2026-07-22 · 4.5.0-LEGACY_RESTORATION | **NO SANO** | C4 snapshot≠motor actual — medidas que cambian >2 mm (10): Frente Gaveta 1: 760×176 → 760×173 · Lateral Cajón 1: 550×140 → 500×172 · Frente/Trasera Cajón 1: 702×140 → 702×172 · Fondo Cajón 1: 738×550 → 738×500 |
| 2 | QA · Cajonera horizontal 4 gav · 1050×300×400 · sin rodapié | demo | Supabase viable_designs · 2026-10-18 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 3 | QA · Mueble TV horizontal 4 gav · 1600×400×450 · sin rodapié | demo | Supabase viable_designs · 2026-10-18 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 4 | QA · Base cocina horizontal 1 gav + 1 puerta · 800×720×560 · con rodapié | demo | Supabase viable_designs · 2026-10-18 · 4.5.0-LEGACY_RESTORATION | **NO SANO** | C4 snapshot≠motor actual — medidas que cambian >2 mm (2): Lateral Cajón 1: 500×172 → 500×106 · Frente/Trasera Cajón 1: 702×172 → 702×106 |
| 5 | QA · Cajonera vertical 3 gav · 450×600×400 · sin rodapié | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 6 | QA · Cómoda vertical 4 gav · 600×900×560 · con rodapié | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 7 | Aéreo elevable 800×600×350 · 1 puerta pistón · sin gavetas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 8 | Cajonera horizontal con puertas abatibles 1200×600×450 · 2 puertas · 2 gavetas · con rodapié | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 9 | Cocina QA 2026-10-19 · Base 800 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 10 | Cocina QA 2026-10-19 · Base 600 · 3 gavetas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 11 | Cocina QA 2026-10-19 · Base 400 · 1 puerta | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 12 | Cocina QA 2026-10-19 · Aéreo 800 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 13 | Cocina QA 2026-10-19 · Aéreo 600 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 14 | Cocina QA 2026-10-19 · Aéreo 400 · puerta elevable | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 15 | cocina entera-prueba1 | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 16 | Cocina v2 2026-10-19 · B1 Horno 600 (nicho cerrado) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **NO SANO** | C2 1 violación(es): solape TAPA-HORNO-010¦TRAV-F-003 (Travesaño Frontal × Tapa Superior Nicho Horno, mín 14.0 mm) |
| 17 | Cocina v2 2026-10-19 · B2 Puertas 600 · 2 hojas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 18 | Cocina v2 2026-10-19 · B3 Puerta 400 | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 19 | Cocina v2 2026-10-19 · B4 Gavetas 400 · 3 | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 20 | Cocina v2 2026-10-19 · A1 Campana 600 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 21 | Cocina v2 2026-10-19 · A2 Aéreo 800 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 22 | Cocina v2 2026-10-19 · A3 Microondas 600 · nicho | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 23 | Cocina v2 2026-10-19 · A4 Aéreo 300 · 1 puerta | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 24 | Cocina lineal 2 · 2026-10-19 · B1 Bajo fregadero 800 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 25 | Cocina lineal 2 · 2026-10-19 · B2 Gavetas 600 · 3 | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 26 | Cocina lineal 2 · 2026-10-19 · B3 Puerta 400 | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 27 | Cocina lineal 2 · 2026-10-19 · A1 Aéreo 600 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 28 | Cocina lineal 2 · 2026-10-19 · A2 Aéreo 800 · 2 puertas | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 29 | Cocina lineal 2 · 2026-10-19 · A3 Aéreo 400 · 1 puerta | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 30 | Cava 45° 2026-10-19 · C1 Base 3 gavetas con cava 45° | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **NO SANO** | C4 snapshot≠motor actual — medidas que cambian >2 mm (2): Lateral Cajón 3: 500×244 → 500×193 · Frente/Trasera Cajón 3: 502×244 → 502×193 |
| 31 | Cava 45° · C2 Base 2 puertas (rev 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 32 | Cava 45° · C3 Aéreo 2 puertas (rev 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 33 | Cava 45° · Base 600 2 puertas (test 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 34 | Cava 45° · Base 400 1 puerta (test 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 35 | Cava 45° · Base 800 3 puertas (test 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | — |
| 36 | Cava 45° · Aéreo 400 2 puertas (test 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 2 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 37 | Cava 45° · Aéreo 300 1 puerta (test 2026-10-19) | demo | Supabase viable_designs · 2026-10-19 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 1 pieza(s) con ajuste ≤2 mm respecto del snapshot (holgura del motor actual; no es descarte) |
| 38 | Bajo Regrueso - Tamponado Izquierdo - 1550x770x530 | demo | Supabase viable_designs · 2026-10-30 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 9 solape(s) DECLARADOS como decisión de taller (KNOWN_VIOLATIONS): solape BR-003¦BR-006 (Regrueso Lateral Izquierdo × Regrueso Base 2, mín 9.5 mm)… |
| 39 | Bajo Regrueso - Tamponado Derecho - 1550x770x530 | demo | Supabase viable_designs · 2026-10-30 · 4.5.0-LEGACY_RESTORATION | **SANO** | nota: 9 solape(s) DECLARADOS como decisión de taller (KNOWN_VIOLATIONS): solape BR-003¦BR-006 (Regrueso Lateral Derecho × Regrueso Base 2, mín 9.5 mm)… |
| 40 | base 800x720 | demo | Supabase viable_designs · 2026-12-21 · 4.6.0 | **NO SANO** | C4 snapshot≠motor actual — piezas que faltan/sobran (2): Techo¦techo¦q1: guardado 1 / motor actual 0 · Travesaño Trasero¦tie_strip¦q1: guardado 0 / motor actual 1 · snapshot≠motor actual — medidas que cambian >2 mm (12): Latera… |
| 41 | QA CÉU Prueba B 21/12/2026 | demo | Supabase viable_designs · 2026-12-21 · 4.6.0 | **SANO** | — |
| 42 | Vanitory Banheiro Dinamarca 800 | demo | semilla en código (seedViableDesigns.js) | **NO SANO** | C2 2 violación(es): solape DIV-GAV-015¦TRAV-F-003 (Travesaño Frontal × Montante Gavetas Central, mín 15.0 mm) · solape DIV-GAV-015¦TRAV-B-004 (Travesaño Trasero × Montante Gavetas Central, mín 15.0 mm) |
| 43 | Espelheira Aérea Soho 800 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 44 | Balcão Cozinha Pia 1200 Pro | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 45 | Aéreo Cozinha Gourmet 1200 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 46 | Torre Quente Fornos 600 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 47 | Ropero Casal Correr 1800 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 48 | Ropero Juvenil 900 Duo | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 49 | Cómoda 4 Gavetas Master 800 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: 3 solape(s) DECLARADOS como decisión de taller (KNOWN_VIOLATIONS): G1 cava45 (decisión de taller) GAV-FF-011¦TRAV-GAV-023… |
| 50 | Escritorio Home Office Pro 1300 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 51 | Rack Buffet TV Living 1600 | demo | semilla en código (seedViableDesigns.js) | **SANO** | nota: sin snapshot guardado: solo se verifica pedido vs construido |
| 52 | Pórtico Router | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=false | **NO SANO** | C1 no carga: viewerReady=false (no se arma en el visor) — Topología de pórtico/estructura, no de módulo-carcasa: closetEngine no la modela. ▸ C2 auditoría de taller: PIECE_EXCEEDS_PLATE Travesaño / larguero 2855: 2855 mm > 2750 mm → mínimo 2 tramos con empalme. · PIECE_EXCEEDS_PLATE Travesaño / larguero 3005: 3005 mm > 2750 mm → mínimo 2 tramos con empalme. · MISSING… ▸ C3 no cotizable (no se arma el módulo) ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |
| 53 | Balcão Frigobar S-25 | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=false | **NO SANO** | C1 no carga: viewerReady=false (no se arma en el visor) — Faltan profundidad y altura; el zócalo reticular no existe aún como tipo de base en el motor. ▸ C2 auditoría de taller: MISSING_DIMENSIONS Faltan cotas: profundidad, altura, espesor, alturaNicho, posicionNicho, espesorCostillas, separacionCostillas. ▸ C3 no cotizable (no se arma el módulo) ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |
| 54 | Módulos Isla Tampo Duplo | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=false | **NO SANO** | C1 no carga: viewerReady=false (no se arma en el visor) — Faltan ancho/profundidad de módulos, número de módulos y largo total del tampo. ▸ C2 auditoría de taller: MISSING_DIMENSIONS Faltan cotas: numeroModulos, anchoModulo, profundidad, vueloTampo, largoTotalTampo, espesorCarcasa. ▸ C3 no cotizable (no se arma el módulo) ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |
| 55 | Balcão Gavetero Tamponado | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=false | **NO SANO** | C1 no carga: viewerReady=false (no se arma en el visor) — Estructura aligerada con ripas: el motor genera carcasas de panel completo; faltan medidas generales. ▸ C2 auditoría de taller: MISSING_DIMENSIONS Faltan cotas: ancho, altura, profundidad, numeroGavetas, alturaGavetas, espesorTamponado, ubicacionRipas50vs70. ▸ C3 no cotizable (no se arma el módulo) ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |
| 56 | Ilha Comercial — Moveis Solo Gosa 02 | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=true | **NO SANO** | C2 auditoría de taller: OVERALL_HEIGHT Zócalo 120 + lateral 880 + tampo 30 = 1030 mm ≠ 1000 mm (y el tamponado vertical mide 1000). Falta definir cuál manda: ¿lateral 850 o alto total 1030? · SLIDING_OVERLAP Correderas — latera… ▸ C3 cotización incompleta: MATERIAL_UNPRICED,MATERIAL_UNPRICED,MATERIAL_UNPRICED ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |
| 57 | Balcão Tamponado Puertas de Correr 2000 | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=false | **NO SANO** | C1 no carga: viewerReady=false (no se arma en el visor) ▸ C3 no cotizable (no se arma el módulo) ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |
| 58 | Cozinha Master Grande Cava 2800 | demo | plantilla de taller en código (workshopTemplates.js) · viewerReady=false | **NO SANO** | C1 no carga: viewerReady=false (no se arma en el visor) — Requiere composición mixta (base + aéreo) y alineación de tamponado lateral con cava inferior; cliente debe confirmar detalles de instalación eléctrica/plomería. ▸ C2 auditoría de taller: MISSING_DIMENSIONS Faltan cotas: confirmacionCliente-distancia-enchufes, tipoPintura-frentes, pruebaHidraulica-plomeria, secuenciaInstalacion. ▸ C3 no cotizable (no se arma el módulo) ▸ C4 plantilla sin cotas completas: lo declarado no alcanza para construir el despiece |

## T3 · Eliminación

### Eliminados (6)

| Conjunto | Nombre | Id | Motivo |
|---|---|---|---|
| demo · Supabase | Mueble Base QA Test CASE A | `cca08189-4447-4681-a937-cde23c919cda` | C4: el snapshot guardado (motor 4.5.0) trae cajones de 140 mm de alto/550 de fondo; el motor actual construye 172/500 (10 piezas con medidas que cambian > 2 mm) |
| demo · Supabase | QA · Base cocina horizontal 1 gav + 1 puerta · 800×720×560 | `118329c5-c840-4892-83cc-fa2b81fe4c43` | C4: caja del cajón guardada 172 mm de alto, el motor actual la construye de 106 |
| demo · Supabase | Cocina v2 2026-10-19 · B1 Horno 600 (nicho cerrado) | `06ca8bf5-a067-4a99-a60d-b3927318a6cd` | C2: solape no declarado de 14 mm entre Tapa Superior Nicho Horno y Travesaño Frontal (`TAPA-HORNO-010 × TRAV-F-003`) |
| demo · Supabase | Cava 45° 2026-10-19 · C1 Base 3 gavetas con cava 45° | `97168272-3feb-4286-b645-427e2b2b6cc4` | C4: el cajón 3 se guardó con 244 mm de alto, el motor actual lo construye de 193 (los 3 solapes G1 de esta pieza están declarados y **no** son la causa) |
| demo · Supabase | base 800x720 | `78ea7fde-0b99-4e04-91e0-4a08513b69b2` | C4: snapshot del 21/12 con motor 4.6.0 anterior a los fixes: «Techo» donde hoy hay «Travesaño Trasero», laterales de 702 vs 720, fondo 584 vs 532 (12 piezas con medidas distintas). **Ojo:** regenerado hoy da $ 256,15 (= dorado); el dorado vive en código y tests, no en esta fila, que no se necesita para el gate |
| demo · semilla en código | Vanitory Banheiro Dinamarca 800 (`seed-001`) | `seed-001-vanitory-banheiro-800` | C2: 2 solapes no declarados de 15 mm (Montante Gavetas Central × Travesaño Frontal y × Travesaño Trasero). Retirada de `seedViableDesigns.js`; en los navegadores que ya la tenían sembrada desaparece en la siguiente carga (`ensureDemoSeed` reescribe desde el catálogo). Ningún test la referenciaba |

Comprobación posterior en Supabase: **5 filas borradas, 36 en la tabla** (36 = las 36 SANAS del servidor). Los fixtures «QA CÉU …» se evaluaron con el mismo criterio: **«QA CÉU Prueba B 21/12/2026» es SANO y queda** (`$ 292,14`, el dorado de la cotización).

### NO SANAS que no se eliminaron (7 plantillas de taller) — decisión pendiente

- **6 plantillas** (Pórtico Router, Balcão Frigobar S-25, Módulos Isla Tampo Duplo, Balcão Gavetero Tamponado, Balcão Tamponado Puertas de Correr 2000, Cozinha Master Grande Cava 2800) son `viewerReady: false`: **la Galería no las lista** (`GalleryCatalog` filtra por `viewerReady`), así que «quitarlas de la lista» no tiene efecto. Son el único registro de los briefings del taller; borrarlas del código perdería datos sin cambiar lo que se ve. Fallan por **cotas faltantes** (`MISSING_DIMENSIONS`), no por un error del motor.
- **Ilha Comercial — Moveis Solo Gosa 02** sí está en la Galería y es NO SANA: la auditoría del taller marca el alto total incoherente (1030 vs 1000 mm, «falta definir cuál manda») y la correderas centrales sin cruce (faltan 10 mm); además su cotización es incompleta (3 × `MATERIAL_UNPRICED`). **No la eliminé** porque `workshopTemplatesPlate.test.mjs` depende de ella: quitarla cambia los gates, y la ronda exige dejarlos como están. Alternativa que no toca el gate: ocultarla de la Galería con una bandera (`galleryHidden`) sin borrar el dato. **Decide Eduardo / el taller.**

### No evaluables — no se borran

| Qué | Por qué no se pudo evaluar | Qué falta | Quién |
|---|---|---|---|
| **Cuenta real del dueño: 18 modelos, 0 proyectos** | No están en el Supabase `orbin` (0 filas con `user_id`); sin la sesión del dueño no hay forma de leerlas desde aquí | Un export de esos 18 (en el navegador del dueño: el contenido de `localStorage['orbin:viableDesigns']`, o el listado de `GET /api/designs/viable` con su sesión) + confirmar en qué almacén viven. Con eso se corre `saneamiento.mjs audit` sobre el export; el respaldo se genera del mismo export **antes** de borrar | Céu releva en vivo; el dueño decide |
| **Entradas solo-`localStorage` del perfil demo** (1 sin identificar: 59 − 58) | Es almacenamiento del navegador | Lo mismo: export del navegador del perfil demo | Céu |
| Proyectos guardados localmente (`server/data/approved_projects`, 78 archivos `dev-local-user__ORB-*.json`) | No son diseños de la Galería sino proyectos (otro objeto) | No se evaluaron ni se tocaron | — |

## T4 · Mecanismo de migración de plantillas de taller SANAS → cuenta real

**Estado hoy:** 0 plantillas de taller son SANAS (todas fallan por cotas faltantes o cotización incompleta), así que no hay nada que migrar todavía. Lo que sigue es el mecanismo, listo para cuando una plantilla pase el chequeo (p. ej. cuando el taller entregue las cotas de «Pórtico Router» o «Frigobar»). **No se ejecutó nada.**

**Qué se migra.** Una «plantilla SANA» pasa a ser una fila `viable_designs` del dueño. Dos orígenes: (a) filas SANAS del conjunto demo (hoy 36 con `user_id NULL`); (b) plantillas de taller de código que pasen el chequeo, materializadas con `buildWorkshopModules` + `generateProject`/despiece literal y guardadas con el mismo contrato de `/save-viable`.

**Reglas del mecanismo**

1. **Sin romper referencias.** Se **conserva el `id`**: para filas del servidor la migración es `UPDATE viable_designs SET user_id = <uid del dueño>` sobre la fila existente (no se copia, no se reasigna id). Cualquier referencia por id (proyectos, enlaces) sigue válida. Para plantillas de código (origen b) el id nuevo se deriva del id de la plantilla (`wt-…`) y se guarda `migratedFrom` en el `snapshot_json`.
2. **Sin duplicar.** Antes de migrar cada entrada se calcula su **huella de equivalencia** = SHA-256 del JSON canónico (claves ordenadas, como `contentHash` de `localProjectStore`) de `{ moduleType, medidas, parámetros del motor sin nombre/ids/fechas }` **más** el multiconjunto de piezas `nombre|tipo|medidas|cantidad`. Si el dueño ya tiene una fila con la misma huella entre sus 18 (o entre las ya migradas) → se **omite** y se registra en el mapa `plantilla → modelo existente`. Si coincide solo la configuración y no el despiece → se marca «posible equivalente» y **se detiene** para decisión humana (nunca se pisa).
3. **Por tandas, con respaldo y vuelta atrás.** Tandas de ≤ 10 entradas:
   1. *Pre-chequeo:* re-ejecutar el chequeo de salud (`saneamiento.mjs audit`) sobre las candidatas; las que no sean SANAS salen de la tanda.
   2. *Respaldo de tanda:* exportar a JSON las filas del origen y el estado actual de las del destino (`batch-NN.before.json`, con SHA-256), fuera del repo.
   3. *Simulacro (dry-run, por defecto):* imprime qué se migraría, qué se omite por equivalente y qué se frena. Nada se escribe.
   4. *Aplicar* (solo con `--yes` y el uid del dueño): una transacción por tanda.
   5. *Verificar:* recontar (destino + migradas, sin duplicados de huella), volver a auditar las migradas, escribir `batch-NN.after.json`.
   6. *Vuelta atrás:* `rollback batch-NN` devuelve `user_id` a `NULL` en las filas actualizadas y borra las filas insertadas (por los ids registrados en `after.json`); luego verifica contra `before.json`. Una tanda no empieza hasta que la anterior esté verificada.
4. **Condiciones previas:** (i) uid del dueño, (ii) OK del dueño a la lista de la tanda, (iii) para datos del taller real, el **OK escrito del dueño de la carpintería** (pendiente), (iv) respaldo de la cuenta real hecho (hoy no existe: ver «No evaluables»).
5. **Cómo se implementaría:** un modo `migrate` en `saneamiento.mjs` (o script hermano) con `--batch N --dry-run|--yes` y `rollback`. No se escribió en esta ronda.

## T5 · Registro del piloto

Formato en `claude/FASE4_R4A_REGISTRO_PILOTO.md`: consumo de placas por proyecto (placas enteras y retazos aprovechables), tiempos de corte y armado por tipo de módulo, y el bloque de 7 mediciones sobre módulos reales que cierra la decisión del falso regrueso (rebaje en la base vs base de 494 mm). Solo documento, sin código ni datos.

## Para decidir / pendiente

1. **Umbral del criterio 4 (2 mm)** y la lectura de «declarado» = `KNOWN_VIOLATIONS` son interpretaciones mías. Sin tolerancia saldrían 25 diseños más solo por diferencias de 1–2 mm en puertas; con tolerancia mayor, los 4 eliminados por C4 (cajones que cambian de 140/172/244 mm a 172/106/193 mm, y el snapshot viejo del 21/12) seguirían fuera, porque esas diferencias son grandes. Si cambias el umbral, repito la tabla (el respaldo cubre las 41).
2. **Gosa 02:** ocultar con bandera (sin tocar el gate) o dejar. Las 6 plantillas no listadas se quedan como registro del taller.
3. **Cuenta real:** necesito el export de los 18 para evaluarlos; hasta entonces no se toca.
4. **Respaldo:** copiar `_r4a_backups_2026-12-29/` fuera de la carpeta del proyecto.
5. Push: NO (lo hace Eduardo). Sueltos de siempre fuera de todo commit: `claude/evidencia_fase1/_harness/door798.response.json` (modificado), `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.

## Decisiones ratificadas (2026-12-29)

Eduardo delegó en el criterio de Céu las decisiones pendientes de esta ronda. Quedan así, sin cambiar lo anterior:

1. **Tolerancia de 2 mm en el criterio 4: aceptada como criterio permanente del chequeo de salud.** Una pieza que falta o sobra, o una medida que cambia más de 2 mm entre el snapshot guardado y lo que el motor construye hoy, falla; un ajuste de ≤ 2 mm es nota, no fallo.
2. **«Declarado» = lo que consta en `KNOWN_VIOLATIONS` y en las uniones declaradas** (fondo ranurado, muescas, G1 de las gavetas cava 45°, solapes del falso regrueso). Confirmado.
3. **Gosa 02 oculta de la Galería con `galleryHidden: true`, no borrada.** Es NO SANA (alto total incoherente 1030 vs 1000 mm y cotización incompleta) pero es registro del taller y `workshopTemplatesPlate.test.mjs` depende de ella. La bandera es solo presentación: dato, despiece y auditoría no cambian. `GalleryCatalog` toma ahora su lista de `galleryWorkshopTemplates()` (`viewerReady` y no `galleryHidden`). Candado nuevo: `client/src/lib/galleryHidden.test.mjs` (4 tests).
4. **Las 6 plantillas `viewerReady: false`** (Pórtico Router, Balcão Frigobar S-25, Módulos Isla Tampo Duplo, Balcão Gavetero Tamponado, Balcão Tamponado Puertas de Correr 2000, Cozinha Master Grande Cava 2800) quedan como **registro de briefs del taller, fuera de la Galería**, hasta que el taller complete sus cotas.

Gates tras los ajustes: cliente **244/244** (240 + 4 del candado nuevo; `workshopTemplatesPlate.test.mjs` pasa sin tocarlo). Servidor sin cambios (938 · 0 fallos · 0 conocidos, confirmado por Céu sobre `d957a62`).
