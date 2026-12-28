---
tags: [orbin, ux-1, informe]
fecha: 2026-12-27
rama: ux/fundaciones-responsive-2026-12-27
base: d741b52
---
# UX-1 micro-fixes PARTE 1 — informe

**Commits (2, sin push):** `220c258` (Fix 2) · `bc50db5` (Fix 4). Fix 1 y Fix 3: sin cambios de código (ver abajo).
**Tests cliente:** 96/96 (86 previos + 10 nuevos). **Árbol:** limpio salvo los untracked conocidos (`_arrancar_*.bat`, `backup_pre_ai_fix.patch`, `claude/`, `orbin-tarea3.bundle`).

## Fix 1 — Projetos: resultados antes que guardados → YA ESTABA EN HEAD
- **Causa de lo que vio Jess:** su app se servía desde una copia vieja sin `d741b52`, donde aún no existía `order-last` en `#panel-projects`.
- **Evidencia (Chrome real, 1366×768, diseño cargado, pestaña Projetos):** Exportação y=334 → Árvore de camadas 1216 → Saúde 1927 → Memória 2041 → «Projetos Salvos» 2330.
- **Cambio:** ninguno. Se añadió candado estático (`viewerLayout.test.mjs`) para que no regrese.
- **Corrección a tu nota:** en la pestaña Parâmetros el formulario va PRIMERO (y=316) y los resultados después (≥2502). No es «resultados primero» ahí; no se tocó porque no estaba en el alcance.

## Fix 2 — Tarjeta de pieza entera
- **Causa:** a 573 px NO se reproduce (queda dentro con 16 px en desktop / 88 px en tablet). El corte aparece cuando la ventana es más baja que el `min-h-[360px]` del visor + su offset (≈ ≤430 px de alto): 1280×400 → fondo de tarjeta 420 > 400; 1280×360 → 420 > 360.
- **Cambio:** `lib/pieceCardPlacement.js` (`pieceCardLift`, puro) + efecto en `Viewer3D.jsx` que mide la tarjeta y la sube lo justo (`translateY`) para dejar 12 px bajo el borde de ventana, sin salirse nunca por arriba del visor. Contenido y hover intactos.
- **Después:** 1280×400 → bottom 387 (13 px de margen); 1280×360 → 347; 1366×573 sin cambio.
- **Verificar:** achicar la ventana a ~400 px de alto, pasar el mouse sobre una pieza: la ficha (nombre + W/H/D) queda completa.

## Fix 3 — Aviso de repisa 3→2 gavetas → NO es bug de cliente; es la respuesta correcta y asentada del motor
- Servidor real, Balcão Base 800×720×580, MDF 18, gaveta 180, 1 repisa:
  - 3 gavetas → `{requested:1, drawers:3}`, cajas [192,192,192], repisa descartada.
  - 2 gavetas → `{requested:1, drawers:2}`, cajas [293,293], 0 repisas.
  - 1 gaveta → cajas [594], 0 repisas. Igual con altura de módulo 900/1200 y con/sin `drawerHeight`.
- El auto-ajuste estira las gavetas al 100 % de la altura útil, así que en base sin puertas la repisa se descarta con cualquier nº de gavetas ≥1. El aviso no se limpia tras el debounce de 350 ms porque la respuesta no cambia.
- **Cambio:** ninguno (ni cliente, ni motor, ni regla de bloqueo). No se añadió test 3→2: no hay estado obsoleto que cubrir; el efecto ya tiene `cancelled` y debounce.
- **⚠ Decisión del dueño:** el texto del aviso sugiere «Reduza as gavetas ou a altura do módulo», pero en base sin puertas ninguna de las dos sirve por el auto-ajuste. Mensaje potencialmente engañoso; no se cambió.

## Fix 4 — Visor ajustado al espacio y contenido centrado en SU área
- **Causa:** por debajo de 1280 px CSS (p. ej. portátil 1366 a 125 % ≈ 1093 px) la app está en modo tablet: el `<aside>` es `fixed` de 380 px sobre el visor y el visor mantenía el ancho completo. Estado vacío y píldora se centraban contra la ventana (cx 546) y quedaban parcialmente bajo el cajón. En ≥1280 px el grid ya reservaba la columna (correcto).
- **Cambio (`App.jsx`, una clase):** la columna del visor lleva `tablet:ml-[380px] desktop:ml-0` mientras el panel está abierto; cerrado, ancho completo. El `ResizeObserver` de `Viewer3D` re-encuadra el canvas solo. Sin tocar cámaras, controles ni 3D.
- **Mediciones después (Δ centro vs visor = 0.0 px en todos):**

| Ventana | Panel | Visor x / ancho | Canvas · vacío · píldora |
|---|---|---|---|
| 1093×573 | abierto | 397 / 679 | cx 737 = 737 |
| 1093×573 | cerrado | 17 / 1059 | cx 547 = 547 |
| 900×600 | abierto | 397 / 486 | cx 640 |
| 768×600 | abierto | 397 / 354 | cx 574 |
| 1366×768 | abierto | 441 / 908 | cx 895 (sin cambios) |

- Captura con modelo cargado a 1093×573: el modelo, la píldora y la ficha quedan en el área del visor, sin solapar el cajón.
- **Verificar:** ventana ~1100 px de ancho; abrir/ocultar con «VER 3D»; el modelo y la píldora deben centrarse en el área oscura, no en la ventana.

## Candados al cierre
- Caso dorado: 25 piezas, $180,71 → intacto (UI: «1 MÓD · 25 PC $181» con la misma salida del motor; el motor no se tocó).
- Candado de repisa (`shelfLock.test.mjs`): verde, mismo aviso exacto.
- «QA CÉU UX1 verificada 27/12/2026»: los cambios son solo de presentación (clase de margen + transform de la ficha); sin tocar estado/lógica. Reapertura en vivo no es posible desde este entorno → verificación pendiente en pantalla (pasos arriba).
- Suite cliente: 96/96. Candado nuevo contrastado contra el código de `HEAD` anterior: falla en Fix 2 y Fix 4 (no es decorativo).
- Build: no ejecutado sobre el mount (EMFILE); `vite dev` compila y renderiza con los cambios.

## Pendientes ajenos
- Copia servida de Jess (`/home/cesar/apps/orbin-ui`) inalcanzable desde aquí.
- `Projects\Orbin.zip` (62 MB) sin inspeccionar. `PARA-BORRAR-*` (~426 MB) a la espera de borrado manual.
