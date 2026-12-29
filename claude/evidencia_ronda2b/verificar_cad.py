#!/usr/bin/env python3
"""Ronda 2B · T5 — verificación por PARSEO del DXF y del DAE del dorado (ezdxf + xml.etree).
Uso: python verificar_cad.py <dorado.dxf> <dorado.dae> [cutlist.json]
Demuestra: unidades, nombres de capas/bloques/componentes = códigos únicos, y que el despiece plano trae
las 25 piezas a TAMAÑO REAL BRUTO (contra el cutList del motor) sin superponerse."""
import sys, re, json, itertools
import xml.etree.ElementTree as ET
import ezdxf

dxf_path, dae_path = sys.argv[1], sys.argv[2]
cut = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None
ok = True
def check(c, msg):
    global ok
    print(('OK   ' if c else 'FALLA'), msg)
    ok = ok and bool(c)

CODE = re.compile(r'^M\d+-[A-Z]{3}(-[LR])?-\d{2}$')

# ─────────────── DXF ───────────────
d = ezdxf.readfile(dxf_path)
print(f'== DXF  {dxf_path}')
check(d.header.get('$INSUNITS') == 4, f"$INSUNITS = {d.header.get('$INSUNITS')} (4 = milímetros)")
blocks = sorted(b.name for b in d.blocks if not b.name.startswith('*') and b.name != 'Defpoints')
check(len(blocks) == 25 and all(CODE.match(b) for b in blocks), f'(a) 3D armado: {len(blocks)} BLOCKS nombrados por código único')
msp = d.modelspace()
ins = [e for e in msp if e.dxftype() == 'INSERT']
check(sorted(e.dxf.name for e in ins) == blocks, '(a) un INSERT por bloque, sin repetir ni faltar')
layers = {l.dxf.name for l in d.layers}
check(all(f'3D-{b}' in layers for b in blocks), '(a) cada pieza 3D en su capa 3D-{código}')
# geometría 3D real: caja de cada bloque (3DFACE) → dimensiones; espesor = menor dimensión
def block_dims(name):
    pts = [(v.x, v.y, v.z) for f in d.blocks[name] if f.dxftype() == '3DFACE' for v in f.wcs_vertices()]
    xs, ys, zs = zip(*pts)
    return sorted([round(max(xs) - min(xs), 1), round(max(ys) - min(ys), 1), round(max(zs) - min(zs), 1)])
bd = {b: block_dims(b) for b in blocks}
print('   espesores 3D reales (menor dimensión):', sorted({v[0] for v in bd.values()}))
check(sorted({v[0] for v in bd.values()}) == [6.0, 18.0], '(a) espesores reales 18 y 6 mm')
# extensión del ensamble armado
pts = []
for e in ins:
    cx, cy, cz = e.dxf.insert.x, e.dxf.insert.y, e.dxf.insert.z
    pts.append((cx, cy, cz))
print('   centros de pieza: x', round(min(p[0] for p in pts)), '…', round(max(p[0] for p in pts)), '| z(alto)', round(min(p[2] for p in pts)), '…', round(max(p[2] for p in pts)))

# (b) despiece plano: capa por código con 4 LINE + 3 TEXT
flat_layers = [l for l in layers if CODE.match(l)]
check(len(flat_layers) == 25, f'(b) despiece plano: {len(flat_layers)} capas con nombre = código')
rects = {}
texts = {}
for e in msp:
    L = e.dxf.layer
    if not CODE.match(L): continue
    if e.dxftype() == 'LINE':
        rects.setdefault(L, []).append(e)
    elif e.dxftype() == 'TEXT':
        texts.setdefault(L, []).append(e.dxf.text)
dims, boxes = {}, {}
for L, es in rects.items():
    xs = [v for e in es for v in (e.dxf.start.x, e.dxf.end.x)]
    ys = [v for e in es for v in (e.dxf.start.y, e.dxf.end.y)]
    dims[L] = (round(max(xs) - min(xs), 1), round(max(ys) - min(ys), 1))
    boxes[L] = (min(xs), min(ys), max(xs), max(ys))
check(len(dims) == 25, f'(b) las 25 piezas del dorado están en el plano plano ({len(dims)})')
check(all(len(t) == 3 and t[0] == L for L, t in texts.items()), '(b) cada pieza lleva rótulo: código · medidas · canto')
for L in sorted(texts)[:3]: print('   rótulo', L, '→', texts[L])
ov = [(a, b) for a, b in itertools.combinations(boxes, 2)
      if boxes[a][0] < boxes[b][2] and boxes[b][0] < boxes[a][2] and boxes[a][1] < boxes[b][3] and boxes[b][1] < boxes[a][3]]
check(not ov, f'(b) ninguna pieza se superpone con otra ({len(ov)} cruces)')
if cut:
    # el despiece plano trae cada pieza a su tamaño BRUTO (nominal del cutList)
    byid = {c['id']: c for c in cut}
    bad = []
    for L, (w, h) in dims.items():
        cands = [(c['nominalWidth'], c['nominalHeight']) for c in cut if c.get('code') == L]
        if not cands or sorted(cands[0]) != sorted((w, h)): bad.append((L, (w, h), cands))
    check(not bad, f'(b) tamaño real BRUTO = nominal del cutList en las 25 piezas {bad[:3]}')
print('   tabla (código · ancho × alto bruto):')
for L in sorted(dims): print('     ', L.ljust(12), dims[L])

# ─────────────── DAE ───────────────
print(f'\n== DAE  {dae_path}')
ns = {'c': 'http://www.collada.org/2005/11/COLLADASchema'}
root = ET.parse(dae_path).getroot()
unit = root.find('c:asset/c:unit', ns)
check(unit is not None and unit.get('meter') == '0.001' and unit.get('name') == 'millimeter', f"unidad = {unit.attrib}")
defs = {n.get('name'): n for n in root.findall('c:library_nodes/c:node', ns)}
check(len(defs) == 25 and all(CODE.match(n) for n in defs), f'(a) {len(defs)} componentes (definiciones) nombrados por código')
scene = root.find('c:library_visual_scenes/c:visual_scene', ns)
groups = {n.get('name'): n for n in scene.findall('c:node', ns)}
print('   grupos de primer nivel:', list(groups))
model = [n for g, n in groups.items() if '3D' in g or 'MODEL' in g][0]
flat = [n for g, n in groups.items() if 'PLANO' in g or 'FLAT' in g][0]
inst3d = [n for m in model.findall('c:node', ns) for n in m.findall('c:node', ns)]
check(sorted(n.get('name') for n in inst3d) == sorted(defs), '(a) modelo 3D: una instancia por componente, nombrada por su código')
instf = flat.findall('c:node', ns)
check(sorted(n.get('name') for n in instf) == sorted(defs), f'(b) despiece plano: {len(instf)} piezas (las 25 del dorado)')
mats = {m.get('name') for m in root.findall('c:library_materials/c:material', ns)}
print('   materiales reales:', sorted(mats))
check(any('MDF 18' in m for m in mats), 'materiales con el nombre real del diseño (MDF 18 mm)')

def geo_box(code):
    g = root.find(f".//c:geometry[@id='geo_{code}']", ns)
    a = [float(x) for x in g.find('.//c:float_array', ns).text.split()]
    return [a[i:i + 3] for i in range(0, len(a), 3)]
def apply(m, v):
    return [sum(m[r * 4 + c] * v[c] for c in range(3)) + m[r * 4 + 3] for r in range(3)]
fl = {}
for n in instf:
    code = n.get('name')
    m = [float(x) for x in n.find('c:matrix', ns).text.split()]
    ps = [apply(m, v) for v in geo_box(code)]
    xs, ys, zs = zip(*ps)
    fl[code] = (round(max(xs) - min(xs), 1), round(max(zs) - min(zs), 1), round(max(ys) - min(ys), 1), (min(xs), min(zs), max(xs), max(zs)))
if cut:
    bad = []
    for c in cut:
        L = c['code']; w, h, t, _ = fl[L]
        if sorted((w, h)) != sorted((c['nominalWidth'], c['nominalHeight'])) or abs(t - c['thickness']) > 0.01: bad.append((L, (w, h, t)))
    check(not bad, f'(b) despiece plano DAE a tamaño real BRUTO y ESPESOR real en las 25 piezas {bad[:3]}')
ov = [(a, b) for a, b in itertools.combinations(fl, 2)
      if fl[a][3][0] < fl[b][3][2] and fl[b][3][0] < fl[a][3][2] and fl[a][3][1] < fl[b][3][3] and fl[b][3][1] < fl[a][3][3]]
check(not ov, f'(b) DAE: ninguna pieza se superpone ({len(ov)} cruces)')
print('\nRESULTADO:', 'TODO OK' if ok else 'HAY FALLAS')
sys.exit(0 if ok else 1)
