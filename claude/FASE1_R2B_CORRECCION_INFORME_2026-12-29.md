---
tags: [orbin, fase1-r2b, determinismo, informe]
fecha: 2026-12-29
rama: fase1-r2b
push: NO (pushea Eduardo)
---

# Corrección Ronda 2B — determinismo del camino de edición

**Principio roto:** mismos parámetros declarados ⇒ misma lista de corte, se llegue por generar, por editar+regenerar o por tocar un control y devolverlo. Ningún componente muta el spec guardado; lo derivado se recalcula, no se persiste como entrada.

## 1. Causas raíz (primero)

Un único mecanismo, tres síntomas: **el motor/validador devuelven en `design.configuration` estado RESUELTO/DERIVADO; el cliente lo guarda como si fuera entrada y lo reenvía al motor.**

Camino de retorno (código real):
`POST /api/design/generate` (`server/src/routes/design.js`) → `generateProject` → `validateDesign(result)` → respuesta `design.configuration` → `App.handleGenerate` guarda el módulo y siembra el formulario (`setFormSeed({config: newModule.configuration})`) → **`App.handleUpdateModule`** hace `merged = {...target.configuration, ...newConfig}` → **`App.scheduleRegen`** envía `params: {...cfg}` al motor. El formulario de edición (`InputPanel`, `currentConfig`) también se hidrataba desde `configuration`.

| Síntoma | Estado mutado/persistido | Quién lo escribe | Cómo vuelve al motor |
|---|---|---|---|
| **S1** 25→26, travesaño frontal, gaveta 3 181→130 | `configuration.topShelf = true` | `validator.js` regla 4c «DRAWER TOP COVERING» (`cfg.topShelf = true` **después** de generar, sobre el objeto que se guarda) | `scheduleRegen`/`handleUpdateModule` reenvían `topShelf:true` → el motor lo lee (`drawerTopFlush`, altura de gaveta, travesaño) |
| **S2** auto→sobrepuesto→auto deja fondo 798×532 con canto | `configuration.backStyle` (`nailed`/`grooved`) y `tamponado:'both'` | bloque `backMount` de `closetEngine.js` (escribe `cfg.backStyle`/`cfg.tamponado` y lo publica en `configuration`) | al volver a «Automático» el reenvío arrastra `backStyle:'nailed'` resuelto como si lo hubiera pedido el usuario |
| **S3** +1 repisa: 25→26, no aparece; volver a 0 no restaura | `configuration.numShelves` 1→**0**, `drawerHeight` 180→**145**, + `topShelf` (S1) | motor (`SHELF_DROPPED_DRAWERS_FULL`, auto-fit de gavetas) y validador | el formulario se hidrataba con los valores resueltos (0 repisas / 145 mm) y el reenvío llevaba además `topShelf:true`. En el dorado la repisa NO puede existir (3 cajones llenan el vano): es regla del motor y avisa; el defecto era el estado derivado que cambiaba el resto |

Repro (motor + validador reales): generar dorado → reenviar `configuration` post-validación = 26 piezas, `TRAV-F-003`, laterales de gaveta 130; `backMount` sobrepuesto→auto = 26 y fondo 798×532.

## 2. Corrección

- **S1 · `server/src/engine/validator.js`:** la regla 4c es de sólo lectura (no escribe `topShelf` ni emite el aviso «forzada», que describía un cambio que nunca se aplicó a las piezas). La estructura la resuelve el motor al generar.
- **Contrato nuevo `declaredSpec` (`closetEngine.js`):** el motor publica lo DECLARADO (entrada + defaults, congelada **antes** de cualquier ajuste). `configuration` sigue siendo lo resuelto, para mostrar. No cambia piezas, ids, medidas ni precios.
- **Cliente (`App.jsx`, `lib/declaredSpec.js`):** editar, regenerar (incluido el reintento de módulos obsoletos), sembrar el formulario (al generar y al abrir proyecto) y «Agregar módulo» parten de `declaredOf(módulo)`; `handleUpdateModule` usa `mergeEdit(target, parche)`. Tras regenerar se reemplaza también `declaredSpec`. Módulos guardados antes de este cambio (sin `declaredSpec`) caen al comportamiento anterior.
- **S2:** «Automático» siempre recalcula: `backStyle`/`tamponado` resueltos ya no viajan de vuelta. El aviso `BACK_MOUNT_TAMPONADO_ADDED` ahora se **ve junto al control** (`InputPanel`, `data-testid="back-mount-notice"`, localizado ES/PT/EN con `localizeAdjustment`; prop `currentAdjustments`).
- **S3:** el formulario muestra lo declarado (1 repisa) y el motor sigue avisando `SHELF_DROPPED_DRAWERS_FULL` donde no hay vano; en un módulo con vano la repisa aparece y volver a 0 restaura exactamente.

## 3. Tests candado (ruta REAL: router HTTP + motor + validador + helper de edición del cliente)

`server/src/routes/determinismoEdicion.test.js` (10) y `client/src/lib/declaredSpec.test.mjs` (4).

| Caso | Sin el fix | Con el fix |
|---|---|---|
| S1 dorado sin/con bancada: reenviar post-validación = misma lista (25, sin TRF, gaveta 3 igual) | ❌ ❌ | ✅ ✅ |
| S1 bancada on→off por edición = original | ❌ | ✅ |
| S2 auto→sobrepuesto→auto | ❌ | ✅ |
| S2 auto→ranurado→auto | ❌ | ✅ |
| S2 auto→tamponamiento→auto | ❌ | ✅ |
| S2 el aviso del tamponado viaja con el diseño | ✅* | ✅ |
| S3 dorado +1 repisa (lista igual, avisa) y vuelta a 0 | ❌ | ✅ |
| S3 módulo con vano: +1 repisa aparece, el resto no cambia; vuelta a 0 = original | ✅* | ✅ |
| contrato `declaredSpec` | ❌ | ✅ |

\*Ya pasaban antes; se dejan como guarda de regresión. Sin el fix: 8 fallan / 2 pasan; con el fix: 10/10.

## 4. Aceptación

- Dorado al generar sin cambios: 25 piezas · $191,43 / $227,42; `formularioTopologia.test.js` 3/3.
- Cliente: 201/201. Servidor: 920 pruebas, exactamente los **2 fallos conocidos** (`base_regrueso` DERECHO/IZQUIERDO «35 mm de rodapié»). `verify-integrity` OK. Build OK (copia fuera del montaje por EMFILE).

## 5. Pasos para verificar en tu app real

Reinicia la API (un proceso viejo corre código viejo) y genera un diseño **nuevo** (los módulos ya guardados no tienen `declaredSpec`).

1. **S1:** Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas. Anota la lista (25). Edita el módulo → activa bancada → debe seguir en **25**, gaveta 3 en **181**, sin Travessa Frontal. Apágala: igual al original.
2. **S2:** Montaje del fondo Automático → Sobrepuesto (fondo 798×532, canto 4 lados) → Automático: fondo **764×532 sin canto**, 25 piezas. Repite con Ranurado y con «Con tamponamiento» (27 piezas; debe verse el aviso ámbar bajo el control); al volver a Automático: 25 y 764×532.
3. **S3:** Editar módulo → repisas 1 en el dorado: la lista no cambia y aparece el aviso «Sin repisa…». Vuelve a 0: lista original. En un módulo con vano (1 cajón + 2 puertas) la repisa sí aparece y al volver a 0 desaparece.

## 6. Límites declarados

- Módulos de proyectos guardados antes de este cambio conservan el estado derivado hasta regenerarlos.
- No verificado en la sesión real del navegador (aviso visual, hidratación del formulario): son los pasos 1–3.
