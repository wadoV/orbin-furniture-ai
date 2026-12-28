# Fase 1 · Ronda 2A — motor y precios · Informe (2026-12-28)

Rama `feat/fase1-ronda2a-motor` (desde `main` `edc2959`). **Sin push.** Un commit por tarea:
T1 `4dfe24f` · T2 `d11ea95` · T3 `387de14` · T4 `22fd26a` · T5 `cc73761` · T6 `849ada4` · T7 `346d9cc` · T8 sin commit de código (evidencia en este informe).

## 0. Límites de este informe (leer primero)
- **Los tests "en vivo con la sesión real de Eduardo" NO se hicieron.** No puedo iniciar sesión como Eduardo (no escribo contraseñas). Todo número de abajo está medido con el **motor real** (`generateProject`, mismo handler de `/api/design/generate` sin auth/plan-limit) + el `calculateQuote` real del cliente (`claude/evidencia_ronda2a/medir.cjs`, `t3_puertas.cjs`, `t7_taller.cjs`). Pasos para que Eduardo lo verifique en la app: §10.
- **Candado roto por T6:** el dorado pedía **$180,71 (con bancada) / $144,74 (sin)**. Esas cifras se cumplen hasta T5; **T6 las cambia por diseño** (ahora cobra correderas y manijas reales). Real tras T6: **$227,42 / $191,43**. No se ajustó el caso: ver §6.
- Piezas del dorado: 25 en la lista de corte (19 piezas de despiece) en todos los casos, sin cambios.
- `npm run build` falla *dentro de la carpeta montada* por `EMFILE` del sandbox (no por el código). Compilado desde una copia en `/tmp`: **OK (36 s)**.

## 1. Suites
| Punto | Server | Client |
|---|---|---|
| Línea base | 864 tests · 856 ok · 8 fallos conocidos | 152/152 |
| Final (tras T7) | 897 tests · 889 ok · **8 fallos = los mismos 8 del ratchet** (`base_regrueso`/`exportAdapters`) | 166/166 |
`verify-integrity`: OK. No hay fallo nuevo ni oculto. No se tocó `known-failures.json` (ningún conocido se apagó; ver T8 para el efecto de 510). `npm run test:ci` no se corrió.

## 2. T1 (A3) — bancada apagada por defecto, línea propia
- Antes: `hasCountertop` nacía `true` en base; el costo de bancada iba mezclado en herrajes (herrajes $27,68).
- Ahora: default `false` en motor, formulario y NL; interruptor visible en todos los tipos salvo `panel` y `base_regrueso` (el contrato los fuerza a false). Costo en línea propia **«Bancada (externa)»** (`quote.countertop`), fuera de material y herrajes. Dorado con bancada: 0,46 m², **$20,88** de línea; herrajes 6,80 (antes 27,68).
- Dorado sin clave → $144,74 · con bancada $180,71 · sin bancada $144,74 (medido antes de T6). 25 piezas en ambos.
- **Desviaciones a mirar:** (a) NL «pia/fregadero/horno/forno» sigue `true` a propósito: el módulo horno necesita TRAV-F (`ovenModule.test.js`). (b) Con bancada apagada cambia la topología de base: techo MDF, lateral 702, fondo 584, frente 188 (en vez de 720/532/193). (c) Se reescribieron las fixtures de `specCompletion.test.js` por el nuevo default.

## 3. T2 (A4) — canto del fondo de 6 mm
Regla en el motor (`backPanelEdgeBanding`): canto en los 4 lados **solo** si el fondo va **sobrepuesto** (`backStyle` 'nailed') **y** no hay tamponado; embutido/ranurado nunca. CSV, etiquetas y folha leen `piece.edgeBanding`.
| Caso | Montaje | Canto | Fondo |
|---|---|---|---|
| Dorado (nuevo, **cae en: embutido**) | entre laterales | no | 764×532; antes `{front:true}` y 764×531,5 |
| A. grooved | ranurado | no | 776×544 |
| B. sobrepuesto sin tamponado | nailed | sí, 4 lados | 798×532 (corte 797×531); folha «con canto · 4 lados» |
| C. sobrepuesto + tamponado | nailed | no | 26 piezas |
Documentos del dorado coinciden: CSV «—», etiqueta «sin canto», folha «sem borda». **Supuesto a confirmar:** «con canto» = los 4 lados del perímetro. **Límite:** el formulario no tiene control de `backStyle`; el caso sobrepuesto solo se alcanza por API/NL. Los documentos exportados (CSV/etiquetas/folha) del dorado **no se generaron** en `evidencia_ronda2a/` (requieren la UI); la coherencia está cubierta por `fondoCanto.test.mjs`.

## 4. T3 (B5) — holgura de puerta configurable
Default 3 mm (antes 2,5 fijo), campo «Folga da porta» 0–10, contrato `doorGap`. Módulo base 800×720×580, 2 puertas abatibles, sin bancada: **antes** hoja 397,5 (mostrada 398, corte 397×597) → **ahora** 397 (corte 396×597). doorGap 5 → 395; 0 → 400. Puertas elevables también la siguen. Dorado: sin puertas, sin cambio. Fixture Céu (`golden_cases/qa-ceu-…json`): puertas 398→397, regenerado por decisión B5 (el propio archivo permite regenerar «justificado por escrito»).

## 5. T4 (B6) y T5 (B7)
**T4 — Travessa.** [Seguro] Antes: el campo «Altura da travessa» (`drawerRailHeight`) + `drawerPrivacyPanel` se mostraban en cualquier módulo con gavetas pero **solo** actuaban en el escritorio; en base, 50 vs 120 daba despiece idéntico. La travesa real de base es `tieRailHeight` (70 con bancada), sin campo. Ahora: campo `tieRailHeight` visible en base con bancada, y los controles inertes solo en escritorio. Caso vivo: 70→100 mueve «Travesaño Trasero» 764×70 → 764×100 y el Fondo 532→502; con puertas frontal+trasero 70→90.
**T5 — último cajón, sin cambio de código** (test `ultimoCajonTravesa.test.js`, choques verificados por solape en Y/Z): dorado 3 gav a ras + travesa trasera → cajas 192/192/192, sin recorte; Céu 2 gav + 2 puertas con travesa → 172/**106** con aviso `DRAWER_BOX_CLAMPED_TIE_RAIL`; sin travesa (techo MDF) 172/172; `tieRailHeight` 100 → 172/76; dorado + `topTieRails` → 187/187/136 con aviso.

## 6. T6 (B8) — herrajes desde el diseño real
`calculateQuote` toma del BOM del motor: correderas = pares por frente real; bisagras = por hoja abatible real (2/3/4 según alto); pinos = por repisa real; manijas = 1 por frente real (gaveta + hoja) con tirador externo (no con cava 45°). Módulos viejos sin BOM siguen con el perfil estimado y se marcan `source:'estimate'`. Precios: catálogo vigente (bisagra 3,50 · corredera 8,50/par · manija 2,80 · pino 0,30).
**Dorado (3 gavetas, sin puertas, sin repisas):**
| Ítem | ANTES (perfil fijo «base+puerta») | AHORA (diseño real) |
|---|---|---|
| Bisagras | 0 · $0,00 | 0 · $0,00 |
| Correderas | **0** · $0,00 | **3 pares** · $25,50 |
| Manijas | 2 · $5,60 | **3** · $8,40 |
| Pinos | 4 · $1,20 (0 repisas) | 0 · $0,00 |
| **Herrajes** | **$6,80** | **$33,90** |
| Precio final sin bancada | $144,74 | **$191,43** |
| Precio final con bancada | $180,71 | **$227,42** |
**Caso con puertas** (2 puertas abatibles ≤900 mm + 1 repisa, sin gavetas): 4 bisagras (2/hoja), 2 manijas, 4 pinos, 0 correderas. Con 3 hojas → 6 bisagras; 2 hojas >1600 mm → 8. No se midió el «antes» de este segundo caso. Tests: `herrajesDiseno.test.mjs` (6).
**Decisión que necesita Eduardo:** el dorado ya no vale $144,74/$180,71; el número anterior subestimaba (cobraba 0 correderas a un mueble de 3 cajones).

## 7. T7 (B1+B2+B3) — configurables de taller (defaults intactos)
Parámetros nuevos (contrato + ruta + formulario PT/ES/EN): `platePreset` (`material`|br|us|ve|cl|custom), `plateWidth/plateHeight`, `sawKerf` (0–10), `baseboardInset` (0–300). Sin declarar: placa del material/2750×1840, kerf 4, recuo 100. `configuration.plate` y `configuration.sawKerf` publican lo aplicado.
Presets **[Suponiendo, medidas nominales de mercado — a confirmar con taller]**: BR 2750×1840 · US 2440×1220 · VE 2440×1830 · CL 2440×1520.
Casos medidos (`t7_taller.salida.txt`):
- **Placa** (mueble 1200×2100×580, 3 repisas): default 2750×1840 → 3 placas · US → 4 · VE → 3 · CL → 4 · custom 3000×1600 → 4.
- **Kerf** (1800×2100×600, 6 repisas): 0 → 5 placas · 4 → 5 · **10 → 6**.
- **Recuo zócalo** (dorado): 100 → z frontal 471 / trasero 109 · 60 → 511 / 69 · 150 → 421 / 159. Valores fuera de 0–300 caen al default 100 (400 → 100). Se reduce solo si el fondo no da (guard existente).
Tests: `tallerConfig.test.js` (5). **Pendiente 2B:** el cliente (`exportAdapters`, `designAnalyzer`, `plateFit`) sigue leyendo la placa/kerf global; no se tocó (documentos/CAD = 2B).

## 8. T8 (A9) — evidencia BR-013 (sin cambio de código)
**Qué es BR-013:** el ID de pieza (13.ª generada) del **Fondo** de `base_regrueso`, 1535×750×6 mm, ocupa Z∈[0, 6] (marco +Z = frente), es decir pegado atrás.
**De dónde sale 509:** `baseRegrueso.js:241`, `shortSideDepth = D − BT − T` = 530 − 6 − 15 = **509**, que además fija la posición del lateral corto y de su capa (`BASE_REGRUESO_FRONT_SETBACK(20) + shortSideDepth/2`, líneas 284/290).
**Qué colisiona** (medido con z en el sistema del generador: lateral corto ocupa [20, 20+L]; el fondo ocupa [524, 530]):
| Profundidad L | Lateral corto llega a | Solape con Fondo BR-013 |
|---|---|---|
| 504 (la del lateral central, D−26) | 524 | **0 mm** |
| 509 (actual) | 529 | **5 mm** |
| 510 (manual de taller) | 530 | **6 mm** (todo el espesor del fondo) |
Piezas implicadas: BR-002 Lateral Izquierdo y BR-003 Regrueso Lateral Derecho × BR-013. **Hallazgo:** el «FIX R1» no elimina la colisión (solo pasa de 6 a 5 mm); por eso las dos parejas siguen en `KNOWN_VIOLATIONS` de `pieceFrame.invariants.test.js` (líneas 149 y 151). Las otras violaciones BR (BR-003×006, 005×014-017, 006×009) son independientes.
**Efecto de 510 (probado en caliente y revertido; árbol limpio):** con `shortSideDepth = 510` pasan los 3 tests de `baseRegrueso.test.js`, los 2 de «19 piezas con las medidas de taller» del par y el de CSV de `exportAdapters` → **se apagan 6 de los 8 conocidos**; quedan 2 («falso regrueso … 35 mm de rodapié», no relacionados). `pieceFrame.invariants` sigue verde con 510 (la colisión persiste, ahora de 6 mm). Habría que actualizar `known-failures.json` (6 menos) con nota explícita.
**Opciones (decide el taller; la medida NO se cambió):**
1. **510 + fondo embutido declarado** (junta ranurada en el invariante `isGrooveJoint`): respeta el manual, la colisión pasa a junta declarada. Riesgo: hay que confirmar con el taller que ese lateral realmente se ranura.
2. **510 + retiro frontal 14 mm** (530−510−6): desaparece la colisión sin ranura; pero cambia el retiro de 20 mm que hace «la ilusión de tampo continuo» y la posición de la puerta.
3. **Quedarse en 504/509:** sin cambio de geometría; el taller sigue cortando 510 a mano y el CSV difiere en 1 mm.
Recomendación [Probable]: 1 si el lateral lleva ranura; si no, 2. [Suponiendo] hasta ver el despiece manual.

## 9. Otras notas
- T4: controles `drawerPrivacyPanel`/`drawerRailHeight` quedan solo en escritorio.
- `rules/execution_directives.md`: fila «Holgura 3mm» y checklist actualizados; `DOOR_GAP_W=2.5` queda como referencia histórica.
- No se commitearon archivos ajenos: `door798.response.json` (modificado antes), `_arrancar_*.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.

## 10. Verificación en la app (para Eduardo, con su sesión)
1. Módulo base 800×720×580, 3 gavetas, sin puertas: el interruptor de bancada aparece **apagado**; el precio debe dar **$191,43**; al encenderlo suma la línea «Bancada (externa)» y da **$227,42**.
2. Con puertas: cambiar «Folga da porta» 3→5 y ver la hoja pasar de 397 a 395; «Altura da travessa superior» 70→100 (con bancada) mueve el travesaño trasero.
3. «Chapa da oficina»: elegir EE.UU. y ver cambiar el número de placas; «kerf» 4→10; «recuo do rodapé» 100→60.
