---
name: FASE3_R3B_MERGE_INFORME_2026-12-29
description: Merge de la Fase 3 Ronda 3B (fase3-ronda3b-deuda @ fa7d7b4) a main — hash, padres y resultado de cada gate. Sin push.
---

# Merge Fase 3 · Ronda 3B → main

| | |
|---|---|
| Merge (`--no-ff`) | **`c7921f7`** «merge: Fase 3 Ronda 3B (deuda: regrueso 35, repisa con aviso, placa del taller, CI, UX)» |
| Padre 1 (main previo) | `efb138b` |
| Padre 2 (rama) | `fa7d7b4` |
| Respaldo | `backup/main-pre-merge-ronda3b-2026-12-29` → `efb138b` |
| Conflictos | ninguno |
| Alcance | 22 archivos, +755 / −83 respecto de `efb138b` |
| Push | **NO** (lo hace Eduardo) |

## Gates sobre el árbol mergeado (`c7921f7`)

Corridos en un clon limpio de `main`, Node 20.20.2, instalación desde lockfiles, en el orden del workflow de CI.

| Gate | Resultado |
|---|---|
| `verify-integrity` | OK |
| Cliente | **240/240** |
| Servidor (`test:ci`) | **938 tests · 0 fallan · 0 conocidos** |
| Candados `formularioTopologia` + `determinismoEdicion` | **13/13** |
| Build cliente | OK |

La corrida de GitHub Actions (Blindaje) sobre el push de la rama, informada como success por Céu, no la verifiqué yo: no tengo acceso a Actions desde esta sesión.

## Fuera de todo commit (sueltos de siempre)

`claude/evidencia_fase1/_harness/door798.response.json` (modificado), `_arrancar_api_node.bat`, `_arrancar_client.bat`, `backup_pre_ai_fix.patch`, `orbin-tarea3.bundle`.

## Nota

Las entradas de `KNOWN_VIOLATIONS` de R3B·T1 (3 solapes de 15 mm del regrueso de base) quedan como están, declaradas; la decisión de geometría pasa a la Fase 4.
Además, `FASE3_R3B_INFORME_2026-12-29.md` conserva la frase «`minTests` queda en 848 … conviene subirlo a 938»; ya se subió en `fa7d7b4`.
