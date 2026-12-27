---
title: Plan — Capas editables y piezas modificables en Orbin
fecha: 2026-10-17
estado: Fase 0 parcial implementada (espesor de cinta); el resto es propuesta
base: HEAD 3c27069, árbol limpio, server tests 332/332 pass
---

# Plan — Capas editables y piezas modificables

## 0. Veredicto

**Las piezas de Orbin son una salida derivada de `configuration`, no un dato editable.** Cualquier edición manual se pierde en el siguiente recálculo, y hoy ya ocurre con "borrar pieza". Antes de construir un panel de capas hay que cambiar el modelo de datos: guardar las ediciones como **overrides** (intención del usuario) separados de las piezas que genera el motor.

## 1. Evidencia verificada en el código

| # | Hallazgo | Dónde | Confianza |
|---|---|---|---|
| 1 | `generateProject(params)` produce `pieces → cutList → nesting` solo desde `configuration` | `server/src/engine/closetEngine.js` (≈1590) | [Seguro] |
| 2 | Cada cambio de medidas llama `scheduleRegen` y **reemplaza** `pieces/cutList/nesting` por la salida fresca | `client/src/App.jsx` (≈765–790) | [Seguro] |
| 3 | `handleDeletePiece` borra del estado local; el siguiente regen **resucita** la pieza | `App.jsx` (≈844) | [Seguro] |
| 4 | El servidor descarta `pieces` que mande el cliente (anti-falsificación) y regenera con el motor | `server/src/routes/design.js` (≈246, 314) | [Seguro] |
| 5 | Los ids son por contador secuencial (`LAT-L-001`…); cambian si cambia la topología | `closetEngine.js` (326, 659) | [Seguro] contador / [Probable] deriva |
| 6 | Ya existe selección de pieza sincronizada visor ↔ tabla (`selectedPieceIds`, `userData.id`) | `Viewer3D.jsx`, `CutListTable.jsx` | [Seguro] |
| 7 | El export CAD ya tiene capas por pieza `M{n}-{TIPO}-{k}` con test de contrato | `exportAdapters.js`, `exportLayers.test.mjs` | [Seguro] |
| 8 | `SAW_KERF = 3.2` en el motor; tu seccionadora corta con **3 mm** | `constants.js` (25) | [Seguro] |
| 9 | ~~`generateCutList` descontaba 1.0 mm fijo por lado canteado~~ **RESUELTO 2026-10-17**: el descuento es el espesor de cinta elegido (default 0,5) | `closetEngine.js` `resolveEdgeBandThickness` | [Seguro] |
| 10 | Auditoría de huérfanos: solo `OnboardingFlow.jsx` sin importar (ya conocido) | `client/src/components` | [Seguro] |
| 11 | El **fondo** y el **zócalo trasero** salen con cinta frontal por defecto: `makePiece` aplica `{front:true}` cuando no se pasa `edgeBanding`, y esas piezas pasan `'none'` en el parámetro de veta | `closetEngine.js` (143–156, 786, 799) | [Seguro] código / [Probable] que sea un error de taller |
| 12 | El CSV de fábrica **no usa el despiece del motor**: re-deriva piezas aproximadas (`extractPieces`) y asigna cinta con reglas propias por tipo. Hoy solo hereda el espesor de cinta del módulo | `ExportPanel.jsx` (69+, 702+), `CutlistGenerator.js` | [Seguro] |
| 13 | El contrato del parser de lenguaje natural redondea a entero todo valor numérico de `RANGES`; un `edgeBandThickness` de 0,5 pasaría a 1 si se agrega ahí | `paramContract.js` (`toNumberMM`) | [Seguro] |
| 14 | El costo de cinta depende de `edgeBandingType` (thin/thick), no del espesor numérico | `client/src/data/materials.js` | [Seguro] |

**Consecuencia del 8 y 9:** el despiece actual puede salir 0,5 mm más chico por cada lado canteado y la separación de corte del plan de nesting difiere 0,2 mm por corte. Se corrige en la Fase 0, antes de las capas.

## 2. Modelo propuesto

### 2.1 Capas (agrupación lógica, derivada del tipo de pieza)

| Capa | Tipos del motor (mapeo a confirmar con test) |
|---|---|
| Carcasa | `lateral`, `piso`, `techo`, `tie_strip` |
| Divisiones | `divider`, estantes (`PRAT-*`, `DIV-*`) |
| Frentes | puertas (`standard_door`), `drawer_front` |
| Cajones | `drawer_box`, `drawer_bottom` |
| Fondo | `fondo` |
| Acabados | `tamponado`, `baseboard` |
| Encimera | `bancada` |

Regla de seguridad: un test falla si el motor emite un `type` sin capa asignada.

### 2.2 Overrides (lo que edita el usuario)

```js
module.pieceOverrides = {
  "<pieceKey>": {
    op: "patch",                  // o "remove"
    width, height, thickness, quantity,
    edgeBanding: { top, bottom, left, right },
    grainDirection, notes
  }
}
```

- `pieceKey` **estable**: el motor emite un campo aditivo `key` = `capa:tipo:ordinal[:drawerGroupId]`, no el contador.
- `piezas efectivas = applyOverrides(piezasDelMotor, overrides)`.
- El despiece, el nesting y la validación se recalculan sobre las piezas efectivas.
- Las ediciones son datos de intención; la geometría sigue naciendo en el servidor (se mantiene el principio de no confiar en geometría del cliente).

### 2.3 Libertad con honestidad

- Se permite editar casi todo. Solo se bloquea lo no fabricable: valores no numéricos o ≤ 0.
- Lo que rompe una regla del validador **no se bloquea: se marca**. Estados por pieza: `Paramétrica` · `Editada y válida` · `Editada con avisos`.
- El informe de validación deja de decir "VALIDADO" para una pieza editada que incumple una regla.
- Una pieza más grande que la chapa (2750×1840) ya genera `PIECE_EXCEEDS_PLATE` crítico: se reutiliza.

### 2.4 Cuando cambian las medidas del módulo

- v1: el override es **absoluto** (una puerta fijada a 400 sigue en 400).
- Si el cambio paramétrico afecta una pieza editada, el panel la marca "revisar" y ofrece **Mantener** o **Volver a paramétrica**.
- Si la pieza ya no existe (p. ej. se quitó un estante), el override queda **huérfano** y se muestra, nunca se descarta en silencio.

## 3. Fases

Cada fase se entrega sola y deja el producto en estado válido. Tamaño: S ≤ 1 día, M 2–3 días, L > 3 días.

### Fase 0 — Perfil de taller y línea base (S) — **parcial**
- [x] **Espesor de cinta paramétrico** (2026-10-17): `edgeBandThickness` (0,1–5 mm, default 0,5; acepta "0,5"). El despiece descuenta ese valor por cada lado canteado. Precedencia: numérico > `edgeBandingType:'thick'` (2,0) > 0,5. Inválido → cae al derivado y deja el aviso `EDGE_THICKNESS_INVALID` (ES/PT/EN). La cinta por pieza (`edgeBanding.thickness`) sigue mandando. Campo en el formulario ("Acabamiento y base"). 28 tests nuevos; suite del servidor 492/492; tests de cliente en verde.
- [ ] **Kerf de sierra**: pasar de 3,2 a 3 mm como valor de tu taller. Debe ser configurable (perfil de taller) y no un cambio global; `SAW_KERF` está "unificado con el motor de nesting", por lo que afecta el plan de corte de todos los diseños.
- [ ] Decidir el hallazgo 11 (cinta en fondo y zócalo trasero) con criterio de marcenero.
- [ ] Unificar el CSV de fábrica con el despiece del motor (hallazgo 12).
- [ ] Congelar 5–10 diseños reales como fixtures de referencia antes de tocar el motor de nuevo.
- **Salida:** despiece que coincide con lo que tu seccionadora y tu canteadora hacen de verdad.

### Fase 1 — Claves estables y capas, sin cambio de salida (S–M)
- Campo aditivo `key` y `layer` en cada pieza.
- Tests: mapeo total de tipos, claves únicas, claves estables al cambiar solo dimensiones.
- **Salida:** cero cambio visible; habilita todo lo demás.

### Fase 2 — Overrides y recálculo en servidor (M–L)
- `applyOverrides` como función pura con tests.
- Endpoint `POST /api/design/recompute` (params + overrides): regenera, aplica overrides saneados con esquema y límites, recalcula cutList/nesting/validación.
- Rutear `handleDeletePiece` por `op: "remove"` → **arregla el bug de resurrección**.
- Persistencia: los overrides viajan con el módulo (autosave, proyecto guardado, colaboración por `state-change`).
- La biblioteca certificada (`ENGINE_INPUT_KEYS`) **no** acepta overrides: lo editado a mano no entra como plantilla certificada sin revalidar.
- **Salida:** editar una pieza cambia el despiece y sobrevive a cambios de medidas.

### Fase 3 — Panel de capas (M)
- Componente `LayersPanel.jsx` cableado en `App.jsx` en la misma entrega (regla anti-huérfanos).
- Árbol Módulo → Capa → Pieza. Por capa: ojo (solo visor, no afecta al corte), candado, conteo. Por pieza: selección sincronizada, formulario de edición, "volver a paramétrica", eliminar con Ctrl+Z (`saveHistory`).
- Barra de calidad (Nielsen + WCAG 2.1 AA): árbol operable con teclado (`role="tree"`), etiquetas en inputs, estado nunca solo por color, objetivos táctiles de 44 px, `aria-live` para avisos.

### Fase 4 — Visor 3D y exportaciones (L, mayor riesgo)
- **Spike primero (S):** confirmar cómo `Viewer3D.jsx` (3087 líneas, bloques `PROTECTED`) mapea pieza → malla y si puede dibujar una pieza desde `x,y,z,width,height,thickness` sin tocar el resto.
- Estrategia: no reescribir; dibujar solo las piezas con override y ocultar su malla original. Visibilidad por capa en el visor.
- Exportaciones (DXF/OBJ/DAE/PDF) leen piezas efectivas; el nombre de capa se agrega de forma aditiva sin romper el contrato `M{n}-{TIPO}-{k}` de `exportLayers.test.mjs`.

### Fase 5 — Conflictos y validación con marceneros (M)
- UX de "revisar" y de overrides huérfanos.
- El PDF de plano y la lista de corte marcan las piezas editadas a mano.
- Probar con 3–5 marceneros reales.

## 4. Recorte de alcance recomendado para v1

**Disiento con tu enfoque** de ofrecer libertad total desde la primera versión **porque** mover piezas en el espacio (x,y,z) o crear piezas nuevas obliga a que el visor 3D, la colisión, el nesting y la validación entiendan geometría arbitraria, y el motor hoy no la modela.

**Alternativa recomendada:** v1 = editar dimensiones, espesor, cantidad, cantos, veta y notas de piezas existentes, más ocultar/eliminar. v1.1 = posición y piezas nuevas.

**Riesgo latente:** con v1 un usuario no puede "inventar" una pieza que el motor no genera; si ese es el dolor principal de los marceneros, la v1 no lo resuelve. Se valida con las entrevistas de la Fase 5 antes de invertir en v1.1.

## 5. Criterios de salida por fase

| Fase | Criterio |
|---|---|
| 0 | Tests en verde; 3 piezas reales medidas en tu taller coinciden con la lista de corte |
| 1 | 332/332 server tests + fixtures sin diferencias |
| 2 | Editar una puerta → cambia cutList; cambiar ancho del módulo → la edición persiste o queda marcada; payload con `pieces` forjadas se sigue descartando |
| 3 | Navegación completa por teclado; sin componentes huérfanos (grep de importación) |
| 4 | `exportLayers.test.mjs` sigue en verde; 3D coincide con la tabla en piezas editadas |
| 5 | Al menos 3 marceneros completan una edición real sin ayuda |

## 6. Pendientes de confirmación

- ~~¿El descuento de 0,5 mm es por lado canteado?~~ **Confirmado:** es por lado y equivale al espesor de la cinta; si cambia la cinta (1 o 3 mm) cambia el despiece.
- ¿Las piezas de **fondo** (HDF/MDF fino) y el **zócalo trasero** llevan cinta en tu taller? Hoy el motor les descuenta el espesor de cinta en un lado.
- ¿Frentes y estructura usan el **mismo** espesor de cinta, o los frentes llevan una más gruesa? Si difieren, se agrega un espesor por capa (encaja con el panel de capas).
- Un solo taller (el tuyo) calibra los valores por defecto: contrastar con otra seccionadora/central antes de presentarlos como estándar.
