// Composición final de las capturas del home (sharp). Uso: node compose.mjs <rawDir> <scratchDir> <fuenteDir> <webDir>
import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'
const req = createRequire(process.env.HOME + '/tools/package.json')
const sharp = req('sharp')
const [raw, S, fuente, web] = process.argv.slice(2)
const BG = { r: 13, g: 13, b: 13, alpha: 1 }
const webp = (img, out, q = 82) => img.webp({ quality: q, effort: 6 }).toFile(path.join(web, out))
// (a) panel de diseño + visor 3D con cotas — 1600x1200 -> 1200x900
fs.copyFileSync(path.join(raw, 'design_PT_full.png'), path.join(fuente, '01_diseno_visor3d_dorado.png'))
await webp(sharp(path.join(raw, 'design_PT_full.png')).resize(1200, 900), 'home-diseno-visor3d.webp')
// (b) plano de montaje (hoja 1) recortado a 4/3 (se recortan márgenes laterales en blanco)
const pl = path.join(S, 'plano-1.png'); const plm = await sharp(pl).metadata()
fs.copyFileSync(pl, path.join(fuente, '02_plano_montaje_dorado_hoja1.png'))
fs.copyFileSync(path.join(raw, 'cutlist_PT.png'), path.join(fuente, '02b_lista_corte_tabla_25_piezas.png'))
// Se omite el encabezado (hallazgo: «MDF 18 mm» pisa «PEÇAS 25»); alzado, planta, bancada de referencia y lista de corte quedan completos.
const top = Math.round(plm.height * 0.126)
const planoBody = await sharp(pl).extract({ left: 0, top, width: plm.width, height: plm.height - top }).resize(1120).png().toBuffer()
const pbm = await sharp(planoBody).metadata()
const canvasB = await sharp({ create: { width: 1200, height: 900, channels: 4, background: BG } }).composite([{ input: planoBody, left: 40, top: Math.round((900 - pbm.height) / 2) }]).png().toBuffer()
await webp(sharp(canvasB), 'home-plano-montaje.webp')
// (c) BOM (cabecera + tabla) + etiqueta térmica real, sobre charcoal
const bom = path.join(S, 'bom-1.png'); const etq = path.join(S, 'etq-01.png')
fs.copyFileSync(bom, path.join(fuente, '03b_bom_herrajes_hoja1.png')); fs.copyFileSync(etq, path.join(fuente, '03_etiqueta_termica_60x40.png'))
const bomCrop = await sharp(bom).extract({ left: 70, top: 178, width: 935, height: 262 }).resize(1360).png().toBuffer()
const etqB = await sharp(etq).resize(700).png().toBuffer()
const bomMeta = await sharp(bomCrop).metadata()
const canvas = await sharp({ create: { width: 1600, height: 1200, channels: 4, background: BG } }).composite([
  { input: bomCrop, left: 120, top: Math.round((1200 - (Math.round(262 * 1360 / 935) + 60 + 466)) / 2) },
  { input: etqB, left: 450, top: Math.round((1200 - (bomMeta.height + 60 + 466)) / 2) + bomMeta.height + 60 },
]).png().toBuffer()
await webp(sharp(canvas).resize(1200, 900), 'home-etiquetas-bom.webp')
// (d) Galería — recorte alrededor del modal
fs.copyFileSync(path.join(raw, 'gallery_PT_full.png'), path.join(fuente, '04_galeria_modelos_verificados.png'))
await webp(sharp(path.join(raw, 'gallery_PT_full.png')).extract({ left: 108, top: 30, width: 1384, height: 1038 }).resize(1200, 900), 'home-galeria.webp')
// OG 1200x630: visor 3D real (columna derecha de la captura a) sobre el mismo charcoal
const view0 = await sharp(path.join(raw, 'design_PT_full.png')).extract({ left: 515, top: 140, width: 955, height: 700 }).resize({ height: 630 }).png().toBuffer()
const vm = await sharp(view0).metadata()
// bordes difuminados (máscara alfa) para que el visor se funda con el charcoal sin costura
const mask = Buffer.from(`<svg width="${vm.width}" height="${vm.height}"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="0.14" stop-color="#fff"/><stop offset="0.86" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`)
const view = await sharp(view0).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
await sharp({ create: { width: 1200, height: 630, channels: 4, background: BG } }).composite([{ input: view, left: Math.round((1200 - vm.width) / 2), top: 0 }]).png({ compressionLevel: 9, palette: true, quality: 85 }).toFile(path.join(web, 'og-image.png'))
console.log(fs.readdirSync(web).map(f => f + ' ' + fs.statSync(path.join(web, f)).size).join('\n'))
