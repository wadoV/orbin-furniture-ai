# MERGE UX → MAIN — Informe (cierre de la Fase 0)

Fecha: 2026-12-28 · Rama origen: `ux/fundaciones-responsive-2026-12-27` · Destino: `main` (local, sin push)

## Resultado
| Ítem | Valor |
|---|---|
| Hash del merge (`main`) | `5af8489` (merge commit `--no-ff`) |
| `main` antes del merge | `90e1a6b` (no avanzó desde el fork) |
| HEAD de la rama UX mergeada | `ee0e841` (= `854b848` + commit de documentación) |
| Respaldo | `backup/main-pre-merge-2026-12-28` → `90e1a6b` |
| Rama UX | conservada, no borrada |
| Push | NO (lo hace Jess) |

## Paso 1 — Informes pendientes
Todo `claude/` estaba sin trackear en la rama UX (9 `.md`, 43 `.png`, 1 `.csv`, ~7,5 MB; sin secretos). Commit de documentación `ee0e841` en la rama UX antes del merge. No se tocaron los untracked ajenos (`_arrancar_*.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`).

## Paso 3 — Conflictos
**Ninguno.** Merge limpio (`main` era ancestro directo de la rama UX). Sin decisiones de producto.

## Paso 4 — Gates sobre el resultado del merge (`5af8489`)
| Gate | Resultado |
|---|---|
| Cliente (`npm test`) | **141/141** pass, 0 fail |
| Servidor (`node scripts/test-gate.cjs`, = `test:ci`) | **864 tests · 856 pass · 8 fallan = exactamente los 8 de `known-failures.json`** · "sin regresiones nuevas" |
| Blindaje (`scripts/verify-integrity.cjs`) | OK — sin nulls, sintaxis válida, routers exportan, SSOT servidor=cliente |

Los 8 conocidos: 3 en `baseRegrueso.test.js`, 4 en `baseRegruesoPair.test.js`, 1 en `exportAdapters.test.js` (CSV). Ninguno nuevo.

## Paso 5 — Candado
- Caso dorado (Balcão Base 800×720×580, MDF 18, 3 gavetas, sin puertas): **25 piezas y $180,71** — `i18nAcceptance.test.js` 12/12 verde (mm idéntico en PT/ES/EN; total en pulgadas sin cambio).
- Paridad del catálogo: **PT=838 · ES=838 · EN=838**; `i18nParity.test.mjs` 5/5 verde.

## Notas de ejecución
- La suite del servidor se corrió sobre una copia local exacta de `main` (`git archive` + `node_modules` enlazados) porque sobre el mount de Windows excedía el timeout; mismo código, mismo gate.
- NO ejecutado: `npm run build` del cliente (paso del CI `integrity.yml`); queda para el CI/Jess al pushear.
- `.git/objects/maintenance.lock` (13:14) preexistente, ajeno a esta operación; no se tocó.

## Estado final
`main` = `5af8489` + este informe, lista para que Jess la pushee.
