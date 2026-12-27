/**
 * Reporter de node:test para el candado del CI (ver scripts/test-gate.cjs).
 * Emite una línea JSON por cada test HOJA (sin hijos) que pasa o falla.
 * Una "suite" o test padre se detecta porque sus hijos terminan antes que él.
 */
module.exports = async function* gateReporter(source) {
  const pending = new Map(); // file -> { [nesting]: hijos terminados }
  for await (const ev of source) {
    if (ev.type !== 'test:pass' && ev.type !== 'test:fail') continue;
    const d = ev.data || {};
    const file = d.file || '';
    const n = d.nesting || 0;
    if (!pending.has(file)) pending.set(file, {});
    const st = pending.get(file);
    const isParent = (st[n + 1] || 0) > 0;
    st[n + 1] = 0;
    st[n] = (st[n] || 0) + 1;
    if (isParent) continue;
    // un archivo que revienta entero (sin tests hoja) cuenta como fallo de archivo
    yield JSON.stringify({ k: ev.type === 'test:fail' ? 'fail' : 'pass', file, name: d.name }) + '\n';
  }
};
