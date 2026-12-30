// Проверка раскладки ландшафта набережной по OSM (map-source/osm-embankment.geojson):
// объекты слоя не должны перекрывать пешеходные проходы и велодорожки, фонтаны должны совпадать с контурами OSM.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'

const ms = new URL('../map-source/osm-embankment.geojson', import.meta.url)
const geo = JSON.parse(readFileSync(ms, 'utf8'))
const man = JSON.parse(readFileSync(new URL('../dist/pavlodar/manifest.json', import.meta.url), 'utf8'))
const P = man.projection
const toXZ = ([lon, lat]) => [P.offset_x + (lon - P.origin_lon) * P.meters_per_degree_lon, P.offset_z - (lat - P.origin_lat) * P.meters_per_degree_lat]

const prohody = [], velo = [], fontany = new Map()
for (const f of geo.features) {
 const pr = f.properties || {}, gm = f.geometry
 if (!gm) continue
 if (gm.type === 'LineString' && (pr.highway === 'footway' || pr.highway === 'steps')) prohody.push({id: pr.osm_id, pts: gm.coordinates.map(toXZ), w: pr.highway === 'steps' ? 4 : 2.4})
 if (gm.type === 'LineString' && pr.highway === 'cycleway') velo.push({id: pr.osm_id, pts: gm.coordinates.map(toXZ), w: 3.0})
 if (pr.amenity === 'fountain' && gm.type === 'Polygon') fontany.set(pr.osm_id, gm.coordinates[0].map(toXZ))
}
assert.ok(prohody.length > 30 && velo.length >= 1, 'в geojson нет проходов или велодорожек')

const dseg = (px, pz, a, b) => {
 const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz
 const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2))
 return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz)
}
const dline = (x, z, pts) => { let d = Infinity; for (let i = 1; i < pts.length; i++) d = Math.min(d, dseg(x, z, pts[i - 1], pts[i])); return d }
const vnutri = (x, z, poly) => { let s = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) s = !s } return s }

// Ближайший проход/велодорожка: возвращает запас (расстояние минус полуширина) .
function zapas(x, z, r, svoi = []) {
 let best = {z: Infinity, id: null}
 for (const l of [...prohody, ...velo]) {
  if (svoi.includes(l.id)) continue
  const d = dline(x, z, l.pts) - l.w / 2 - r
  if (d < best.z) best = {z: d, id: l.id}
 }
 for (const [id, poly] of fontany) {
  const d = vnutri(x, z, poly) ? -r : Math.min(...poly.map((a, i) => dseg(x, z, a, poly[(i + 1) % poly.length]))) - r
  if (d < best.z) best = {z: d, id: 'fountain ' + id}
 }
 return best
}

const dir = new URL('../dist/pavlodar-paisaje/', import.meta.url)
const problemy = []
let n = 0
const tochki = (a, b, shag = 1.0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / shag)); return Array.from({length: k + 1}, (_, i) => [a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k]) }
const ugly = (x, z, w, l, ang = 0) => { const c = Math.cos(ang), s = Math.sin(ang), out = []; for (const u of [-w / 2, 0, w / 2]) for (const v of [-l / 2, 0, l / 2]) out.push([x + c * u - s * v, z + s * u + c * v]); return out }

for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
 const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
 const bad = (kind, x, z, b) => problemy.push(f + ' ' + kind + ' (' + x.toFixed(1) + ',' + z.toFixed(1) + ') пересекает ' + b.id + ' запас ' + b.z.toFixed(2))
 for (const s of d.senderos || []) {
  n++
  // своя линия OSM и её продолжения не считаются чужим проходом
  for (let i = 1; i < s.pts.length; i++) for (const [x, z] of tochki(s.pts[i - 1], s.pts[i])) {
   const b = zapas(x, z, 0.3, s.osm || [])
   // дорожка может пересекать поперечные проходы (перекрёсток), но не идти вдоль велодорожки
   const onVelo = velo.find(v => {
    if (dline(x, z, v.pts) >= v.w / 2 + s.w / 2 - 0.3) return false
    // стык в общей конечной точке OSM (аллея выходит на велодорожку) — не наложение
    const koncy = v.pts.filter(k => [s.pts[0], s.pts[s.pts.length - 1]].some(e => Math.hypot(e[0]-k[0], e[1]-k[1]) < 1.5))
    return !koncy.some(k => Math.hypot(k[0] - x, k[1] - z) < 8)
   })
   if (onVelo) bad('senderos', x, z, {id: 'cycleway ' + onVelo.id, z: dline(x, z, onVelo.pts)})
   for (const [id, poly] of fontany) if (vnutri(x, z, poly)) bad('senderos', x, z, {id: 'fountain ' + id, z: 0})
  }
 }
 for (const b of d.barandas || []) {
  n++
  for (let i = 1; i < b.pts.length; i++) for (const [x, z] of tochki(b.pts[i - 1], b.pts[i])) {
   const q = zapas(x, z, 0.15); if (q.z < 0) bad('barandas', x, z, q)
  }
 }
 for (const p of d.pergolas || []) {
  n++
  const dx = p.x1 - p.x0, dz = p.z1 - p.z0, L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L
  for (let k = 0; k <= p.vanos; k++) for (const sg of [-1, 1]) {
   const x = p.x0 + dx * k / p.vanos + nx * p.w / 2 * sg, z = p.z0 + dz * k / p.vanos + nz * p.w / 2 * sg
   const q = zapas(x, z, 0.35); if (q.z < 0) bad('pergolas', x, z, q)
  }
 }
 for (const c of d.canteros || []) { n++; for (const [x, z] of ugly(c.x, c.z, c.w, c.l, c.ang || 0)) { const q = zapas(x, z, 0.2); if (q.z < 0) bad('canteros', x, z, q) } }
 for (const b of d.bancas || []) { n++; const q = zapas(b[0], b[1], 0.45); if (q.z < 0) bad('bancas', b[0], b[1], q) }
 for (const a of d.arboles || []) { n++; const q = zapas(a[0], a[1], 0.4); if (q.z < 0) bad('arboles', a[0], a[1], q) }
 for (const a of d.arbustos || []) { n++; const q = zapas(a[0], a[1], a[2] * 0.6); if (q.z < 0) bad('arbustos', a[0], a[1], q) }
 for (const fn of d.fuentes || []) {
  n++
  const poly = fontany.get(fn.osm)
  assert.ok(poly, 'фонтан без osm id: ' + JSON.stringify(fn))
  const xs = poly.map(q => q[0]), zs = poly.map(q => q[1])
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2
  assert.ok(Math.hypot(fn.x - cx, fn.z - cz) < 0.6, 'фонтан ' + fn.osm + ' смещён от OSM')
  assert.ok(Math.abs(fn.w - (Math.max(...xs) - Math.min(...xs))) < 0.6 && Math.abs(fn.l - (Math.max(...zs) - Math.min(...zs))) < 0.6, 'размер фонтана ' + fn.osm + ' не совпадает с OSM')
 }
}
const vse = [...dir ? [] : []]
let fontCount = 0
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) fontCount += (JSON.parse(readFileSync(new URL(f, dir), 'utf8')).fuentes || []).length
assert.equal(fontCount, 4, 'должно быть 4 фонтана')
if (problemy.length) { console.error(problemy.slice(0, 40).join('\n')); console.error('всего проблем:', problemy.length) }
assert.equal(problemy.length, 0, 'объекты ландшафта перекрывают проходы, велодорожки или фонтаны')
console.log('OK raskladka: проверено объектов', n, 'проходов', prohody.length, 'велодорожек', velo.length, 'фонтанов', fontCount)
