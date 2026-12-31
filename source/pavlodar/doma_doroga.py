
"""Дома, заходящие на проезжую часть: подрезать край или отодвинуть контур.

Не трогаются арки и проезды под домами, City Centre и здания у входов в кабинеты.
"""
from pathlib import Path
import gzip, hashlib, json, math, re, sys
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import unary_union
from shapely import make_valid
from shapely.affinity import translate
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
CITY_CENTRE = 2005206128
OFICINAS = [(43230.0, 39836.6), (39005.1, 37356.5), (42500.2, 39741.2), (40325.0, 36650.2)]

def _leer(p):
    return json.loads(gzip.decompress(p.read_bytes()))

def _arcos():
    txt = (RAIZ / 'dist' / 'arcosDatos.js').read_text(encoding='utf-8')
    pts = [Point(float(a), float(b)) for a, b in re.findall(r'"centrum":\[([0-9.]+),([0-9.]+)\]', txt)]
    osms = [int(x) for x in re.findall(r'osm:(\d+)', txt)]
    ids = set()
    for o in osms:
        ids.add(2000000000 + o % 100000000)
    return pts, ids

def _ploshchad(ring):
    s = 0
    for i, a in enumerate(ring):
        b = ring[(i + 1) % len(ring)]
        s += a[0] * b[1] - b[0] * a[1]
    return s

def aplicar(celdas):
    roads, seen = [], set()
    for d in celdas.values():
        for v in d[0]:
            if len(v[3]) < 2:
                continue
            key = (v[0], tuple(map(tuple, v[3])))
            if key in seen or (v[0], tuple(map(tuple, v[3][::-1]))) in seen:
                continue
            seen.add(key)
            roads.append(LineString(v[3]).buffer(v[0] / 100, cap_style=2, join_style=2))
    tree = STRtree(roads)
    arcos, arco_ids = _arcos()
    oficinas = [Point(x, z) for x, z in OFICINAS]
    edificios = []
    for clave, d in celdas.items():
        for b in d[1]:
            if len(b[3]) >= 3:
                edificios.append((clave, b))
    bpolys = []
    for _, b in edificios:
        bpolys.append(make_valid(Polygon(b[3])))
    btree = STRtree(bpolys)

    def overlap(poly):
        parts = []
        for k in tree.query(poly):
            g = roads[int(k)]
            if g.intersects(poly):
                parts.append(g.intersection(poly))
        if not parts:
            return None, 0
        inter = unary_union(parts)
        return inter, inter.area

    recorte = movimiento = omitido = 0
    исходные = {b[0]: [list(p) for p in b[3]] for _, b in edificios}
    for idx, (clave, b) in enumerate(edificios):
        poly = bpolys[idx]
        if poly.is_empty or poly.area < 8:
            continue
        inter, hit = overlap(poly)
        if hit <= 1.5:
            continue
        if b[0] == CITY_CENTRE or b[0] in arco_ids or b[0] in (arco_ids and set()):
            omitido += 1
            continue
        if any(poly.distance(p) < 1.5 for p in arcos):
            omitido += 1
            continue
        if any(poly.distance(p) < 8 for p in oficinas):
            omitido += 1
            continue
        # имя landmark
        nombre = ''
        if len(b) > 5 and isinstance(b[5], list) and len(b[5]) > 2:
            nombre = b[5][2] or ''
        if b[1] >= 3 or poly.area > 500:
            omitido += 1
            continue
        if nombre in ('Квазар',):
            omitido += 1
            continue
        frac = hit / poly.area
        local = unary_union([roads[int(k)] for k in tree.query(poly.buffer(1)) if roads[int(k)].intersects(poly.buffer(0.2))])
        if frac <= 0.35:
            cortado = make_valid(poly.difference(local.buffer(0.05)))
            if cortado.geom_type == 'MultiPolygon':
                cortado = max(cortado.geoms, key=lambda g: g.area)
            if cortado.geom_type == 'Polygon' and cortado.area >= poly.area * 0.55 and cortado.area >= 12:
                ring = [[round(x, 2), round(z, 2)] for x, z in cortado.exterior.coords]
                if ring[0] != ring[-1]:
                    ring.append(ring[0])
                b[3] = ring
                recorte += 1
                continue
        # сдвинуть от дороги
        if inter is None or inter.is_empty:
            omitido += 1
            continue
        c = poly.centroid
        q = inter.centroid
        vx, vz = c.x - q.x, c.y - q.y
        vl = math.hypot(vx, vz)
        if vl < 0.2:
            # центр внутри дороги: взять нормаль ближайшей? сдвиг по минимальному расстоянию наружу
            omitido += 1
            continue
        ux, uz = vx / vl, vz / vl
        movido = None
        for paso in [i * 0.5 for i in range(1, 13)]:
            cand = translate(poly, ux * paso, uz * paso)
            _, h2 = overlap(cand)
            if h2 > 1.0:
                continue
            choca = False
            for k in btree.query(cand):
                k = int(k)
                if k == idx:
                    continue
                if bpolys[k].intersection(cand).area > 2:
                    choca = True
                    break
            if choca:
                continue
            movido = cand
            break
        if movido is None:
            omitido += 1
            continue
        ring = [[round(x, 2), round(z, 2)] for x, z in movido.exterior.coords]
        b[3] = ring
        movimiento += 1
    for _, b in edificios:
        star = исходные.get(b[0])
        if not star or star == b[3]:
            continue
        if _ploshchad(star) > 0 and _ploshchad(b[3]) < 0:
            b[3] = list(reversed(b[3]))
            if len(b) > 4 and isinstance(b[4], list) and b[4]:
                n = len(b[3])
                closed = b[3][0] == b[3][-1]
                b[4] = [((n - 1 - j) % (n - 1)) if closed else (n - 1 - j) for j in b[4]]
    return {'podrezano': recorte, 'sdvinuto': movimiento, 'propushcheno': omitido}

def actualizar(dist):
    carpeta = dist / 'pavlodar'
    celdas = {}
    for f in sorted(carpeta.glob('*.bin')):
        if f.name == 'atlas.bin':
            continue
        celdas[f.stem] = _leer(f)
    informe = aplicar(celdas)
    manifiesto = json.loads((carpeta / 'manifest.json').read_text(encoding='utf-8'))
    cambiadas = 0
    for clave, d in celdas.items():
        contenido = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
        h = hashlib.sha256(contenido).hexdigest()[:12]
        if manifiesto['cells'].get(clave) != h:
            (carpeta / f'{clave}.bin').write_bytes(gzip.compress(contenido, mtime=0))
            manifiesto['cells'][clave] = h
            cambiadas += 1
    (carpeta / 'manifest.json').write_text(json.dumps(manifiesto, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    js = dist / 'pavlodarDatos.js'
    texto = js.read_text(encoding='utf-8')
    inicio = texto.index('export const CELDAS=') + len('export const CELDAS=')
    fin = texto.index('\n', inicio)
    js.write_text(texto[:inicio] + json.dumps(manifiesto['cells'], separators=(',', ':')) + texto[fin:], encoding='utf-8')
    informe['celdas'] = cambiadas
    return informe

if __name__ == '__main__':
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'dist'
    print(json.dumps(actualizar(dist), ensure_ascii=False))
