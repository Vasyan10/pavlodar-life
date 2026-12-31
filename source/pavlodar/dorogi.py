
"""Закрыть разрывы асфальта там, где конец дороги не доходит до пересекаемой улицы.

Общее правило: конец проезжей части, который смотрит на другую дорогу и не лежит
на её покрытии, продлевается коротким участком той же ширины до оси этой дороги.
Концы, которые продолжаются другой дорогой, не трогаются. Бордюры d[4] правятся
только рядом с добавленным участком.

Запуск из корня: python source/pavlodar/dorogi.py
"""
from pathlib import Path
import gzip
import hashlib
import json
import math
import sys
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union, substring
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
GAP_MIN = 0.6
GAP_MAX = 6.0

def celda(x, z):
    return (math.floor((x + 128) / 256), math.floor((z + 243) / 256))

def _leer(p):
    return json.loads(gzip.decompress(p.read_bytes()))

def _roads(celdas):
    lines, widths, meta, seen = [], [], [], set()
    for d in celdas.values():
        for v in d[0]:
            if len(v[3]) < 2:
                continue
            key = (v[0], tuple(map(tuple, v[3])))
            if key in seen or (v[0], tuple(map(tuple, v[3][::-1]))) in seen:
                continue
            seen.add(key)
            ln = LineString(v[3])
            if ln.length < 0.4:
                continue
            lines.append(ln)
            widths.append(v[0] / 100)
            meta.append(v)
    return lines, widths, meta

def conectores(celdas):
    lines, widths, meta = _roads(celdas)
    surfs = [lines[i].buffer(widths[i], cap_style=2, join_style=2) for i in range(len(lines))]
    st = STRtree(surfs)
    tree = STRtree(lines)
    ends = []
    for i, ln in enumerate(lines):
        cs = list(ln.coords)
        ends.append((i, cs[0], cs[1]))
        ends.append((i, cs[-1], cs[-2]))
    ep = [Point(e[1]) for e in ends]
    et = STRtree(ep)
    out = []
    for n, (i, end, prev) in enumerate(ends):
        p = Point(end)
        near = False
        for k in et.query(p.buffer(1.2)):
            k = int(k)
            if k != n and ep[k].distance(p) < 1.2:
                near = True
                break
        if near:
            continue
        inside = False
        for k in st.query(p):
            k = int(k)
            if k != i and surfs[k].covers(p):
                inside = True
                break
        if inside:
            continue
        dx, dz = end[0] - prev[0], end[1] - prev[1]
        L = math.hypot(dx, dz) or 1
        ux, uz = dx / L, dz / L
        best = None
        for j in tree.query(p.buffer(18)):
            j = int(j)
            if j == i:
                continue
            q = lines[j].interpolate(lines[j].project(p))
            vx, vz = q.x - p.x, q.y - p.y
            vl = math.hypot(vx, vz) or 1
            if (ux * vx + uz * vz) / vl < 0.8:
                continue
            dist = surfs[j].distance(p)
            if dist < GAP_MIN or dist > GAP_MAX:
                continue
            if best is None or dist < best[0]:
                best = (dist, j, q)
        if not best:
            continue
        dist, j, q = best
        out.append({
            'from': (end[0], end[1]),
            'to': (q.x, q.y),
            'gap': dist,
            'src': meta[i],
        })
    return out

def _partir(pts):
    """Режет отрезок по границам клеток, возвращает [(ключ, точки)]."""
    ln = LineString(pts)
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    i0, j0 = celda(min(xs), min(zs))
    i1, j1 = celda(max(xs), max(zs))
    piezas = []
    for i in range(min(i0, i1) - 1, max(i0, i1) + 2):
        for j in range(min(j0, j1) - 1, max(j0, j1) + 2):
            caja = box(i * 256 - 128, j * 256 - 243, i * 256 + 128, j * 256 + 13)
            g = ln.intersection(caja)
            if g.is_empty:
                continue
            partes = list(g.geoms) if hasattr(g, 'geoms') else [g]
            for parte in partes:
                if parte.geom_type == 'LineString' and parte.length > 0.05:
                    piezas.append((f'{i}_{j}', [[round(x, 2), round(z, 2)] for x, z in parte.coords]))
    return piezas

def aplicar(celdas):
    cons = conectores(celdas)
    # Не продлевать дорогу через размеченную парковку: там асфальт площадки и тротуар.
    park = RAIZ / 'dist' / 'pavlodar-parking'
    if park.exists():
        from shapely.geometry import Polygon
        lotes = []
        for f in park.glob('*.json'):
            if f.name == 'indice.json':
                continue
            datos = json.loads(f.read_text(encoding='utf-8'))
            for lot in datos.get('lots', []):
                if lot.get('poly'):
                    lotes.append(Polygon(lot['poly']))
        cons = [c for c in cons if not any(LineString([c['from'], c['to']]).intersects(poly) for poly in lotes)]
    lines, widths, meta = _roads(celdas)
    viejas = [lines[i].buffer(widths[i], cap_style=2, join_style=2) for i in range(len(lines))]
    vieja = unary_union(viejas)
    nuevas = []
    for c in cons:
        src = c['src']
        fx, fz = c['from']
        tx, tz = c['to']
        movido = False
        for d in celdas.values():
            for v in d[0]:
                pts = v[3]
                if len(pts) < 2:
                    continue
                for extremo in (0, -1):
                    if abs(pts[extremo][0] - fx) < 0.05 and abs(pts[extremo][1] - fz) < 0.05:
                        pts.insert(0, [round(tx, 2), round(tz, 2)]) if extremo == 0 else pts.append([round(tx, 2), round(tz, 2)])
                        movido = True
        if not movido:
            continue
        seg = [[fx, fz], [tx, tz]]
        w = src[0] / 100
        nuevas.append(LineString(seg).buffer(w, cap_style=2, join_style=2))
    # Узел на пересекаемой дороге, иначе граф считает продлённый конец обрывом.
    for c in cons:
        tx, tz = round(c['to'][0], 2), round(c['to'][1], 2)
        for d in celdas.values():
            for v in d[0]:
                pts = v[3]
                if len(pts) < 2:
                    continue
                if min(math.hypot(tx - p[0], tz - p[1]) for p in pts) < 0.12:
                    continue
                linea = LineString(pts)
                if linea.distance(Point(tx, tz)) > 0.2:
                    continue
                nuevos = [pts[0]]
                puesto = False
                for i in range(1, len(pts)):
                    a, b = pts[i - 1], pts[i]
                    if not puesto and LineString([a, b]).distance(Point(tx, tz)) < 0.2:
                        nuevos.append([tx, tz])
                        puesto = True
                    nuevos.append(b)
                if puesto:
                    v[3] = nuevos
    if not nuevas:
        return {'conectores': 0}
    nueva = unary_union(nuevas)
    # Убрать бордюр внутри нового асфальта и старые торцы, попавшие в проезд.
    zona = nueva.buffer(0.2)
    for d in celdas.values():
        quedan = []
        for e in d[4]:
            if len(e) < 2:
                continue
            ln = LineString(e)
            if not ln.intersects(zona):
                quedan.append(e)
                continue
            resto = ln.difference(zona)
            partes = list(resto.geoms) if hasattr(resto, 'geoms') else [resto]
            for parte in partes:
                if parte.geom_type == 'LineString' and parte.length > 0.2:
                    quedan.append([[round(x, 2), round(z, 2)] for x, z in parte.coords])
        d[4] = quedan
    # Новые боковые края: граница нового покрытия вне старого, без поперечных торцов.
    borde = nueva.boundary.difference(vieja.buffer(0.15))
    partes = list(borde.geoms) if hasattr(borde, 'geoms') else [borde]
    agregados = 0
    for parte in partes:
        if parte.geom_type != 'LineString' or parte.length < 0.3:
            continue
        # отбросить короткие поперечные куски у оси, если они поперёк
        for clave, pts in _partir(list(parte.coords)):
            if clave in celdas:
                celdas[clave][4].append(pts)
                agregados += 1
    # Убрать куски бордюра, которые после продления оказались внутри проезжей части.
    superficies=[]
    vistos=set()
    for d in celdas.values():
        for v in d[0]:
            if len(v[3])<2: continue
            key=(v[0], tuple(map(tuple,v[3])))
            if key in vistos or (v[0], tuple(map(tuple,v[3][::-1]))) in vistos: continue
            vistos.add(key)
            superficies.append(LineString(v[3]).buffer(max(0.2, v[0]/100-0.18), cap_style=2, join_style=2))
    dentro=unary_union(superficies)
    cerca=nueva.buffer(55)
    quitados=0
    for d in celdas.values():
        quedan=[]
        for e in d[4]:
            if len(e)<2:
                continue
            ln=LineString(e)
            if not ln.intersects(cerca) or not ln.intersects(dentro):
                quedan.append(e)
                continue
            resto=ln.difference(dentro)
            partes=list(resto.geoms) if hasattr(resto,'geoms') else [resto]
            guardado=False
            for parte in partes:
                if parte.geom_type=='LineString' and parte.length>0.25:
                    quedan.append([[round(x,2), round(z,2)] for x,z in parte.coords])
                    guardado=True
            if not guardado:
                quitados+=1
        d[4]=quedan
    return {'conectores': len(cons), 'bordes': agregados, 'quitados': quitados,
            'gaps': [round(c['gap'], 2) for c in cons]}

def actualizar(dist):
    carpeta = dist / 'pavlodar'
    celdas = {}
    for f in sorted(carpeta.glob('*.bin')):
        if f.name == 'atlas.bin':
            continue
        celdas[f.stem] = _leer(f)
    informe = aplicar(celdas)
    manifiesto = json.loads((carpeta / 'manifest.json').read_text(encoding='utf-8'))
    cambiadas = []
    for clave, d in celdas.items():
        contenido = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
        h = hashlib.sha256(contenido).hexdigest()[:12]
        if manifiesto['cells'].get(clave) != h:
            (carpeta / f'{clave}.bin').write_bytes(gzip.compress(contenido, mtime=0))
            manifiesto['cells'][clave] = h
            cambiadas.append(clave)
    (carpeta / 'manifest.json').write_text(json.dumps(manifiesto, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    js = dist / 'pavlodarDatos.js'
    texto = js.read_text(encoding='utf-8')
    inicio = texto.index('export const CELDAS=') + len('export const CELDAS=')
    fin = texto.index('\n', inicio)
    texto = texto[:inicio] + json.dumps(manifiesto['cells'], separators=(',', ':')) + texto[fin:]
    js.write_text(texto, encoding='utf-8')
    informe['celdas'] = len(cambiadas)
    return informe

if __name__ == '__main__':
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'dist'
    print(json.dumps(actualizar(dist), ensure_ascii=False))
