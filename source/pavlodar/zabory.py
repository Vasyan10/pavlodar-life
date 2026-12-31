"""Заборы частных домов Павлодара.

Частный дом: 1 этаж, профиль 0 или 5, площадь меньше 240 м².
Участок — отступ от дома, обрезанный проезжей частью с тротуаром и соседними зданиями.
На стороне к улице оставляется проём около 3 м.
Многоэтажки не огораживаются: в исходных данных OSM нет barrier=fence/wall.
Геометрия пишется в dist/cerramientosDatos.js и подключается через dist/cerramientosIndice.js,
рисует её cerramientos.js.
"""
from pathlib import Path
import json
import math
import gzip
from shapely.geometry import Polygon, LineString, Point, box
from shapely import make_valid
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
ESTILO = 41  # лёгкая решётка cerramientos.js
OTSTUP = 3.0
TROTUAR = 2.57
VOROTA = 3.2

def celda(x, z):
    return (math.floor((x + 128) / 256), math.floor((z + 243) / 256))

def _leer(p):
    return json.loads(gzip.decompress(p.read_bytes()))

def _chastnyy(b, poly):
    return b[1] == 1 and b[2] in (0, 5) and 25 <= poly.area < 240

def postroit(celdas):
    roads, seen = [], set()
    houses = []
    others = []
    for d in celdas.values():
        for v in d[0]:
            if len(v[3]) < 2:
                continue
            key = (v[0], tuple(map(tuple, v[3])))
            if key in seen or (v[0], tuple(map(tuple, v[3][::-1]))) in seen:
                continue
            seen.add(key)
            roads.append(LineString(v[3]).buffer(v[0] / 100 + TROTUAR + 0.35, cap_style=2, join_style=2))
        for b in d[1]:
            if len(b[3]) < 3:
                continue
            poly = make_valid(Polygon(b[3]))
            if poly.is_empty or poly.area < 4:
                continue
            if _chastnyy(b, poly):
                houses.append(poly)
            others.append(poly)
    rt = STRtree(roads)
    bt = STRtree(others)
    plots = []
    for h in houses:
        cand = h.buffer(OTSTUP, join_style=2)
        for k in rt.query(cand):
            g = roads[int(k)]
            if g.intersects(cand):
                cand = cand.difference(g)
        for k in bt.query(cand):
            g = others[int(k)]
            if g.equals(h):
                continue
            if g.intersects(cand):
                cand = cand.difference(g.buffer(0.45, join_style=2))
        if cand.is_empty:
            continue
        if cand.geom_type == 'MultiPolygon':
            keep = [g for g in cand.geoms if g.intersects(h)]
            if not keep:
                continue
            cand = max(keep, key=lambda g: g.area)
        if cand.geom_type != 'Polygon' or cand.area < h.area + 4:
            continue
        plots.append((h, cand))

    lines = []
    vorot = 0
    road_lines = roads
    for h, plot in plots:
        ring = list(plot.exterior.coords)
        # сторона к ближайшей дороге
        best = None
        for i in range(len(ring) - 1):
            a, b = ring[i], ring[i + 1]
            seg = LineString([a, b])
            if seg.length < 1.2:
                continue
            mid = seg.interpolate(0.5, normalized=True)
            dist = min((road_lines[int(k)].distance(mid) for k in rt.query(mid.buffer(40))), default=1e9)
            if best is None or dist < best[0]:
                best = (dist, i, seg)
        gate = None
        if best and best[2].length >= VOROTA + 0.6 and best[0] < 18:
            gate = best[2]
        boundary = plot.exterior
        if gate is not None:
            mid = gate.interpolate(0.5, normalized=True)
            cut = mid.buffer(VOROTA / 2, cap_style=2)
            # buffer circle cuts more than width on diagonal; use segment buffer
            coords = list(gate.coords)
            dx, dz = coords[-1][0] - coords[0][0], coords[-1][1] - coords[0][1]
            L = math.hypot(dx, dz) or 1
            ux, uz = dx / L, dz / L
            half = VOROTA / 2
            p1 = (mid.x - ux * half, mid.y - uz * half)
            p2 = (mid.x + ux * half, mid.y + uz * half)
            cut = LineString([p1, p2]).buffer(0.35, cap_style=2)
            boundary = boundary.difference(cut)
            vorot += 1
        parts = list(boundary.geoms) if hasattr(boundary, 'geoms') else [boundary]
        for part in parts:
            if part.geom_type == 'LineString' and part.length > 0.6:
                lines.append(part)
    # Не ставить забор на проезжую часть и тротуар.
    zapret = unary_union(roads) if roads else None
    ochishchennye = []
    for ln in lines:
        if zapret is None or not ln.intersects(zapret):
            ochishchennye.append(ln)
            continue
        rest = ln.difference(zapret)
        parts = list(rest.geoms) if hasattr(rest, 'geoms') else [rest]
        for part in parts:
            if part.geom_type == 'LineString' and part.length > 0.6:
                ochishchennye.append(part)
    lines = ochishchennye
    merged = unary_union(lines) if lines else None
    if merged is None:
        return {}, 0, 0
    geoms = list(merged.geoms) if hasattr(merged, 'geoms') else [merged]
    por_celdas = {}
    kuskov = 0
    for g in geoms:
        if g.geom_type != 'LineString' or g.length < 0.6:
            continue
        coords = list(g.coords)
        # режем по клеткам грубо: кладём весь кусок в клетку середины, если не пересекает границу сильно
        mx = sum(p[0] for p in coords) / len(coords)
        mz = sum(p[1] for p in coords) / len(coords)
        i, j = celda(mx, mz)
        key = f'{i}_{j}'
        pts = []
        for x, z in coords:
            pts.extend([round(x, 2), round(z, 2)])
        por_celdas.setdefault(key, []).append([ESTILO, 1, 1] + pts)
        kuskov += 1
    return por_celdas, len(plots), vorot

def zapisat(dist):
    carpeta = dist / 'pavlodar'
    celdas = {}
    for f in sorted(carpeta.glob('*.bin')):
        if f.name == 'atlas.bin':
            continue
        celdas[f.stem] = _leer(f)
    por, plots, vorot = postroit(celdas)
    datos = dist / 'cerramientosDatos.js'
    texto = datos.read_text(encoding='utf-8')
    marca = '\n// PAVLODAR-ZABORY\n'
    if marca in texto:
        texto = texto[:texto.index(marca)] + '\n'
    # вставить записи в объект celdas
    idx = texto.index('export const celdas=')
    brace = texto.index('{', idx)
    insert = ''.join(json.dumps(k) + ':' + json.dumps(v, separators=(',', ':')) + ',' for k, v in sorted(por.items()))
    texto = texto[:brace + 1] + insert + texto[brace + 1:]
    if not texto.endswith('\n'):
        texto += '\n'
    texto += marca
    datos.write_text(texto, encoding='utf-8')

    indice = dist / 'cerramientosIndice.js'
    it = indice.read_text(encoding='utf-8')
    start = it.index('new Set("') + len('new Set("')
    end = it.index('"', start)
    ids = set(it[start:end].split())
    ids.update(por)
    it = it[:start] + ' '.join(sorted(ids)) + it[end:]
    indice.write_text(it, encoding='utf-8')
    return {'uchastkov': plots, 'vorot': vorot, 'kuskov': sum(len(v) for v in por.values()), 'celdas': len(por)}

if __name__ == '__main__':
    print(json.dumps(zapisat(RAIZ / 'dist'), ensure_ascii=False))
