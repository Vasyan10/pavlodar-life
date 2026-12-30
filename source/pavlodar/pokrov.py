"""Слой парковок и растительности Павлодара из OSM, отдельный от дорожных участков.

Читает выгрузки Overpass из map-source/pavlodar_osm_{parking,landuse,natural,leisure}.json.gz
и уже собранные участки dist/pavlodar/*.bin (только чтение: дороги, дома, дорожки),
пишет dist/pavlodar-pokrov/<i>_<j>.bin и manifest.json. Участки dist/pavlodar не меняются.

Запуск из корня репозитория:
    python source/pavlodar/pokrov.py
"""
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import math
import random
from collections import Counter, defaultdict

from shapely import constrained_delaunay_triangles
from shapely.geometry import Polygon, LineString, Point, MultiPoint, box
from shapely.geometry.polygon import orient
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
LAT, LON = 52.2845, 76.9414
OX, OZ = 40000, 40000
SX = 111320 * math.cos(math.radians(LAT))
SZ = 111320

# Виды поверхностей слоя.
PARKOVKA, PESOK, TRAVA, LES, KUSTY, KLUMBA = 0, 1, 2, 3, 4, 5
# Виды деревьев/кустов: 0 лиственное, 1 хвоя, 2 куст, 3 цветы.


def proyectar(lon, lat):
    return (OX + (lon - LON) * SX, OZ - (lat - LAT) * SZ)


def celda(x, z):
    return (math.floor((x + 128) / 256), math.floor((z + 243) / 256))


def caja_celda(i, j):
    return box(i * 256 - 128, j * 256 - 243, i * 256 + 128, j * 256 + 13)


def partes(g, tipo):
    if g is None or g.is_empty:
        return []
    if g.geom_type == tipo:
        return [g]
    if hasattr(g, 'geoms'):
        return [p for q in g.geoms for p in partes(q, tipo)]
    return []


def leer_gz(ruta):
    with gzip.open(ruta, 'rt', encoding='utf-8') as f:
        return json.load(f)


def geometria(e):
    if e['type'] == 'node':
        return Point(*proyectar(e['lon'], e['lat']))
    if e['type'] == 'way':
        pts = [proyectar(p['lon'], p['lat']) for p in e.get('geometry', [])]
        if len(pts) < 2:
            return None
        if len(pts) >= 4 and pts[0] == pts[-1]:
            return Polygon(pts).buffer(0)
        return LineString(pts)
    vnesh, vnutr = [], []
    for m in e.get('members', []):
        if 'geometry' in m and len(m['geometry']) >= 2:
            l = LineString([proyectar(p['lon'], p['lat']) for p in m['geometry']])
            (vnutr if m.get('role') == 'inner' else vnesh).append(l)
    if not vnesh:
        return None
    g = unary_union(list(polygonize(unary_union(vnesh))))
    if vnutr:
        h = list(polygonize(unary_union(vnutr)))
        if h:
            g = g.difference(unary_union(h))
    return g.buffer(0)


def triangulos(poly):
    """Треугольники полигона (с дырами) как кольца из трёх точек."""
    out = []
    for t in constrained_delaunay_triangles(poly).geoms:
        if t.area < 0.05:
            continue
        c = list(orient(t, sign=1).exterior.coords)[:-1]
        out.append([[round(x, 2), round(z, 2)] for x, z in c])
    return out


def kasillas(g):
    x0, z0, x1, z1 = g.bounds
    i0, j0 = celda(x0, z0)
    i1, j1 = celda(x1, z1)
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            yield i, j


def zagruzit_uchastki(papka):
    """Дороги, дома и дорожки из собранных участков (только чтение)."""
    dorogi, doma, dorozhki, derevya = [], [], [], []
    for f in sorted(papka.glob('*.bin')):
        if f.name == 'atlas.bin':
            continue
        d = json.loads(gzip.decompress(f.read_bytes()))
        for v in d[0]:
            if len(v[3]) >= 2:
                dorogi.append(LineString(v[3]).buffer(v[0] / 100, cap_style=2, join_style=2))
        for p in d[1]:
            if len(p[3]) >= 3:
                doma.append(Polygon(p[3]).buffer(0))
        for z in d[2]:
            if z[0] == 5 and len(z[1]) >= 3:
                dorozhki.append(Polygon(z[1]).buffer(0))
        for a in d[3]:
            derevya.append(Point(a[0], a[1]))
    return dorogi, doma, dorozhki, derevya


class Indeks:
    def __init__(self, geoms):
        self.geoms = list(geoms)
        self.tree = STRtree(self.geoms) if self.geoms else None

    def ryadom(self, g, r=0.0):
        if self.tree is None:
            return []
        q = g.buffer(r) if r else g
        return [self.geoms[k] for k in self.tree.query(q)]

    def obedinenie(self, g, r=0.0):
        sp = self.ryadom(g, r)
        return unary_union(sp) if sp else Polygon()


def napravlenie_ryadom(poly, linii):
    """Направление ближайшей дороги/проезда у края парковки."""
    luchshee = None
    for l in linii:
        d = l.distance(poly)
        if luchshee is None or d < luchshee[0]:
            luchshee = (d, l)
    if not luchshee or luchshee[0] > 25:
        return None
    l = luchshee[1]
    c = poly.centroid
    s = l.project(c)
    a = l.interpolate(max(0, s - 6))
    b = l.interpolate(min(l.length, s + 6))
    if a.distance(b) < 0.5:
        return None
    return math.atan2(b.y - a.y, b.x - a.x)


def os_parkovki(poly, ugol_dorogi):
    """Ось рядов мест: сторона минимального прямоугольника, ближайшая по направлению к дороге."""
    mrr = poly.minimum_rotated_rectangle
    if mrr.geom_type != 'Polygon':
        return ugol_dorogi or 0.0, 0.0, 0.0
    c = list(mrr.exterior.coords)
    storony = []
    for k in range(2):
        dx, dz = c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]
        storony.append((math.atan2(dz, dx), math.hypot(dx, dz)))
    if ugol_dorogi is None:
        # Без дороги рядом ряды вдоль длинной стороны.
        ugol, dlina = max(storony, key=lambda s: s[1])
        shir = min(s[1] for s in storony)
        return ugol, dlina, shir
    def razn(a):
        d = abs((a - ugol_dorogi + math.pi / 2) % math.pi - math.pi / 2)
        return d
    k = min(range(2), key=lambda k: razn(storony[k][0]))
    drugaya = 1 - k
    return storony[k][0], storony[k][1], storony[drugaya][1]


def mesta_parkovki(poly, ugol, rng):
    """Разметка мест: линии поперёк ряда. Возвращает отрезки и прямоугольники мест."""
    SHIR, GLUB = 2.6, 5.0
    u = (math.cos(ugol), math.sin(ugol))
    n = (-u[1], u[0])
    cx, cz = poly.centroid.x, poly.centroid.y
    # Координаты в осях (u, n).
    pts = [(x - cx, z - cz) for x, z in poly.exterior.coords]
    ss = [p[0] * u[0] + p[1] * u[1] for p in pts]
    tt = [p[0] * n[0] + p[1] * n[1] for p in pts]
    s0, s1, t0, t1 = min(ss), max(ss), min(tt), max(tt)
    shirina = t1 - t0
    linii, mesta = [], []

    def tochka(s, t):
        return (cx + u[0] * s + n[0] * t, cz + u[1] * s + n[1] * t)

    def ryad(t_kray, znak, glub):
        s = s0 + 0.4
        while s + SHIR <= s1 - 0.4:
            a0, a1 = t_kray, t_kray + znak * glub
            chet = Polygon([tochka(s, a0), tochka(s + SHIR, a0), tochka(s + SHIR, a1), tochka(s, a1)])
            if poly.buffer(-0.15).contains(chet):
                mesta.append(chet)
                linii.append((tochka(s, a0), tochka(s, a1)))
                posled = s + SHIR
            s += SHIR
        if mesta and 'posled' in dir():
            pass
        # закрывающая линия последнего места ряда
        if mesta:
            posl = mesta[-1]
            if posl.distance(Point(*tochka(s, t_kray))) < SHIR + glub:
                linii.append((tochka(s, t_kray), tochka(s, t_kray + znak * glub)))

    if shirina >= 2 * GLUB + 5.5:
        ryad(t0 + 0.3, 1, GLUB)
        ryad(t1 - 0.3, -1, GLUB)
    elif shirina >= GLUB + 3.2:
        ryad(t0 + 0.3, 1, GLUB)
    elif shirina >= 2.4 and (s1 - s0) >= GLUB + 0.5:
        # Узкая площадка: места вдоль короткой стороны, глубиной вдоль длинной.
        return mesta_parkovki(poly, ugol + math.pi / 2, rng) if shirina < GLUB and (s1 - s0) > shirina else ([], [])
    return linii, mesta


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--dist', type=Path, default=RAIZ / 'dist')
    ap.add_argument('--map-source', type=Path, default=RAIZ / 'map-source')
    args = ap.parse_args()
    dist = args.dist
    man = json.loads((dist / 'pavlodar' / 'manifest.json').read_text(encoding='utf-8'))
    b = man['boundary'][0]
    gorod = Polygon([tuple(p) for p in b['outer']], [[tuple(p) for p in h] for h in b.get('holes', [])]).buffer(0)
    spawn = Point(man['spawn'][0], man['spawn'][1])

    istochniki = {}
    elementy = []
    for k in ('parking', 'landuse', 'natural', 'leisure'):
        d = leer_gz(args.map_source / f'pavlodar_osm_{k}.json.gz')
        istochniki[k] = d.get('osm3s', {}).get('timestamp_osm_base')
        elementy.extend(d['elements'])
    vidano = set()
    obyekty = []
    for e in elementy:
        kl = (e['type'], e['id'])
        if kl in vidano:
            continue
        vidano.add(kl)
        g = geometria(e)
        if g is None or g.is_empty or not g.intersects(gorod):
            continue
        obyekty.append((e['type'], e['id'], e.get('tags', {}), g))

    dorogi, doma, dorozhki, derevya_igry = zagruzit_uchastki(dist / 'pavlodar')
    I_dorogi, I_doma, I_dorozhki = Indeks(dorogi), Indeks(doma), Indeks(dorozhki)
    linii_dorog = None

    stat = Counter()
    poverhnosti = []   # (vid, polygon, osm)
    derevya = []       # (x, z, h, vid, radius)
    kusty = []
    razmetka = []      # отрезки
    zanyato_parkovkoy = []

    def vyrеzat(g, dorogi_zapas=0.3, doma_zapas=0.3, dorozhki_da=True):
        for idx, zapas in ((I_dorogi, dorogi_zapas), (I_doma, doma_zapas)):
            o = idx.obedinenie(g, zapas + 0.1)
            if not o.is_empty:
                g = g.difference(o.buffer(zapas, join_style=2))
        if dorozhki_da:
            o = I_dorozhki.obedinenie(g, 0.2)
            if not o.is_empty:
                g = g.difference(o.buffer(0.1, join_style=2))
        return g

    rng = random.Random(20261230)

    # --- Парковки ---
    parkovki = [(t, i, tg, g) for t, i, tg, g in obyekty if tg.get('amenity') == 'parking' and g.geom_type in ('Polygon', 'MultiPolygon')]
    for t, oid, tg, g in parkovki:
        stat['parkovok_osm'] += 1
        if tg.get('parking') in ('underground', 'multi-storey', 'rooftop', 'sheds', 'carports', 'garage_boxes') or tg.get('location') == 'underground':
            stat['parkovok_ne_nazemnyh'] += 1
            continue
        g = g.intersection(gorod)
        chist = vyrеzat(g, 0.15, 0.3, True)
        kuski = [p for p in partes(chist, 'Polygon') if p.area >= 12]
        if not kuski:
            stat['parkovok_celikom_pod_dorogoy_ili_domom'] += 1
            continue
        osi_linii = [d for d in I_dorogi.ryadom(g, 25)]
        # направление: ближайшая дорога — берём её границу как линию? используем сам полигон дороги: направление по MRR дороги ненадёжно.
        ugol_dorogi = None
        if osi_linii:
            bl = min(osi_linii, key=lambda d: d.distance(g.centroid))
            mr = bl.minimum_rotated_rectangle
            if mr.geom_type == 'Polygon':
                c = list(mr.exterior.coords)
                s = [(math.hypot(c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]), math.atan2(c[k + 1][1] - c[k][1], c[k + 1][0] - c[k][0])) for k in range(2)]
                ugol_dorogi = max(s)[1]
        ugol, _, _ = os_parkovki(g if g.geom_type == 'Polygon' else max(partes(g, 'Polygon'), key=lambda p: p.area), ugol_dorogi)
        dobavleno = False
        for p in kuski:
            poverhnosti.append((PARKOVKA, p, oid))
            zanyato_parkovkoy.append(p)
            linii, mesta = mesta_parkovki(p, ugol, rng)
            for a, c_ in linii:
                razmetka.append((a, c_))
            stat['mest_razmetki'] += len(mesta)
            dobavleno = True
        if dobavleno:
            stat['parkovok_dobavleno'] += 1
    park_union = unary_union(zanyato_parkovkoy) if zanyato_parkovkoy else Polygon()

    # --- Поверхности растительности ---
    def vid_poverhnosti(tg):
        if tg.get('natural') == 'beach' or tg.get('natural') == 'sand':
            return PESOK
        if tg.get('landuse') == 'flowerbed':
            return KLUMBA
        if tg.get('natural') == 'grassland':
            return TRAVA
        if tg.get('natural') == 'scrub' or tg.get('landuse') == 'scrub':
            return KUSTY
        if tg.get('natural') == 'wood' or tg.get('landuse') == 'forest':
            return LES
        return None

    lesa = []
    for t, oid, tg, g in obyekty:
        vid = vid_poverhnosti(tg)
        if vid is None or g.geom_type not in ('Polygon', 'MultiPolygon'):
            continue
        stat[f'poverhnost_osm_{vid}'] += 1
        g = g.intersection(gorod)
        # Песок и трава не должны закрывать дорожки и дороги; лес как поверхность уже есть в игре, добавляем только недостающее.
        chist = vyrеzat(g, 0.2, 0.3, True)
        if not park_union.is_empty:
            chist = chist.difference(park_union)
        kuski = [p for p in partes(chist, 'Polygon') if p.area >= 4]
        if not kuski:
            continue
        if vid == LES:
            for p in partes(g, 'Polygon'):
                lesa.append(p)
            stat['lesov_dlya_derevev'] += 1
            continue
        for p in kuski:
            poverhnosti.append((vid, p, oid))
        stat[f'poverhnost_dobavleno_{vid}'] += 1
        if vid == KUSTY:
            lesa.append(('kust', kuski))

    # --- Деревья ---
    zapret = unary_union([
        I_dorogi.obedinenie(gorod.envelope, 0).buffer(1.5) if I_dorogi.geoms else Polygon(),
        I_doma.obedinenie(gorod.envelope, 0).buffer(1.0) if I_doma.geoms else Polygon(),
        I_dorozhki.obedinenie(gorod.envelope, 0).buffer(0.6) if I_dorozhki.geoms else Polygon(),
        park_union.buffer(0.5) if not park_union.is_empty else Polygon(),
        spawn.buffer(12),
    ])
    sushestv = STRtree(derevya_igry) if derevya_igry else None
    novye_pts = []
    novye_tree = None

    def svobodno(p, r):
        if zapret.contains(p):
            return False
        if sushestv is not None:
            for k in sushestv.query(p.buffer(3.0)):
                if derevya_igry[k].distance(p) < 3.0:
                    return False
        nonlocal novye_tree
        if novye_pts:
            if novye_tree is None or novye_tree_n[0] != len(novye_pts):
                novye_tree = STRtree(novye_pts)
                novye_tree_n[0] = len(novye_pts)
            for k in novye_tree.query(p.buffer(r)):
                if novye_pts[k].distance(p) < r:
                    return False
        return True

    novye_tree_n = [-1]

    def posadit(p, h, vid, r):
        nonlocal novye_tree
        if not svobodno(p, r):
            return False
        novye_pts.append(p)
        novye_tree = None
        (kusty if vid >= 2 else derevya).append((p.x, p.y, h, vid))
        return True

    # Лес: плотная посадка.
    for p in lesa:
        if isinstance(p, tuple):
            continue
        x0, z0, x1, z1 = p.bounds
        shag = 6.5
        z = z0 + shag / 2
        while z < z1:
            x = x0 + shag / 2
            while x < x1:
                q = Point(x + rng.uniform(-1.8, 1.8), z + rng.uniform(-1.8, 1.8))
                if p.contains(q):
                    hv = rng.random()
                    if hv < 0.18:
                        posadit(q, rng.uniform(1.2, 2.2), 2, 2.2)
                    else:
                        posadit(q, rng.uniform(8, 15), 1 if rng.random() < 0.35 else 0, 4.2)
                x += shag
            z += shag
    # Кустарник: кусты.
    for p in lesa:
        if not isinstance(p, tuple):
            continue
        for kus in p[1]:
            x0, z0, x1, z1 = kus.bounds
            shag = 5.0
            z = z0 + shag / 2
            while z < z1:
                x = x0 + shag / 2
                while x < x1:
                    q = Point(x + rng.uniform(-1.5, 1.5), z + rng.uniform(-1.5, 1.5))
                    if kus.contains(q):
                        posadit(q, rng.uniform(1.0, 2.0), 2, 2.4)
                    x += shag
                z += shag
    # Отдельные деревья и ряды.
    for t, oid, tg, g in obyekty:
        if tg.get('natural') == 'tree' and g.geom_type == 'Point':
            stat['derevev_osm'] += 1
            if not gorod.contains(g):
                continue
            vid = 1 if tg.get('leaf_type') == 'needleleaved' else 0
            try:
                h = float(str(tg.get('height', '')).split()[0].replace(',', '.'))
            except (ValueError, IndexError):
                h = rng.uniform(7, 12)
            if posadit(g, max(4, min(20, h)), vid, 2.5):
                stat['derevev_dobavleno'] += 1
        elif tg.get('natural') == 'tree_row' and g.geom_type in ('LineString', 'MultiLineString'):
            stat['ryadov_osm'] += 1
            dob = 0
            for l in partes(g.intersection(gorod), 'LineString'):
                s = 3.0
                while s < l.length - 1:
                    q = l.interpolate(s)
                    if posadit(q, rng.uniform(7, 11), 0, 3.0):
                        dob += 1
                    s += 7.0
            if dob:
                stat['ryadov_dobavleno'] += 1

    # --- Разметка по участкам ---
    sloi = defaultdict(lambda: {'p': [], 'l': [], 't': [], 'k': []})
    for vid, p, oid in poverhnosti:
        for i, j in kasillas(p):
            kus = p.intersection(caja_celda(i, j))
            for q in partes(kus, 'Polygon'):
                for tri in triangulos(q):
                    sloi[f'{i}_{j}']['p'].append([vid, tri])
    for a, c_ in razmetka:
        l = LineString([a, c_])
        for i, j in kasillas(l):
            for kus in partes(l.intersection(caja_celda(i, j)), 'LineString'):
                if kus.length > 0.3:
                    cc = list(kus.coords)
                    sloi[f'{i}_{j}']['l'].append([round(cc[0][0], 2), round(cc[0][1], 2), round(cc[-1][0], 2), round(cc[-1][1], 2)])
    for x, z, h, vid in derevya:
        i, j = celda(x, z)
        sloi[f'{i}_{j}']['t'].append([round(x, 2), round(z, 2), round(h, 1), vid])
    for x, z, h, vid in kusty:
        i, j = celda(x, z)
        sloi[f'{i}_{j}']['k'].append([round(x, 2), round(z, 2), round(h, 1), vid])

    vyhod = dist / 'pavlodar-pokrov'
    vyhod.mkdir(parents=True, exist_ok=True)
    for f in vyhod.glob('*.bin'):
        f.unlink()
    kletki = {}
    for cid, d in sorted(sloi.items()):
        soderzhimoe = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
        (vyhod / f'{cid}.bin').write_bytes(gzip.compress(soderzhimoe, mtime=0))
        kletki[cid] = hashlib.sha256(soderzhimoe).hexdigest()[:10]
    stat['derevev_lesa'] = sum(1 for d in derevya if True)
    manifest = {
        'source': 'OpenStreetMap contributors, Overpass API',
        'license': 'ODbL-1.0',
        'osm_timestamps': istochniki,
        'kinds': {'surface': {'0': 'parking', '1': 'sand', '2': 'grass', '3': 'forest', '4': 'scrub', '5': 'flowerbed'},
                  'plant': {'0': 'broadleaf', '1': 'conifer', '2': 'bush', '3': 'flowers'}},
        'counts': dict(stat),
        'trees': len(derevya), 'bushes': len(kusty), 'markings': len(razmetka),
        'cells': kletki,
    }
    (vyhod / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({k: v for k, v in manifest.items() if k != 'cells'}, ensure_ascii=False, indent=1))
    print('cells', len(kletki))


if __name__ == '__main__':
    main()
