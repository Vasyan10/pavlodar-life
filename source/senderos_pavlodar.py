#!/usr/bin/env python3
import json, math, sqlite3, struct
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
OX, OZ = 40000.0, 40000.0
LON, LAT = 76.9414, 52.2845
SX, SZ = 68099.01528572946, 111320.0

def proyectar(lon, lat):
    return (OX + (lon - LON) * SX, OZ - (lat - LAT) * SZ)

def gpkg_wkb(blob):
    flags = blob[3]
    env = (flags >> 1) & 7
    env_len = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[env]
    return blob[8 + env_len:]

def parse_geom(wkb, off=0):
    endian = '<' if wkb[off] == 1 else '>'
    typ = struct.unpack(endian + 'I', wkb[off+1:off+5])[0]
    base = typ & 0xFF
    p = off + 5
    if base == 2:
        n = struct.unpack(endian + 'I', wkb[p:p+4])[0]; p += 4
        pts = []
        for _ in range(n):
            x, y = struct.unpack(endian + 'dd', wkb[p:p+16]); p += 16
            pts.append((x, y))
        return ('line', pts), p
    if base == 3:
        nr = struct.unpack(endian + 'I', wkb[p:p+4])[0]; p += 4
        rings = []
        for _ in range(nr):
            n = struct.unpack(endian + 'I', wkb[p:p+4])[0]; p += 4
            ring = []
            for _i in range(n):
                x, y = struct.unpack(endian + 'dd', wkb[p:p+16]); p += 16
                ring.append((x, y))
            rings.append(ring)
        return ('poly', rings), p
    if base in (5, 6):
        n = struct.unpack(endian + 'I', wkb[p:p+4])[0]; p += 4
        parts = []
        for _ in range(n):
            g, p = parse_geom(wkb, p)
            parts.append(g)
        return ('multi', parts), p
    raise ValueError('geom type ' + str(typ))

def lines_of(g):
    if g[0] == 'line':
        return [g[1]]
    if g[0] == 'multi':
        out = []
        for part in g[1]:
            out.extend(lines_of(part))
        return out
    return []

def polys_of(g):
    if g[0] == 'poly':
        return [g[1]]
    if g[0] == 'multi':
        out = []
        for part in g[1]:
            out.extend(polys_of(part))
        return out
    return []

def pip(x, z, ring):
    inside = False
    for i in range(len(ring)):
        x1, z1 = ring[i-1]
        x2, z2 = ring[i]
        if (z1 > z) != (z2 > z):
            xin = (x2 - x1) * (z - z1) / ((z2 - z1) or 1e-15) + x1
            if x < xin:
                inside = not inside
    return inside

def in_poly(x, z, rings):
    if not rings or not pip(x, z, rings[0]):
        return False
    for hole in rings[1:]:
        if pip(x, z, hole):
            return False
    return True

def dist_seg(x, z, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    l = dx*dx + dz*dz
    t = 0 if not l else max(0, min(1, ((x-a[0])*dx + (z-a[1])*dz) / l))
    return math.hypot(x - a[0] - t*dx, z - a[1] - t*dz)

def dist_poly(x, z, rings):
    best = 1e9
    for ring in rings:
        for i in range(len(ring)):
            best = min(best, dist_seg(x, z, ring[i-1], ring[i]))
    return best

def cell_id(x, z):
    return str(round(x/256)) + '_' + str(round((z+115)/256))

def length(pts):
    return sum(math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(pts, pts[1:]))

def round_pts(pts):
    out = []
    for x, z in pts:
        q = [round(x, 2), round(z, 2)]
        if not out or out[-1] != q:
            out.append(q)
    return out

def main():
    db = sqlite3.connect(ROOT / 'map-source/pavlodar-city.gpkg')
    parks = []
    for fclass, geom in db.execute("select fclass, geom from gis_osm_landuse_a_free where fclass='park'"):
        g, _ = parse_geom(gpkg_wkb(geom))
        for rings in polys_of(g):
            parks.append([[proyectar(lon, lat) for lon, lat in ring] for ring in rings])
    paths = []
    for fclass, geom in db.execute("select fclass, geom from gis_osm_roads_free where fclass in ('footway','path','pedestrian','cycleway')"):
        g, _ = parse_geom(gpkg_wkb(geom))
        for line in lines_of(g):
            pts = [proyectar(lon, lat) for lon, lat in line]
            if len(pts) < 2:
                continue
            cur = []
            kept = []
            for a, b in zip(pts, pts[1:]):
                mx, mz = (a[0]+b[0])/2, (a[1]+b[1])/2
                inside = False
                for rings in parks:
                    if in_poly(mx, mz, rings) or dist_poly(mx, mz, rings) <= 4:
                        inside = True
                        break
                if inside:
                    if not cur:
                        cur = [a]
                    cur.append(b)
                else:
                    if len(cur) >= 2 and length(cur) >= 8:
                        kept.append(cur)
                    cur = []
            if len(cur) >= 2 and length(cur) >= 8:
                kept.append(cur)
            for k in kept:
                paths.append(('park', round_pts(k)))
    emb = json.loads((ROOT / 'map-source/osm-embankment.geojson').read_text())
    for f in emb['features']:
        props = f.get('properties') or {}
        if props.get('highway') not in ('footway', 'path', 'pedestrian', 'cycleway'):
            continue
        xz = props.get('game_xz')
        if not xz or len(xz) < 2:
            continue
        pts = round_pts([(p[0], p[1]) for p in xz])
        if length(pts) >= 8:
            paths.append(('nab', pts))
    land_dir = ROOT / 'dist/pavlodar-paisaje'
    for fn in sorted(land_dir.glob('*.json')):
        if fn.name == 'indice.json':
            continue
        data = json.loads(fn.read_text())
        for s in data.get('senderos') or []:
            pts = round_pts([(p[0], p[1]) for p in s.get('pts') or []])
            if len(pts) >= 2 and length(pts) >= 8:
                paths.append(('nab', pts))
    seen = set()
    grouped = {}
    counts = {'park': 0, 'nab': 0}
    for kind, pts in paths:
        key = (kind, tuple(tuple(p) for p in pts))
        rev = (kind, tuple(tuple(p) for p in reversed(pts)))
        if key in seen or rev in seen:
            continue
        seen.add(key)
        mx = sum(p[0] for p in pts) / len(pts)
        mz = sum(p[1] for p in pts) / len(pts)
        grouped.setdefault(cell_id(mx, mz), []).append({'k': kind, 'pts': pts})
        counts[kind] += 1
    out = ROOT / 'dist/senderosPavlodar.js'
    body = json.dumps(grouped, ensure_ascii=False, separators=(',', ':'))
    header = '// Dorozhki parkov i naberezhnoj Pavlodara. Sobrano source/senderos_pavlodar.py.\n'
    out.write_text(header + 'export const SENDEROS_PAVLODAR=' + body + '\n')
    print('parks', len(parks), 'lines', counts, 'cells', len(grouped), 'bytes', out.stat().st_size)

if __name__ == '__main__':
    main()
