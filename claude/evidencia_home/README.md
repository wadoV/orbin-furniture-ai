# Capturas reales del home (ronda home-multimedia-real · T2)

Módulo protagonista: el **dorado** (base 800×720×580, 3 gavetas, bancada, 25 piezas), fixture `_harness/golden.response.json`
(= el de `evidencia_fase1`, con `materialId: mdf_18`/`materialName: MDF` como los emite el motor cuando el formulario envía el material).
Idioma PT, unidad mm, plan Industrial (stub con los `PLANS` reales de `planCapabilities.js`).

| Fuente (`fuente/`) | Qué es | Cómo se obtuvo |
|---|---|---|
| `01_diseno_visor3d_dorado.png` | **(a)** panel de parámetros (`InputPanel`) + visor 3D con cotas 800/720/580 | escena `design`: `InputPanel` + `Viewer3D` reales |
| `02_plano_montaje_dorado.pdf` / `…hoja1.png` | **(b)** plano de montaje: alzado con bancada (externa) punteada, planta, dimensiones, lista de corte 25 pçs | botón «Plano de Montagem» del `ExportPanel` real |
| `02b_lista_corte_tabla_25_piezas.png` | tabla de corte de pantalla (`CutListTable`), 25 filas | escena `exports` |
| `03_etiquetas_termicas_dorado_25.pdf` / `03_etiqueta_termica_60x40.png` | **(c)** etiquetas térmicas 60×40 (25 páginas) | botón «Etiquetas de Corte» |
| `03b_bom_herrajes_dorado.pdf` / `…hoja1.png` | **(c)** BOM de herrajes | botón «Imprimir PDF» de la tarjeta BOM |
| `04_galeria_modelos_verificados.png` | **(d)** Galería: 9 modelos verificados que el producto trae sembrados | escena `gallery`: `GalleryCatalog` real (modo demo → `viableStore`) |

`web/` = lo que usa el home (4/3 webp 1200×900 y `og-image.png` 1200×630), compuesto con `_harness/compose.mjs` (sharp).
Sin datos de clientes ni personales: empresa «Marcenaria Demo», dibujante «Demo Taller», diseños de la Galería = semillas del producto.

Reproducir (VM Linux; esbuild/puppeteer/sharp en `~/tools`, CSS compilado con Tailwind 3 desde `client/src`):
`node build.cjs && node capture.mjs design|gallery <out> PT && node capture_exports.mjs <out> PT && node compose.mjs …`
`home.bundle.js` y `app.css` son derivados y no se versionan.
