---
tags: [orbin, fase3, ronda3a, merge]
fecha: 2026-12-29
---

# Fase 3 · Ronda 3A — informe de merge a main

**Push: NO** (lo hace Eduardo).

| Dato | Valor |
|---|---|
| Merge (`--no-ff`) | `1fd853e1a73430ef20444c7a3f99249b94e12fea` |
| Padre 1 (main antes) | `8ccbe6b` |
| Padre 2 (rama) | `7e84514` (`fase3-ronda3a-precios`) |
| Respaldo | `backup/main-pre-merge-ronda3a-2026-12-29` → `8ccbe6b` |
| Conflictos | ninguno |
| Mensaje | merge: Fase 3 Ronda 3A (precio desde el despiece, dorado ratificado 256,15 / 292,14) |
| Diff 8ccbe6b → merge | 25 archivos, +3350 / −207; no incluye `door798.response.json` |

## Gates sobre el árbol mergeado

| Gate | Resultado |
|---|---|
| Cliente | 213/213 |
| Servidor | 920 tests (engine 729 + ai/routes/health 191); fallan exactamente los 2 conocidos: `baseRegruesoPair` «rodapié visible 65 ≠ 35» (DERECHO e IZQUIERDO) |
| Candados | `formularioTopologia` + `determinismoEdicion` 13/13 |
| verify-integrity | OK (BLINDAJE OK, SSOT servidor=cliente) |
| Build | OK (2073 módulos; en copia temporal por EMFILE del entorno) |

## Dorado vigente en main

$ 256,15 sin bancada · $ 292,14 con bancada (antes $ 191,43 / $ 227,42).

## Notas de ejecución

- El primer `git checkout main` falló a medias (el entorno no permitía borrar/reemplazar archivos tracked y dejó un `index.lock`). Con tu pedido de merge pedí el permiso de borrado de la carpeta (concedido) y rehice el checkout limpio: restauré **solo** los 9 archivos de código que habían quedado con el contenido de la rama (todos commiteados en la rama, sin pérdida) y borré 16 archivos sin seguimiento que verifiqué **idénticos por hash** a los de la rama, para que el merge pudiera crearlos. Nada ajeno a la ronda se tocó.
- Fuera de todo commit (siguen igual): `door798.response.json` modificado, `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.
- Quedan archivos `.git/stale-*` (locks renombrados antes de tener permiso de borrado); inofensivos.
