# Merge Ronda 2B a main — informe (2026-12-29)

**Push: NO.** Rama `main` local adelantada; nada enviado a origin.

## Hashes
- Merge (--no-ff) en main: `d77b431`
- Respaldo `backup/main-pre-merge-ronda2b-2026-12-29`: `dad4960` (= main previo dad4960)
- fase1-r2b: `5be6d01`
- `git pull origin main` previo: Already up to date.

## Árbol idéntico a la rama
- `git rev-parse HEAD^{tree}` = `a33d26962e37784d6aa98a2f903f6e1a9b2895b0`
- `git rev-parse fase1-r2b^{tree}` = `a33d26962e37784d6aa98a2f903f6e1a9b2895b0`
- `git diff HEAD fase1-r2b`: 0 archivos. **IDÉNTICO.** Sin conflictos.

## Gates sobre el main mergeado
| Gate | Resultado |
|---|---|
| Cliente `npm test` | **201/201**, 0 fallos |
| Servidor test:ci | **920 tests, exactamente los 2 conocidos** (baseRegruesoPair DERECHO/IZQUIERDO, 35 mm rodapié); 0 nuevos, 0 arreglados; 920 ≥ minTests 848 |
| verify-integrity | OK (BLINDAJE OK, SSOT servidor=cliente) |
| Build cliente (vite) | OK (built in 52.8s) |

### Declaraciones (limitaciones de este montaje)
1. **test:ci no completó en una sola corrida**: el shell limita cada llamada a 180 s y mata procesos en segundo plano. Se corrieron los 73 archivos `*.test.js` en tandas con el mismo `gate-reporter.cjs` y se aplicó la misma lógica del gate (nuevos / arreglados / minTests) al conjunto agregado. No es el `node scripts/test-gate.cjs` literal.
2. **Build**: en el montaje falla con `EMFILE` (tailwind/postcss escaneando el montaje). Se construyó sobre una copia de `client/` en disco local (node_modules enlazado), mismas fuentes que el árbol mergeado; el repo no se tocó ni se generó `dist` en él.

## Sueltos NO commiteados
`door798.response.json` (modificado), `_arrancar_*.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`. Este informe tampoco está commiteado (para no alterar el árbol idéntico a la rama).

## Incidente del montaje (sin efecto en el resultado)
El primer `git checkout main` dejó el árbol mixto (git no podía borrar archivos aquí). Se pidió permiso de borrado, se restauraron desde main los 20 archivos tracked (verificados idénticos a la rama) y se retiraron los untracked de la rama (hash idéntico al de la rama) antes del merge. `door798.response.json` no se tocó.
