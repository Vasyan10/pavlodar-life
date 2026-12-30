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


def stroit_centralnyy_skver(proj: dict, map_source: Path) -> dict[str, dict]:
    """Центральный сквер (OSM way 57944029). Дорожки OSM уже рисует игра.
    Газоны и площадка фонтана — по 2ГИС и аэрофото 2021 года; фонари и часть скамеек приблизительные.
    """
    def to_xz(c):
        return (proj["offset_x"] + (c[0] - proj["origin_lon"]) * proj["meters_per_degree_lon"],
                proj["offset_z"] - (c[1] - proj["origin_lat"]) * proj["meters_per_degree_lat"])

    geo = json.loads((map_source / "osm-centralnyy-skver.geojson").read_text(encoding="utf-8"))
    feats = {f["properties"]["osm_id"]: f for f in geo["features"]}

    def coords(f):
        gm = f["geometry"]
        if gm["type"] == "Point":
            return [to_xz(gm["coordinates"])]
        return [to_xz(c) for c in (gm["coordinates"][0] if gm["type"] == "Polygon" else gm["coordinates"])]

    park = coords(feats[57944029])
    fountain = coords(feats[390862891])
    paths, beds, benches_osm, buildings = [], [], [], []
    for f in geo["features"]:
        pr, gm = f["properties"], f["geometry"]
        if pr.get("highway") in ("footway", "path", "pedestrian", "steps", "cycleway") and gm["type"] == "LineString":
            paths.append({"id": pr["osm_id"], "pts": coords(f), "w": 2.4})
        if gm["type"] == "Polygon" and (pr.get("landuse") == "flowerbed" or pr.get("leisure") in ("flowerbed", "garden")):
            beds.append((pr["osm_id"], coords(f)))
        if pr.get("building") and gm["type"] == "Polygon":
            buildings.append(coords(f))
        if pr.get("amenity") == "bench" and gm["type"] == "Point":
            benches_osm.append((pr["osm_id"], coords(f)[0]))

    def pt(i, k):
        return coords(feats[i])[k]

    # Площадка вокруг фонтана ограничена дорожками OSM; широкие выходы по оси на запад и восток видны в 2ГИС.
    plaza = (coords(feats[390862922])
             + [pt(390862901, 0), pt(390862912, 2)]
             + [pt(390862899, 0), pt(390862913, 2)])
    # 390862913 обходит западный подход: северо-запад, северо-восток, юго-восток, юго-запад.
    west = coords(feats[390862913])
    # Восточная ось продолжается от размеченных OSM краёв до восточной дорожки, как широкая аллея в 2ГИС.
    e_n, e_s = pt(1375007535, 2), pt(1375007535, 3)
    east = [pt(390862900, 0), e_n, e_s, pt(390862897, 0)]
    plazas = [plaza, west, east]

    segs = []
    for p in paths:
        for a, b in zip(p["pts"], p["pts"][1:]):
            segs.append((min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]), a, b, p["w"] / 2))

    def na_dorozhke(x, z, m):
        for ax, az, bx, bz, a, b, hw in segs:
            lim = hw + m
            if ax - lim <= x <= bx + lim and az - lim <= z <= bz + lim and dist_seg(x, z, a[0], a[1], b[0], b[1]) < lim:
                return True
        return False

    def v_poly(x, z, poly, m=0.0):
        return en_poligono(x, z, poly) or (m > 0 and dist_borde_poligono(x, z, poly) < m)

    def v_parke(x, z, m=0.0):
        return en_poligono(x, z, park) and (m <= 0 or dist_borde_poligono(x, z, park) >= m)

    def na_ploshchadi(x, z, m=0.0):
        return any(v_poly(x, z, q, m) for q in plazas)

    xs, zs = [p[0] for p in park], [p[1] for p in park]
    celdas: dict[str, dict] = {}

    def add(k, x, z, v):
        cel = celdas.setdefault(celda_de(x, z), {})
        cel.setdefault(k, []).append(v)

    # Деревья игры в сквере — только чтение, чтобы не ставить дубли.
    base_trees = []
    for cid in sorted({celda_de(x, z) for x in (min(xs), max(xs)) for z in (min(zs), max(zs))}):
        pth = RAIZ / "dist" / "pavlodar" / (cid + ".bin")
        if pth.exists():
            with gzip.open(pth, "rb") as fh:
                base_trees.extend((t[0], t[1]) for t in json.loads(fh.read())[3])

    # Покрытие: сетка 1 м, одинаковые клетки объединяются в прямоугольники. 0 — газон, 1 — площадка.
    grid = {}
    for iz in range(math.floor(min(zs)), math.ceil(max(zs))):
        for ix in range(math.floor(min(xs)), math.ceil(max(xs))):
            x, z = ix + 0.5, iz + 0.5
            if not v_parke(x, z):
                continue
            if en_poligono(x, z, fountain) or any(en_poligono(x, z, b) for b in buildings):
                continue
            grid[(ix, iz)] = 1 if na_ploshchadi(x, z) else 0

    used = set()
    for (ix, iz), kind in sorted(grid.items(), key=lambda q: (q[0][1], q[0][0])):
        if (ix, iz) in used:
            continue
        cid = celda_de(ix + 0.5, iz + 0.5)

        def same(a, b):
            return (a, b) not in used and grid.get((a, b)) == kind and celda_de(a + 0.5, b + 0.5) == cid

        w = 1
        while w < 8 and same(ix + w, iz):
            w += 1
        l = 1
        while l < 8 and all(same(ix + a, iz + l) for a in range(w)):
            l += 1
        for a in range(w):
            for b in range(l):
                used.add((ix + a, iz + b))
        add("skverPokrov", ix + w / 2, iz + l / 2, [ix + w / 2, iz + l / 2, w, l, kind])

    zanyato: list[tuple[float, float, float]] = []

    def svobodno(x, z, r):
        return all(math.hypot(x - a, z - b) >= r + q for a, b, q in zanyato)

    def gazon(x, z, r):
        return (v_parke(x, z, r) and not na_dorozhke(x, z, r) and not na_ploshchadi(x, z, r)
                and not v_poly(x, z, fountain, r) and not any(v_poly(x, z, b, r) for b in buildings))

    # Клумбы — только там, где они отмечены в OSM.
    for fid, poly in beds:
        bx0, bx1 = min(p[0] for p in poly), max(p[0] for p in poly)
        bz0, bz1 = min(p[1] for p in poly), max(p[1] for p in poly)
        x = math.floor(bx0) + 0.5
        while x < bx1:
            z = math.floor(bz0) + 0.5
            while z < bz1:
                if en_poligono(x, z, poly) and dist_borde_poligono(x, z, poly) >= 0.4 and gazon(x, z, 0.4):
                    add("skverKlumby", x, z, [r1(x), r1(z), fid])
                z += 1.0
            x += 1.0

    def blizhayshaya(x, z):
        best = (1e9, x, z, 1.0, 0.0)
        for p in paths:
            for a, b in zip(p["pts"], p["pts"][1:]):
                dx, dz = b[0] - a[0], b[1] - a[1]
                l2 = dx * dx + dz * dz
                if l2 < 1e-9:
                    continue
                t = max(0.0, min(1.0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2))
                qx, qz = a[0] + dx * t, a[1] + dz * t
                d = math.hypot(x - qx, z - qz)
                if d < best[0]:
                    L = math.sqrt(l2)
                    best = (d, qx, qz, dx / L, dz / L)
        return best

    def skameyka(x, z, osm=None):
        d, qx, qz, ux, uz = blizhayshaya(x, z)
        if osm is not None:
            nx, nz = ((x - qx) / d, (z - qz) / d) if d > 0.05 else (uz, -ux)
            for off in (max(d, 2.35), 2.35, 2.8, 3.3):
                cand = (qx + nx * off, qz + nz * off)
                if gazon(*cand, 1.0):
                    x, z = cand
                    break
            else:
                return False
        else:
            if d < 0.05:
                return False
            nx, nz = (x - qx) / d, (z - qz) / d
        if not gazon(x, z, 0.95) or not svobodno(x, z, 1.0) or any(math.hypot(x - a, z - b) < 1.8 for a, b in base_trees):
            return False
        ang = math.atan2(-nx, -nz)
        row = [r1(x), r1(z), round(ang, 4)]
        if osm is not None:
            row.append(osm)
        add("skverSkameyki", x, z, row)
        zanyato.append((x, z, 1.0))
        return True

    for oid, (x, z) in benches_osm:
        skameyka(x, z, oid)

    def vyborka(line, shag, sdvig):
        out, ostatok = [], sdvig
        for a, b in zip(line, line[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if L < 1e-6:
                continue
            t = ostatok
            while t <= L:
                f = t / L
                out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / L, (b[1] - a[1]) / L))
                t += shag
            ostatok = t - L
        return out

    for idx, p in enumerate(paths):
        for j, (x, z, ux, uz) in enumerate(vyborka(p["pts"], 34.0, 8.0)):
            for stor in ((1, -1) if (idx + j) % 2 else (-1, 1)):
                nx, nz = uz * stor, -ux * stor
                bx, bz = x + nx * 2.35, z + nz * 2.35
                # Ближайшая дорожка должна быть той же, вдоль которой ставим скамейку.
                if gazon(bx, bz, 1.0) and skameyka(bx, bz):
                    break
        for j, (x, z, ux, uz) in enumerate(vyborka(p["pts"], 26.0, 18.0)):
            for stor in ((-1, 1) if (idx + j) % 2 else (1, -1)):
                fx, fz = x + uz * stor * 1.95, z - ux * stor * 1.95
                if gazon(fx, fz, 0.65) and svobodno(fx, fz, 0.6) and all(math.hypot(fx - a, fz - b) >= 1.5 for a, b in base_trees):
                    add("skverFonari", fx, fz, [r1(fx), r1(fz)])
                    zanyato.append((fx, fz, 0.4))
                    break

    # Лиственные деревья, высокие пирамидальные тополя и ели (аэрофото 2021). Вид и место отдельных деревьев приблизительные.
    rng = random.Random(57944029)
    trees: list[tuple[float, float]] = []
    gx = min(xs) + 4.0
    while gx < max(xs) - 3.0:
        gz = min(zs) + 4.0
        while gz < max(zs) - 3.0:
            x, z = gx + rng.uniform(-1.8, 1.8), gz + rng.uniform(-1.8, 1.8)
            v = rng.random()
            tipo = 2 if v < 0.18 else 1 if v < 0.34 else 0
            h = rng.uniform(11.0, 14.0) if tipo == 1 else rng.uniform(7.0, 11.5)
            if (gazon(x, z, 2.4) and svobodno(x, z, 1.5)
                    and all(math.hypot(x - a, z - b) >= 6.0 for a, b in base_trees)
                    and all(math.hypot(x - a, z - b) >= 7.5 for a, b in trees)
                    and not any(en_poligono(x, z, q) for _, q in beds)):
                trees.append((x, z))
                add("skverDerevya", x, z, [r1(x), r1(z), r1(h), tipo])
            gz += 11.0
        gx += 11.0

    fx = sum(p[0] for p in fountain[:-1]) / (len(fountain) - 1)
    fz = sum(p[1] for p in fountain[:-1]) / (len(fountain) - 1)
    add("skverFontan", fx, fz, {"osm": 390862891, "x": r1(fx), "z": r1(fz),
                               "pts": [[r1(x), r1(z)] for x, z in fountain]})
    return celdas


def stroit_park_pobedy(proj: dict, map_source: Path) -> dict[str, dict]:
    """Парк Победы (OSM way 57944027): Обелиск Славы, Вечный огонь и аллеи.
    Пешеходные дорожки уже рисует игра. Размеры памятника и расстановка деревьев приблизительные.
    """
    def to_xz(c):
        return (proj["offset_x"] + (c[0] - proj["origin_lon"]) * proj["meters_per_degree_lon"],
                proj["offset_z"] - (c[1] - proj["origin_lat"]) * proj["meters_per_degree_lat"])

    geo = json.loads((map_source / "osm-park-pobedy.geojson").read_text(encoding="utf-8"))
    feats = {f["properties"]["osm_id"]: f for f in geo["features"]}

    def coords(f):
        gm = f["geometry"]
        if gm["type"] == "Point":
            return [to_xz(gm["coordinates"])]
        return [to_xz(c) for c in (gm["coordinates"][0] if gm["type"] == "Polygon" else gm["coordinates"])]

    park = coords(feats[57944027])
    inner = coords(feats[1173875766])
    ox, oz = coords(feats[3608775783])[0]

    # Ось u направлена на восток вдоль главной аллеи, v — на юг.
    nw, ne = park[0], park[1]
    L = math.hypot(ne[0] - nw[0], ne[1] - nw[1])
    ux, uz = (ne[0] - nw[0]) / L, (ne[1] - nw[1]) / L
    vx, vz = -uz, ux
    ang = math.atan2(-uz, ux)

    def world(u, v):
        return ox + ux * u + vx * v, oz + uz * u + vz * v

    def local(x, z):
        return (x - ox) * ux + (z - oz) * uz, (x - ox) * vx + (z - oz) * vz

    paths, buildings, parking = [], [], []
    for f in geo["features"]:
        pr, gm = f["properties"], f["geometry"]
        if pr.get("highway") and gm["type"] == "LineString":
            w = 2.4 if pr["highway"] in ("footway", "path", "pedestrian", "steps", "cycleway") else 6.0
            paths.append({"id": pr["osm_id"], "pts": coords(f), "w": w})
        if gm["type"] == "Polygon":
            if pr.get("building"):
                buildings.append(coords(f))
            if pr.get("amenity") == "parking":
                parking.append(coords(f))
    segs = []
    for p in paths:
        hw = p["w"] / 2
        for a, b in zip(p["pts"], p["pts"][1:]):
            segs.append((min(a[0], b[0]) - hw, min(a[1], b[1]) - hw,
                         max(a[0], b[0]) + hw, max(a[1], b[1]) + hw, a, b, hw))

    def na_dorozhke(x, z, m):
        for ax, az, bx, bz, a, b, hw in segs:
            if ax - m <= x <= bx + m and az - m <= z <= bz + m:
                if dist_seg(x, z, a[0], a[1], b[0], b[1]) < hw + m:
                    return True
        return False

    xs, zs = [p[0] for p in park], [p[1] for p in park]
    roads, game_trees, game_paving = [], [], []
    for ci in range(round(min(xs) / 256), round(max(xs) / 256) + 1):
        for cj in range(round((min(zs) + 115) / 256), round((max(zs) + 115) / 256) + 1):
            pth = RAIZ / "dist" / "pavlodar" / f"{ci}_{cj}.bin"
            if not pth.exists():
                continue
            with gzip.open(pth, "rb") as fh:
                dd = json.loads(fh.read())
            for v in dd[0]:
                q = v[3]
                if q and max(p[0] for p in q) > min(xs) - 20 and min(p[0] for p in q) < max(xs) + 20 \
                        and max(p[1] for p in q) > min(zs) - 20 and min(p[1] for p in q) < max(zs) + 20:
                    roads.append(v)
            for b in dd[1]:
                q = b[3]
                if q and max(p[0] for p in q) > min(xs) and min(p[0] for p in q) < max(xs) \
                        and max(p[1] for p in q) > min(zs) and min(p[1] for p in q) < max(zs):
                    buildings.append([tuple(p) for p in q])
            game_trees.extend((t[0], t[1]) for t in dd[3])
            # Тротуары — полосы шириной 2,57 м вдоль краёв проезжей части d[4].
            for line in dd[4] if len(dd) > 4 else []:
                for a, b in zip(line, line[1:]):
                    dx, dz = b[0] - a[0], b[1] - a[1]
                    le = math.hypot(dx, dz)
                    if le < .02:
                        continue
                    nx, nz = -dz / le, dx / le
                    q = [[a[0] - nx * .1, a[1] - nz * .1], [b[0] - nx * .1, b[1] - nz * .1],
                         [b[0] + nx * 2.7, b[1] + nz * 2.7], [a[0] + nx * 2.7, a[1] + nz * 2.7]]
                    game_paving.append((min(p[0] for p in q), min(p[1] for p in q),
                                        max(p[0] for p in q), max(p[1] for p in q), q))

    def zanyato_igroy(x, z, m):
        for v in roads:
            if dist_polilinea(x, z, v[3]) < v[0] / 100 + m:
                return True
        if any(en_poligono(x, z, b) for b in buildings):
            return True
        if any(en_poligono(x, z, b) for b in parking):
            return True
        return False

    def pavimento(x, z):
        return any(a <= x <= c and b <= z <= d and en_poligono(x, z, q) for a, b, c, d, q in game_paving)

    # Мемориальная зона: западное кольцо OSM, восточная площадь до поперечной аллеи.
    cc = coords(feats[355267636])[:-1]
    circle = (sum(p[0] for p in cc) / len(cc), sum(p[1] for p in cc) / len(cc))
    il = [local(x, z) for x, z in inner]
    iu0, iu1 = min(p[0] for p in il), max(p[0] for p in il)
    iv0, iv1 = min(p[1] for p in il), max(p[1] for p in il)

    def ploshchad(x, z, m=0.0):
        u, v = local(x, z)
        # Тёмная красно-коричневая центральная часть мемориальной площади.
        if en_poligono(x, z, inner):
            if 5.0 <= u <= 30.0 and -10.5 <= v <= 10.5:
                return 1
            return 2
        if m > 0 and dist_borde_poligono(x, z, inner) < m:
            return 2
        # Восточная площадь между внутренним контуром и поперечной аллеей.
        if iu1 <= u <= 47.5 + m and iv0 - 4.0 - m <= v <= iv1 + 4.0 + m:
            return 2
        # Западный подход от круглого стыка аллей.
        if -55.0 - m <= u < iu0 and abs(v - .6) <= 3.5 + m:
            return 2
        # Круглая площадка — коричневый круг на аэрофото.
        if math.hypot(x - circle[0], z - circle[1]) < 8.5 + m:
            return 1
        return 0

    celdas: dict[str, dict] = {}

    def add(k, x, z, v):
        # Клетка определяется по сохранённым, уже округлённым координатам.
        if k != "pobedaPokrov":
            x, z = (v["x"], v["z"]) if isinstance(v, dict) else (v[0], v[1])
            cid = f"{math.floor(x / 256 + .5)}_{math.floor((z + 115) / 256 + .5)}"
        else:
            cid = celda_de(x, z)
        cel = celdas.setdefault(cid, {})
        cel.setdefault(k, []).append(v)

    memorial = {
        "osm": 3608775783, "x": r1(ox), "z": r1(oz), "ang": round(ang, 5),
        "name": "Обелиск славы",
    }
    add("pobedaMemorial", ox, oz, memorial)

    # Безымянные военные мемориалы OSM не повторяем: их вид неизвестен.
    unknown = []
    for f in geo["features"]:
        pr = f["properties"]
        if pr.get("historic") == "memorial" and pr["osm_id"] != 3608775783:
            unknown.append(coords(f)[0])

    stely = []

    grid = {}
    for iz in range(math.floor(min(zs)), math.ceil(max(zs))):
        for ix in range(math.floor(min(xs)), math.ceil(max(xs))):
            x, z = ix + .5, iz + .5
            if not en_poligono(x, z, park):
                continue
            if any(en_poligono(x, z, b) for b in buildings) or any(en_poligono(x, z, b) for b in parking):
                continue
            grid[(ix, iz)] = ploshchad(x, z)

    used = set()
    for (ix, iz), kind in sorted(grid.items(), key=lambda q: (q[0][1], q[0][0])):
        if (ix, iz) in used:
            continue
        cid = celda_de(ix + .5, iz + .5)

        def same(a, b):
            return (a, b) not in used and grid.get((a, b)) == kind and celda_de(a + .5, b + .5) == cid

        limit = 8
        w = 1
        while w < limit and same(ix + w, iz):
            w += 1
        l = 1
        while l < limit and all(same(ix + a, iz + l) for a in range(w)):
            l += 1
        for a in range(w):
            for b in range(l):
                used.add((ix + a, iz + b))
        add("pobedaPokrov", ix + w / 2, iz + l / 2, [ix + w / 2, iz + l / 2, w, l, kind])

    zanyato: list[tuple[float, float, float]] = []
    for s in stely:
        zanyato.append((s[0], s[1], 1.8))
    for x, z in unknown:
        zanyato.append((x, z, 4.0))

    def svobodno(x, z, r):
        return all(math.hypot(x-a, z-b) >= r+q for a, b, q in zanyato)

    def gazon(x, z, r):
        return (en_poligono(x, z, park) and dist_borde_poligono(x, z, park) >= r
                and not na_dorozhke(x, z, r) and not ploshchad(x, z, r)
                and not zanyato_igroy(x, z, r) and not pavimento(x, z))

    # Цветники у мемориальной площади видны на фото; точные границы приблизительные.
    for side, vv in ((-1, iv0 - 5.0), (1, iv1 + 5.0)):
        for k in range(12):
            u = -3.0 + k * 1.0
            x, z = world(u, vv)
            if gazon(x, z, .8) and svobodno(x, z, .5) and all(math.hypot(x-a, z-b) > 1.6 for a, b in game_trees):
                add("pobedaKlumby", x, z, [r1(x), r1(z)])
            x2, z2 = world(u + 17, vv)
            if gazon(x2, z2, .8) and svobodno(x2, z2, .5) and all(math.hypot(x2-a, z2-b) > 1.6 for a, b in game_trees):
                add("pobedaKlumby", x2, z2, [r1(x2), r1(z2)])
    for cel in celdas.values():
        for x, z in cel.get("pobedaKlumby", []):
            zanyato.append((x, z, .8))

    def blizhayshaya(x, z):
        best = (1e9, x, z)
        for _, _, _, _, a, b, _ in segs:
            dx, dz = b[0]-a[0], b[1]-a[1]
            l2 = dx*dx + dz*dz
            if l2 < 1e-9:
                continue
            t = max(0, min(1, ((x-a[0])*dx + (z-a[1])*dz) / l2))
            qx, qz = a[0]+dx*t, a[1]+dz*t
            d = math.hypot(x-qx, z-qz)
            if d < best[0]:
                best = (d, qx, qz)
        return best

    def vyborka(line, shag, sdvig):
        out, ostatok = [], sdvig
        for a, b in zip(line, line[1:]):
            le = math.hypot(b[0]-a[0], b[1]-a[1])
            if le < 1e-6:
                continue
            t = ostatok
            while t <= le:
                f = t / le
                out.append((a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, (b[0]-a[0])/le, (b[1]-a[1])/le))
                t += shag
            ostatok = t-le
        return out

    foot = [p for p in paths if p["w"] <= 2.4]
    for idx, p in enumerate(foot):
        for j, (x, z, dx, dz) in enumerate(vyborka(p["pts"], 32.0, 7.0)):
            for stor in ((1, -1) if (idx+j) % 2 else (-1, 1)):
                bx, bz = x + dz*stor*2.5, z - dx*stor*2.5
                if gazon(bx, bz, 1.1) and svobodno(bx, bz, 1.0) and all(math.hypot(bx-a, bz-b) >= 1.8 for a, b in game_trees):
                    d, qx, qz = blizhayshaya(bx, bz)
                    if d > .05:
                        nx, nz = (bx-qx)/d, (bz-qz)/d
                        add("pobedaSkameyki", bx, bz, [r1(bx), r1(bz), round(math.atan2(-nx, -nz), 4)])
                        zanyato.append((bx, bz, 1.0))
                        break
        for j, (x, z, dx, dz) in enumerate(vyborka(p["pts"], 30.0, 21.0)):
            for stor in ((-1, 1) if (idx+j) % 2 else (1, -1)):
                fx, fz = x + dz*stor*2.1, z - dx*stor*2.1
                if gazon(fx, fz, .7) and svobodno(fx, fz, .6) and all(math.hypot(fx-a, fz-b) >= 1.5 for a, b in game_trees):
                    add("pobedaFonari", fx, fz, [r1(fx), r1(fz)])
                    zanyato.append((fx, fz, .4))
                    break

    # Густой массив: лиственные, тополя, сосны и ели, редкие берёзы.
    rng = random.Random(57944027)
    trees: list[tuple[float, float]] = []
    base = [(x, z) for x, z in game_trees if min(xs)-10 <= x <= max(xs)+10 and min(zs)-10 <= z <= max(zs)+10]
    gx = min(xs)+3.0
    while gx < max(xs)-2:
        gz = min(zs)+3.0
        while gz < max(zs)-2:
            x, z = gx+rng.uniform(-1.5, 1.5), gz+rng.uniform(-1.5, 1.5)
            v = rng.random()
            tipo = 2 if v < .16 else 1 if v < .30 else 3 if v < .43 else 0
            h = rng.uniform(12, 16) if tipo == 1 else rng.uniform(8.5, 13.5)
            if (gazon(x, z, 2.4) and svobodno(x, z, 1.5)
                    and all(math.hypot(x-a, z-b) >= 6.0 for a, b in base)
                    and all(math.hypot(x-a, z-b) >= 7.0 for a, b in trees)):
                trees.append((x, z))
                add("pobedaDerevya", x, z, [r1(x), r1(z), r1(h), tipo])
            gz += 9.0
        gx += 9.0
    return celdas


def stroit_yuzhnye_parki(proj: dict, map_source: Path, prefix: str, pid: int) -> dict[str, dict]:
    """Горсад и Сквер Конституции. Дорожки рисует игра; расстановка деревьев приблизительная."""
    from collections import defaultdict

    def to_xz(c):
        return (proj["offset_x"] + (c[0] - proj["origin_lon"]) * proj["meters_per_degree_lon"],
                proj["offset_z"] - (c[1] - proj["origin_lat"]) * proj["meters_per_degree_lat"])

    geo = json.loads((map_source / f"osm-{prefix}.geojson").read_text(encoding="utf-8"))

    def coords(f):
        g = f["geometry"]
        if g["type"] == "Point":
            return [to_xz(g["coordinates"])]
        return [to_xz(c) for c in (g["coordinates"][0] if g["type"] == "Polygon" else g["coordinates"])]

    feats = geo["features"]
    park = coords(next(f for f in feats if f["properties"]["osm_id"] == pid and f["properties"]["osm_type"] == "way"))
    xs, zs = [p[0] for p in park], [p[1] for p in park]
    xmin, xmax, zmin, zmax = min(xs), max(xs), min(zs), max(zs)

    # Индекс препятствий: сегменты с полушириной и замкнутые многоугольники.
    SH = 16.0
    buckets = defaultdict(list)

    def add_obs(pts, width=None):
        if len(pts) < 2:
            return
        m = (width or 0) + 1.0
        ax, bx = min(p[0] for p in pts) - m, max(p[0] for p in pts) + m
        az, bz = min(p[1] for p in pts) - m, max(p[1] for p in pts) + m
        if bx < xmin - 20 or ax > xmax + 20 or bz < zmin - 20 or az > zmax + 20:
            return
        ob = (pts, width, ax, az, bx, bz)
        for i in range(math.floor(ax / SH), math.floor(bx / SH) + 1):
            for j in range(math.floor(az / SH), math.floor(bz / SH) + 1):
                buckets[i, j].append(ob)

    def add_line(pts, width):
        for a, b in zip(pts, pts[1:]):
            add_obs([a, b], width)

    def add_poly(pts):
        if len(pts) >= 3:
            add_obs(pts, None)
            ring = list(pts) if pts[0] == pts[-1] else list(pts) + [pts[0]]
            add_line(ring, 0.0)

    def blocked(x, z, m=0.0):
        # Запросы с большим радиусом разбиваются на несколько точек в caller.
        seen = set()
        for i in range(math.floor((x-m) / SH), math.floor((x+m) / SH) + 1):
            for j in range(math.floor((z-m) / SH), math.floor((z+m) / SH) + 1):
                for ob in buckets.get((i, j), ()):
                    k = id(ob)
                    if k in seen:
                        continue
                    seen.add(k)
                    pts, w, ax, az, bx, bz = ob
                    if x < ax-m or x > bx+m or z < az-m or z > bz+m:
                        continue
                    if w is None:
                        if en_poligono(x, z, pts):
                            return True
                    elif dist_seg(x, z, pts[0][0], pts[0][1], pts[1][0], pts[1][1]) < w + m or (
                            m == 0 and w == 0 and dist_seg(x, z, pts[0][0], pts[0][1], pts[1][0], pts[1][1]) < .01):
                        return True
        return False

    foot = []
    reserved = []
    for f in feats:
        pr = f["properties"]
        if pr["osm_id"] == pid and pr["osm_type"] == "way":
            continue
        pts = coords(f)
        typ = f["geometry"]["type"]
        if typ == "Point":
            if any(k in pr for k in ("attraction", "historic", "playground")):
                reserved.append((pts[0][0], pts[0][1], 7.0 if pr.get("attraction") else 4.0, pr))
            continue
        if pr.get("exclude") or pr.get("building") or pr.get("amenity") in ("parking", "fountain") or \
                pr.get("landuse") == "construction" or pr.get("leisure") in ("pitch", "playground", "fitness_station"):
            if typ == "Polygon":
                add_poly(pts)
        h = pr.get("highway")
        if h:
            pedestrian = h in ("footway", "path", "pedestrian", "steps", "cycleway")
            w = 2.0 if pedestrian else 7.0
            if prefix == "konst" and pedestrian and pr.get("surface") in ("paving_stones", "sett"):
                w = 3.5
            if h == "raceway":
                w = 3.0
            if typ == "Polygon":
                add_poly(pts)
            else:
                add_line(pts, w)
            if pedestrian:
                foot.append((pr["osm_id"], pts, w))

    game_trees = []
    for ci in range(math.floor((xmin-30)/256+.5), math.floor((xmax+30)/256+.5)+1):
        for cj in range(math.floor((zmin-30+115)/256+.5), math.floor((zmax+30+115)/256+.5)+1):
            pth = RAIZ / "dist" / "pavlodar" / f"{ci}_{cj}.bin"
            if not pth.exists():
                continue
            with gzip.open(pth, "rb") as fh:
                dd = json.loads(fh.read())
            for v in dd[0]:
                if len(v[3]) >= 2:
                    add_line(v[3], v[0]/100 + .35)
            for b in dd[1]:
                add_poly([tuple(p) for p in b[3]])
            for zn in dd[2]:
                if zn[0] >= 3:
                    add_poly([tuple(p) for p in zn[1]])
            for line in dd[4] or []:
                for a, b in zip(line, line[1:]):
                    dx, dz = b[0]-a[0], b[1]-a[1]
                    le = math.hypot(dx, dz)
                    if le < .02:
                        continue
                    nx, nz = -dz/le, dx/le
                    add_poly([[a[0]-nx*.1, a[1]-nz*.1], [b[0]-nx*.1, b[1]-nz*.1],
                              [b[0]+nx*2.7, b[1]+nz*2.7], [a[0]+nx*2.7, a[1]+nz*2.7]])
            game_trees.extend((t[0], t[1]) for t in dd[3])

    sender = RAIZ / "dist" / "senderosPavlodar.js"
    if sender.exists():
        raw = sender.read_text(encoding="utf-8")
        data = json.loads(raw[raw.index("={")+1:].strip().rstrip(";"))
        for lines in data.values():
            for line in lines:
                pts = line.get("pts", [])
                if any(xmin-30 <= p[0] <= xmax+30 and zmin-30 <= p[1] <= zmax+30 for p in pts):
                    w = float(line.get("w") or 4.0)/2
                    add_line(pts, w)
                    foot.append((0, pts, w))

    def free(x, z, r=0.0):
        if not en_poligono(x, z, park) or dist_borde_poligono(x, z, park) < max(.4, r):
            return False
        if r <= 2.5:
            if blocked(x, z, r):
                return False
            return True
        # Большие объекты: проверяем весь круг.
        n = max(1, math.ceil(r/1.5))
        for a in range(-n, n+1):
            for b in range(-n, n+1):
                dx, dz = a*r/n, b*r/n
                if dx*dx + dz*dz > (r+.1)**2:
                    continue
                px, pz = x+dx, z+dz
                if not en_poligono(px, pz, park) or blocked(px, pz, .8):
                    return False
        return True

    celdas = {}

    def add(k, x, z, v=None, extra=None):
        x, z = r1(x), r1(z)
        cid = f"{math.floor(x/256+.5)}_{math.floor((z+115)/256+.5)}"
        val = v if isinstance(v, dict) else [x, z] + list(extra or [])
        celdas.setdefault(cid, {}).setdefault(prefix+k, []).append(val)

    occupied = []

    def available(x, z, r):
        return all(math.hypot(x-a, z-b) >= r+q for a, b, q in occupied)

    def no_game_tree(x, z, r):
        return all((x-a)**2 + (z-b)**2 >= r*r for a, b in game_trees)

    rng = random.Random(pid)

    # Главные аттракционы Горсада по точкам OSM; ближайшая свободная площадка, если точка занята.
    if prefix == "gorsad":
        for f in feats:
            pr = f["properties"]
            kind = {"big_wheel": "wheel", "carousel": "carousel"}.get(pr.get("attraction"))
            if f["properties"]["osm_id"] == 7857166102:
                kind = None
            if not kind:
                continue
            ox, oz = coords(f)[0]
            rad = 9.0 if kind == "wheel" else 4.5
            choices = [(0.0, ox, oz)]
            for rr in range(1, 19):
                for k in range(16):
                    a = k*math.pi/8
                    choices.append((rr, ox+rr*math.cos(a), oz+rr*math.sin(a)))
            placed = None
            for _, x, z in choices:
                if free(x, z, rad) and no_game_tree(x, z, rad) and available(x, z, rad):
                    placed = (x, z)
                    break
            if placed is None:
                print(f"{prefix}: нет места для {kind}, пропуск")
                continue
            x, z = placed
            add("Attrakciony", x, z, {"x": r1(x), "z": r1(z), "type": kind, "osm": pr["osm_id"], "rad": rad})
            occupied.append((x, z, rad+.5))
            # Ограда с проходом с южной стороны.
            color = "pink" if kind == "wheel" else "blue"
            fr = rad
            N = 24 if kind == "wheel" else 14
            for k in range(N):
                a0 = 2*math.pi*k/N
                a1 = 2*math.pi*(k+1)/N
                mid = (a0+a1)/2
                if abs(mid-math.pi/2) < .32:
                    continue
                p0 = [x+fr*math.cos(a0), z+fr*math.sin(a0)]
                p1 = [x+fr*math.cos(a1), z+fr*math.sin(a1)]
                mx, mz = (p0[0]+p1[0])/2, (p0[1]+p1[1])/2
                seg = [{"x": r1(mx), "z": r1(mz), "x1": r1(p0[0]), "z1": r1(p0[1]),
                        "x2": r1(p1[0]), "z2": r1(p1[1]), "color": color}][0]
                add("Ograda", mx, mz, seg)
        for x, z, r, pr in reserved:
            if pr.get("attraction") not in ("big_wheel", "carousel"):
                occupied.append((x, z, r))

    def samples(line, step, start):
        dist = start
        total = 0.0
        for a, b in zip(line, line[1:]):
            le = math.hypot(b[0]-a[0], b[1]-a[1])
            if le < .01:
                continue
            while dist <= total+le:
                t = (dist-total)/le
                yield a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, (b[0]-a[0])/le, (b[1]-a[1])/le
                dist += step
            total += le

    def length(line):
        return sum(math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(line, line[1:]))

    # Главная аллея Сквера Конституции — самые длинные дорожки, идущие преимущественно с запада на восток.
    main_paths = set()
    if prefix == "konst":
        candidates = []
        for idx, (_, pts, _) in enumerate(foot):
            if len(pts) < 2:
                continue
            dx, dz = abs(pts[-1][0]-pts[0][0]), abs(pts[-1][1]-pts[0][1])
            if dx > dz*1.5:
                candidates.append((length(pts), idx))
        main_paths = {idx for _, idx in sorted(candidates, reverse=True)[:3]}

    seen_spots = []
    for idx, (_, pts, w) in enumerate(foot):
        for j, (x, z, dx, dz) in enumerate(samples(pts, 27.0, 6.0)):
            for side in ((1, -1) if (idx+j) % 2 else (-1, 1)):
                off = w + 1.65
                bx, bz = x-dz*side*off, z+dx*side*off
                if free(bx, bz, 1.1) and available(bx, bz, 1.3) and no_game_tree(bx, bz, 1.8):
                    nx, nz = x-bx, z-bz
                    le = math.hypot(nx, nz)
                    add("Skameyki", bx, bz, extra=[round(math.atan2(nx/le, nz/le), 4)])
                    occupied.append((bx, bz, 1.2))
                    break
        for j, (x, z, dx, dz) in enumerate(samples(pts, 32.0, 18.0)):
            for side in ((-1, 1) if (idx+j) % 2 else (1, -1)):
                off = w + 1.0
                fx, fz = x-dz*side*off, z+dx*side*off
                if free(fx, fz, .5) and available(fx, fz, .6) and no_game_tree(fx, fz, 1.5):
                    add("Fonari", fx, fz)
                    occupied.append((fx, fz, .4))
                    break
        if idx in main_paths:
            for x, z, dx, dz in samples(pts, 12.0, 4.0):
                for side in (-1, 1):
                    off = w + 2.1
                    fx, fz = x-dz*side*off, z+dx*side*off
                    if free(fx, fz, 1.8) and available(fx, fz, 1.8) and no_game_tree(fx, fz, 2.5):
                        add("Klumby", fx, fz, extra=[round(math.atan2(-dz, dx), 4)])
                        occupied.append((fx, fz, 1.8))
                        break

    # Исправляем направление скамеек ниже, после проверки: общий рендер ожидает поворот к дорожке.
    step = 10.0 if prefix == "gorsad" else 9.0
    gx = xmin+3
    while gx < xmax-2:
        gz = zmin+3
        while gz < zmax-2:
            x, z = gx+rng.uniform(-2, 2), gz+rng.uniform(-2, 2)
            v = rng.random()
            if prefix == "gorsad":
                tipo = 1 if v < .25 else 0
                h = rng.uniform(12, 17)
            else:
                tipo = 2 if v < .28 else 5 if v < .48 else 4 if v < .70 else 0
                h = rng.uniform(11, 16) if tipo in (2, 5) else rng.uniform(8.5, 13)
            if free(x, z, 2.0) and available(x, z, 3.2) and no_game_tree(x, z, 6.0):
                add("Derevya", x, z, extra=[r1(h), tipo])
                occupied.append((x, z, 3.0))
            gz += step
        gx += step

    # Прореживаем деревья: сохраняем часть уже допустимых мест, открывая дорожки и аттракционы.
    attr = [a for cell in celdas.values() for a in cell.get(prefix+"Attrakciony", [])]
    kandidaty = [(cid, tr) for cid, cell in celdas.items() for tr in cell.get(prefix+"Derevya", [])]

    def prioritet(item):
        _, tr = item
        x, z = tr[0], tr[1]
        u_dorozhki = blocked(x, z, 4.0)
        v = (math.sin(x*12.9898+z*78.233+pid)*43758.5453) % 1
        return (u_dorozhki, v)

    ostavit = []
    vybrannye = set()
    interval = 14.0
    for cid, tr in sorted(kandidaty, key=prioritet):
        x, z = tr[0], tr[1]
        # С южной стороны аттракционов оставляем более широкий обзор.
        if any(math.hypot(x-a["x"], (z-a["z"])*(.75 if z>a["z"] else 1)) < a["rad"]+7 for a in attr):
            continue
        if not no_game_tree(x, z, 7.5):
            continue
        if any(math.hypot(x-a, z-b) < interval for a, b in ostavit):
            continue
        ostavit.append((x, z))
        vybrannye.add((x, z))
    for cid, cell in list(celdas.items()):
        key = prefix+"Derevya"
        if key in cell:
            cell[key] = [tr for tr in cell[key] if (tr[0], tr[1]) in vybrannye]
            if not cell[key]:
                del cell[key]
            if not cell:
                del celdas[cid]

    # Газоны: прямоугольники до 8 м, без перекрытия дорожек, парковок и исключённой зоны.
    unit = 2
    grid = {}
    for ix in range(math.floor(xmin/unit)*unit, math.ceil(xmax), unit):
        for iz in range(math.floor(zmin/unit)*unit, math.ceil(zmax), unit):
            x, z = ix+unit/2, iz+unit/2
            if free(x, z, 1.45):
                grid[ix, iz] = True
    used = set()
    for ix, iz in sorted(grid, key=lambda p: (p[1], p[0])):
        if (ix, iz) in used:
            continue
        cid = f"{math.floor((ix+1)/256+.5)}_{math.floor((iz+1+115)/256+.5)}"

        def same(a, b):
            c = f"{math.floor((a+1)/256+.5)}_{math.floor((b+1+115)/256+.5)}"
            return (a, b) in grid and (a, b) not in used and c == cid

        w = 1
        while w < 4 and same(ix+w*unit, iz):
            w += 1
        l = 1
        while l < 4 and all(same(ix+a*unit, iz+l*unit) for a in range(w)):
            l += 1
        for a in range(w):
            for b in range(l):
                used.add((ix+a*unit, iz+b*unit))
        x, z = ix+w*unit/2, iz+l*unit/2
        add("Pokrov", x, z, extra=[w*unit, l*unit, 0])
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
    for cid, dannye in stroit_centralnyy_skver(man["projection"], args.map_source).items():
        cel = celdas.setdefault(cid, {})
        for k, v in dannye.items():
            cel.setdefault(k, []).extend(v)
    for cid, dannye in stroit_park_pobedy(man["projection"], args.map_source).items():
        cel = celdas.setdefault(cid, {})
        for k, v in dannye.items():
            cel.setdefault(k, []).extend(v)
    for prefix, pid in (("gorsad", 57944007), ("konst", 58109006)):
        for cid, dannye in stroit_yuzhnye_parki(man["projection"], args.map_source, prefix, pid).items():
            cel = celdas.setdefault(cid, {})
            for k, v in dannye.items():
                cel.setdefault(k, []).extend(v)
    # Автодром АвтоЦОНа: объекты строятся в dist/paisajePavlodar.js, клетке нужен только признак.
    celdas.setdefault("157_144", {"avtodrom": True})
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
