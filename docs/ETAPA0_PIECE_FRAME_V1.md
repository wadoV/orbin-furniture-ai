---
title: Etapa 0 — Contrato geométrico de pieza (Piece Frame v1)
project: Orbin AI
area: motor paramétrico / interoperabilidad CAD
status: 0.A–0.D ejecutadas en working tree (sin commit) · 0.E/0.F pendientes · 32 violaciones en triage
created: 2026-12-06
tags: [orbin, motor, sketchup, cad, etapa0, spec]
depends_on: []
blocks: [Etapa 1 — Extractor SketchUp, Etapa 4 — Exportador SketchUp]
---

# Etapa 0 — Contrato geométrico de pieza (Piece Frame v1)

## 0. Por qué esta etapa existe (evidencia medida, no supuesta)

Medido ejecutando `generateProject` sobre el repo el 2026-12-06:

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| H1 | **El motor mezcla dos convenciones de Z.** Puertas, frentes de gaveta, zócalo frontal y tamponados usan *frente = +Z (z = D)*. El fondo y los travesaños usan *frente = 0*. | Base 800×720×580: `Fondo z=559`, `Puerta z=571`. Alto 900×2200×580: `Fondo z=577` (574–580) se solapa con `Frente Gaveta z=571` (562–580). `Travesaño Frontal z=29`, `Travesaño Trasero z=565`. | Cada export 3D (OBJ/GLTF/DAE/DXF/G-code por capas) sale con el **fondo del lado del frente**. Viewer3D y los planos no lo muestran porque arman su geometría desde `cfg` o por orden de tipo, no desde `z`. |
| H2 | **El canto de los laterales se descuenta del alto en vez de la profundidad.** | Lateral 562×720 con canto frontal: `cutWidth 562, cutHeight 719.5`. Debería ser `561.5 × 720`. `generateCutList` lo hace bien solo cuando `orientation === 'x'`, y `closetEngine` no lo declara en ninguna pieza. | Defecto de fabricación de 0,5 mm (canto fino) o 2 mm (ABS) en la medida equivocada de cada lateral, divisor, tamponado y lateral de cajón. `baseRegrueso.js` sí declara `orientation`, así que no tiene el problema. |
| H3 | **La orientación se adivina** por tipo y, en un caso, por nombre (`name.includes('lateral')`), en dos copias independientes: `exportAdapters.pieceToBox` y `elevationModel.pieceBox`. | 2 de 31 llamadas a `makePiece` declaran `orientation`. | Renombrar o traducir una pieza cambia la geometría exportada. Las dos copias pueden divergir. |
| H4 | **Dos valores distintos para la posición de la ranura del fondo.** | `constants.BACK_GROOVE_FROM_EDGE = 20` y `furnitureMathSpecs.backPanels.groovePosition(T) = T + 5` (23 mm con T = 18). | Sin una posición única no se puede ubicar el fondo ranurado en Z. |
| H5 | **Las uniones no llegan al despiece.** | `attachJoineryToDespiece` no se llama fuera de los tests. | El grafo de uniones del esquema canónico no tiene de dónde salir. |
| H6 | **Los mecanizados no tienen coordenadas.** | `{type:'ROUTER_POCKET_HANDLE', edge:'top_center', ...}` | No se pueden exportar a CNC ni a SketchUp de forma determinista. |
| H7 | **La versión del motor está escrita a mano** (`'4.5.0-LEGACY_RESTORATION'`) y la salida no dice qué convención de coordenadas usa. | `closetEngine.js:1846` | Los consumidores no pueden distinguir un proyecto viejo (sin `orientation`) de uno nuevo. |

> [!danger] Riesgo para los pilotos
> Si un taller piloto usó el export 3D, recibió un modelo con el fondo en el frente. Hay que preguntar antes de la próxima demo.

---

## 1. Contrato normativo — Piece Frame v1

### 1.1 Sistema de coordenadas del módulo (local)
- Unidades: **mm**. Eje vertical: **Y hacia arriba** (igual que Three.js y `elevationModel`).
- Origen: esquina **izquierda · inferior · trasera** de la envolvente del módulo.
- **+X hacia la derecha · +Y hacia arriba · +Z hacia el frente.** `z = D` es el plano de la cara exterior de puertas y frentes.
- La envolvente es `[−tampL, W + tampR] × [0, H] × [0, D]`. Excepciones declaradas: voladizo de la bancada y aéreo (la altura de instalación se aplica en el ensamble, no en la pieza).
- `x, y, z` de cada pieza = **centro** de su caja delimitadora en el marco del módulo.
- La rotación del módulo (`design.rotation`) **no** se aplica a las piezas: es una transformación del ensamble.

### 1.2 Campo `orientation` (obligatorio)
`orientation` es **el eje del mundo en que se mide el espesor** de la pieza (su normal). La relación con `width`/`height` es la que ya implementan `pieceToBox` y `generateCutList`. Se formaliza, no se cambia:

| `orientation` | eje X | eje Y | eje Z | Piezas típicas |
|---|---|---|---|---|
| `'x'` | thickness | height | width | lateral, divider, tamponado, lateral de cajón |
| `'y'` | width | thickness | height | piso, techo, repisa/shelf, bancada, fondo de cajón |
| `'z'` | width | height | thickness | fondo, puerta, frente de gaveta, zócalo, frente/trasera de cajón, tie_strip* |

\* `tie_strip` hoy se interpreta como pieza **parada** (`'z'`). Si físicamente va acostada (`'y'`), lo decide D2.

Rotar una pieza dentro de su propio plano no está en v1: hoy todos los muebles se arman alineados a los ejes. Si hace falta, se agrega `inPlaneRotation` en v2.

### 1.3 Marca de versión en la salida de `generateProject`
Campos aditivos:
```js
frame: 'piece-frame/1',        // contrato de coordenadas de esta etapa
engineVersion: ENGINE_VERSION, // constante única en constants.js; `version` se conserva como alias
```
Los consumidores eligen el camino así: `design.frame === 'piece-frame/1'` → usan `orientation`. Si no → heurística vieja (snapshots guardados en `viable_designs`, proyectos locales) y cuentan cuántas veces cayeron en ese camino.

### 1.4 Mecanizado v1 (`machiningOps[]`)
Coordenadas en el marco **local de la pieza**: `u` a lo largo de `width`, `v` a lo largo de `height`, origen en la esquina (u = 0, v = 0) de la cara `face`.
```js
{
  op: 'pocket' | 'groove' | 'drill' | 'chamfer45',
  face: 'A' | 'B' | 'edge:L1' | 'edge:L2' | 'edge:W1' | 'edge:W2',
  origin: [u, v],            // mm
  size: [du, dv],            // mm (pocket/groove)
  depth: 0,                  // mm
  radius: 0,                 // mm, opcional
  tool: 'router' | 'drill',  // opcional
  legacy: { ... }            // claves históricas sin tocar (ROUTER_POCKET_HANDLE, edge:'top_center')
}
```
La cara A es la que mira hacia +eje de `orientation`; para frentes y puertas, la exterior. Los bordes L1/L2 corren a lo largo de `width` (inferior/superior) y W1/W2 a lo largo de `height` (izquierdo/derecho).

---

## 2. Decisiones que tomás vos (bloquean tareas)

> [!question] D1 — Corregir el descuento de canto de los laterales (bloquea 0.B)
> Con `orientation:'x'` en los laterales, `generateCutList` pasa a descontar el canto de la **profundidad**. **Cambian las medidas de corte** de todos los laterales, divisores, tamponados y laterales de cajón.
> **Recomendación [Seguro]:** aprobar. El canto frontal de un lateral corre a lo largo del alto y consume profundidad. El comportamiento actual es el error.
> Efecto: los tests golden de despiece se actualizan **a propósito**, cada cambio queda listado en el commit y se avisa a los pilotos.

> [!question] D2 — Travesaños: cuál es el delantero y cómo van (bloquea 0.C)
> Evidencia contradictoria: `TRAV-B` resta `BT` (se pensó como trasero, pegado al fondo) pero recibe `cavaSlotSetback = 100` (retroceso que solo tiene sentido en el travesaño **delantero** del puxador cava). Hoy, por casualidad, el que físicamente queda adelante es `TRAV-B` a 115 mm del frente. Es lo que espera `cava45_puxador.test.js:46`.
> **Recomendación [Probable]:** definir por rol. Delantero: `z_max = CD − cavaSlotSetback`, y es el que se quita con `drawerTopFlush`. Trasero: `z_min = cara frontal del fondo`. Los nombres quedan como están y se corrigen las posiciones.
> Pregunta de taller: ¿los travesaños superiores de base van **acostados** (`'y'`, 70–100 mm de ancho) o **parados** (`'z'`)?

> [!question] D3 — Posición del fondo en Z (bloquea 0.C)
> - Ranurado: ¿la ranura va a `20` mm (`constants`) o a `T + 5` (`furnitureMathSpecs`)? Hay que elegir un valor; el otro se convierte en alias o se borra.
> - Clavado (`nailed`): hoy el lateral mide `CD` completo y el fondo es `W − 2` de ancho, así que va **sobre los cantos traseros**, en `z ∈ [−BT, 0]`, fuera de la envolvente. ¿Lo aceptamos así (la profundidad real del módulo pasa a ser `CD + BT`) o se acortan los laterales?
> **Recomendación:** ranura en **un único valor dentro de constants.js**; clavado en `z ∈ [−BT, 0]` como excepción declarada de la envolvente, sin tocar las medidas de corte.

---

## 3. Tareas (una por ejecución, en este orden)

| ID | Tarea | Bloqueada por | ¿Cambia la geometría o el corte? |
|---|---|---|---|
| 0.A | Test de invariantes geométricos con lista de violaciones que solo puede achicarse | — | No |
| 0.B | `orientation` explícita en todas las piezas + `frame` + `ENGINE_VERSION` | D1 | **Corte sí** (laterales) |
| 0.C | Corrección de Z: fondo y travesaños | D2, D3 | **Geometría 3D sí** |
| 0.D | Consumidores leen `orientation` (exportAdapters, elevationModel, Viewer3D:2249) | 0.B | No (con `frame` v1) |
| 0.E | Mecanizado v1 (esquema + migración de `ROUTER_POCKET_HANDLE`) | 0.B | No |
| 0.F | Uniones conectadas al despiece, opcionales (`cfg.joineryType`) | 0.B | Solo si se activa |

Rama: `feat/piece-frame-v1`. Controles de cada tarea, en este orden: `node scripts/verify-integrity.cjs` → `npm test --prefix server` → `npm run build` (solo si se tocó `client/`). Commit con rutas explícitas.

**Criterio global de cierre de la Etapa 0:** `KNOWN_VIOLATIONS` vacío, cero piezas en el camino viejo para `frame: 'piece-frame/1'`, los 77 archivos de test en verde y un export OBJ del mueble alto con el fondo en `z ≈ 0–6`.

---

## 4. Prompts para OpenCode (drop-in, uno por tarea)

> Usalos tal cual. Están escritos para un modelo chico: ruta exacta, alcance cerrado y aceptación por comando.

### 0.A — Test de invariantes (sin tocar el motor)
```markdown
# Role
Senior engineer, Orbin AI. Follow rules/execution_directives.md. ONE task. Do NOT modify any file outside the scope below.

# Task 0.A — Geometric invariant harness with ratchet
Create ONLY: server/src/engine/pieceFrame.invariants.test.js
Do NOT edit closetEngine.js, baseRegrueso.js, loosePanel.js or any client file.

## Config matrix (run generateProject on each; assert result.success === true)
1. {moduleType:'standard', width:900, height:2200, depth:580, numDrawers:2, hasDoors:true, numDoors:2}
2. {moduleType:'base', width:800, height:720, depth:580, hasDoors:true, numDoors:2, hasCountertop:true}
3. {moduleType:'base', width:800, height:720, depth:580, numDrawers:3, hasDoors:false, hasCountertop:true, drawerFrontStyle:'cava45'}
4. {moduleType:'base', width:800, height:720, depth:580, hasDoors:true, numDoors:2, puxadorCava45:true}
5. {moduleType:'aereo', width:800, height:700, depth:350, hasDoors:true, numDoors:2}
6. {moduleType:'standard', width:1800, height:2200, depth:600, hasDoors:true, doorType:'sliding', slidingDoorSheets:2}
7. {moduleType:'desk', width:1200, height:750, depth:600}
8. {moduleType:'standard', width:900, height:2200, depth:580, backStyle:'grooved'}
9. {moduleType:'standard', width:900, height:2200, depth:580, backStyle:'nailed'}
10. {moduleType:'panel', width:600, height:400, thickness:18}
11. {moduleType:'base_regrueso'}

## Helpers (in the test file)
- box(p): dims from p.orientation using this exact mapping:
  'x' → dx=thickness, dy=height, dz=width
  'y' → dx=width, dy=thickness, dz=height
  'z' → dx=width, dy=height, dz=thickness
  If p.orientation is missing, record violation 'I1' and skip geometric checks for that piece.
- AABB = center (p.x,p.y,p.z) ± d/2. Tolerance EPS = 0.5 mm.

## Invariants (each violation is a string: `${caseIdx}|${invariant}|${piece.id}[|${otherId}]`)
- I1: every piece has orientation in {'x','y','z'}.
- I2: every pair of pieces whose AABBs overlap > EPS on ALL three axes is a violation, EXCEPT pairs sharing the same drawerGroupId.
- I3: every piece of type 'standard_door' or 'drawer_front' (excluding doorType 'sliding') has zMax within EPS of configuration.depth.
- I4: every piece of type 'fondo' has center z < configuration.depth / 2.

## Ratchet
- Declare `const KNOWN_VIOLATIONS = new Set([...])` populated with EXACTLY the violations observed on first run (generate them, paste them sorted, one per line, each followed by a comment `// pending: Etapa 0.<B|C>`).
- Test 1: every observed violation must be in KNOWN_VIOLATIONS (new violation → fail, print it).
- Test 2: every entry of KNOWN_VIOLATIONS must still be observed (stale entry → fail with message "remove fixed violation: <v>"). This forces the list to shrink as fixes land.
- Never use try/catch+return to skip; a case that throws must FAIL.

## Gates
node scripts/verify-integrity.cjs && npm test --prefix server
## Commit
git add server/src/engine/pieceFrame.invariants.test.js && git commit -m "test(engine): piece-frame v1 invariant harness with ratchet (Etapa 0.A)"
## Report
Print counts of KNOWN_VIOLATIONS per invariant (I1..I4) and per case. Do not fix anything.
```

### 0.B — `orientation` explícita (después de aprobar D1)
```markdown
# Role
Senior engineer, Orbin AI. Follow rules/execution_directives.md. ONE task.

# Task 0.B — Explicit orientation on every engine piece + frame tag
Scope (edit ONLY these): server/src/engine/constants.js, server/src/engine/closetEngine.js,
server/src/engine/loosePanel.js, server/src/engine/pieceFrame.invariants.test.js, and the golden
tests that the cut-list change breaks (list each in the report).

## Steps
1. constants.js: add
   const ENGINE_VERSION = '4.6.0'
   const PIECE_FRAME_VERSION = 'piece-frame/1'
   const ORIENTATION_BY_TYPE = { lateral:'x', divider:'x', divisor:'x', tamponado:'x',
     piso:'y', base:'y', techo:'y', shelf:'y', repisa:'y', estante:'y', bancada:'y', tampo:'y',
     countertop:'y', cubierta:'y', drawer_bottom:'y',
     fondo:'z', standard_door:'z', door:'z', drawer_front:'z', baseboard:'z', tie_strip:'z' }
   Export them. Do NOT change any existing constant.
2. closetEngine.js makePiece: add optional 15th param `orientation = null`. Resolve as
   orientation || ORIENTATION_BY_TYPE[type] || null and include it in the returned object.
3. drawer_box is ambiguous: at every makePiece call creating 'GAV-LAT' pass 'x'; at every
   'GAV-EST' pass 'z'. Find them with: grep -n "'GAV-LAT'\|'GAV-EST'" server/src/engine/closetEngine.js
4. Any other type not in ORIENTATION_BY_TYPE: grep the result of generateProject over the
   0.A matrix for pieces with orientation null; for each, pass the value that
   client/src/engine/exportAdapters.js pieceToBox infers TODAY (do not invent). List them in the report.
5. loosePanel.js: set orientation 'z' for the single panel unless it already sets one.
6. generateProject return object: add `frame: PIECE_FRAME_VERSION, engineVersion: ENGINE_VERSION`;
   set `version: ENGINE_VERSION` (keep key name).
7. Do NOT change any x/y/z value. Do NOT change generateCutList.
8. Run tests. Expected breakages: cut-list golden values for laterals/dividers/tamponados/drawer
   sides (edge deducted from width instead of height). Update ONLY those numbers; for each
   updated assertion add comment `// Etapa 0.B (D1): edge on depth`.
9. pieceFrame.invariants.test.js: remove all I1 entries from KNOWN_VIOLATIONS (they must be gone).

## Gates
node scripts/verify-integrity.cjs && npm test --prefix server
## Commit (explicit paths only)
## Report
Table: test file | assertion | old value | new value. Count of remaining KNOWN_VIOLATIONS by invariant.
```

### 0.C — Corrección de Z (después de D2 y D3)
> Se redacta con los valores que elijas en D2/D3. Plantilla: mover `FUNDO`, `TRAV-F`, `TRAV-B` según la regla elegida, sin cambiar ninguna medida de corte; quitar las violaciones I2/I4 correspondientes de `KNOWN_VIOLATIONS`; actualizar `cava45_puxador.test.js:46` solo si D2 cambia qué travesaño se retrocede; verificar con un export OBJ del caso 1 de la matriz.

### 0.D — Consumidores
```markdown
# Task 0.D — Consumers read orientation when frame is piece-frame/1
Scope: client/src/engine/exportAdapters.js (pieceToBox), client/src/engine/elevationModel.js
(pieceBox), client/src/components/Viewer3D.jsx (only the block around the line matching
`mesh.position.set((p.x || 0) * SCALE`), plus their existing tests.
Rule: if p.orientation in {'x','y','z'} use the mapping from Etapa 0.A; else fall back to the
CURRENT heuristic unchanged and increment a module-level counter `legacyOrientationFallbacks`
(exported for tests). Add a test: piece-frame/1 payload from the 0.A matrix → counter stays 0.
Gates: integrity + server tests + `npm run build`. No visual changes expected for frame v1 payloads.
```

### 0.E — Mecanizado v1
```markdown
# Task 0.E — machiningOps v1 schema (additive)
Scope: server/src/engine/constants.js (MACHINING_OPS enum), server/src/engine/closetEngine.js
(the cava_cnc block that sets frontPiece.machiningOps), new server/src/engine/machining.test.js.
Keep every legacy key under `legacy`. Add op:'pocket', face:'A', origin:[u,v], size:[du,dv],
depth, radius computed from piece width/height and cfg.cavaCncWidth/cavaCncDepth for
edge 'top_center' (u = (width - cavaCncWidth)/2, v = height - <pocket height>). If the pocket
height along v is not derivable from existing cfg/constants, STOP and answer NO IMPLEMENTADO
with what is missing. Test: origin+size inside [0,width]×[0,height].
```

### 0.F — Uniones (opcional, puede pasar a la Etapa 1)
```markdown
# Task 0.F — Wire attachJoineryToDespiece behind opt-in
Scope: server/src/engine/closetEngine.js (generateProject only), joineryAdapter tests.
If cfg.joineryType is present and resolveJoineryMode(cfg.joineryType) is truthy, call
attachJoineryToDespiece(pieces, cfg) after generation and before generateCutList, and add its
`specs` to the result as `joinery`. Default (no joineryType): byte-identical output — assert with
a test comparing JSON of the 0.A matrix with and without the change.
```

---

## 5. Fuera de alcance (explícito)
- Migrar Viewer3D a `pieces[]` como única fuente (D2 del informe de auditoría): es la Etapa 1 y lo habilita 0.D.
- Cualquier código de SketchUp (Ruby): Etapas 1 y 4.
- Cambiar constantes de holguras, espesores o la chapa.
- Códigos ENC-/OP-/ACB- dentro del motor (`execution_directives.md` §1).
- Textos nuevos para el usuario: esta etapa no agrega `code:` de i18n. Si alguna tarea lo necesita, se frena y se reporta.

## 6. Registro
- 2026-12-06 — Especificación inicial. H1 y H2 medidos sobre el motor en vivo (casos base 800 y alto 900).
- 2026-12-06 — Ejecución 0.A → 0.D (ver §7).

## 7. Estado de ejecución — 2026-12-06

### Decisiones aplicadas (defaults recomendados; reversibles con el parche)
| Decisión | Aplicado | Evidencia que la respalda |
|---|---|---|
| D1 canto de laterales | **Aprobado.** El canto frontal descuenta de la profundidad. Lateral base 562×720 → corte `561.5 × 720` (antes `562 × 719.5`). | `baseRegrueso.js` ya lo hacía así; el CSV del cliente usa la misma regla (`orientation === 'x'`). |
| D2 travesaños | **Por rol.** Frontal `z = D − T/2 − 20 − cavaSlotSetback`; trasero `z = BT + T/2`. El retroceso del cava pasa al frontal. | Coincide con Viewer3D (`D − T/2 − 20` / `BT + T/2`) y con `cava45_puxador.test.js` (franja delantera de 100 mm libre). |
| D3 fondo | `grooved` → `z = grooveDepth + BT/2`; `nailed` → `z = −BT/2` (sobre los cantos traseros); resto → `z = BT/2`. | Respeta la reserva trasera de `drawerDepthClearance` (Tb + grooveDepth). **H4:** ni `BACK_GROOVE_FROM_EDGE` ni `groovePosition` se usan en producción; quedan sin tocar. |
| base_regrueso | Espejo completo en Z (`z' = D − z`). `frontFacesMinZ` del visor aplica solo a diseños guardados antes de v1 (sin `frame`). | Corrige escenas que mezclan base_regrueso con otros módulos (antes uno de los dos se veía desde atrás). |

### Cambios (parche: `_plan_review/etapa0_piece_frame_v1.patch` · respaldos: `_plan_review/etapa0_backup/`)
- `constants.js`: `ENGINE_VERSION = '4.6.0'`, `PIECE_FRAME_VERSION`, `ORIENTATION_BY_TYPE`.
- `closetEngine.js`: `makePiece` declara `orientation` (tabla + override; drawer_box lateral `'x'` / frente-trasera `'z'`); `generateProject` emite `frame` + `engineVersion`; Z de fondo, fondo de pedestal, faldón y travesaños.
- `loosePanel.js`: `orientation: 'z'`. `baseRegrueso.js`: espejo Z.
- `elevationModel.js`: `orientation` manda; heurística solo para diseños anteriores a v1 (corrige el dibujo de la L superior y los regruesos de base_regrueso en los planos).
- `Viewer3D.jsx`: `frontFacesMinZ` limitado a diseños guardados antes de v1 (se conservó CRLF).
- Tests: nuevo `pieceFrame.invariants.test.js`; `edgeBandThickness.test.js` (D1), `exportAdapters.test.js` (el fallback legacy se prueba quitando `orientation`), `baseRegruesoPair.test.js` (un solo helper que mide profundidad desde el frente).
- `exportAdapters.js`: **sin cambios** (ya daba prioridad a `orientation`).

### Verificación
- `verify-integrity.cjs` ✅ · servidor: 32 suites del motor + 15 de ai/routes ✅ · `vite build` ✅ (build en /tmp por EMFILE en la carpeta montada).
- Export 3D real (`moduleBoxes`): fondo `z 0..6` en standard, base y base_regrueso; puertas y frentes contra `z = D`; travesaño frontal de base_regrueso a 20 mm del frente.
- Trinquete de violaciones: 130 (0.A) → 64 (0.B, aparecen las ocultas) → **32** (0.C). Las 32 son `triage:` (geometría real, no errores de coordenadas):
  - **I3** puertas sobrepuestas en standard/aéreo salen T por delante de D: hay que definir si D incluye la puerta.
  - Gavetas cava45: frentes/cajas vs. travesaños entre gavetas y repisa de privacidad; la caja superior invade la franja del travesaño frontal.
  - Puertas de correr: las dos hojas en el mismo plano Z (falta offset de riel).
  - base_regrueso: 14 solapamientos internos de la plantilla (regrueso de base vs zócalo/piso/puertas).

### Pendiente
- **Commit:** el árbol tenía 45 archivos sin commitear de antes (rama `demo/piloto-taller-martes`) en los mismos archivos. Un commit por ruta los mezclaría. Opciones: commitear primero ese WIP y luego aplicar el parche, o aplicarlo en una rama limpia.
- 0.E mecanizado v1 · 0.F uniones opcionales · triage de las 32 · contador de fallback legacy en exportAdapters.
- Avisar a los pilotos: cambian las medidas de corte de los laterales (D1) y los exports 3D (fondo).
