#!/usr/bin/env python3
"""Генератор отдельного ландшафтного слоя Павлодара (dist/pavlodar-paisaje/).

Читает свежие выгрузки OSM (map-source/) и проекцию из dist/pavlodar/manifest.json.
Часть 1: центральный участок набережной Иртыша (~650 м, ул. Естая — ул. Каирбаева) —
дорожки и светлая плитка после ремонта 2024–2025 гг., чёрные ажурные ограждения
с медными шарами, белые перголы с зеленью, нижняя дорожка вдоль пляжа, клумбы,
фонтанные чаши, кустарники, деревья и скамейки. Без перепадов высоты и лестниц
(лестницы и террасы — после включения общего рельефа altura()).
"""
import argparse
import gzip
import hashlib
import json
import math
import random
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]

# Центральный участок набережной Иртыша: ул. Каирбаева (z~39740) — ул. Естая (z~40400)
ZONA_CENTRO = (39540.0, 39735.0, 39825.0, 40405.0)

# Ширина нижней аллеи и верхней аллеи — приблизительная (по фото), м.
NIZH_W = 5.0
VERH_W = 5.4


def celda_de(x: float, z: float) -> str:
    return f"{round(x / 256)}_{round((z + 115) / 256)}"


def leer_gz(ruta: Path) -> dict:
    with gzip.open(ruta, "rt", encoding="utf-8") as f:
        return json.load(f)


def en_poligono(x: float, z: float, poly: list[tuple[float, float]]) -> bool:
    dentro = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[j]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az + 1e-12) + ax:
            dentro = not dentro
        j = i
    return dentro


def dist_seg(px: float, pz: float, ax: float, az: float, bx: float, bz: float) -> float:
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    if l2 < 1e-9:
        return math.hypot(px - ax, pz - az)
    t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / l2))
    return math.hypot(px - (ax + t * dx), pz - (az + t * dz))


def dist_polilinea(px: float, pz: float, pts: list[list[float]]) -> float:
    best = 1e9
    for i in range(1, len(pts)):
        d = dist_seg(px, pz, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])
        if d < best:
            best = d
    return best


def dist_borde_poligono(px: float, pz: float, poly: list[tuple[float, float]]) -> float:
    best = 1e9
    n = len(poly)
    for i in range(n):
        a = poly[i]
        b = poly[(i + 1) % n]
        d = dist_seg(px, pz, a[0], a[1], b[0], b[1])
        if d < best:
            best = d
    return best


def r1(v: float) -> float:
    return round(v, 2)


def partir_polilinea(pts: list[list[float]], paso: float = 40.0) -> list[list[list[float]]]:
    """Разбивает длинную полилинию на короткие отрезки для аккуратной раскладки по клеткам."""
    out = []
    for i in range(1, len(pts)):
        ax, az = pts[i - 1]
        bx, bz = pts[i]
        dist = math.hypot(bx - ax, bz - az)
        n = max(1, math.ceil(dist / paso))
        for k in range(n):
            t0, t1 = k / n, (k + 1) / n
            out.append([[r1(ax + (bx - ax) * t0), r1(az + (bz - az) * t0)],
                        [r1(ax + (bx - ax) * t1), r1(az + (bz - az) * t1)]])
    return out


def construir_na_berezhnaya_centro(proj: dict, map_source: Path) -> dict[str, dict]:
    ox = proj["offset_x"]
    oz = proj["offset_z"]
    olon = proj["origin_lon"]
    olat = proj["origin_lat"]
    mlon = proj["meters_per_degree_lon"]
    mlat = proj["meters_per_degree_lat"]

    def to_xz(lon: float, lat: float) -> tuple[float, float]:
        return (ox + (lon - olon) * mlon, oz - (lat - olat) * mlat)

    x0, z0, x1, z1 = ZONA_CENTRO
    celdas: dict[str, dict] = {}

    def bolsa(cid: str) -> dict:
        if cid not in celdas:
            celdas[cid] = {
                "barandas": [],
                "pergolas": [],
                "senderos": [],
                "fuentes": [],
                "canteros": [],
                "arbustos": [],
                "arboles": [],
                "bancas": [],
            }
        return celdas[cid]

    # Коридоры будущих лестниц из OSM (оставляем свободными от деревьев, кустов и оград)
    corredores_steps: list[list[list[float]]] = []
    relief_path = map_source / "pavlodar_osm_relief.json.gz"
    if relief_path.exists():
        for el in leer_gz(relief_path).get("elements", []):
            if (el.get("tags") or {}).get("highway") != "steps" or not el.get("geometry"):
                continue
            pts = [[r1(p[0]), r1(p[1])] for p in (to_xz(g["lon"], g["lat"]) for g in el["geometry"])]
            mx = sum(p[0] for p in pts) / len(pts)
            mz = sum(p[1] for p in pts) / len(pts)
            if x0 <= mx <= x1 and z0 <= mz <= z1:
                corredores_steps.append(pts)

    # 1. Чёрное ажурное ограждение с медными шарами (фото 03, 04, 09, 13).
    # Нижнее ограждение — вдоль западной кромки нижней аллеи OSM 1175113464 (+ продолжение
    # 390862893 на юг), в ~0,6 м от края плитки, между аллеей и велодорожкой 436113615.
    # Разрывы у поперечных проходов, центральной площади и лестниц.
    nizh = [[39671.0, 39743.0], [39666.0, 39760.0], [39664.0, 39767.0], [39663.0, 39774.0], [39667.0, 39845.0],
            [39669.0, 39877.0], [39670.0, 39898.0], [39671.0, 39921.0], [39673.0, 39950.0], [39674.0, 39994.0],
            [39675.0, 40014.0], [39677.0, 40140.0], [39675.0, 40212.0], [39660.0, 40335.0], [39650.0, 40405.0]]
    verh = [[39732.0, 39794.0], [39728.0, 39830.0], [39721.0, 39877.0], [39722.0, 39896.0], [39723.0, 39912.0],
            [39723.0, 39918.0], [39723.0, 39930.0], [39726.0, 39983.0], [39726.0, 39992.0], [39733.0, 40004.0],
            [39736.0, 40053.0], [39733.0, 40096.0], [39730.0, 40145.0], [39725.0, 40197.0], [39721.0, 40240.0],
            [39711.0, 40306.0]]

    def storona(pts, stor, otstup):
        out = []
        n = len(pts)
        for i in range(n):
            ax, az = pts[max(0, i - 1)]
            bx, bz = pts[min(n - 1, i + 1)]
            dx, dz = bx - ax, bz - az
            L = math.hypot(dx, dz) or 1.0
            out.append([pts[i][0] + dz / L * otstup * stor, pts[i][1] - dx / L * otstup * stor])
        return out

    def vyrezat(line, z_ot, z_do):
        """Части ломаной вне полосы z_ot..z_do."""
        kuski, tek = [], []
        for i in range(1, len(line)):
            a, b = line[i - 1], line[i]
            ts = [0.0, 1.0]
            for zc in (z_ot, z_do):
                if (a[1] - zc) * (b[1] - zc) < 0:
                    ts.append((zc - a[1]) / (b[1] - a[1]))
            ts.sort()
            for k in range(1, len(ts)):
                ta, tb = ts[k - 1], ts[k]
                pa = [a[0] + (b[0] - a[0]) * ta, a[1] + (b[1] - a[1]) * ta]
                pb = [a[0] + (b[0] - a[0]) * tb, a[1] + (b[1] - a[1]) * tb]
                zm = (pa[1] + pb[1]) * 0.5
                if z_ot <= zm <= z_do:
                    if len(tek) >= 2:
                        kuski.append(tek)
                    tek = []
                else:
                    if not tek:
                        tek = [pa]
                    tek.append(pb)
        if len(tek) >= 2:
            kuski.append(tek)
        return kuski

    def sever_yug(pts):
        return pts if pts[0][1] <= pts[-1][1] else pts[::-1]

    def razryvy(line, polosy):
        kuski = [line]
        for z_ot, z_do in polosy:
            novye = []
            for kus in kuski:
                novye.extend(vyrezat(kus, z_ot, z_do))
            kuski = novye
        return kuski

    nizh_s = sever_yug(nizh)
    verh_s = sever_yug(verh)
    barandas_def = [
        {"pts": [[r1(x), r1(z)] for x, z in kus], "estilo": "ribera"}
        for kus in razryvy(storona(nizh_s, -1, NIZH_W * 0.5 + 0.6),
                           [(39730.0, 39766.0), (39841.0, 39849.0), (39870.0, 39927.0), (39946.0, 39955.0), (40010.0, 40020.0)])
    ]
    barandas_def += [
        {"pts": [[r1(x), r1(z)] for x, z in kus], "estilo": "terraza"}
        for kus in razryvy(storona(verh_s, -1, VERH_W * 0.5 + 0.6),
                           [(39730.0, 39790.0), (39869.0, 39880.0), (39892.0, 39902.0), (39914.0, 39924.0), (39987.0, 40008.0), (40022.0, 40200.0)])
    ]
    for bar in barandas_def:
        for seg in partir_polilinea(bar["pts"], 36.0):
            mx = (seg[0][0] + seg[1][0]) * 0.5
            mz = (seg[0][1] + seg[1][1]) * 0.5
            bolsa(celda_de(mx, mz))["barandas"].append({"pts": seg, "estilo": bar["estilo"]})

    # 2. Знаковые белые перголы с вьющейся зеленью (фото 09 / 03-photo-2-pergola.jpg)
    # Вдоль восточной (парковой) стороны нижней аллеи, колонны вне плитки. Положение вдоль аллеи приблизительное.
    pergolas_def = [
        {"x0": 39671.6, "z0": 39776.0, "x1": 39670.4, "z1": 39824.0, "w": 4.2, "vanos": 8},
        {"x0": 39676.9, "z0": 39930.0, "x1": 39678.0, "z1": 39984.0, "w": 4.2, "vanos": 9},
    ]
    for pg in pergolas_def:
        mx = (pg["x0"] + pg["x1"]) * 0.5
        mz = (pg["z0"] + pg["z1"]) * 0.5
        bolsa(celda_de(mx, mz))["pergolas"].append(pg)

    # 3. Дорожки и светлая плитка после ремонта 2024–2025 гг. (фото 01, 02, 03, 08, 11)
    # tipo: "loseta" — светлая плитка.
    # Нижняя аллея — OSM 1175113464 (bicycle=designated, paving_stones) и её южное продолжение 390862893.
    # Верхняя аллея — OSM 390862903 и 390862926. Средняя дорожка — OSM 390862924.
    # Дорожку по велодорожке 436113615 не рисуем: она уже есть в данных города.
    senderos_def = [
        {"osm": [390862903, 390862926], "pts": [list(q) for q in verh], "w": VERH_W, "tipo": "loseta"},
        {"osm": [1175113464, 390862893], "pts": [list(q) for q in nizh] + [[39648.0, 40414.0], [39643.0, 40422.0]], "w": NIZH_W, "tipo": "loseta"},
        {"osm": [390862924], "pts": [[39699.0, 39750.0], [39690.0, 39769.0], [39688.0, 39775.0], [39687.0, 39780.0], [39691.0, 39875.0],
                 [39692.0, 39897.0], [39694.0, 39919.0], [39698.0, 39993.0]], "w": 3.2, "tipo": "loseta"},
    ]
    for s in senderos_def:
        for seg in partir_polilinea(s["pts"], 32.0):
            mx = (seg[0][0] + seg[1][0]) * 0.5
            mz = (seg[0][1] + seg[1][1]) * 0.5
            bolsa(celda_de(mx, mz))["senderos"].append({"pts": seg, "w": s["w"], "tipo": s["tipo"], "osm": s.get("osm", [])})

    # 4. Четыре фонтанные чаши центральной оси — контуры OSM amenity=fountain
    # 542083006, 542083007, 542083008, 542083009 (~17×10 м каждая).
    fuentes_def = []
    geo = map_source / "osm-embankment.geojson"
    if geo.exists():
        for f in json.loads(geo.read_text(encoding="utf-8")).get("features", []):
            pr = f.get("properties") or {}
            if pr.get("amenity") == "fountain" and pr.get("osm_id") in (542083006, 542083007, 542083008, 542083009):
                q = [to_xz(c[0], c[1]) for c in f["geometry"]["coordinates"][0]]
                xs = [a[0] for a in q]
                zs = [a[1] for a in q]
                fuentes_def.append({"osm": pr["osm_id"], "x": r1((min(xs) + max(xs)) * 0.5), "z": r1((min(zs) + max(zs)) * 0.5),
                                    "w": r1(max(xs) - min(xs)), "l": r1(max(zs) - min(zs))})
    if len(fuentes_def) != 4:
        raise SystemExit("нет контуров фонтанов 542083006..542083009 в map-source/osm-embankment.geojson")
    fuentes_def.sort(key=lambda q: q["osm"])
    for fn in fuentes_def:
        bolsa(celda_de(fn["x"], fn["z"]))["fuentes"].append(fn)

    # 5. Вытянутые клумбы с бордовым каменным бордюром и цветами (фото 08).
    # Места подобраны на газонах между дорожками, вне проходов и фонтанов.
    canteros_def = [
        {"x": 39707.0, "z": 39832.0, "w": 11.0, "l": 4.2, "ang": 0.0, "paleta": 0},
        {"x": 39706.0, "z": 39856.0, "w": 11.0, "l": 4.2, "ang": 0.0, "paleta": 1},
        {"x": 39715.6, "z": 39884.0, "w": 3.2, "l": 9.0, "ang": 0.0, "paleta": 1},
        {"x": 39715.6, "z": 39910.0, "w": 3.2, "l": 9.0, "ang": 0.0, "paleta": 0},
        {"x": 39688.0, "z": 40060.0, "w": 3.4, "l": 14.0, "ang": 0.0, "paleta": 0},
        {"x": 39688.0, "z": 40155.0, "w": 3.4, "l": 14.0, "ang": 0.0, "paleta": 1},
        {"x": 39680.0, "z": 40260.0, "w": 3.4, "l": 14.0, "ang": 0.1, "paleta": 0},
        {"x": 39712.0, "z": 40130.0, "w": 3.6, "l": 12.0, "ang": 0.0, "paleta": 1},
        {"x": 39704.0, "z": 40250.0, "w": 3.6, "l": 12.0, "ang": 0.1, "paleta": 0},
        {"x": 39698.0, "z": 40320.0, "w": 3.4, "l": 12.0, "ang": 0.1, "paleta": 1},
    ]
    for cn in canteros_def:
        bolsa(celda_de(cn["x"], cn["z"]))["canteros"].append(cn)

    # 6. Скамейки у края дорожек (не на газоне вдали и не на проходах)
    bancas_def = []

    def skameyka(line, z, stor, w, zapas=0.75):
        for i in range(1, len(line)):
            a, b = line[i - 1], line[i]
            if min(a[1], b[1]) - 0.01 <= z <= max(a[1], b[1]) + 0.01 and a[1] != b[1]:
                t = (z - a[1]) / (b[1] - a[1])
                x = a[0] + (b[0] - a[0]) * t
                dx, dz = b[0] - a[0], b[1] - a[1]
                L = math.hypot(dx, dz) or 1.0
                nx, nz = dz / L * stor, -dx / L * stor
                off = w * 0.5 + zapas
                # лицом к дорожке
                bancas_def.append([x + nx * off, z + nz * off, math.atan2(-nx, -nz)])
                return

    for z in (39800.0, 39814.0, 39828.0):
        skameyka(nizh_s, z, +1, NIZH_W)
    for z in (39932.0, 39944.0, 39960.0, 39974.0, 39988.0):
        # Западная сторона нижней аллеи занята ограждением — скамейки только с востока.
        skameyka(nizh_s, z, +1, NIZH_W)
    for z in (39800.0, 39816.0, 39840.0, 39848.0, 39862.0, 39934.0, 39950.0, 39966.0):
        skameyka(verh_s, z, +1, VERH_W)
    for z in range(40030, 40370, 31):
        skameyka(nizh_s, float(z), +1, NIZH_W)
        skameyka(verh_s, float(z), +1, VERH_W)
    for x, z, ang in bancas_def:
        bolsa(celda_de(x, z))["bancas"].append([r1(x), r1(z), r1(ang)])

    # 7. Кустарники и деревья внутри реальных полигонов OSM (landuse=grass, natural=wood, leisure=park)
    rng = random.Random(20261230)
    grass_polys: list[list[tuple[float, float]]] = []
    wood_polys: list[list[tuple[float, float]]] = []

    lu_path = map_source / "pavlodar_osm_landuse.json.gz"
    if lu_path.exists():
        for el in leer_gz(lu_path).get("elements", []):
            if (el.get("tags") or {}).get("landuse") != "grass" or not el.get("geometry"):
                continue
            pts = [to_xz(g["lon"], g["lat"]) for g in el["geometry"]]
            xs = [p[0] for p in pts]
            zs = [p[1] for p in pts]
            if max(xs) >= x0 and min(xs) <= x1 and max(zs) >= z0 and min(zs) <= z1:
                grass_polys.append(pts)

    nat_path = map_source / "pavlodar_osm_natural.json.gz"
    if nat_path.exists():
        for el in leer_gz(nat_path).get("elements", []):
            if (el.get("tags") or {}).get("natural") not in ("wood", "grassland") or not el.get("geometry"):
                continue
            pts = [to_xz(g["lon"], g["lat"]) for g in el["geometry"]]
            xs = [p[0] for p in pts]
            zs = [p[1] for p in pts]
            if max(xs) >= x0 and min(xs) <= x1 and max(zs) >= z0 and min(zs) <= z1:
                if (el.get("tags") or {}).get("natural") == "wood":
                    wood_polys.append(pts)
                else:
                    grass_polys.append(pts)

    def libre_steps(px: float, pz: float, margen: float) -> bool:
        for pts in corredores_steps:
            if dist_polilinea(px, pz, pts) < 3.5 + margen:
                return False
        return True

    def libre_senderos(px: float, pz: float, margen: float) -> bool:
        for s in senderos_def:
            if dist_polilinea(px, pz, s["pts"]) < s["w"] * 0.5 + margen:
                return False
        return True

    def libre_canteros(px: float, pz: float, margen: float) -> bool:
        for cn in canteros_def:
            if abs(px - cn["x"]) < cn["w"] * 0.5 + margen and abs(pz - cn["z"]) < cn["l"] * 0.5 + margen:
                return False
        return True

    puestos_arb: list[tuple[float, float]] = []
    for poly in grass_polys:
        xs = [p[0] for p in poly]
        zs = [p[1] for p in poly]
        px0, px1 = max(x0, min(xs)), min(x1, max(xs))
        pz0, pz1 = max(z0, min(zs)), min(z1, max(zs))
        # Кустарники вдоль краёв газонов
        gx = px0 + 1.5
        while gx < px1 - 1.0:
            gz = pz0 + 1.5
            while gz < pz1 - 1.0:
                jx = gx + rng.uniform(-1.6, 1.6)
                jz = gz + rng.uniform(-1.6, 1.6)
                if en_poligono(jx, jz, poly) and libre_steps(jx, jz, 1.5) and libre_senderos(jx, jz, 1.0) and libre_canteros(jx, jz, 1.2):
                    db = dist_borde_poligono(jx, jz, poly)
                    if 0.9 <= db <= 3.6 and rng.random() < 0.52:
                        bolsa(celda_de(jx, jz))["arbustos"].append(
                            [r1(jx), r1(jz), r1(rng.uniform(0.65, 1.15)), r1(rng.uniform(0.6, 1.1)), rng.randint(0, 2)]
                        )
                gz += 6.8
            gx += 6.8

        if px1 < 39660:
            continue
        gx = max(px0 + 2.5, 39665.0)
        while gx < px1 - 2.0:
            gz = pz0 + 2.5
            while gz < pz1 - 2.0:
                jx = gx + rng.uniform(-2.6, 2.6)
                jz = gz + rng.uniform(-2.6, 2.6)
                if 39868 <= jz <= 39926 and jx < 39740:
                    gz += 11.0
                    continue
                if en_poligono(jx, jz, poly) and dist_borde_poligono(jx, jz, poly) >= 2.0:
                    if libre_steps(jx, jz, 2.5) and libre_senderos(jx, jz, 2.0) and libre_canteros(jx, jz, 2.5):
                        if all((jx - ux) ** 2 + (jz - uz) ** 2 >= 42.0 for ux, uz in puestos_arb):
                            if rng.random() < 0.62:
                                tipo = 1 if (jx > 39695 and rng.random() < 0.45) else 0
                                alt = rng.uniform(8.5, 13.5) if tipo == 1 else rng.uniform(5.8, 9.2)
                                puestos_arb.append((jx, jz))
                                bolsa(celda_de(jx, jz))["arboles"].append([r1(jx), r1(jz), r1(alt), tipo])
                gz += 11.0
            gx += 11.0

    # Более плотная древесная зелень в полигонах natural=wood (в т.ч. южнее Кривенко до Естая)
    for poly in wood_polys:
        xs = [p[0] for p in poly]
        zs = [p[1] for p in poly]
        px0, px1 = max(x0, min(xs)), min(x1, max(xs))
        pz0, pz1 = max(z0, min(zs)), min(z1, max(zs))
        gx = px0 + 2.0
        while gx < px1 - 1.5:
            gz = pz0 + 2.0
            while gz < pz1 - 1.5:
                jx = gx + rng.uniform(-2.0, 2.0)
                jz = gz + rng.uniform(-2.0, 2.0)
                if en_poligono(jx, jz, poly) and libre_steps(jx, jz, 2.0) and libre_senderos(jx, jz, 2.0):
                    if all((jx - ux) ** 2 + (jz - uz) ** 2 >= 30.0 for ux, uz in puestos_arb):
                        tipo = 1 if rng.random() < 0.35 else 0
                        alt = rng.uniform(8.0, 12.5) if tipo == 1 else rng.uniform(6.0, 9.5)
                        puestos_arb.append((jx, jz))
                        bolsa(celda_de(jx, jz))["arboles"].append([r1(jx), r1(jz), r1(alt), tipo])
                gz += 8.2
            gx += 8.2

    # Кустарники не должны стоять внутри прохода перголы.
    for c in celdas.values():
        c["arbustos"] = [a for a in c["arbustos"] if all(
            dist_seg(a[0], a[1], pg["x0"], pg["z0"], pg["x1"], pg["z1"]) >= pg["w"] * 0.5 + 1.0 for pg in pergolas_def)]
        c["bancas"] = [b for b in c["bancas"] if all(
            dist_polilinea(b[0], b[1], br["pts"]) >= 1.3 for br in barandas_def)]

    return {k: v for k, v in celdas.items() if any(v.values())}



PARK_POLY_ID = 1189375468
PARK_PATHS = {
    1375034234: 2.4,
    1188400908: 2.4,
    1375034235: 2.4,
    1557622972: 2.4,
    1557622973: 2.4,
}


def stroit_park_vlyublennyh(proj: dict, map_source: Path) -> dict[str, dict]:
    """Парк влюблённых (OSM way 1189375468).

    Дорожки парка уже нарисованы игрой по OSM (красные дорожки зон типа 5), поэтому
    свою плитку здесь не кладём — иначе получится двойное покрытие. Ставим скамейки,
    фонари, арки-сердца и скульптуру пары рядом с линиями дорожек OSM.
    """
    ox, oz = proj["offset_x"], proj["offset_z"]
    olon, olat = proj["origin_lon"], proj["origin_lat"]
    mlon, mlat = proj["meters_per_degree_lon"], proj["meters_per_degree_lat"]

    def to_xz(lon, lat):
        return (ox + (lon - olon) * mlon, oz - (lat - olat) * mlat)

    geo = json.loads((map_source / "osm-embankment.geojson").read_text(encoding="utf-8"))
    park = None
    paths = []
    for f in geo.get("features", []):
        pr = f.get("properties") or {}
        gm = f.get("geometry") or {}
        if pr.get("osm_id") == PARK_POLY_ID and gm.get("type") == "Polygon":
            park = [to_xz(c[0], c[1]) for c in gm["coordinates"][0]]
        if pr.get("osm_id") in PARK_PATHS and gm.get("type") == "LineString":
            paths.append({"osm": pr["osm_id"], "w": PARK_PATHS[pr["osm_id"]],
                          "pts": [list(to_xz(c[0], c[1])) for c in gm["coordinates"]]})
    if park is None or len(paths) != len(PARK_PATHS):
        raise SystemExit("нет контура парка или дорожек Парка влюблённых в map-source/osm-embankment.geojson")

    # Круглое здание на юге парка (игровые данные, id 2075034236): центр и радиус с запасом.
    zdanie = (39792.3, 40182.2, 15.5)

    def v_zdanii(x, z, m=1.0):
        return math.hypot(x - zdanie[0], z - zdanie[1]) < zdanie[2] + m

    def na_dorozhke(x, z, m):
        return any(dist_polilinea(x, z, p["pts"]) < p["w"] * 0.5 + m for p in paths)

    def v_parke(x, z, m=1.0):
        return en_poligono(x, z, park) and dist_borde_poligono(x, z, park) >= m

    celdas: dict[str, dict] = {}

    def bolsa(cid):
        if cid not in celdas:
            celdas[cid] = {"bancas": [], "fonari": [], "arki": [], "skulptury": [], "derevyaPark": []}
        return celdas[cid]

    zanyato: list[tuple[float, float]] = []

    def svobodno(x, z, r):
        return all(math.hypot(x - a, z - b) >= r for a, b in zanyato)

    def vyborka(line, shag, sdvig):
        """Точки вдоль ломаной через shag метров, начиная с sdvig."""
        out = []
        ostatok = sdvig
        for i in range(1, len(line)):
            ax, az = line[i - 1]
            bx, bz = line[i]
            L = math.hypot(bx - ax, bz - az)
            if L < 1e-6:
                continue
            t = ostatok
            while t <= L:
                f = t / L
                out.append((ax + (bx - ax) * f, az + (bz - az) * f, (bx - ax) / L, (bz - az) / L))
                t += shag
            ostatok = t - L
        return out

    # Скамейки и фонари у края дорожек, лицом к дорожке.
    for p in paths:
        for x, z, ux, uz in vyborka(p["pts"], 17.0, 6.0):
            for stor in (1, -1):
                nx, nz = uz * stor, -ux * stor
                bx, bz = x + nx * (p["w"] * 0.5 + 1.1), z + nz * (p["w"] * 0.5 + 1.1)
                if v_parke(bx, bz, 1.2) and not v_zdanii(bx, bz) and not na_dorozhke(bx, bz, 0.9) and svobodno(bx, bz, 4.0):
                    bolsa(celda_de(bx, bz))["bancas"].append([r1(bx), r1(bz), r1(math.atan2(-nx, -nz))])
                    zanyato.append((bx, bz))
                    break
        for x, z, ux, uz in vyborka(p["pts"], 21.0, 14.0):
            for stor in (-1, 1):
                nx, nz = uz * stor, -ux * stor
                fx, fz = x + nx * (p["w"] * 0.5 + 0.9), z + nz * (p["w"] * 0.5 + 0.9)
                if v_parke(fx, fz, 0.8) and not v_zdanii(fx, fz, 0.5) and not na_dorozhke(fx, fz, 0.6) and svobodno(fx, fz, 3.0):
                    bolsa(celda_de(fx, fz))["fonari"].append([r1(fx), r1(fz)])
                    zanyato.append((fx, fz))
                    break

    # Арки-сердца над дорожками (фото 01). Место вдоль дорожки приблизительное.
    def tochka_na(osm, dolya):
        p = next(q for q in paths if q["osm"] == osm)
        pts = p["pts"]
        dliny = [math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) for i in range(1, len(pts))]
        cel = sum(dliny) * dolya
        for i, L in enumerate(dliny, 1):
            if cel <= L or i == len(dliny):
                f = cel / L if L else 0
                ax, az = pts[i - 1]
                bx, bz = pts[i]
                return ax + (bx - ax) * f, az + (bz - az) * f, math.atan2(bx - ax, bz - az), p["w"]
            cel -= L

    for osm, dolya in ((1375034235, 0.80), (1188400908, 0.62)):
        x, z, ang, w = tochka_na(osm, dolya)
        bolsa(celda_de(x, z))["arki"].append({"x": r1(x), "z": r1(z), "ang": r1(ang), "w": r1(w + 1.2), "osm": osm})

    # Скульптура пары (фото 04) на газоне у кольцевой дорожки. Место приблизительное.
    for sx, sz in ((39784.0, 40152.0), (39750.0, 40120.0), (39800.0, 40150.0), (39770.0, 40160.0)):
        if v_parke(sx, sz, 3.0) and not v_zdanii(sx, sz, 2.0) and not na_dorozhke(sx, sz, 3.0):
            bolsa(celda_de(sx, sz))["skulptury"].append([r1(sx), r1(sz), 0.0])
            zanyato.append((sx, sz))
            break

    # Сосны и ели парка (фото 02) на газонах, в стороне от дорожек и существующих деревьев игры.
    rng = random.Random(1189375468)
    xs = [q[0] for q in park]
    zs = [q[1] for q in park]
    posadki: list[tuple[float, float]] = []
    gx = min(xs) + 4.0
    while gx < max(xs) - 3.0:
        gz = min(zs) + 4.0
        while gz < max(zs) - 3.0:
            x = gx + rng.uniform(-2.0, 2.0)
            z = gz + rng.uniform(-2.0, 2.0)
            if (v_parke(x, z, 3.0) and not v_zdanii(x, z, 2.0) and not na_dorozhke(x, z, 3.2)
                    and svobodno(x, z, 3.5) and all(math.hypot(x - a, z - b) >= 9.0 for a, b in posadki)
                    and rng.random() < 0.7):
                posadki.append((x, z))
                bolsa(celda_de(x, z))["derevyaPark"].append([r1(x), r1(z), r1(rng.uniform(7.0, 11.0)), 2 if rng.random() < 0.6 else 0])
            gz += 10.0
        gx += 10.0
    return celdas


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=Path, default=RAIZ / "dist")
    ap.add_argument("--map-source", type=Path, default=RAIZ / "map-source")
    args = ap.parse_args()

    man = json.loads((args.dist / "pavlodar" / "manifest.json").read_text(encoding="utf-8"))
    out_dir = args.dist / "pavlodar-paisaje"
    out_dir.mkdir(parents=True, exist_ok=True)
    # Удаляем старые файлы клеток перед пересборкой
    for old in out_dir.glob("*.json"):
        old.unlink()

    celdas = construir_na_berezhnaya_centro(man["projection"], args.map_source)
    for cid, dannye in stroit_park_vlyublennyh(man["projection"], args.map_source).items():
        cel = celdas.setdefault(cid, {})
        for k, v in dannye.items():
            cel.setdefault(k, []).extend(v)
    indice = {}
    resumen = {}
    for cid in sorted(celdas):
        raw = json.dumps(celdas[cid], ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        sha = hashlib.sha256(raw).hexdigest()[:10]
        (out_dir / f"{cid}.json").write_bytes(raw)
        indice[cid] = sha
        resumen[cid] = {k: len(v) for k, v in celdas[cid].items() if v}

    indice_raw = json.dumps({"version": 1, "celdas": indice}, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    (out_dir / "indice.json").write_bytes(indice_raw)
    print(f"Escritas {len(indice)} celdas en {out_dir}:")
    for cid, st in resumen.items():
        print(f"  {cid} ({indice[cid]}): {st}")


if __name__ == "__main__":
    main()
