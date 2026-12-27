#!/usr/bin/env node
/**
 * Candado de tests del servidor para el CI («храповик» / ratchet).
 *
 * Por qué existe: la suite tiene fallos PREEXISTENTES CONOCIDOS (server/known-failures.json,
 * hoy los de base_regrueso). `npm test` a secas nunca puede dar verde mientras existan, y
 * desactivar esos tests o poner `|| true` taparía regresiones nuevas. Este candado:
 *   1. FALLA si falla cualquier test que NO esté en known-failures.json (regresión nueva).
 *   2. FALLA si un test de known-failures.json ahora pasa → hay que borrarlo del archivo
 *      (la lista sólo puede encogerse; nadie «olvida» una reparación).
 *   3. FALLA si corrieron menos tests que `minTests` (alguien borró tests o un archivo no cargó).
 * Los tests conocidos SIGUEN corriendo y se listan en cada corrida.
 *
 * Uso: node scripts/test-gate.cjs           (CI)
 *      node scripts/test-gate.cjs --print   (imprime el estado actual en formato known-failures.json)
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const DIRS = ['src/engine', 'src/ai', 'src/routes', 'src/health']; // = script "test" de package.json
const files = DIRS.flatMap((d) => {
  const abs = path.join(root, d);
  return fs.existsSync(abs)
    ? fs.readdirSync(abs).filter((f) => f.endsWith('.test.js')).sort().map((f) => path.join(d, f))
    : [];
});
if (!files.length) { console.error('❌ test-gate: no se encontró ningún *.test.js'); process.exit(1); }

const r = spawnSync(
  process.execPath,
  ['--test', `--test-reporter=${path.join(__dirname, 'gate-reporter.cjs')}`, ...files],
  { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }
);
if (r.error || r.signal) { console.error('❌ test-gate: el runner no terminó:', r.error || r.signal); process.exit(1); }

const rel = (f) => path.relative(root, f).split(path.sep).join('/');
let total = 0;
const fails = [];
for (const line of r.stdout.split('\n')) {
  if (!line.startsWith('{')) continue;
  let ev; try { ev = JSON.parse(line); } catch { continue; }
  total++;
  if (ev.k === 'fail') fails.push(`${rel(ev.file)} :: ${ev.name}`);
}
fails.sort();

if (process.argv.includes('--print')) {
  console.log(JSON.stringify({ minTests: total, knownFailures: fails }, null, 2));
  process.exit(0);
}

const baseline = JSON.parse(fs.readFileSync(path.join(root, 'known-failures.json'), 'utf8'));
const known = [...baseline.knownFailures];
const remaining = [...known];
const nuevos = [];
for (const f of fails) {
  const i = remaining.indexOf(f);
  if (i >= 0) remaining.splice(i, 1); else nuevos.push(f);
}
const arreglados = remaining; // en la lista pero ya no fallan

console.log(`test-gate: ${total} tests · ${fails.length} fallan · ${known.length} conocidos en known-failures.json`);
if (known.length) { console.log('Fallos conocidos (siguen corriendo):'); known.forEach((k) => console.log('  ~ ' + k)); }

let bad = false;
if (nuevos.length) { bad = true; console.error('\n❌ FALLOS NUEVOS (regresión):'); nuevos.forEach((k) => console.error('  ✖ ' + k)); }
if (arreglados.length) { bad = true; console.error('\n❌ Ya pasan: bórralos de server/known-failures.json (la lista sólo puede encogerse):'); arreglados.forEach((k) => console.error('  ✔ ' + k)); }
if (total < baseline.minTests) { bad = true; console.error(`\n❌ Corrieron ${total} tests, el mínimo es ${baseline.minTests}: se perdieron tests o un archivo no cargó.`); }
if (bad) { process.exit(1); }
console.log('\n✅ test-gate OK — sin regresiones nuevas.');
