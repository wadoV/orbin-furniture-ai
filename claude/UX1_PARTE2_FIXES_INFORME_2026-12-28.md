# UX-1 Parte 2 — Fixes de aceptación (2026-12-28)

Sin push. Commits chicos: `4889320` (Fix 1+3), `3627336` (Fix 4), `0817204` y `6177ab4` (Fix 2). Motor y precios intactos.

## Fix 1 — Nombres de la lista de corte
**Causa raíz:** había DOS listas. En Parte 2 localicé solo `CutListTable` (pestaña «lista de corte»); la tabla de piezas que ve Céu en `ResultPanel` imprimía `p.name` crudo (canónico del motor, mezcla ES/PT). Además `ES` del diccionario replicaba palabras portuguesas del canónico («Frente Gaveta», «Montante Gavetas»).
**Fuente elegida:** la misma del árbol de capas, `engine/pieceNames.js → localizePieceName(name, lang)`. Sin tabla paralela. Se resuelve al renderizar → cambiar idioma no regenera. ES ahora usa «Frente Cajón» / «Montante Cajones».
**Render (golden, mismo módulo sin regenerar):** PT «LATERAL ESQUERDA / FRENTE GAVETA 1», ES «LATERAL IZQUIERDO / FRENTE CAJÓN 1», EN «LEFT SIDE PANEL / DRAWER FRONT 1». CSV exportado en EN: 19 filas, 0 coincidencias con gaveta/cajón/«Lateral Izq» (`evidencia_fixes/cutlist_EN.csv`). Capturas `cutlist_{PT,ES,EN}_mm.png`.
**Test:** `lib/cutListNames.test.mjs` (listas de 15 nombres congeladas por idioma, sin mezcla, ambas tablas usan `localizePieceName`).

## Fix 2 — Segunda pasada
Encontrados y movidos al catálogo (PT/ES/EN):
- Resumen del validador «Diseño aprobado con N aviso(s)…» y los otros 3 resúmenes, + 25 avisos/errores frecuentes del validador (`engine/validationMessages.js`, reconoce la plantilla española y traduce; lo que no calza pasa en español).
- Categorías de galería (`cat_*`, «Cocina»→Cozinha/Kitchen), «Todos», «Sin clasificar».
- «Ocultar/Ver Listas» (App), «Sector», «Plano de Montaje» + descripción, «Vista de Conjunto», «Carátula», «1 hoja por módulo» (ternarios PT/ES de dos ramas que dejaban español en EN), «Cerrar», «Cancel», «current», «Tipo de puerta», «Activar modo presentación», UpgradePrompt (2 textos).
**Tests:** SWEPT ampliado de 12 a 22 archivos; nuevo test que prohíbe ternarios de dos idiomas; `lib/validationMessages.test.mjs`.
**Declarado, NO forzado:**
- Mensajes del validador sin plantilla (~40 errores/avisos raros, p. ej. «Base con regrueso: …», aéreo) siguen en español: la solución correcta es que el servidor emita `code`+`params` (cambio de motor, fuera de alcance).
- Texto generado por IA (propuestas/chat/Claude/Gemini) es contenido, no UI: no se traduce.
- El scan solo ve texto JSX; strings en props/objetos JS siguen por revisión.

## Fix 3 — Espesor con unidad IN
`formatThickness(mm, unit)`: IN → `0.71in` (18) / `0.24in` (6), igual formato decimal que L/A; MM/CM sin cambio («18mm»). Cabecera «Esp.(in)». Aplica a ResultPanel, CutListTable, CSV y PDF. Nombres comerciales «MDF 18mm» intactos. Render `cutlist_{PT,EN}_in.png`.

## Fix 4 — Candado de repisa
Con candado activo el campo ya no está deshabilitado: muestra 0, `max=0`, acepta 0 (quita la repisa → la clave del pre-chequeo se apaga → el aviso desaparece) e ignora ≥1 (`shelfLockedChange`). Textos, 350 ms y regla del motor intactos. Test de secuencia 1 bloqueada → 0 → aviso desaparece en `shelfLock.test.mjs`. Nota: llegar a 0 requiere enfocar/desenfocar o escribir 0 (el campo ya muestra 0).

## Cierre
- Golden: 25 piezas, mismo total en PT/ES/EN (pill $181 redondeado; $180,71 fijado por `i18nAcceptance.test.js`).
- Textos aprobados del aviso de repisa: verbatim, test verde.
- Fixture «QA CÉU UX1 verificada»: no está como archivo en el repo (es un proyecto guardado); a nivel código el golden se regenera idéntico (25 piezas, mismo total).
- Catálogo: 820 claves por idioma (764→820), paridad total.
- Cliente: 133/133. Servidor engine: 686 tests, 678 pass, 8 fallan (los 8 `base_regrueso` ya conocidos, idénticos en HEAD limpio).
