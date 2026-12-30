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

    # 1. Чёрное ажурное ограждение с медными шарами (по фото 03, 04, 09, 13)
    # Вдоль нижнего променада у пляжа и вдоль верхнего променада от Каирбаева до Естая,
    # с разрывами у центральной оси, выходов к пляжу и коридоров лестниц.
    barandas_def = [
        # Нижний променад (береговая линия, север от центральной площадки)
        {"pts": [[39635.5, 39765.0], [39636.0, 39826.0]], "estilo": "ribera"},
        {"pts": [[39636.0, 39832.0], [39636.2, 39884.0]], "estilo": "ribera"},
        # Нижний променад (береговая линия, юг от центральной площадки до Естая)
        {"pts": [[39636.0, 39920.0], [39634.5, 39960.0], [39630.5, 40005.0]], "estilo": "ribera"},
        {"pts": [[39627.0, 40020.0], [39620.0, 40095.0], [39612.0, 40175.0], [39604.0, 40265.0], [39596.0, 40365.0]], "estilo": "ribera"},
        # Верхняя аллея (кромка со стороны реки, с разрывами у лестниц)
        {"pts": [[39724.0, 39790.0], [39718.0, 39868.0]], "estilo": "terraza"},
        {"pts": [[39716.0, 39881.0], [39716.5, 39891.0]], "estilo": "terraza"},
        {"pts": [[39717.0, 39903.0], [39717.5, 39913.0]], "estilo": "terraza"},
        {"pts": [[39719.5, 39926.0], [39722.0, 39986.0]], "estilo": "terraza"},
        {"pts": [[39716.0, 40010.0], [39702.0, 40095.0], [39686.0, 40185.0], [39672.0, 40275.0], [39660.0, 40375.0]], "estilo": "terraza"},
    ]
    for bar in barandas_def:
        for seg in partir_polilinea(bar["pts"], 36.0):
            mx = (seg[0][0] + seg[1][0]) * 0.5
            mz = (seg[0][1] + seg[1][1]) * 0.5
            bolsa(celda_de(mx, mz))["barandas"].append({"pts": seg, "estilo": bar["estilo"]})

    # 2. Знаковые белые перголы с вьющейся зеленью (фото 09 / 03-photo-2-pergola.jpg)
    pergolas_def = [
        {"x0": 39654.0, "z0": 39930.0, "x1": 39654.0, "z1": 39984.0, "w": 4.2, "vanos": 9},
        {"x0": 39658.0, "z0": 39776.0, "x1": 39658.0, "z1": 39824.0, "w": 4.2, "vanos": 8},
    ]
    for pg in pergolas_def:
        mx = (pg["x0"] + pg["x1"]) * 0.5
        mz = (pg["z0"] + pg["z1"]) * 0.5
        bolsa(celda_de(mx, mz))["pergolas"].append(pg)

    # 3. Дорожки и светлая плитка после ремонта 2024–2025 гг. (фото 01, 02, 03, 08, 11)
    # tipo: "loseta" — светлая плитка променада, "playa" — нижняя велопешеходная дорожка вдоль пляжа
    senderos_def = [
        # Верхняя аллея (светлая плитка, Каирбаева -> Естая)
        {"pts": [[39732.0, 39775.0], [39724.0, 39875.0], [39724.0, 39920.0], [39726.0, 39995.0],
                 [39716.0, 40095.0], [39696.0, 40195.0], [39680.0, 40295.0], [39668.0, 40385.0]], "w": 5.4, "tipo": "loseta"},
        # Нижний променад (светлая плитка)
        {"pts": [[39647.0, 39765.0], [39647.0, 39880.0]], "w": 4.8, "tipo": "loseta"},
        {"pts": [[39646.0, 39922.0], [39642.0, 40005.0], [39634.0, 40095.0], [39624.0, 40195.0], [39614.0, 40295.0], [39604.0, 40380.0]], "w": 4.8, "tipo": "loseta"},
        # Нижняя дорожка вдоль пляжа (фото 11, велопешеходная полоса по краю песка)
        {"pts": [[39626.0, 39760.0], [39626.0, 39878.0]], "w": 3.4, "tipo": "playa"},
        {"pts": [[39625.0, 39924.0], [39618.0, 40010.0], [39608.0, 40100.0], [39598.0, 40200.0], [39588.0, 40300.0], [39582.0, 40380.0]], "w": 3.4, "tipo": "playa"},
        # Средняя прогулочная дорожка на центральном участке
        {"pts": [[39690.5, 39772.0], [39691.5, 39875.0], [39692.5, 39897.0], [39693.5, 39919.0], [39697.0, 39993.0]], "w": 3.2, "tipo": "loseta"},
        # Центральная ось (светлая плитка от смотровой к скверу)
        {"pts": [[39642.0, 39898.0], [39745.0, 39896.0]], "w": 6.6, "tipo": "loseta"},
    ]
    for s in senderos_def:
        for seg in partir_polilinea(s["pts"], 32.0):
            mx = (seg[0][0] + seg[1][0]) * 0.5
            mz = (seg[0][1] + seg[1][1]) * 0.5
            bolsa(celda_de(mx, mz))["senderos"].append({"pts": seg, "w": s["w"], "tipo": s["tipo"]})

    # 4. Четыре прямоугольные фонтанные чаши центральной оси (карта 2ГИС 03-irtysh-embankment.png)
    fuentes_def = [
        {"x": 39648.5, "z": 39887.5, "w": 7.0, "l": 5.2},
        {"x": 39660.0, "z": 39887.5, "w": 7.0, "l": 5.2},
        {"x": 39648.5, "z": 39908.5, "w": 7.0, "l": 5.2},
        {"x": 39660.0, "z": 39908.5, "w": 7.0, "l": 5.2},
    ]
    for fn in fuentes_def:
        bolsa(celda_de(fn["x"], fn["z"]))["fuentes"].append(fn)

    # 5. Вытянутые клумбы с бордовым каменным бордюром и петуниями (фото 08 + OSM 542089654/542089655)
    canteros_def = [
        {"x": 39648.0, "z": 39861.4, "w": 16.5, "l": 7.4, "ang": 0.0, "paleta": 0},
        {"x": 39647.0, "z": 39836.8, "w": 16.0, "l": 7.0, "ang": 0.0, "paleta": 1},
        {"x": 39681.0, "z": 39886.8, "w": 12.0, "l": 4.2, "ang": -0.04, "paleta": 0},
        {"x": 39681.5, "z": 39909.2, "w": 12.0, "l": 4.2, "ang": -0.04, "paleta": 1},
        {"x": 39702.0, "z": 39885.8, "w": 11.0, "l": 4.2, "ang": -0.04, "paleta": 1},
        {"x": 39703.0, "z": 39908.0, "w": 11.0, "l": 4.2, "ang": -0.04, "paleta": 0},
        {"x": 39732.0, "z": 39885.5, "w": 9.0, "l": 4.0, "ang": 0.0, "paleta": 0},
        {"x": 39732.0, "z": 39907.5, "w": 9.0, "l": 4.0, "ang": 0.0, "paleta": 1},
        # Южные вытянутые клумбы вдоль верхнего и нижнего променадов (до Естая)
        {"x": 39644.5, "z": 40055.0, "w": 3.4, "l": 14.0, "ang": 0.08, "paleta": 0},
        {"x": 39633.5, "z": 40155.0, "w": 3.4, "l": 14.0, "ang": 0.08, "paleta": 1},
        {"x": 39623.5, "z": 40255.0, "w": 3.4, "l": 14.0, "ang": 0.08, "paleta": 0},
        {"x": 39708.0, "z": 40130.0, "w": 3.6, "l": 12.0, "ang": 0.14, "paleta": 1},
        {"x": 39686.0, "z": 40250.0, "w": 3.6, "l": 12.0, "ang": 0.12, "paleta": 0},
    ]
    for cn in canteros_def:
        bolsa(celda_de(cn["x"], cn["z"]))["canteros"].append(cn)

    # 6. Скамейки вдоль променадов (от Каирбаева до Естая)
    bancas_def = []
    for z in range(39832, 39880, 12):
        bancas_def.append([39641.2, float(z), math.pi * 0.5])
    for z in range(39928, 39988, 12):
        bancas_def.append([39641.0, float(z), math.pi * 0.5])
        bancas_def.append([39660.5, float(z), -math.pi * 0.5])
    for z in range(39798, 39864, 15):
        bancas_def.append([39729.0, float(z), -math.pi * 0.5])
    for z in range(39932, 39985, 15):
        bancas_def.append([39729.0, float(z), -math.pi * 0.5])
    # Южная часть променада (Кривенко -> Естая)
    for k in range(12):
        t = k / 11.0
        z = 40025.0 + t * 340.0
        x_low = 39634.0 - t * 32.0
        x_up = 39720.0 - t * 48.0
        bancas_def.append([x_low, z, math.pi * 0.5])
        bancas_def.append([x_up, z, -math.pi * 0.5])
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

    return {k: v for k, v in celdas.items() if any(v.values())}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=Path, default=RAIZ / "dist")
    ap.add_argument("--map-source", type=Path, default=Path("/workspace/pavlodar-life-greenery/map-source"))
    args = ap.parse_args()

    man = json.loads((args.dist / "pavlodar" / "manifest.json").read_text(encoding="utf-8"))
    out_dir = args.dist / "pavlodar-paisaje"
    out_dir.mkdir(parents=True, exist_ok=True)
    # Удаляем старые файлы клеток перед пересборкой
    for old in out_dir.glob("*.json"):
        old.unlink()

    celdas = construir_na_berezhnaya_centro(man["projection"], args.map_source)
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
