---
name: FASE3_R3B_INFORME_2026-12-29
description: Fase 3 Ronda 3B — deuda restante (T1 falso regrueso 65→35, T2 repisa silenciosa standard 500, T3 placa del taller en plantillas, T4 CI Blindaje, T5 residuos UX). Rama fase3-ronda3b-deuda, sin push.
---

# Fase 3 · Ronda 3B — la deuda restante

Rama `fase3-ronda3b-deuda` (desde `main` = `efb138b`). **Sin push.** 7 commits, uno o más por tarea, con rutas explícitas. Informe sin commitear.

## Resultado

| Gate | Resultado |
|---|---|
| Servidor (`npm run test:ci`) | **938 tests · 0 fallan · 0 conocidos** (`known-failures.json` vacío) |
| Cliente | **240/240** |
| Candados `formularioTopologia` + `determinismoEdicion` | **13/13** |
| `verify-integrity` | OK |
| Build cliente | OK |
| Dorado ($ 256,15 / $ 292,14) | **no se movió**: `labelsBom.test.mjs` y `precioDesdeDespiece.test.mjs` pasan sin tocar sus valores |
| Réplica de CI completa | clon limpio, **Node 20.20.2**, instalación desde lockfiles, pasos en el orden del YAML: **exit 0** |

**Lo que NO está confirmado:** la ejecución verde en GitHub Actions. Solo se confirma cuando hagas el push y corra el workflow. Lo que tengo es la réplica local limpia.

Conteo de tests: 848 (`minTests`) → real 938. 920 antes de la ronda + 18 de T2. **No toqué `minTests`** (no lo bajé); conviene subirlo a 938 en otra ronda para que el piso refleje la realidad.

## T1 · Falso regrueso: 65 → 35 mm  (`c930b96`)

- **Causa raíz:** un «FIX R3/R4/R5» antiguo subió la tira «Regrueso Base 1/2» a y=65 (`BH+T`) para silenciar solapes del ratchet. Eso movió el rodapié visible de 35 (pedido de taller) a 65 (= 35 + 30).
- **El test lee bien el marco** (Piece Frame v1, +Z = frente). El propio comentario del motor, la constante `BASE_REGRUESO_PLINTH_REVEAL = 35` (sin usar) y el comentario de `KNOWN_VIOLATIONS` describen la tira en y 35→75. No toqué el test.
- **Fix:** centro y = `35 + alto/2` = 55 (rango 35..75) en `baseRegrueso.js`. Dimensiones de corte intactas → precio intacto.
- **Costo declarado (decisión de taller abierta):** reaparecen 3 solapes de 15×15 mm en la esquina (Base Inferior × Regrueso Base 1 y 2; Zócalo Frontal × Regrueso Base 1). Los agregué a `KNOWN_VIOLATIONS` como «DECISIÓN taller R3/R4 (reabierta en R3B·T1)», **no** como juntas reales, porque no lo son: el despiece del taller es físicamente inconsistente (base 524 + tiras 30 = 554 > 530). Esto agrega entradas a un ratchet cuya convención es «solo borrar»; por eso lo marco. Salidas posibles: rebaje en la base o base de 494 mm. Decide el taller.

## T2 · Repisa perdida en `standard` 500 con 3 cajones  (`ab9f400`)

- El motor descartaba la repisa y solo avisaba «separador omitido». Ahora emite el mismo `SHELF_DROPPED_DRAWERS_FULL` (warning, mismos textos PT/ES/EN ya existentes) en esa ruta y deja `configuration.numShelves` en lo realmente construido. `SEPARATOR_OMITTED` se mantiene. Geometría sin cambios.
- **Hallazgo sobre el enunciado:** «500×720×580» **no** reproduce como ancho 500 / alto 720 (la repisa sobrevive). Reproduce con **alto 500** (720×500×580 y 500×500×580). Los tests usan ambos.
- Tests nuevos `shelfDroppedStandard500.test.js` (18). Control negativo: con el motor viejo fallan 14 de 18.
- **Revisión de otros tipos** (barrido de ~1296 combinaciones silenciosas): el descarte es todo-o-nada, siempre con cajones, siempre junto a `SEPARATOR_OMITTED`, en `standard`, `aereo`, `nicho` y genéricos (`closet`). `base` ya avisaba. Todos entran por este fix y quedan cubiertos por el barrido.
- **No se agregó aviso en `desk`, `panel`, `base_regrueso`:** ignoran `numShelves`, el formulario oculta el campo y el valor 1 es ambiental. Un aviso ahí sería ruido en cada pedido. Decisión declarada. Nota: `desk` devuelve `configuration.numShelves: 1` sin construir repisas (el precio sale del despiece).

## T3 · `workshopTemplates` lee la placa del taller  (`ffe20ba`)

- Usa `shopPlateOf(cfg)` (la misma fuente que los demás consumidores). `workshopTemplateRules`, `minSegmentsForLength` y `auditWorkshopTemplate` reciben `cfg`; sin `cfg` se comportan como antes (2750×1840).
- Las notas que citaban 2750 (empalme escalonado, tapa continua) usan `{plateLong}` y se resuelven con la placa configurada. Geometría de las plantillas **sin cambios** (huella: 25 entradas, 47 piezas, área 14 279 956 mm²).
- Con placa US (2440×1220) el ZOC-FR de 2700 de Gosa 02 pasa a exceder la placa y se audita.
- El kerf no se usa en este archivo, así que solo se migró la placa. La descripción literal «Tampo · tramo (2 por límite de placa)» es texto del propio despiece del taller; se dejó.
- 6 tests nuevos. `GalleryCatalog` recibe `shopCfg` desde `App`.

## T4 · CI «Blindaje» en rojo  (`a8c4a53`)

- **Causa:** los tests del cliente cargan el motor del servidor (`closetEngine.js` hace `require('uuid')`, que vive en `server/node_modules`), pero el workflow ejecutaba `cd server && npm ci` **después** de los tests del cliente. Local pasaba solo porque `server/node_modules` ya existía.
- Reproducción limpia (clon fresco, Node 20, sin deps del servidor): 158 tests / 10 suites fallan con `Cannot find module 'uuid'`, el mismo síntoma de ~18 s.
- **Fix:** orden nuevo en `integrity.yml`: deps cliente → deps servidor → tests cliente → build → `test:ci` servidor. Con comentario en el YAML.
- Réplica completa tras el fix: verde. **Verde en Actions: pendiente de tu push.**

## T5 · Residuos UX

### (d) Plurales  (`7dbd28a`)
- No existía mecanismo formal. Nuevo `lib/plural.js` + `tn(key, n, vars)` en `usePreferences`: n === 1 → `<key>_one`, cualquier otro (0, 2…) → forma general. No uso `Intl.PluralRules` porque en pt-BR da «one» para 0 («0 porta»).
- Migradas: `gal_card_modules/pieces/notes/drawers/doors`, `project_label_modules`, `snap_meta_modules` (se fue el «(s)») y `app_workshop_template_loaded` (ahora `{modules}`/`{pieces}` compuestos con `tn`). PT/ES/EN simétricos.
- Fuera de alcance, sin cambios: `modules_label` / `bom_modules` («módulo(s)») son sustantivos sueltos junto a un número que se pinta aparte (MemoryPanel, BOM PDF); y los `(s)`/`(es)` de `adjustmentMessages` (avisos del motor).
- Tests: `plural.test.mjs` (regla, 5 claves × 3 idiomas × 0/1/n, paridad de placeholders, y que el código no vuelva a interpolar a mano).

### (b)+(c) Galería  (`74b6237`)
- El buscador ahora filtra **también** las plantillas del taller, por nombre, sin distinguir mayúsculas **ni acentos** («portico» encuentra «Pórtico Router»; decisión mía, declarada, el taller escribe sin tildes). Misma función para ambas listas (`lib/gallerySearch.js`).
- Las plantillas no tienen categoría: los chips de categoría **no** las afectan (igual que antes). El estado vacío es coherente: si hay búsqueda y alguna plantilla coincide, no aparece «sin resultados»; si no hay nada, aparece el mensaje de filtro (no «aún no tenés diseños»).
- Buscador y chips: `min-h-[44px]`. Los chips siguen con texto de 9 px (el informe UX1·Parte3 ya lo marcaba); no lo toqué.

### (a) «Novo Projeto» sin `confirm()`  (`a19c20a`)
- `window.confirm` eliminado. Con módulos en el lienzo se abre `UnsavedDesignModal`; lienzo vacío reinicia directo. Lógica pura en `lib/newProjectFlow.js`:
  - **Guardar:** reinicia solo si el guardado fue bien; si falla, el modal sigue abierto mostrando el error y el diseño sigue en pantalla.
  - **Descartar:** reinicia. **Cancelar:** cierra y no toca nada.
- `handleSaveProject` ahora devuelve `{ok, error}`.
- Criterio de apertura: `modules.length > 0` (igual que el `confirm` anterior), no `hasUnsavedChanges`, para no depender de una bandera que no verifiqué. Consecuencia: pregunta aunque ya hayas guardado.

## Pruebas en vivo con la sesión real

Corrí motor y archivos reales para T1, T2 y T3 (tests sobre el motor real, incluido el barrido de T2 y la huella de T3). **No pude abrir la app en un navegador:** el `localhost` de la VM no es alcanzable desde las herramientas de navegador. Los puntos de UI (a, b, c, d) están cubiertos por tests de lógica y de cableado de código, no por una sesión visual. Verifícalos a mano:

1. **Repisa standard 500:** módulo `standard`, alto 500, ancho 720 (o 500), prof. 580, 3 cajones, 1 repisa → aparece el aviso «Sin repisa: los 3 cajones ocupan toda la altura…» y el campo de repisas queda en 0. Cambia el idioma (PT/ES/EN) y el texto cambia. Control: el mismo módulo con alto 720 conserva la repisa y no avisa.
2. **Novo Projeto:** con módulos en pantalla, pulsa «Novo Projeto» en el visor → debe salir el modal (no el diálogo del navegador). *Cancelar*: todo igual. *Descartar*: lienzo en blanco y mensaje de nuevo proyecto. *Guardar*: guarda y luego queda en blanco. Para el error: con el servidor apagado, *Guardar* → el modal sigue abierto con el error y los módulos siguen ahí.
3. **Buscador filtrando plantillas:** Galería → escribe `portico` → queda solo «Pórtico Router»; `balcao` → solo el Frigobar; `zzz` → mensaje de filtro sin resultados; borra el texto → vuelven todas.
4. **Plural en pantalla:** Galería → una tarjeta con 1 puerta / 1 gaveta muestra «1 porta», «1 gaveta» (no «1 portas»); con 0 o 2, plural. Cambia de idioma. También: cargar una plantilla de taller → mensaje «… · 1 módulo …» si es una sola.
5. **44 px:** en móvil/táctil, inspecciona el buscador y los chips: alto ≥ 44 px.

## Pendiente / decisiones tuyas

- Push de la rama y revisar que Actions quede verde.
- Taller: decidir los 3 solapes de 15 mm del regrueso de base (rebaje en la base o base de 494).
- Subir `minTests` a 938.
- El archivo `claude/evidencia_fase1/_harness/door798.response.json` aparece modificado en el working tree y **no es nuestro**; no se commiteó.
