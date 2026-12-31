# Propuestas de re-guardado de la Galería (2026-12-31)

**Nada se escribió en Supabase.** Estos JSON son los `parametric_json` finales propuestos; los re-guarda Eduardo desde su app.

| Archivo | Modelo de la Galería | Qué cambia |
|---|---|---|
| `nord.json` | Cozinha Nordica Escandinava 2200 Cava 45 | 3 gavetas cava45, sin repisas; el motor pone 2 travessas de 50 mm entre frentes (22 piezas) |
| `duo.json` | Cozinha Modular Dúo 1200 | divisor vertical central (`numDividers: 1`) + 2 repisas por vano (luz 571, holgura 20 mm) |
| `closet900.json` | CLOSET 900x2200*580 | `doorStyle: "overlay"` (estaba `legacy`: declaraba 580 y ocupaba 598); cierra en 580 |
| `bal.json` / `aer.json` | modelos nuevos (balcão 1200 y aéreo 800 con puerta externa) | propuestas nuevas, sin equivalente guardado |

## Cómo re-guardar desde la app
1. Abrí la Galería y el modelo (o «Nuevo» para `bal`/`aer`).
2. Cargá los valores del JSON en el panel de parámetros (o pegá el JSON en el campo de parámetros si tu app lo permite) y generá.
3. Revisá en pantalla: nº de piezas, cajas (frente − 40), profundidad real = declarada, puertas a ras del lateral.
4. «Guardar en Galería» con el **mismo nombre** (para actualizar) y, si lo aprobás, marcá el modelo como verificado.

Las listas de corte esperadas están en `../cutlists_t7_2026-12-31.txt` y en las fixtures `server/src/engine/golden_cases/*2026-12-31.json`.
