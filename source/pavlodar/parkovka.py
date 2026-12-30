"""Отдельный слой наземных парковок Павлодара.

Читает map-source/pavlodar_osm_parking.json.gz и пишет dist/pavlodar-parking/.
Дороги, dist/pavlodar/, compilar.py и relieve.js не меняет.
Первый выпуск: отдельные площадки у Сатпаева, ЦУМа и City Centre.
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

# Окно первого выпуска: Сатпаева, ЦУМ, City Centre и площадки суда севернее Кривенко.
OKNO = (39880.0, 39860.0, 40220.0, 40460.0)
NE_NAZEMNYE = {'underground', 'multi-storey', 'rooftop', 'sheds', 'carports', 'garage_boxes'}
PRIDOROZHNYE = {'street_side', 'lane', 'on_street', 'on_kerb', 'half_on_kerb'}

# Косая постановка перед City Centre (спутник satpaeva/B, ряды под углом).
KOSYE = {1173381673}
# Площадки суда у Кривенко в этом выпуске почти целиком закрыты дорогой и тротуаром.
# Оставляем их следующему выпуску парковок.
OTLOZHENY = {355267625, 355267640}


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


def razmetka(pts, kosaya):
    """Линии мест. Шаг 2.6 м, глубина 5 м. Косые — под 60° к длинной стороне."""
    SHIR, GLUB = 2.6, 5.0
    ugol = dlinneyshaya(pts)
    u = (math.cos(ugol), math.sin(ugol))
    n = (-u[1], u[0])
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    ss = [(x - cx) * u[0] + (z - cz) * u[1] for x, z in pts]
    tt = [(x - cx) * n[0] + (z - cz) * n[1] for x, z in pts]
    s0, s1, t0, t1 = min(ss), max(ss), min(tt), max(tt)

    def tochka(s, t):
        return (cx + u[0] * s + n[0] * t, cz + u[1] * s + n[1] * t)

    linii = []
    naklon = math.radians(60) if kosaya else math.pi / 2
    # Сдвиг вдоль ряда из-за косой постановки.
    sdvin = GLUB / math.tan(naklon) if kosaya else 0.0

    def ryad(t_kray, znak):
        s = s0 + 0.5
        posled = None
        while s + SHIR <= s1 - 0.4:
            a = tochka(s, t_kray)
            b = tochka(s + sdvin * znak, t_kray + znak * GLUB)
            if vnutri(*a, pts) and vnutri(*b, pts):
                linii.append([round(a[0], 2), round(a[1], 2), round(b[0], 2), round(b[1], 2)])
                posled = s + SHIR
            s += SHIR
        if posled is not None:
            a = tochka(posled, t_kray)
            b = tochka(posled + sdvin * znak, t_kray + znak * GLUB)
            if vnutri(*a, pts) and vnutri(*b, pts):
                linii.append([round(a[0], 2), round(a[1], 2), round(b[0], 2), round(b[1], 2)])

    shirina = t1 - t0
    if shirina >= 2 * GLUB + 4.0:
        ryad(t0 + 0.35, 1)
        ryad(t1 - 0.35, -1)
    elif shirina >= GLUB + 1.2:
        ryad(t0 + 0.35, 1)
    return linii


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
        if e['id'] in OTLOZHENY:
            propushcheno['otlozheny'] = propushcheno.get('otlozheny', 0) + 1
            continue
        pts = kolco(e)
        if len(pts) < 3 or ploshchad(pts) < 40:
            propushcheno['ne_polygon'] += 1
            continue
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        x0, z0, x1, z1 = OKNO
        if not (x0 <= cx <= x1 and z0 <= cz <= z1):
            propushcheno['vne_okna'] += 1
            continue
        loty.append({
            'id': e['id'],
            'poly': [[round(x, 2), round(z, 2)] for x, z in pts],
            'lines': razmetka(pts, e['id'] in KOSYE),
            'kosaya': e['id'] in KOSYE,
        })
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
        'scope': 'отдельные площадки у Сатпаева, ЦУМа и City Centre; придорожные карманы не входят',
        'lots': [l['id'] for l in loty],
        'skipped': propushcheno,
        'cells': indeks,
    }
    (vyhod / 'indice.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({k: manifest[k] for k in ('lots', 'skipped', 'cells')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
