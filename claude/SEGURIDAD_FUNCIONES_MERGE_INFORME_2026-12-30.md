# Merge de la micro-ronda 015 (Seguridad funciones DEFINER) a main

**Fecha:** 2026-12-30 · **Push:** NO (lo hace Eduardo)

## Merge
| Dato | Valor |
|---|---|
| Hash del merge | `57187eaa2d1712d27b19bf8529546d337a33cbff` (`57187ea`) |
| Padre 1 (main previo) | `40eb2029d7787e6d4ab2ba53b4fb1ea9a9b0c45c` (`40eb202`) |
| Padre 2 (rama) | `81e0bfb88a3b4fb1cb9faea875af369af9675330` (`81e0bfb`, seguridad-funciones-definer) |
| Respaldo | rama `backup/main-pre-merge-seguridad-funciones-2026-12-30` @ `40eb202` |
| Estrategia | `--no-ff` (ort), **sin conflictos** |

Contenido del merge (5 archivos, +177/−1): migración `015_security_definer_functions_lockdown.sql`, `functionsMigration.test.js`, `functions.integration.js`, `known-failures.json`, informe `SEGURIDAD_FUNCIONES_INFORME_2026-12-29.md`.

## Conteo (reconciliación)
- El merge resolvió `server/known-failures.json` solo, sin conflicto: `minTests` 938 → **950** (valor de la rama). Ese 950 no incluye los tests de la ronda RLS ya presentes en main.
- Medido por el gate sobre el árbol mergeado: **955 tests · 0 fallan · 0 conocidos**.
- `minTests` asentado en **955** en commit propio posterior al merge: `61e0713` (`chore(gate): minTests 950 -> 955 ...`). El commit del merge no se reescribió.

## Gates sobre el árbol mergeado
| Gate | Resultado |
|---|---|
| Servidor (`test-gate.cjs`) | ✅ 955 tests · 0 fallos · 0 conocidos (minTests 955) |
| Cliente (`npm test`) | ✅ 258/258 |
| Candados (formularioTopologia + determinismoEdicion) | ✅ 13/13 |
| `verify-integrity.cjs` | ✅ BLINDAJE OK (corrido sobre el árbol real) |
| Build cliente (`vite build`) | ✅ OK (solo aviso de chunks > 550 kB, preexistente) |

### Nota de método (entorno)
La carpeta se monta en una VM Linux con disco lento y binarios de Windows. Servidor, cliente y candados se ejecutaron sobre una **copia local del árbol mergeado** (server, client, scripts, docs) con esbuild de Linux instalado aparte (`esbuild 0.28.2`; el repo usa 0.21.5 vía vite) y `npm install` del cliente en la copia. El repo real no se tocó salvo `known-failures.json`. Conviene repetir `npm run test:ci --prefix server` en Windows como confirmación final antes del push.

## Sueltos (fuera de todo commit)
`claude/evidencia_fase1/_harness/door798.response.json` (modificado), `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.
