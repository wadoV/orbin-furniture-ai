---
tags: [orbin, ux-1, aviso-repisa, propuesta]
fecha: 2026-12-27
estado: PROPUESTA — sin aplicar (sin cambios de código, sin commits, sin push)
---
# Aviso de repisa — qué acción la habilita y texto corregido

## Conclusión (una línea)
En un Balcão Base **sin puertas** la repisa **no entra con ninguna palanca** del formulario (gavetas, altura por gaveta, altura de módulo, tampo, zócalo, estilo de frente, espesor). **La única acción que la habilita es agregar puertas** («Com portas»). Con puertas la repisa se conserva; con 3 gavetas la última queda en 71 mm (< 80 mm mínimo útil, con aviso), con ≤2 gavetas queda en 106 mm sin problema.

## Parte 1 — Matriz (motor real: `generateProject` + `preflightShelves`; base 800×720×580, MDF 18, 1 repisa pedida, sin puertas, tampo sí, zócalo 100, dh=180, 3 gav salvo indicación)
| Palanca y valor | ¿Repisa cabe? | Cajas de gaveta resultantes (mm) |
|---|---|---|
| BASE (3 gav, dh180) | no | 192·192·192 (dh pedido 180 → ajustado 145) |
| Gavetas = 2 | no | 293·293 |
| Gavetas = 1 | no | 594 |
| 3 gav, dh = 140 / 120 / 100 | no / no / no | 192·192·192 (en los tres) |
| 2 gav, dh = 140 / 120 / 100 | no / no / no | 293·293 (en los tres) |
| Alto módulo = 800 (3 gav) | no | 219·219·219 |
| Alto módulo = 900 (3 gav) | no | 252·252·252 |
| Alto módulo = 1000 (3 gav) | no | 286·286·286 |
| Alto módulo = 900 / 1000 (2 gav) | no / no | 383·383 / 433·433 |
| **Con puertas = 1 (3 gav)** | **SÍ** (repisa + separador) | 137·137·**71** (⚠ 3.ª bajo mínimo 80) |
| **Con puertas = 2 (3 gav)** | **SÍ** | 137·137·**71** (⚠) |
| **Con puertas = 1 o 2 (2 gav)** | **SÍ** | 172·**106** (sin ⚠ de mínimo) |
| **Con puertas = 2 (1 gav)** | **SÍ** | **106** |
| Sin tampo (`hasCountertop` = false), 3 / 2 / 1 gav | no / no / no | 187·187·187 / 285·285 / 579 |
| Sin tampo + dh = 140 / 100 (3 gav) | no / no | 187·187·187 |
| Estilo de frente cava_cnc / internal | no / no | 192·192·192 |
| Estilo de frente cava45 | no | 187·187·136 |
| Sin zócalo / zócalo 50 / zócalo 150 | no / no / no | 226·226·226 / 209·209·209 / 176·176·176 |
| Espesor 15 | no | 193·193·193 |
| [no expuesto] topShelf / topTieRails / drawerAlignment=bottom | no / no / no | — |
| 2 repisas pedidas, sin tampo, 3 gav | no | 187·187·187 |

Por qué: las gavetas se auto-ajustan para llenar el 100 % de la altura útil (`drawersFillFront` en `closetEngine.js`), así que el «vano» bajo ellas es < 100 mm con cualquier cantidad/altura/alto de módulo. Por eso `drawerHeight` no cambia el resultado. Con puertas, el motor arma un módulo mixto (gavetas + vano con puerta) y la repisa se conserva (`PRIV_SEP` + `PRAT`), a costa de recortar la última gaveta por el travesaño de 70 mm (`DRAWER_BOX_CLAMPED_TIE_RAIL`).

## Parte 2 — Alcance
- **Dónde vive:** `client/src/i18n.js`, clave `shelf_blocked_drawers_full` (PT línea 218, ES 875, EN 1532). **Se usa una sola vez:** `InputPanel.jsx:980` (`shelf-blocked-hint`). (Corrección: está en el CLIENTE, no en el servidor; el servidor solo emite el código `SHELF_DROPPED_DRAWERS_FULL` y `shelfPreflight.js` lo devuelve.)
- **Las otras dos cadenas del mismo evento NO llevan consejo** (solo hechos): `client/src/engine/adjustmentMessages.js` (tarjeta ámbar, con variante `_ONE`) y `server/src/ai/replyReconciler.js` (texto de la IA). No hay que tocarlas.
- **Tipos de módulo:** la frase se muestra para cualquier tipo salvo desk/panel/base_regrueso (el cliente no consulta el preflight ahí). Probado con el motor (36 combinaciones en `standard` y `aereo`: alineación top/bottom, alto 500–900, 1–3 gav, dh 100–180; y base/regrueso/desk/panel): **el aviso solo se dispara en `base` sin puertas** (con o sin tampo). En `standard` y `aereo` el motor reduce las gavetas al mínimo en vez de llenar, y nunca emitió `SHELF_DROPPED_DRAWERS_FULL`. **No encontré ningún tipo en que «reduza as gavetas…» sea válido.** Si la rama geométrica del motor dispara en otro tipo en el futuro, el consejo para ese tipo no está verificado → variante B sin consejo.
- **Bug aparte (misma clave):** con 1 gaveta el texto actual dice «as 1 gavetas» / «los 1 cajones» / «the 1 drawers» (el preflight devuelve `drawers:1`; la tarjeta sí tiene variante `_ONE`, el aviso del formulario no). La propuesta incluye singular.
- **Hallazgo fuera de alcance:** `standard` de 500 mm con 3 gavetas pierde la repisa SIN `SHELF_DROPPED_DRAWERS_FULL` (solo `SEPARATOR_OMITTED`); no hay aviso de «repisa omitida» ahí. No se toca en esta vuelta.

## Parte 3 — Textos propuestos (palabra por palabra, para aprobar/editar)
Regla de selección (propuesta): `moduleType === 'base'` → variante A; cualquier otro tipo → variante B. (Si `shelfBlock` existe, hasDoors ya es false: el preflight no avisa con puertas.)

### Variante A — base sin puertas (único caso real) · plural `{n}` ≥ 2
- **PT:** `Sem prateleira: as {n} gavetas ocupam toda a altura. Para incluí-la, adicione portas (até 2 gavetas); sem portas não há como.`
- **ES:** `Sin repisa: los {n} cajones ocupan toda la altura. Para incluirla, agregá puertas (hasta 2 cajones); sin puertas no hay forma.`
- **EN:** `No shelf: the {n} drawers fill the full height. To fit one, add doors (up to 2 drawers); without doors it can't be done.`

### Variante A — singular (n = 1)
- **PT:** `Sem prateleira: a gaveta ocupa toda a altura. Para incluí-la, adicione portas; sem portas não há como.`
- **ES:** `Sin repisa: el cajón ocupa toda la altura. Para incluirla, agregá puertas; sin puertas no hay forma.`
- **EN:** `No shelf: the drawer fills the full height. To fit one, add doors; without doors it can't be done.`

### Variante B — otros tipos (sin consejo, solo la verdad) · plural / singular
- **PT:** `Sem prateleira: as {n} gavetas ocupam toda a altura.` / `Sem prateleira: a gaveta ocupa toda a altura.`
- **ES:** `Sin repisa: los {n} cajones ocupan toda la altura.` / `Sin repisa: el cajón ocupa toda la altura.`
- **EN:** `No shelf: the {n} drawers fill the full height.` / `No shelf: the drawer fills the full height.`

Notas de redacción: «(até 2 gavetas)» porque con 3 la repisa entra pero la 3.ª gaveta baja a 71 mm (< 80 mm) con aviso ámbar; Jess puede quitar el paréntesis si prefiere no limitar. Largo: ~125 caracteres vs 118 actual (cabe en el mismo `<p>`). ES conserva el voseo del texto actual.

## Nota al pie (vuelta de aplicación, NO esta)
Al aprobar el texto hay que actualizar: `client/src/components/shelfLock.test.mjs` (líneas 6, 67–71: texto PT exacto, `{n}` y el conteo de 3 claves → pasarán a ser más claves/variantes; y la regex de línea 62 que fija `t('shelf_blocked_drawers_full')`) y sus fixtures; `server/src/engine/shelfDroppedDrawersFull.test.js` (línea 88) NO depende de este texto (usa la frase del reconciliador, que no cambia).
