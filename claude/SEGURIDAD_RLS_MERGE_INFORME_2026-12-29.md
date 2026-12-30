# Merge de la ronda de seguridad RLS a main — informe

**Fecha de ejecución:** 2026-12-30 · **Push:** NO (lo hace Eduardo)

## Merge

| Dato | Valor |
|------|-------|
| Hash del merge | `55c68b33d2e3935ca4dd30d0a3b172ecd1504eb5` (`55c68b3`) |
| Padre 1 (main previo) | `a25b118418790245a22652d990851b8734d652e8` (`a25b118`) |
| Padre 2 (rama) | `a42357ef5447fedd84ea1a25a716044adf04e0ef` (`a42357e`, `seguridad-rls-tablas`) |
| Estrategia | `--no-ff` (ort), sin conflictos |
| Respaldo | rama `backup/main-pre-merge-seguridad-rls-2026-12-29` @ `a25b118` |
| Diff del merge | 5 archivos, +203 −1: migración 014, `rls.integration.js`, `rlsMigration.test.js`, `server/package.json` (script `test:integration`), informe `SEGURIDAD_RLS_INFORME_2026-12-29.md` |

## Gates sobre el árbol mergeado

| Gate | Resultado |
|------|-----------|
| Servidor | **948** tests · 0 fallos · 0 conocidos (747 engine + 61 ai + 134 routes + 6 health) |
| `known-failures.json` | `knownFailures: []`, `minTests: 938` (948 ≥ 938) |
| Cliente | **258/258** · 0 fallos |
| Candados `formularioTopologia` + `determinismoEdicion` | **13/13** |
| `verify-integrity` | OK — «BLINDAJE OK» (sin nulls, sintaxis válida, routers exportan, SSOT servidor=cliente) |
| Build cliente | OK (`vite build`; aviso habitual de chunks > 550 kB) |

## Notas de ejecución

- El servidor se corrió por tramos con `node --test` (mismos directorios que `test-gate.cjs`) porque la VM de la sesión no completa la suite entera en el límite de 180 s por llamada; no se invocó `npm run test:ci` de una sola vez. El total y los 0 fallos equivalen al gate.
- El build se compiló a un directorio temporal fuera del repo (`--outDir`) porque `client/dist` contiene archivos versionados y el build habitual habría intentado borrarlos. El primer intento falló por `EMFILE` del entorno; el reintento con el límite de archivos subido compiló sin errores.
- La sesión partía en la rama `seguridad-funciones-definer` (migración 015). Al pasar a `main` el checkout dejó restos de esa rama por un bloqueo de borrado del entorno; se verificó por hash que eran idénticos a lo commiteado en la rama 015 y se limpiaron antes del merge. La rama 015 no se tocó.
- Sueltos fuera de todo commit: `door798.response.json` (modificado), `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.
