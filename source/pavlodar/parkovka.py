"""Отдельный слой наземных парковок Павлодара.

Читает map-source/pavlodar_osm_parking.json.gz и пишет dist/pavlodar-parking/.
Дороги, dist/pavlodar/, compilar.py и relieve.js не меняет.
Первый выпуск: отдельные площадки в центре Павлодара.
Второй выпуск: площадки у торговых центров и основных улиц в других частях города.
Придорожные карманы (parking=street_side / lane / on_street) не входят.

Запуск из корня репозитория:
    python3 source/pavlodar/parkovka.py
"""
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import math

RAIZ = Path(__file__).resolve().parents[2]
LAT, LON = 52.2845, 76.9414
OX, OZ = 40000.0, 40000.0
SX = 111320 * math.cos(math.radians(LAT))
SZ = 111320.0

# Окно центра: Сатпаева, ЦУМ, City Centre и ближайшие отдельные площадки.
OKNO = (39450.0, 39050.0, 41000.0, 40700.0)
NE_NAZEMNYE = {'underground', 'multi-storey', 'rooftop', 'sheds', 'carports', 'garage_boxes'}
PRIDOROZHNYE = {'street_side', 'lane', 'on_street', 'on_kerb', 'half_on_kerb'}

# Отдельные площадки с достаточной свободной площадью.
# 1173381673 у City Centre: парковка по обе стороны внутреннего проезда.
VYBRANY = {
    355267625, 436113607, 436114647, 842201402,
    356710982, 1175259282, 1533313035, 1538316838, 1533348885,
}
# Вторая очередь: площадки у торговых центров и основных улиц.
VTORAYA = {
    1538460595, 339315867, 390812399, 420886897, 169862101,
    169862099, 390812398, 390812400, 397806024, 1466980279,
    605260807, 1562190095, 1594540167, 1476427773, 1563004099,
    1562190180, 1562190185, 171585068, 1562255744, 532002360,
    1466527144, 390854383, 1579660095, 1562190053, 1505852964,
}
VYBRANY |= VTORAYA
KOSYE = set()
CITY_CENTRE_PARKING = 1173381673
VYBRANY.add(CITY_CENTRE_PARKING)


def proyectar(lon, lat):
    return (OX + (lon - LON) * SX, OZ - (lat - LAT) * SZ)


def celda_de(x, z):
    return f"{round(x / 256)}_{round((z + 115) / 256)}"


def kolco(e):
    pts = [proyectar(p['lon'], p['lat']) for p in e.get('geometry', [])]
    if len(pts) >= 4 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def ploshchad(pts):
    s = 0.0
    for i, (x, z) in enumerate(pts):
        x2, z2 = pts[(i + 1) % len(pts)]
        s += x * z2 - x2 * z
    return abs(s) * 0.5


def vnutri(x, z, pts):
    si = False
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / ((z2 - z1) or 1e-15) + x1:
            si = not si
    return si


def dlinneyshaya(pts):
    luchshaya = None
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        L = math.hypot(x2 - x1, z2 - z1)
        if luchshaya is None or L > luchshaya[0]:
            luchshaya = (L, math.atan2(z2 - z1, x2 - x1))
    return luchshaya[1]


_KLETKI = {}


def kletka(cid):
    if cid not in _KLETKI:
        f = RAIZ / 'dist' / 'pavlodar' / f'{cid}.bin'
        _KLETKI[cid] = json.loads(gzip.open(f, 'rb').read()) if f.exists() else [[], [], [], [], []]
    return _KLETKI[cid]


def ramka(p):
    xs = [a[0] for a in p]
    zs = [a[1] for a in p]
    return min(xs), min(zs), max(xs), max(zs)


def ryadom(a, b, m=0):
    return not (a[2] + m < b[0] or b[2] + m < a[0] or a[3] + m < b[1] or b[3] + m < a[1])


def rasstoyanie(x, z, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    l = dx * dx + dz * dz
    t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) if l else 0
    return math.hypot(x - a[0] - t * dx, z - a[1] - t * dz)


def vnutrenniy(v, pts):
    if v[2] != 'Проезд' or v[1] > 1 or (len(v) > 6 and v[6]):
        return False
    inside = 0
    r = v[3]
    for a, b in zip(r, r[1:]):
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, math.ceil(l))
        for k in range(n):
            t = (k + .5) / n
            if vnutri(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, pts):
                inside += l / n
    return inside >= 3


def okruzhenie(pts, cid):
    bounds = ramka(pts)
    i, j = map(int, cid.split('_'))
    roads, buildings, walks, pavers = [], [], [], []
    extra = {'roads': [], 'buildings': [], 'walks': [], 'pavers': []}
    for a in range(i - 1, i + 2):
        for b in range(j - 1, j + 2):
            other = f'{a}_{b}'
            d = kletka(other)
            groups = [
                ('roads', roads, [v for v in d[0] if len(v[3]) >= 2], 12, lambda v: v[3]),
                ('buildings', buildings, [v[3] for v in d[1] if len(v[3]) >= 3], 1, lambda p: p),
                ('walks', walks, [p for p in d[4] if len(p) >= 3], 1, lambda p: p),
                ('pavers', pavers, [v[1] for v in d[2] if v[0] == 5 and len(v[1]) >= 3], 1, lambda p: p),
            ]
            for key, target, items, margin, geom in groups:
                for item in items:
                    if ryadom(ramka(geom(item)), bounds, margin):
                        target.append(item)
                        if other != cid:
                            extra[key].append(item)
    return roads, buildings, walks + pavers, extra


def razmetka(pts, roads, buildings, walks):
    """Параллельные ряды мест 2.7 × 5 м; выбираем вариант с наибольшим числом линий."""
    SHIR, GLUB = 2.7, 5.0
    bounds = ramka(pts)
    obstacles = [(ramka(p), p) for p in buildings + walks]
    roadboxes = [(ramka(v[3]), v) for v in roads if not (len(v) > 6 and v[6])]

    def free(x, z):
        if not vnutri(x, z, pts):
            return False
        for b, p in obstacles:
            if b[0] <= x <= b[2] and b[1] <= z <= b[3] and vnutri(x, z, p):
                return False
        for b, v in roadboxes:
            r = v[0] / 100 + .25
            if b[0] - r <= x <= b[2] + r and b[1] - r <= z <= b[3] + r:
                q = v[3]
                if any(rasstoyanie(x, z, q[k - 1], q[k]) < r for k in range(1, len(q))):
                    return False
        return True

    cache = {}

    def classify(a, b):
        key = tuple(round(v, 3) for v in (*a, *b))
        if key not in cache:
            best = (0, 0)
            start = None
            n = 20
            for k in range(n + 2):
                t = min(k, n) / n
                ok = k <= n and free(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                if ok and start is None:
                    start = t
                if not ok and start is not None:
                    end = (k - 1) / n
                    if end - start > best[1] - best[0]:
                        best = (start, end)
                    start = None
            cache[key] = best
        return cache[key]

    base = dlinneyshaya(pts)
    internal = [v for v in roads if vnutrenniy(v, pts)]
    angles = [base, base + math.pi / 2]
    cx, cz = (bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2
    best_score, best_lines = -1, []

    for ang in angles:
        u = (math.cos(ang), math.sin(ang))
        n = (-u[1], u[0])

        def point(s, t):
            return cx + u[0] * s + n[0] * t, cz + u[1] * s + n[1] * t

        ss = [(x - cx) * u[0] + (z - cz) * u[1] for x, z in pts]
        tt = [(x - cx) * n[0] + (z - cz) * n[1] for x, z in pts]
        s0, s1, t0, t1 = min(ss), max(ss), min(tt), max(tt)

        def row(t, sign, sa=None, sb=None):
            result = []
            sa = s0 if sa is None else max(s0, sa)
            sb = s1 if sb is None else min(s1, sb)
            count = int((sb - sa - .8) / SHIR)
            if count < 1:
                return result
            start = (sa + sb) / 2 - count * SHIR / 2
            for k in range(count + 1):
                s = start + k * SHIR
                f0, f1 = classify(point(s, t), point(s, t + sign * GLUB))
                if (f1 - f0) * GLUB >= 3.2:
                    result.append((s, t + sign * GLUB * f0, t + sign * GLUB * f1))
            return result

        outer = [row(t0 + .4, 1)]
        if t1 - t0 >= 2 * GLUB + 4:
            outer.append(row(t1 - .4, -1))

        along = []
        seen = set()
        for v in internal:
            q = v[3]
            for a, b in zip(q, q[1:]):
                dx, dz = b[0] - a[0], b[1] - a[1]
                l = math.hypot(dx, dz)
                if l < 3 or abs((dx * u[0] + dz * u[1]) / l) <= .985:
                    continue
                ta = (a[0] - cx) * n[0] + (a[1] - cz) * n[1]
                tb = (b[0] - cx) * n[0] + (b[1] - cz) * n[1]
                tc = round((ta + tb) / 2, 1)
                key = (tc, v[0])
                if key in seen:
                    continue
                seen.add(key)
                offset = v[0] / 100 + .45
                for sign in (-1, 1):
                    along.append(row(tc + sign * offset, sign))

        # Дополнительные ряды, если края площадки заняты тротуаром.
        shifted = []
        shift = 2.0
        while shift < max(2.01, t1 - t0 - GLUB):
            shifted.append(row(t0 + shift, 1))
            shift += 2.0

        candidates = [along + outer, outer + along, outer]
        for r in shifted:
            candidates.append(along + outer + [r])
            candidates.append(outer + [r])

        for ci, rows in enumerate(candidates):
            chosen = []
            for r in rows:
                for line in r:
                    s, ta, tb = line
                    conflict = False
                    lo, hi = min(ta, tb), max(ta, tb)
                    for cs, c0, c1 in chosen:
                        overlap = min(hi, max(c0, c1)) - max(lo, min(c0, c1))
                        if overlap > .3 and abs(cs - s) < SHIR - .05:
                            conflict = True
                            break
                    if not conflict:
                        chosen.append(line)

            final = []
            for idx, (s, ta, tb) in enumerate(chosen):
                for jdx, (cs, c0, c1) in enumerate(chosen):
                    if idx == jdx:
                        continue
                    if abs(abs(cs - s) - SHIR) < .12 and min(max(ta, tb), max(c0, c1)) - max(min(ta, tb), min(c0, c1)) >= 3:
                        final.append((s, ta, tb))
                        break
            score = sum(abs(tb - ta) for _, ta, tb in final)
            if ci == 0 and along:
                score *= 1.08
            if score > best_score:
                best_score = score
                best_lines = []
                for s, ta, tb in final:
                    a, b = point(s, ta), point(s, tb)
                    best_lines.append([round(a[0], 2), round(a[1], 2), round(b[0], 2), round(b[1], 2)])
    return best_lines


def zapasnaya_razmetka(pts, roads, buildings, walks):
    """Дополнительный поиск мест для новой площадки, если основной ряд занят тротуаром."""
    bounds = ramka(pts)
    obs = [(ramka(p), p) for p in buildings + walks]
    rd = [(ramka(v[3]), v) for v in roads if not (len(v) > 6 and v[6])]

    def free(x, z):
        if not vnutri(x, z, pts):
            return False
        for b, p in obs:
            if b[0] <= x <= b[2] and b[1] <= z <= b[3] and vnutri(x, z, p):
                return False
        for b, v in rd:
            r = v[0] / 100 + .3
            if b[0] - r <= x <= b[2] + r and b[1] - r <= z <= b[3] + r:
                q = v[3]
                if any(rasstoyanie(x, z, q[k - 1], q[k]) < r for k in range(1, len(q))):
                    return False
        return True

    base = dlinneyshaya(pts)
    best = []
    for ang in (base, base + math.pi / 2):
        ux, uz = math.cos(ang), math.sin(ang)
        nx, nz = -uz, ux
        ss = [x * ux + z * uz for x, z in pts]
        ts = [x * nx + z * nz for x, z in pts]
        s0, s1, t0, t1 = min(ss), max(ss), min(ts), max(ts)
        chosen = []
        t = t0 + .5
        while t + 4 <= t1 + .01:
            row = []
            run = []
            cache = {}

            def line_ok(s):
                key = round(s, 3)
                if key not in cache:
                    cache[key] = all(free((s * ux) + tt * nx, s * uz + tt * nz)
                                     for tt in (t + k * .25 for k in range(17)))
                return cache[key]

            s = s0 + .5
            while s <= s1 - .5:
                if line_ok(s):
                    run.append(s)
                else:
                    if len(run) > len(row):
                        row = run
                    run = []
                s += 1.35
            if len(run) > len(row):
                row = run
            if len(row) >= 3:
                for s in row[::2]:
                    chosen.append([round(s * ux + t * nx, 2), round(s * uz + t * nz, 2),
                                   round(s * ux + (t + 4) * nx, 2), round(s * uz + (t + 4) * nz, 2)])
                t += 10
            else:
                t += 1
        if len(chosen) > len(best):
            best = chosen
    return best


def razmetka_city_centre(pts, roads, buildings, walks):
    """Два ряда мест по сторонам проезда перед City Centre; шаг совпадает с местами личных машин."""
    a, b = (39953.3, 40039.3), (39957.9, 40106.1)
    dx, dz = b[0] - a[0], b[1] - a[1]
    l = math.hypot(dx, dz)
    ux, uz = dx / l, dz / l
    # Восточная нормаль.
    ex, ez = uz, -ux

    def free(x, z):
        if not vnutri(x, z, pts):
            return False
        if any(vnutri(x, z, p) for p in buildings + walks):
            return False
        for v in roads:
            if len(v) > 6 and v[6]:
                continue
            if any(rasstoyanie(x, z, q, r) < v[0] / 100 + .30 for q, r in zip(v[3], v[3][1:])):
                return False
        return True

    # Границы между существующими местами личных автомобилей.
    z0 = (40053.28 + 40056.48) / 2
    t0 = (z0 - a[1]) / uz
    lines = []
    for side in (-1, 1):
        for k in range(-8, 23):
            t = t0 + k * 3.2
            # Сохраняем небольшие проходы для пешеходов через площадку.
            cx, cz = a[0] + ux * t, a[1] + uz * t
            samples = []
            off = 2.15
            while off <= 8.8:
                x, z = cx + side * ex * off, cz + side * ez * off
                if not free(x, z):
                    break
                samples.append((x, z))
                if off >= 7.15:
                    break
                off += .1
            if len(samples) >= 33:
                x0, y0 = samples[0]
                x1, y1 = samples[-1]
                lines.append([round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)])
    return lines


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--dist', type=Path, default=RAIZ / 'dist')
    ap.add_argument('--map-source', type=Path, default=RAIZ / 'map-source')
    args = ap.parse_args()
    syrye = json.loads(gzip.open(args.map_source / 'pavlodar_osm_parking.json.gz', 'rt', encoding='utf-8').read())
    loty = []
    propushcheno = {'ne_nazemnye': 0, 'pridorozhnye': 0, 'vne_okna': 0, 'ne_polygon': 0}
    for e in syrye['elements']:
        tg = e.get('tags', {})
        if tg.get('amenity') != 'parking' or e.get('type') != 'way':
            continue
        vid = tg.get('parking')
        if vid in NE_NAZEMNYE or tg.get('location') == 'underground':
            propushcheno['ne_nazemnye'] += 1
            continue
        if vid in PRIDOROZHNYE:
            propushcheno['pridorozhnye'] += 1
            continue
        pts = kolco(e)
        if len(pts) < 3 or ploshchad(pts) < 40:
            propushcheno['ne_polygon'] += 1
            continue
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        x0, z0, x1, z1 = OKNO
        if e['id'] not in VTORAYA and not (x0 <= cx <= x1 and z0 <= cz <= z1):
            propushcheno['vne_okna'] += 1
            continue
        if e['id'] not in VYBRANY:
            propushcheno['ne_vybrany'] = propushcheno.get('ne_vybrany', 0) + 1
            continue
        cid = celda_de(cx, cz)
        roads, buildings, walks, extra = okruzhenie(pts, cid)
        bordyury = None
        if e['id'] in VTORAYA:
            bordyury = []
            i, j = map(int, cid.split('_'))
            for a in range(i - 1, i + 2):
                for b in range(j - 1, j + 2):
                    other = f'{a}_{b}'
                    for line in kletka(other)[4]:
                        if len(line) < 2 or not ryadom(ramka(line), ramka(pts), 3):
                            continue
                        if other != cid:
                            extra.setdefault('curbs', []).append(line)
                        for u, v in zip(line, line[1:]):
                            dx, dz = v[0] - u[0], v[1] - u[1]
                            l = math.hypot(dx, dz)
                            if l < .02:
                                continue
                            nx, nz = -dz / l * 2.57, dx / l * 2.57
                            strip = [u, v, [v[0] + nx, v[1] + nz], [u[0] + nx, u[1] + nz]]
                            if ryadom(ramka(strip), ramka(pts)):
                                bordyury.append(strip)
            walks = walks + bordyury
        city_extra = None
        if e['id'] == CITY_CENTRE_PARKING:
            city_extra = extra
            pavers = [p for p in kletka(cid)[2] if p[0] == 5 and len(p[1]) >= 3]
            walks = [p[1] for p in pavers] + extra['pavers']
            i, j = map(int, cid.split('_'))
            for a in range(i - 1, i + 2):
                for b in range(j - 1, j + 2):
                    other = f'{a}_{b}'
                    for line in kletka(other)[4]:
                        if len(line) < 2 or not ryadom(ramka(line), ramka(pts), 3):
                            continue
                        if other != cid:
                            extra.setdefault('curbs', []).append(line)
                        for u, v in zip(line, line[1:]):
                            dx, dz = v[0] - u[0], v[1] - u[1]
                            l = math.hypot(dx, dz)
                            if l < .02:
                                continue
                            nx, nz = -dz / l * 2.57, dx / l * 2.57
                            walks.append([u, v, [v[0] + nx, v[1] + nz], [u[0] + nx, u[1] + nz]])
            lines = razmetka_city_centre(pts, roads, buildings, walks)
        else:
            lines = razmetka(pts, roads, buildings, walks)
        if bordyury is not None and len(lines) < 3:
            lines = zapasnaya_razmetka(pts, roads, buildings, walks)
        lot = {
            'id': e['id'],
            'poly': [[round(x, 2), round(z, 2)] for x, z in pts],
            'lines': lines,
            'kosaya': e['id'] in KOSYE,
        }
        if bordyury is not None:
            lot['bordyury'] = True
        if city_extra is not None:
            lot['tolkoBordyury'] = True
        if any(extra.values()):
            lot['extra'] = extra
        loty.append(lot)
    loty.sort(key=lambda l: l['id'])
    celdas = {}
    for lot in loty:
        cx = sum(p[0] for p in lot['poly']) / len(lot['poly'])
        cz = sum(p[1] for p in lot['poly']) / len(lot['poly'])
        celdas.setdefault(celda_de(cx, cz), {'lots': []})['lots'].append(lot)

    vyhod = args.dist / 'pavlodar-parking'
    vyhod.mkdir(parents=True, exist_ok=True)
    for f in vyhod.glob('*.json'):
        f.unlink()
    indeks = {}
    for cid, d in sorted(celdas.items()):
        raw = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
        (vyhod / f'{cid}.json').write_bytes(raw)
        indeks[cid] = hashlib.sha256(raw).hexdigest()[:10]
    manifest = {
        'version': 1,
        'source': 'OpenStreetMap contributors, Overpass API',
        'license': 'ODbL-1.0',
        'osm_timestamp': syrye.get('osm3s', {}).get('timestamp_osm_base'),
        'scope': 'отдельные площадки в Павлодаре; придорожные карманы не входят',
        'lots': [l['id'] for l in loty],
        'skipped': propushcheno,
        'cells': indeks,
    }
    (vyhod / 'indice.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({k: manifest[k] for k in ('lots', 'skipped', 'cells')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
