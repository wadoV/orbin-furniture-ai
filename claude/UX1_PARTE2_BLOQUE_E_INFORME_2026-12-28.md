# UX-1 Parte 2 — Bloque E: panel de posición vs riel de zoom (visor 3D)

## Causa
`TransformPanel` (`absolute bottom-24 right-4`) y el riel de zoom (`absolute top-1/2 right-4`, ~54 px de ancho) compartían el borde derecho. Al bajar el alto del visor, el riel (centrado) caía sobre la esquina superior derecha del panel (tapaba «GIRO 0°» y parte de los inputs).

## Cambio (solo presentación, `client/src/components/Viewer3D.jsx`)
- Visor ancho (≥ 440 px): el panel pasa a `right-[5.25rem]` (a la izquierda del riel, 14 px de aire). El riel no se mueve.
- Visor estrecho (< 440 px, p. ej. cajón de tablet abierto a 768 px → visor ≈ 354 px): el panel ya no cabe junto a la tarjeta de pieza, así que se queda en `right-4` y el riel pasa a horizontal apilado encima (`bottom-[15.25rem]`), misma columna derecha. Sin panel visible el riel conserva su posición original.
- El ancho se mide sobre el propio visor (ResizeObserver + resize), no sobre la ventana.
- Contenido y edición del panel intactos (títulos PT/ES/EN, X/Y/Z, blur/Enter). Agregado `data-testid="transform-panel"`.

## Verificación (Chromium headless, build demo, API simulada, módulo cargado + pieza seleccionada)
Medición de rectángulos (panel dentro del visor; sin intersección con riel de zoom, riel izquierdo, tarjeta de pieza):

| Ventana | Cajón | ANTES (solape panel/riel) | DESPUÉS |
|---|---|---|---|
| 585×800 | — | no | OK |
| 585×600 | — | **sí** | OK |
| 768×800 | cerrado | **sí** | OK |
| 768×800 | abierto | **sí** | OK |
| 768×1024 | cerrado / abierto | no | OK |
| 1280×800 / 1280×640 | — | no / **sí** | OK |
| 1920×1080 | — | no | OK |

Operabilidad: en 585×600, 768×800 (cajón abierto) y 1280×640 se escribió 120 en X + Enter → el valor se aplica; la esquina superior derecha del panel recibe el puntero (no hay nada encima).
Capturas antes/después en `claude/evidencia_bloque_E/`.

## Candado
`viewerLayout.test.mjs`: nuevo test estático (margen del panel respecto del riel en ambos regímenes, riel apilado en visor estrecho, umbral medido sobre el visor, títulos y edición sin cambios).
Cliente: 107/107 en verde. Servidor: no tocado (no se corrió en esta vuelta).

## Límite conocido (preexistente, fuera de alcance)
Con cajón abierto y ventana ≤ ~600 px de alto el visor toca su alto mínimo (≈ 359 px) y el riel izquierdo se despliega como franja horizontal arriba; el panel/riel de la derecha rozan esa franja unos 7 px. Ya ocurría antes del cambio.
