---
name: FASE4_R4A_MERGE_INFORME_2026-12-29
description: Merge de la Fase 4 Ronda 4A (fase4-ronda4a-saneamiento @ 544575d) a main — hash, padres y resultado de cada gate. Sin push.
---

# Merge Fase 4 · Ronda 4A → main

| | |
|---|---|
| Merge (`--no-ff`) | **`594f510`** «merge: Fase 4 Ronda 4A (saneamiento de la Galería: respaldo, chequeo de salud, 6 eliminados, Gosa 02 oculta)» |
| Padre 1 (main previo) | `0eec9a1` |
| Padre 2 (rama) | `544575d` |
| Respaldo | `backup/main-pre-merge-ronda4a-2026-12-29` → `0eec9a1` |
| Conflictos | ninguno |
| Alcance | 8 archivos, +1566 / −32 respecto de `0eec9a1` |
| Push | **NO** (lo hace Eduardo) |

## Gates sobre el árbol mergeado (`594f510`)

| Gate | Resultado |
|---|---|
| `verify-integrity` | OK («BLINDAJE OK») |
| Cliente | **244/244** (240 + 4 del candado `galleryHidden`) |
| Servidor | **938 tests · 0 fallan · 0 conocidos** (`known-failures.json` vacío) — ver nota |
| Candados `formularioTopologia` + `determinismoEdicion` | **13/13** |
| Build cliente | OK (`vite build`, 51 s) — ver nota |
| Dorado ($ 256,15 / $ 292,14) | intacto: el diff no toca motor ni servidor; `labelsBom` y `precioDesdeDespiece` pasan dentro del 244/244 |

**Notas de método (el entorno de esta sesión, no el código):**
- **Servidor:** `npm run test:ci` (un solo proceso) no cabe en el límite de 3 min del shell. Corrí **los mismos archivos que el gate** (`src/engine`, `src/ai`, `src/routes`, `src/health`) con `node --test`, en tres tramos: 191 (ai+routes+health) + 439 + 308 (engine, 52 archivos en dos mitades) = **938, 0 fallos, 0 cancelados**. No pasó por `scripts/test-gate.cjs` en esta sesión; el gate completo sobre la rama lo confirmó Céu.
- **Build:** `vite build` estándar falló con `EMFILE` (demasiados archivos abiertos sobre la carpeta montada, incluso con `ulimit -n 65536`). Se resolvió con una config temporal fuera del repo que importa la config real y fija `maxParallelFileOps: 8` y `outDir` fuera del repo; compiló bien. No se tocó `vite.config.js` ni quedó nada en el repo. No es un problema del código (en la PC de Eduardo el build corre normal).

## Incidente durante el merge

El primer `git checkout main` quedó a medias: git no pudo reemplazar archivos (borrado no permitido en la carpeta) y el merge abortó por un `index.lock` que dejó el propio intento. Antes de limpiar verifiqué que los 3 archivos modificados y los 5 sin seguimiento del árbol eran **idénticos byte a byte** a los de la rama; pedí permiso de borrado en la carpeta (aprobado), quité el lock propio, restauré esos 3 con `git checkout --` y borré los 5 duplicados para que el merge los trajera. Ningún dato nuevo se perdió. El merge se rehízo desde `0eec9a1` limpio.

## Fuera de todo commit (sueltos de siempre)

`claude/evidencia_fase1/_harness/door798.response.json` (modificado), `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.

## Nota

El saneamiento de datos ya ocurrió en la ronda (respaldo previo verificado; 5 filas de legado sin dueño y la semilla `seed-001`); este merge es solo código e informes. Siguen pendientes de la ronda: evaluar los 18 modelos de la cuenta real y el `localStorage` del perfil demo (necesitan export de las sesiones respectivas), y copiar `server/data/approved_projects/_r4a_backups_2026-12-29/` fuera de la carpeta del proyecto.
