# QA_CASOS — protocolo de casos sanos

Objetivo: cada diseño que Céu verifica como **sano** en producción queda guardado en la
Galería y entra a la suite como **caso dorado**. Si mañana un cambio rompe ese módulo, el
test falla con el caso real validado, no con un ejemplo inventado.

## 1. Cómo corre Céu las pruebas de producción
1. Generar el módulo en la app (parámetros anotados).
2. Verificar los números **en pantalla** (cajas, frentes, fondos, avisos, lista de corte).
3. Si está sano → «Salvar Design» → «SALVAR NA GALERIA» con la convención de nombre (abajo).
4. Pasarle a Jess el nombre y los parámetros; el caso entra a la suite (sección 3).

## 2. Convención de nombres (Galería)
`QA CÉU <descripción corta> <DD/MM/AAAA>` — ej. `QA CÉU Prueba B 21/12/2026`.
No se renombran ni se borran los existentes.

## 3. De caso guardado a test
```bash
cd server
# params.json = parámetros del motor (o el registro de la Galería con parametric_json)
node scripts/export-golden-case.js --name "QA CÉU <descripción> <DD/MM/AAAA>" --params params.json
```
Escribe `server/src/engine/golden_cases/<slug>.json` con: `input` (parámetros), `expected`
(lista de corte pieza por pieza, estado de validación, avisos con severidad) y `verified`
(los números vistos en pantalla, que se completan a mano: `boxHeights`, `frontSize`,
`boxBottom`, `carcassBack`, `requiredAdjustments`, `forbiddenCodes`).
**Antes de commitear, comparar la lista de corte del JSON con la pantalla de Céu.**
`server/src/engine/goldenCases.test.js` recorre toda la carpeta; no hay que tocar el test.
Un cambio de motor que altere un caso dorado se corrige en el motor; si el cambio es
legítimo, se justifica por escrito y se regenera con `--force`.

## 4. Casos vigentes
| Fixture | Galería | Qué protege |
|---|---|---|
| `qa-ceu-prueba-b-3-cajones-2026-12-21.json` | `QA CÉU Prueba B 21/12/2026` | Base 800×720×580, MDF 18, 3 cajones sin puertas: cajas 192/192/192, frentes 760×193, fondo de caja 738×500 (6), fondo del mueble 764×532 (6); sin recorte de caja |
| `qa-ceu-2-cajones-2-puertas-travessa-2026-12-21.json` | pendiente de guardar por Céu como `QA CÉU 2 cajones 2 puertas travessa 21/12/2026` | Base con 2 cajones + 2 puertas, rodapé 100, travessa activa: cajas 172/106 **con** `DRAWER_BOX_CLAMPED_TIE_RAIL` severidad `warning` (si el recorte vuelve a ser silencioso, falla) |

## 5. Candado del guardado de Projetos
`server/src/routes/projectsSave.contract.test.js` — el payload de «Salvar Projeto» (armado por
`client/src/utils/projectPayload.js`) debe aceptarse, persistir y reabrirse con la lista de
corte idéntica. El server sigue exigiendo `design.id`.
