# Parámetros de taller — Informe (revisión de Galería de Eduardo, 2026-12-30/31)

Rama `parametros-taller` (desde `main`) · **Push: NO** (lo hace Eduardo) · un commit por tarea · los sueltos de siempre (`door798.response.json`, «Captura de pantalla 2026-12-30 203807.png») quedaron fuera de todo commit.
**Nada de la Galería está aprobado hasta que Eduardo lo diga modelo por modelo.** No se escribió nada en la base (Supabase: sólo `SELECT`).

## Resumen por hallazgo

| T | Hallazgo | Causa | Regla aplicada | Commit |
|---|---|---|---|---|
| T1 | «la caja de la 2ª gaveta es mayor» (Balcão 1200) / cajas del Pia 1200 Pro al alto del frente | caja = paso − 5 (casi el alto del frente); el clamp de travesaño recortaba sólo una caja | caja = **frente − 40 mm** (mín. 40) y **cajas parejas por módulo** (misma altura de frente → mínimo que cabe en todas; aviso `DRAWER_BOX_EQUALIZED`) | 43c7cfe |
| T2 | prateleiras 2 cm menos profundas | la medida ya era vano − 20; el defecto era el **asiento en Z** (centrada: 10 mm de luz con la puerta, no 20) | `STRUCTURAL_LIMITS.SHELF_DOOR_CLEARANCE = 20`; la repisa se asienta contra el fondo y deja 20 mm libres delante (repisas de nicho/horno quedan fuera, a propósito) | 7af8629 |
| T3 | mueble de gavetas sin repisas en el medio; travessas de 5 cm | repisas pedidas en módulo con gavetas se descartaban (`SHELF_DROPPED_DRAWERS_FULL`) o, en cava45, la travessa iba a ras del frente | repisa pedida **explícitamente** en módulo de gavetas → travessa frontal de 50 mm entre frentes, **retrasada 20 mm** del frente (nunca dentro de la caja: en cava45 queda a 19 mm por el 1 mm que separa el frente de la caja); aviso `SHELF_REPLACED_BY_DRAWER_RAIL` (ES/PT/EN) | 2009968 (+ ajuste de test) |
| T4 | profundidad real = laterales + fondo; alto de puerta | `standard` y `aereo` con puerta eran `legacy`: D = carcasa y la puerta sumaba +T → **declarado 320, real 338** (Dúo) | puerta **overlay por defecto en todo tipo**: lateral = D − T de puerta, cara frontal = D. `legacy` sigue disponible si se declara | 4c70273 |
| T5 | anchos 1164/1170 | **no hay defecto en el motor**: tampo/base/travessas/zócalos = W − 2T con el espesor real (T18→1164, T15→1170) en base, standard, aéreo y base_regrueso | sólo candado: test 15/18 × W600/800/1200 × tipos | faaff76 |
| T6 | puertas externas «grandes, llegan a los laterales» | el **visor** dibujaba laterales/base/techo a D completo; la puerta overlay (que cubre el canto) quedaba incrustada en el lateral | el visor toma la profundidad de carcasa de la pieza lateral del motor (SSOT); el motor ya entregaba puerta a ras de la cara exterior con B5 (1,5 mm exterior / 3 mm entre hojas) | bbdfa57 |
| T7 | modelos de Galería | ver abajo | fixtures «QA CÉU … 31/12/2026» | 0714c3a |

### Medidas antes → después

- **T1** (golden 800×720×580, 3 gavetas): cajas 192 → **153**. Balcão 1200 (2 gavetas + 2 puertas): cajas 172/106 → **106/106** (parejas; la 1ª baja a 106 porque la 2ª topa con el travesaño: **decisión abierta**, ver abajo).
- **T2** Dúo: repisa 285 × (fondo asentado contra el fondo, 20 mm libres delante). Con T4 pasa a 267 (carcasa 302).
- **T3** base 3 gavetas + 2 repisas pedidas: 0 repisas, 2 travessas 560×50 en y=319/519 entre frentes, z=552 (cara a 19 mm del frente). cava45: sus 2 travessas pasan de a ras del frente a 19 mm.
- **T4** profundidad real (Z de piezas estructurales) vs declarada, barrido base/standard/aéreo × puertas × T15/18: todo dentro de ±0,5 mm (redondeo entero de `makePiece`). Antes: standard/aéreo con puertas = D + T (338 en el Dúo; 598 en standard 580). Puertas Balcão 1200: ancho 597 (=(1200−2·3)/2), alto 728 (sin gavetas) / 383 (con gavetas); holgura vertical `DOOR_GAP_H` = 4.
- **T5** Dúo/Balcão: 1164 (T18). Repisa separadora = W − 2T − 2 (molde de 1 mm por lado) y travessas entre frentes = W − 2T − 4: son holguras declaradas, no piezas de cierre.
- **T6** evidencia: `claude/evidencia_parametros_taller/T6_planta_puerta_lateral.svg` (planta antes/después). **No hay captura del 3D en vivo**: la VM no tiene navegador ni WebGL ni acceso al dev server de tu máquina; queda para tu revisión en pantalla. El test del visor es de código fuente (`viewerCarcasaOverlay.test.mjs`).

### T7 — Modelos de Galería (propuestas, sin tocar la base)

- **(a) Cozinha Nordica Escandinava** — decisión: **regenerar** (no retirar). El modelo guardado tiene `numDrawers: 0` + 2 repisas (de ahí «no tiene gavetas»). Propuesta: base 600×720×580, **3 gavetas cava45**, sin repisas, 2 travessas de 50 mm entre frentes (22 piezas, caja 118 = frente 158 − 40). El motor **no puede** convertir el guardado solo: el input dice 0 gavetas, hay que re-guardarlo con el JSON propuesto (`claude/evidencia_parametros_taller/galeria_propuesta/nord.json`).
- **(b) Cozinha Modular Dúo 1200** — `numShelves` 2 → 3 (prateleira del medio), repisas 1162×267 (T2 + T4). Lectura elegida: *una tercera repisa*; la alternativa (divisor vertical) queda abierta.
- **(c) Modelos nuevos con puerta externa** (fixtures `QA CÉU … 31/12/2026`, estado VALIDADO, 0 avisos): **Balcão 1200** (2 puertas overlay, 11 piezas) y **Aéreo 800** (2 puertas, fondo 15 mm, 8 piezas). Listas de corte completas en `cutlists_t7_2026-12-31.txt`.

## Golden completo para re-ratificación (caso 800×720×580, 3 gavetas, con T1–T4)

25 piezas (19 líneas): Lateral Izq/Der 580×720 · Travesaño Trasero 764×70 · Base Inferior 764×580 · Fondo 764×532 · Zócalo Frontal/Trasero 764×100 · 3× Frente Gaveta 760×193 · 6× Lateral Cajón 500×**153** · 6× Frente/Trasera Cajón 702×**153** · 3× Fondo Cajón 738×500.
Materiales **54,50** (antes 58,72) · canto 13,94 · herrajes 33,90 · mano de obra **39,65** (antes 42,10).
**Precio sin bancada 244,66** (antes 256,15) · **con bancada 280,63** (antes 292,14) · total servidor $233,94 (antes $245,43).
Otros números que cambian y esperan tu visto bueno: fixtures `qa-ceu-2-cajones-2-puertas-travessa` (cajas 106/106 + aviso EQUALIZED) y `qa-ceu-prueba-b-3-cajones` (153×3); candado 5-A (módulo `standard` 800×720×580 con puertas) **209 → 206** (T18) y **198 → 196** (T15) por T4. `GOLDEN_CASE.md` tiene la sección «Revisión T1».

## Gates (corridos, no asumidos)

- Servidor: engine **953/953**, ai+health **67/67**, routes **153/153** → **1173 tests, 0 fallos, 0 conocidos** (base inicial 968).
- Cliente: **314/314** (base 310).
- `verify-integrity`: OK. Build cliente: **OK** (45 s, desde copia en `/tmp`; dentro del montaje falla por `EMFILE` del sandbox, conocido).
- Tests nuevos que **fallan contra el código anterior** (verificado con `git archive` previo): T1 (10/12), T2 (15/20), T3 (5/8), T4 (10/28), T6 (24/90). **T5 no puede fallar contra el código anterior: el motor ya cumplía** (es candado, no corrección).
- i18n: `SHELF_REPLACED_BY_DRAWER_RAIL` y `DRAWER_BOX_EQUALIZED` con ES/PT/EN; `message` conservado.

## Decisiones abiertas para Eduardo

1. **Fondo embutido vs clavado**: el motor lo trata como embutido en el lateral (lateral 532 + puerta 18 = 550). «Laterales + fondo = profundidad real» sólo difiere si tu taller clava el fondo por fuera del lateral. ¿Cuál es?
2. **Cajas parejas**: en el Balcão 1200 la 1ª caja baja de 172 a 106 para igualar a la 2ª (que topa con el travesaño). Alternativa: subir el travesaño o reducir el frente. ¿Preferís parejas o la mayor posible?
3. **Dúo**: ¿tercera repisa (lo hecho) o divisor vertical? Además las repisas de 1162 mm superan `MAX_SHELF_SPAN` 900 (regla dura de CLAUDE.md): pide un divisor o repisa de 15+refuerzo; hoy el validador no lo marca.
4. **Travessa cava45 a 19 mm, no 20**: el frente de la caja queda 1 mm delante de lo que cabría; ¿aceptás 19 o preferís acortar la caja 1 mm?
5. **T4 cambia modelos guardados** de tipo `standard`/`aéreo` con puertas (más livianos; Dúo 338 → 320 reales). Los guardados con `doorStyle` explícito no cambian. Revisar la Galería uno por uno.
6. **Re-ratificar el golden** (arriba) y los candados de precio.
7. «Parámetros en la base para que la IA se autorregule» (nota del docx): **NO IMPLEMENTADO**; hoy las reglas viven en `constants.js` (SSOT) y en el motor.
