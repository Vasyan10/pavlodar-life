"""Наземные пешеходные переходы OSM для слоя d[7] клеток Павлодара.

Формат записи d[7] в Павлодаре: [x, z, угол оси дороги atan2(dz, dx) в радианах, полуширина дороги в метрах].
Источник: map-source/pavlodar_osm_crossings.json.gz (узлы highway=crossing и линии footway=crossing,
© OpenStreetMap contributors, ODbL 1.0).

Запуск из корня репозитория (меняет только d[7] существующих клеток и хэши):
    python source/pavlodar/cruces.py
    python source/versionar_modulos.py
compilar.py вызывает ту же функцию заполнить() при полной сборке.
"""
from pathlib import Path
import gzip
import hashlib
import json
import math
import sys
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parents[2]
LAT, LON = 52.2845, 76.9414
OX, OZ = 40000.0, 40000.0
ESCALA_X = 111320 * math.cos(math.radians(LAT))
ESCALA_Z = 111320
ИСТОЧНИК = 'pavlodar_osm_crossings.json.gz'
ПРИВЯЗКА_УЗЛА = 8.0      # узел дальше этого от оси проезжей дороги не считается переходом через неё
ПРИВЯЗКА_ЛИНИИ = 6.0     # линия перехода, не доходящая до оси, но ближе этого
ДУБЛЬ = 5.0             # две записи ближе этого на одной дороге — один переход

# Переходы PR №53: узлы OSM 14048805657 и 6623534557.
СУЩЕСТВУЮЩИЕ = ([39974.36, 39980.6, -1.623, 9.68], [39975.85, 40009.2, -1.6281, 9.68])

def proyectar(lon, lat):
    return (OX + (lon - LON) * ESCALA_X, OZ - (lat - LAT) * ESCALA_Z)

def celda(x, z):
    return (math.floor((x + 128) / 256), math.floor((z + 243) / 256))

def _угол(a, b):
    return abs(math.sin(a - b))

def _касательная(линия, s):
    a = линия.interpolate(max(0.0, s - 2)); b = линия.interpolate(min(линия.length, s + 2))
    return math.atan2(b.y - a.y, b.x - a.x)

class Дороги:
    def __init__(self, записи):
        # записи: (полуширина_см, линия). Куски одной дороги в соседних клетках совпадают — берём уникальные.
        видели = set(); self.линии = []; self.ширины = []
        for w, pts in записи:
            if len(pts) < 2: continue
            ключ = (w, tuple(map(tuple, pts)))
            обратно = (w, tuple(map(tuple, pts[::-1])))
            if ключ in видели or обратно in видели: continue
            видели.add(ключ)
            линия = LineString(pts)
            if линия.length < 0.2: continue
            self.линии.append(линия); self.ширины.append(w / 100)
        self.дерево = STRtree(self.линии)
        self.узлы = self._перекрёстки()

    def рядом(self, p, r):
        return [int(i) for i in self.дерево.query(p.buffer(r)) if self.линии[int(i)].distance(p) <= r]

    def _перекрёстки(self):
        точки = []
        for i, л in enumerate(self.линии):
            for j in self.дерево.query(л):
                j = int(j)
                if j <= i: continue
                g = л.intersection(self.линии[j])
                if g.is_empty: continue
                части = list(g.geoms) if hasattr(g, 'geoms') else [g]
                for ч in части:
                    if ч.geom_type == 'Point':
                        точки.append(ч)
        # концы дорог, упирающиеся в другую дорогу (Т-образный перекрёсток без общей точки)
        концы = []
        for i, л in enumerate(self.линии):
            for c in (л.coords[0], л.coords[-1]):
                p = Point(c)
                for j in self.рядом(p, 0.6):
                    if j != i and _угол(_касательная(л, л.project(p)), _касательная(self.линии[j], self.линии[j].project(p))) > 0.34:
                        концы.append(p); break
        все = точки + концы
        return STRtree(все) if все else None, все

    def до_перекрёстка(self, p):
        дерево, все = self.узлы
        if not все: return math.inf
        return min(все[int(i)].distance(p) for i in дерево.query(p.buffer(30))) if len(дерево.query(p.buffer(30))) else math.inf

def _направления_линии(линия, p):
    s = линия.project(p)
    a = линия.interpolate(max(0.0, s - 3)); b = линия.interpolate(min(линия.length, s + 3))
    return math.atan2(b.y - a.y, b.x - a.x)

def _выбрать_дорогу(дороги, p, направление, радиус):
    кандидаты = дороги.рядом(p, радиус)
    if not кандидаты: return None
    def оценка(i):
        d = дороги.линии[i].distance(p)
        return d
    if направление is not None:
        # дорога, которую пересекает переход: её ось ближе всего к перпендикуляру к линии перехода
        поперёк = [i for i in кандидаты if _угол(_касательная(дороги.линии[i], дороги.линии[i].project(p)), направление) > 0.5]
        if поперёк: кандидаты = поперёк
    лучший = min(кандидаты, key=lambda i: (round(дороги.линии[i].distance(p), 1), -дороги.ширины[i]))
    # на перекрёстке узел лежит на двух дорогах: если направления нет, берём более широкую
    близкие = [i for i in кандидаты if дороги.линии[i].distance(p) <= дороги.линии[лучший].distance(p) + 0.3]
    if направление is None and len(близкие) > 1:
        углы = [_касательная(дороги.линии[i], дороги.линии[i].project(p)) for i in близкие]
        if any(_угол(a, b) > 0.34 for a in углы for b in углы):
            лучший = max(близкие, key=lambda i: дороги.ширины[i])
    return лучший

def _немаркированный(tags):
    return tags.get('crossing') in ('unmarked', 'no') or tags.get('crossing:markings') == 'no'

def _разнесён(tags):
    return tags.get('tunnel') not in (None, 'no') or tags.get('bridge') not in (None, 'no') or str(tags.get('layer', '0')).startswith('-')

def собрать(источник, дороги, граница=None):
    данные = json.loads(gzip.decompress(Path(источник).read_bytes()))
    узлы = данные['nodes']; линии = данные['ways']
    разнесённые = [LineString([proyectar(lon, lat) for lat, lon in g]) for _, _, g, t in данные.get('grade_separated', [])
                   if t.get('tunnel') == 'yes' or t.get('bridge') not in (None, 'no')]
    дерево_р = STRtree(разнесённые) if разнесённые else None
    помеченные = {n for _, ids, _, _ in линии for n in ids}
    линии_узла = {}
    for wid, ids, g, t in линии:
        for n in ids:
            линии_узла.setdefault(n, []).append((wid, ids, g, t))
    отчёт = {'узлов': len(узлы), 'линий': len(линии), 'вне_границы': 0, 'немаркированных': 0, 'разнесённых': 0,
             'без_дороги': 0, 'перекрёсток_junction': 0, 'из_линий': 0, 'дублей': 0, 'сдвинуто_от_перекрёстка': 0}
    кандидаты = []  # dict: p, дорога, источник

    def добавить(p, i, источник_id):
        кандидаты.append({'p': p, 'i': i, 'src': источник_id})

    for nid, lat, lon, tags in узлы:
        p = Point(*proyectar(lon, lat))
        if граница is not None and not граница.covers(p):
            отчёт['вне_границы'] += 1; continue
        if _немаркированный(tags):
            отчёт['немаркированных'] += 1; continue
        if _разнесён(tags) or (дерево_р is not None and any(разнесённые[int(k)].distance(p) < 3 for k in дерево_р.query(p.buffer(3)))):
            отчёт['разнесённых'] += 1; continue
        if tags.get('junction') == 'yes':
            отчёт['перекрёсток_junction'] += 1; continue
        направление = None
        свои = линии_узла.get(nid)
        if свои:
            углы = []
            for wid, ids, g, t in свои:
                л = LineString([proyectar(lo, la) for la, lo in g])
                углы.append(_направления_линии(л, p))
            направление = углы[0]
        i = _выбрать_дорогу(дороги, p, направление, ПРИВЯЗКА_УЗЛА)
        if i is None:
            отчёт['без_дороги'] += 1; continue
        добавить(p, i, ('node', nid))

    # Линии footway=crossing без узла highway=crossing: пересечение линии с осью дороги.
    for wid, ids, g, t in линии:
        if any(n in {u[0] for u in узлы} for n in ids): continue
        if _немаркированный(t):
            отчёт['немаркированных'] += 1; continue
        if _разнесён(t):
            отчёт['разнесённых'] += 1; continue
        л = LineString([proyectar(lo, la) for la, lo in g])
        направление = math.atan2(л.coords[-1][1] - л.coords[0][1], л.coords[-1][0] - л.coords[0][0])
        найдено = []
        рядом = []
        середина = л.interpolate(0.5, normalized=True)
        for i in дороги.дерево.query(л.buffer(ПРИВЯЗКА_ЛИНИИ)):
            i = int(i); дорога = дороги.линии[i]
            if _угол(_касательная(дорога, дорога.project(середина)), направление) < 0.5: continue
            перес = дорога.intersection(л)
            точки = [] if перес.is_empty else [ч for ч in (перес.geoms if hasattr(перес, 'geoms') else [перес]) if ч.geom_type == 'Point']
            # Касание в вершине иногда не даёт точки пересечения: линия в 0,3 м от оси тоже пересекает дорогу.
            if not точки and дорога.distance(л) <= 0.3:
                точки = [дорога.interpolate(дорога.project(середина))]
            if точки:
                for q in точки: найдено.append((q, i))
            elif дорога.distance(л) <= ПРИВЯЗКА_ЛИНИИ:
                рядом.append((дорога.interpolate(дорога.project(середина)), i))
        # Линия, не дошедшая до оси (например, участок через разделительную полосу), даёт не больше одной точки.
        if not найдено and рядом:
            найдено = [min(рядом, key=lambda qi: qi[0].distance(л))]
        # одна линия может лежать рядом с кусками одной дороги; пересечения с разными дорогами — разные переходы
        # У стыка дорог линия касается и боковой дороги: из близких точек оставляем дорогу, поперечную линии перехода.
        группы = []
        for q, i in найдено:
            for г in группы:
                if г[0][0].distance(q) < ДУБЛЬ:
                    г.append((q, i)); break
            else:
                группы.append([(q, i)])
        for г in группы:
            q, i = max(г, key=lambda qi: (_угол(_касательная(дороги.линии[qi[1]], дороги.линии[qi[1]].project(qi[0])), направление), дороги.ширины[qi[1]]))
            добавить(q, i, ('way', wid))
            отчёт['из_линий'] += 1

    # На ось дороги, затем дубли.
    записи = []
    for к in кандидаты:
        i = к['i']; дорога = дороги.линии[i]
        s = дорога.project(к['p']); q = дорога.interpolate(s)
        записи.append({'q': q, 'i': i, 's': s, 'src': к['src'], 'узел': к['src'][0] == 'node'})
    записи.sort(key=lambda з: (not з['узел'], з['src'][1]))
    итог = []
    for з in записи:
        дубль = None
        for д in итог:
            if д['q'].distance(з['q']) < ДУБЛЬ:
                дубль = д; break
        if дубль is not None:
            отчёт['дублей'] += 1; continue
        итог.append(з)

    результат = []
    for з in итог:
        дорога = дороги.линии[з['i']]; s = з['s']
        q = з['q']
        угол = _касательная(дорога, s)
        результат.append({'x': q.x, 'z': q.y, 'a': угол, 'w': дороги.ширины[з['i']], 'src': з['src']})
    отчёт['переходов'] = len(результат)
    return результат, отчёт

def заполнить(клетки, источник, граница=None):
    """Заменяет d[7] во всех клетках. клетки: dict id -> массив слоёв. Возвращает отчёт."""
    записи = []
    for d in клетки.values():
        for v in d[0]:
            записи.append((v[0], v[3]))
    дороги = Дороги(записи)
    переходы, отчёт = собрать(источник, дороги, граница)
    # Два перехода PR №53 через Сатпаева у Кривенко сохраняются в исходном виде.
    прежние = СУЩЕСТВУЮЩИЕ
    for d in клетки.values():
        d[7] = []
    for п in переходы:
        i, j = celda(п['x'], п['z']); ключ = f'{i}_{j}'
        if ключ not in клетки:
            отчёт.setdefault('нет_клетки', 0); отчёт['нет_клетки'] += 1; continue
        запись = [round(п['x'], 2), round(п['z'], 2), round(п['a'], 4), round(п['w'], 2)]
        for стар in прежние:
            if math.hypot(запись[0] - стар[0], запись[1] - стар[1]) < 0.5:
                запись = list(стар)
        клетки[ключ][7].append(запись)
    for d in клетки.values():
        d[7].sort()
    отчёт['записано'] = sum(len(d[7]) for d in клетки.values())
    return отчёт

def _читать(путь):
    return json.loads(gzip.decompress(путь.read_bytes()))

def _писать(путь, данные):
    содержимое = json.dumps(данные, ensure_ascii=False, separators=(',', ':')).encode()
    путь.write_bytes(gzip.compress(содержимое, mtime=0))
    return hashlib.sha256(содержимое).hexdigest()[:12]

def обновить_dist(dist, источник):
    папка = dist / 'pavlodar'
    клетки = {}
    for f in sorted(папка.glob('*.bin')):
        if f.name == 'atlas.bin': continue
        клетки[f.stem] = _читать(f)
    отчёт = заполнить(клетки, источник)
    манифест = json.loads((папка / 'manifest.json').read_text(encoding='utf-8'))
    изменены = []
    for ключ, d in клетки.items():
        содержимое = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
        хэш = hashlib.sha256(содержимое).hexdigest()[:12]
        if манифест['cells'].get(ключ) != хэш:
            (папка / f'{ключ}.bin').write_bytes(gzip.compress(содержимое, mtime=0))
            манифест['cells'][ключ] = хэш
            изменены.append(ключ)
    (папка / 'manifest.json').write_text(json.dumps(манифест, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    js = dist / 'pavlodarDatos.js'
    текст = js.read_text(encoding='utf-8')
    начало = текст.index('export const CELDAS=') + len('export const CELDAS=')
    конец = текст.index('\n', начало)
    текст = текст[:начало] + json.dumps(манифест['cells'], separators=(',', ':')) + текст[конец:]
    js.write_text(текст, encoding='utf-8')
    отчёт['изменённых_клеток'] = len(изменены)
    return отчёт

if __name__ == '__main__':
    dist = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'dist'
    print(json.dumps(обновить_dist(dist, RAIZ / 'map-source' / ИСТОЧНИК), ensure_ascii=False))
