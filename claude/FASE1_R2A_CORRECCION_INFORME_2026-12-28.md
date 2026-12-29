# Ronda 2A — Corrección C1–C3 (informe)

**Rama:** `feat/fase1-ronda2a-motor` · **Push:** NO · Precios sin moverse: $ 191,43 / $ 227,42.

## Causa raíz de C1 (primero)

**El camino del formulario NO diverge del handler que medí.** Es el mismo código, verificado de punta a punta:

- Formulario: `InputPanel.handleSubmit` → `onGenerate({ params })` → `App.handleGenerate` → `api.generateDesign` (`client/src/api/client.js:87`) → `POST /api/design/generate` → `routes/design.js` → `generateProject(completeSpec(finalParams))`. Es el único camino; no hay copia del motor en el cliente que arme las piezas.
- Lo medí golpeando el **router real por HTTP** con el payload exacto del formulario (`DEFAULTS` de `formState.js` + lo tocado), y de nuevo levantando `src/index.js` y haciendo `POST`. Resultado idéntico al del motor: ver «Después».

**Lo que Céu midió coincide al milímetro con el motor PRE-D3** (árbol `d0f8250^`: T1–T7 sin el Ajuste D3), corrido por ese mismo camino:

| Caso | Céu observó | Motor pre-D3 por el camino del formulario | Rama corregida |
|---|---|---|---|
| Dorado sin bancada | laterales 702, frentes 188, fondo 764×584, «Tampo Superior» 800×580, sin travessa | **702 · 188 · 764×584 · Techo 800×580 · sin travessa** | 720 · 193 · 764×532 · sin techo · Travesaño Trasero 764×70 |
| Dorado con bancada | correcto (720, 193, 764×532, Trasera 764×70) | 720 · 193 · 764×532 · Trasera 764×70 | igual |
| Base 2 puertas sin bancada | sin travessas, tampo presente | sin travessas · Techo 800×562 | Travesaño Frontal + Trasero 764×70, sin techo |

El pre-D3 solo cierra con travessas cuando `hasCountertop` es verdadero: exactamente el patrón observado (con bancada bien, sin bancada mal). **Conclusión: la API que respondió en la app corría el motor anterior a D3 (proceso viejo: Node no recarga módulos; D3 se comiteó a las 19:41 y la API siguió con lo cargado antes).** Los precios, el preset de placa y el horno por NL salen bien con ese motor viejo, lo que cuadra con el resto del reporte. No hay código de formulario que corregir para esto: arreglar «el camino» habría sido tocar algo que no está roto.

**Cómo cerrarlo (pasos en §Re-correr §6):** reiniciar la API (`_arrancar_api_node.bat` libera el 3003 y relanza) y volver a medir.

### Lo que sí encontré y corregí en el cliente (copia de la topología vieja en el visor)

`Viewer3D.jsx` (líneas ~1611–1630) tenía su propio espejo de la topología con `hasCountertop` en la condición: una base sin bancada dibujaba en 3D un «Techo» y ninguna travessa, aunque el despiece ya no lo tenga. Ahora usa `lib/tieRailPlan.js`, espejo puro de `countertopTies`/`drawerTopFlush`/`tieH` del motor, probado contra el motor en 10 configuraciones (`lib/tieRailPlan.test.mjs`).

### Candado para que no vuelva a confundirse

`server/src/routes/formularioTopologia.test.js`: golpea el router real por HTTP con el payload del formulario y exige la topología D3 (dorado sin/con bancada y base con puertas). **Falla contra el árbol pre-D3** (2 de 3 en rojo) y pasa en la rama: si la app muestra otra cosa con el código al día, el proceso de la API está viejo.

## C1 · Antes/después desde el camino del formulario

Evidencia completa (listas de piezas): `claude/evidencia_ronda2a/c1_formulario.salida.txt`, generada por `claude/evidencia_ronda2a/c1_formulario.cjs <raíz>`.

- **Dorado sin bancada** — antes (pre-D3): 19 filas, «Techo» 800×580, laterales 702, frentes 188, fondo 764×584, sin travessa. Después: 19 filas / 25 piezas, sin techo, laterales 720, frentes 193, fondo 764×532, Travesaño Trasero 764×70.
- **Dorado con bancada** — igual antes y después (mismas piezas que sin bancada).
- **Base 2 puertas sin bancada** — antes: 10 filas, «Techo» 800×562, sin travessas. Después: 11 filas, Travesaño Frontal + Trasero 764×70, sin techo.

## C2 · Línea «Bancada (externa)» visible

Queda en la pestaña **CUSTOS** (panel de resultado, `ResultPanel.jsx`), justo debajo del «Total do design», con su m² y su importe, y solo cuando la bancada está activa. Lee `designTotals.quote.countertop` (el mismo objeto de presupuesto del encabezado: no hay segundo cálculo). El modelo propio del panel CUSTOS no se tocó (Fase 3). En el encabezado (`PricingDisplay`) la línea ya existía. Dorado con bancada: 0,46 m² · $ 20,88 (el total $ 227,42 ya la incluye).

## C3 · Aviso de travessas coherente

El aviso fijo «Serão adicionadas 2 travessas de 100mm» (`no_countertop_info`) desapareció. Ahora el texto sale de `tieRailPlan(params)` con la cantidad y el alto reales del motor: dorado → «1 travessa de 70mm (traseira)…» (con gavetas hasta la bancada solo hay trasera); base con puertas → «2 travessas de 70mm (frontal e traseira)…»; respeta el campo «Altura da travessa» (`tieRailHeight`). Claves nuevas `tie_info_1` / `tie_info_2` en ES/PT/EN. La medida real es 70 mm, no 100.

## Hallazgo aparte (NO tocado; decisión de producto)

`validator.js:411` (regla «DRAWER TOP COVERING») hace `cfg.topShelf = true` sobre la configuración **después** de generar. Si esa configuración se reenvía al motor (edición de medidas → regeneración `App.scheduleRegen`, o abrir un proyecto), el despiece cambia: el dorado pasa de 19 a 20 filas (aparece un Travesaño Frontal que `drawerTopFlush` evitaba) y los frentes pueden moverse. Es decir: «Generar» y «editar y regenerar» no dan la misma lista para el mismo diseño. Pre-existente, no es lo medido por Céu. Lo dejo asentado para que el dueño decida.

## Verificación

- Cliente 177/177 (166 + 11 nuevos). Servidor: ver informe de merge (2 fallos conocidos de `baseRegruesoPair`, ningún otro). `verify-integrity` y build: ver cierre.
- Precios: `bancadaLinea.test.mjs` / `herrajesDiseno.test.mjs` siguen verdes con $ 191,43 / $ 227,42.

## Re-correr la §6 en tu app (Eduardo)

1. **Reiniciar la API**: cerrá la ventana de la API vieja y ejecutá `_arrancar_api_node.bat` (o `start-orbin.bat`). Reiniciar también el cliente si corre con Vite.
2. Formulario → Balcão (Base) 800×720×580, MDF 18, 3 gavetas, sin puertas, bancada **apagada** → Generar. Esperado en la lista: laterales **720**, frentes **193**, fondo **764×532**, **Travessa Traseira 764×70**, **sin «Tampo Superior»**, 25 piezas. El aviso del formulario dice «1 travessa de 70mm (traseira)». En el 3D: una sola travessa trasera, sin techo.
3. Misma pieza con bancada **encendida** → mismo despiece. Precio: $ 191,43 sin / $ 227,42 con. Pestaña CUSTOS: aparece «Bancada (externa) · 0.46 m² · $ 20,88».
4. Base con 2 puertas (sin gavetas), bancada apagada → aparecen **Travessa Frontal y Traseira**, sin tampo; el aviso dice «2 travessas de 70mm».
5. Cambiá «Altura da travessa» a 50 con bancada activa → la lista y el 3D pasan a 50.
