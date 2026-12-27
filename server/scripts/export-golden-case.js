#!/usr/bin/env node
/**
 * Exporta un diseño guardado (Galería / viable_designs / proyecto) como CASO DORADO
 * de regresión: parámetros de entrada + lista de corte esperada.
 *
 *   node scripts/export-golden-case.js --name "QA CÉU Prueba B 21/12/2026" --params ./params.json
 *
 * --params acepta: los parámetros crudos del motor, o un registro con `parametric_json`,
 *          `params`, `configuration` o `design.configuration` (así sale de la Galería).
 * --name   nombre EXACTO de la Galería (convención «QA CÉU <descripción> <DD/MM/AAAA>»).
 * --by     quién lo verificó en pantalla (default «Céu»).
 * --out    carpeta destino (default src/engine/golden_cases).
 * --force  sobrescribe una fixture existente.
 *
 * La lista de corte esperada se genera con el motor ACTUAL: antes de commitear hay que
 * comparar a ojo los números del JSON con los que Céu vio en pantalla (ver QA_CASOS.md).
 * Los números verificados a mano van en `verified` (sección que el test comprueba aparte).
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { generateProject } = require('../src/engine/closetEngine')
const { validateDesign } = require('../src/engine/validator')

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? def : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true)
}

const CASE_NAME_RE = /^QA CÉU .+ \d{2}\/\d{2}\/\d{4}$/u

function extractParams(raw) {
  const o = raw?.parametric_json || raw?.params || raw?.configuration || raw?.design?.configuration || raw
  if (!o || typeof o !== 'object' || !['width', 'height', 'depth'].every(k => Number(o[k]) > 0)) {
    throw new Error('No encuentro parámetros del motor (width/height/depth) en el archivo.')
  }
  return o
}

function slug(name) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\d{2}\/\d{2}\/\d{4}/, m => m.split('/').reverse().join('-'))
    .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
}

function buildFixture(name, input, by) {
  const d = generateProject(input)
  if (!d.success) throw new Error('El motor no pudo generar el diseño: ' + JSON.stringify(d.error || d.errors || ''))
  const v = validateDesign(d)
  return {
    schema: 'orbin.golden-case/v1',
    galleryName: name,
    verifiedBy: by,
    exportedAt: new Date().toISOString().slice(0, 10),
    input,
    expected: {
      status: v.status,
      pieceCount: d.pieces.length,
      cutList: d.pieces.map(p => ({ name: p.name, width: p.width, height: p.height, thickness: p.thickness, quantity: p.quantity })),
      adjustments: (d.specAdjustments || []).map(a => ({ code: a.code, severity: a.severity })),
    },
    verified: {},   // números vistos en pantalla por Céu: se completan a mano (ver QA_CASOS.md)
  }
}

module.exports = { extractParams, buildFixture, slug, CASE_NAME_RE }

if (require.main === module) {
  try {
    const name = arg('name'), file = arg('params')
    if (!name || name === true || !file || file === true) throw new Error('Uso: --name "QA CÉU … DD/MM/AAAA" --params archivo.json')
    if (!CASE_NAME_RE.test(name)) throw new Error('El nombre debe seguir «QA CÉU <descripción> <DD/MM/AAAA>».')
    const input = extractParams(JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')))
    const outDir = path.resolve(arg('out', path.join(__dirname, '..', 'src', 'engine', 'golden_cases')))
    fs.mkdirSync(outDir, { recursive: true })
    const target = path.join(outDir, slug(name) + '.json')
    if (fs.existsSync(target) && !arg('force', false)) throw new Error(`Ya existe ${target} (usá --force).`)
    fs.writeFileSync(target, JSON.stringify(buildFixture(name, input, arg('by', 'Céu')), null, 2) + '\n')
    console.log('Fixture escrita:', target, '\nCompará la lista de corte con la pantalla antes de commitear.')
  } catch (e) { console.error('ERROR:', e.message); process.exit(1) }
}
