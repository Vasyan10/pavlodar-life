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

// Скамейки не должны стоять в ограждениях, кусты — в проходе перголы.
const barandy = [], pergoly = []
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
 const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
 barandy.push(...(d.barandas || [])); pergoly.push(...(d.pergolas || []))
}
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
 const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
 for (const b of d.bancas || []) for (const r of barandy) {
  const dd = dline(b[0], b[1], r.pts)
  if (dd < 1.2) problemy.push(f + ' скамейка (' + b[0] + ',' + b[1] + ') в ограждении, ' + dd.toFixed(2) + ' м')
 }
 for (const a of d.arbustos || []) for (const pg of pergoly) {
  const dd = dseg(a[0], a[1], [pg.x0, pg.z0], [pg.x1, pg.z1])
  if (dd < pg.w / 2 + 0.6) problemy.push(f + ' куст (' + a[0] + ',' + a[1] + ') в проходе перголы, ' + dd.toFixed(2) + ' м')
 }
}

// Парк влюблённых: объекты у дорожек OSM, внутри контура, не на дорожках; своей плитки в парке нет.
const parkF = geo.features.find(f => (f.properties || {}).osm_id === 1189375468)
assert.ok(parkF, 'нет контура Парка влюблённых')
const parkPoly = parkF.geometry.coordinates[0].map(toXZ)
const parkIds = [1375034234, 1188400908, 1375034235, 1557622972, 1557622973]
const parkPaths = geo.features.filter(f => parkIds.includes((f.properties || {}).osm_id)).map(f => ({id: f.properties.osm_id, pts: f.geometry.coordinates.map(toXZ)}))
assert.equal(parkPaths.length, 5, 'нет дорожек Парка влюблённых в geojson')
let parkObj = 0, arki = 0
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
 const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
 for (const s of d.senderos || []) for (const q of s.pts) if (vnutri(q[0], q[1], parkPoly)) problemy.push(f + ' своя плитка внутри Парка влюблённых, где дорожки уже рисует игра')
 const tochkiParka = [
  ...(d.bancas || []).filter(b => vnutri(b[0], b[1], parkPoly)).map(b => ['скамейка', b[0], b[1], 0.5]),
  ...(d.fonari || []).map(b => ['фонарь', b[0], b[1], 0.3]),
  ...(d.derevyaPark || []).map(b => ['дерево', b[0], b[1], 0.8]),
  ...(d.skulptury || []).map(b => ['скульптура', b[0], b[1], 1.2]),
 ]
 for (const [kind, x, z, r] of tochkiParka) {
  parkObj++
  if (!vnutri(x, z, parkPoly)) problemy.push(f + ' ' + kind + ' парка вне контура (' + x + ',' + z + ')')
  for (const pp of parkPaths) { const dd = dline(x, z, pp.pts); if (dd < 1.2 + r) problemy.push(f + ' ' + kind + ' парка на дорожке ' + pp.id + ' (' + x + ',' + z + ') ' + dd.toFixed(2)) }
  if (Math.hypot(x - 39792.3, z - 40182.2) < 15.5 + r * 0.5) problemy.push(f + ' ' + kind + ' парка в здании')
 }
 for (const a of d.arki || []) {
  arki++
  const pp = parkPaths.find(q => q.id === a.osm)
  assert.ok(pp && dline(a.x, a.z, pp.pts) < 0.6, 'арка парка не на дорожке OSM ' + a.osm)
 }
}
assert.ok(parkObj >= 20, 'мало объектов Парка влюблённых: ' + parkObj)
assert.ok(arki >= 1, 'нет арок Парка влюблённых')
// Центральный сквер: отдельные данные OSM, без повторной отрисовки существующих дорожек.
const skverGeo = JSON.parse(readFileSync(new URL('../map-source/osm-centralnyy-skver.geojson', import.meta.url), 'utf8'))
const skverFeat = id => skverGeo.features.find(f => f.properties.osm_id === id)
assert.ok(skverFeat(57944029) && skverFeat(390862891), 'нет контура Центрального сквера или его фонтана')
const skverPoly = skverFeat(57944029).geometry.coordinates[0].map(toXZ)
const skverFontan = skverFeat(390862891).geometry.coordinates[0].map(toXZ)
const skverPaths = skverGeo.features.filter(f => f.geometry.type === 'LineString' && f.properties.highway)
  .map(f => ({id: f.properties.osm_id, pts: f.geometry.coordinates.map(toXZ)}))
assert.ok(skverPaths.length >= 20, 'мало дорожек Центрального сквера в OSM')
const skverBeds = new Map(skverGeo.features.filter(f => f.geometry.type === 'Polygon' &&
  (f.properties.landuse === 'flowerbed' || ['flowerbed', 'garden'].includes(f.properties.leisure)))
  .map(f => [f.properties.osm_id, f.geometry.coordinates[0].map(toXZ)]))
const skverZoni = [], skverDerevyaIgry = [], skverDorogi = [], skverZdaniya = []
{
 const { gunzipSync } = await import('node:zlib')
 for (const id of ['156_156', '156_157']) {
  const raw = readFileSync(new URL('../dist/pavlodar/' + id + '.bin', import.meta.url))
  const d = JSON.parse((raw[0] === 31 && raw[1] === 139 ? gunzipSync(raw) : raw).toString('utf8'))
  for (const z of d[2]) if (z[0] === 5) {
   const xs = z[1].map(p => p[0]), zs = z[1].map(p => p[1])
   skverZoni.push({p: z[1], x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs)})
  }
  skverDerevyaIgry.push(...d[3]); skverDorogi.push(...d[0]); skverZdaniya.push(...d[1])
 }
}
const skverCounts = {gazon: 0, ploshchad: 0, derevya: 0, skameyki: 0, fonari: 0, fontan: 0}
const skverBenches = new Set()
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
 const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
 const bad = (kind, x, z, why) => problemy.push(f + ' Центральный сквер: ' + kind + ' (' + x.toFixed(2) + ',' + z.toFixed(2) + ') ' + why)
 for (const s of d.senderos || []) for (const q of s.pts) {
  if (vnutri(q[0], q[1], skverPoly)) bad('дорожка', q[0], q[1], 'повторно рисует дорожки игры')
 }
 for (const [x, z, w, l, kind] of d.skverPokrov || []) {
  assert.ok(w > 0 && l > 0 && w <= 8 && l <= 8 && (kind === 0 || kind === 1), 'неверное покрытие Центрального сквера')
  skverCounts[kind ? 'ploshchad' : 'gazon'] += w * l
  if (!vnutri(x, z, skverPoly)) bad('покрытие', x, z, 'вне контура')
  if (vnutri(x, z, skverFontan)) bad('покрытие', x, z, 'внутри фонтана')
  const cell = Math.round(x / 256) + '_' + Math.round((z + 115) / 256) + '.json'
  if (cell !== f) bad('покрытие', x, z, 'в чужой клетке')
 }
 const groups = [
  ['дерево', d.skverDerevya || [], 0.8, 'derevya'],
  ['скамейка', d.skverSkameyki || [], 0.95, 'skameyki'],
  ['фонарь', d.skverFonari || [], 0.3, 'fonari'],
  ['клумба', d.skverKlumby || [], 0.4, null],
 ]
 for (const [kind, arr, r, count] of groups) for (const o of arr) {
  const [x, z] = o
  if (count) skverCounts[count]++
  if (!vnutri(x, z, skverPoly)) bad(kind, x, z, 'вне контура')
  if (vnutri(x, z, skverFontan) || dline(x, z, skverFontan) < r) bad(kind, x, z, 'в фонтане')
  for (const pp of skverPaths) {
   const dd = dline(x, z, pp.pts)
   if (dd < 1.2 + r - 0.02) bad(kind, x, z, 'на дорожке OSM ' + pp.id + ' (' + dd.toFixed(2) + ' м)')
  }
  if (skverZoni.some(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && vnutri(x, z, q.p))) bad(kind, x, z, 'на дорожке игры')
  for (const v of skverDorogi) if (dline(x, z, v[3]) < v[0] / 100 + r) bad(kind, x, z, 'на дороге')
  for (const b of skverZdaniya) if (b[3]?.length >= 3 && (vnutri(x, z, b[3]) || dline(x, z, [...b[3], b[3][0]]) < r)) bad(kind, x, z, 'в здании')
  if (kind === 'дерево' && skverDerevyaIgry.some(t => Math.hypot(t[0] - x, t[1] - z) < 5.5)) bad(kind, x, z, 'дублирует дерево игры')
  if (kind === 'клумба') {
   const bed = skverBeds.get(o[2])
   if (!bed || !vnutri(x, z, bed)) bad(kind, x, z, 'клумба отсутствует в OSM')
  }
  if (kind === 'скамейка' && o[3]) skverBenches.add(o[3])
 }
 for (const fn of d.skverFontan || []) {
  skverCounts.fontan++
  assert.equal(fn.osm, 390862891)
  assert.equal(fn.pts.length, skverFontan.length, 'контур фонтана Центрального сквера изменён')
  fn.pts.forEach((p, i) => assert.ok(Math.hypot(p[0] - skverFontan[i][0], p[1] - skverFontan[i][1]) < 0.02, 'фонтан Центрального сквера смещён'))
 }
}
for (const f of skverGeo.features) if (f.properties.amenity === 'bench') {
 assert.ok(skverBenches.has(f.properties.osm_id), 'нет скамейки OSM ' + f.properties.osm_id)
}
assert.ok(skverCounts.gazon > 15000 && skverCounts.ploshchad > 1000, 'мало газонов или площадки Центрального сквера')
assert.ok(skverCounts.derevya >= 40 && skverCounts.skameyki >= 15 && skverCounts.fonari >= 15 && skverCounts.fontan === 1,
 'мало объектов Центрального сквера: ' + JSON.stringify(skverCounts))
console.log('OK Центральный сквер:', skverCounts)

// Арки Парка влюблённых центрируются по покрытию игры, стойки стоят вне покрытия.
{
 const src = readFileSync(new URL('../dist/paisajePavlodar.js', import.meta.url), 'utf8')
 const part = (from, to) => {
  const a = src.indexOf(from), b = src.indexOf(to, a)
  assert.ok(a >= 0 && b > a, 'не найдена функция ' + from)
  return src.slice(a, b)
 }
 const code = part('function enPoligono(', 'function enVia(') + part('function naDorozhkeIgry(', 'function construirEnGrupo(') +
   part('function centrArki(', 'function crearInst(') + String.fromCharCode(10) + 'return centrArki'
 const centr = new Function(code)()
 const { gunzipSync } = await import('node:zlib')
 let checked = 0
 for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
  const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  if (!d.arki?.length) continue
  const raw = readFileSync(new URL('../dist/pavlodar/' + f.replace('.json', '.bin'), import.meta.url))
  const game = JSON.parse((raw[0] === 31 && raw[1] === 139 ? gunzipSync(raw) : raw).toString('utf8'))
  const paved = (x, z) => game[2].some(z0 => z0[0] === 5 && vnutri(x, z, z0[1]))
  for (const original of d.arki) {
   const a = centr(original, game[2]), nx = Math.cos(a.ang), nz = -Math.sin(a.ang)
   assert.ok(paved(a.x, a.z), 'центр арки не на покрытии игры')
   for (const sg of [-1, 1]) {
    const x = a.x + nx * a.w / 2 * sg, z = a.z + nz * a.w / 2 * sg
    for (const u of [-.15, 0, .15]) for (const v of [-.15, 0, .15]) {
     assert.ok(!paved(x + nx * u + Math.sin(a.ang) * v, z + nz * u + Math.cos(a.ang) * v), 'стойка арки на покрытии игры: ' + a.osm)
    }
   }
   const reach = sg => { let t = 0; while (t < 10 && paved(a.x + nx * sg * (t + .1), a.z + nz * sg * (t + .1))) t += .1; return t }
   assert.ok(Math.abs(reach(1) - reach(-1)) < .5, 'арка не по центру покрытия игры: ' + a.osm)
   checked++
  }
 }
 assert.equal(checked, 2, 'должны быть проверены обе арки')
 console.log('OK арки: центр по покрытию игры, стойки вне покрытия')
}

// Парк Победы: один мемориал в точке OSM, объекты вне дорог, тротуаров, дорожек и зданий.
{
 const { gunzipSync } = await import('node:zlib')
 const geoP = JSON.parse(readFileSync(new URL('../map-source/osm-park-pobedy.geojson', import.meta.url), 'utf8'))
 const fp = id => geoP.features.find(f => f.properties.osm_id === id)
 const parkP = fp(57944027).geometry.coordinates[0].map(c => toXZ(c))
 const plazaP = fp(1173875766).geometry.coordinates.map(c => toXZ(c))
 const obelisk = toXZ(fp(3608775783).geometry.coordinates)
 const pathsP = geoP.features.filter(f => f.properties.highway && f.geometry.type === 'LineString').map(f => ({
  id: f.properties.osm_id, pts: f.geometry.coordinates.map(c => toXZ(c)),
  w: ['footway', 'path', 'pedestrian', 'steps', 'cycleway'].includes(f.properties.highway) ? 2.4 : 6
 }))
 const roadsP = [], buildingsP = [], treesP = [], pavingP = []
 for (const id of ['157_155', '157_156', '157_157', '158_155', '158_156', '158_157']) {
  let raw
  try { raw = readFileSync(new URL('../dist/pavlodar/' + id + '.bin', import.meta.url)) } catch { continue }
  const d = JSON.parse((raw[0] === 31 && raw[1] === 139 ? gunzipSync(raw) : raw).toString())
  roadsP.push(...d[0]); buildingsP.push(...d[1].map(b => b[3])); treesP.push(...d[3])
  pavingP.push(...d[2].filter(z => z[0] >= 3).map(z => z[1]))
  for (const line of d[4]) for (let i = 1; i < line.length; i++) {
   const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz)
   if (l < .02) continue
   const nx = -dz / l * 2.57, nz = dx / l * 2.57
   pavingP.push([a, b, [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]])
  }
 }
 for (const f of geoP.features) if (f.geometry.type === 'Polygon' && (f.properties.building || f.properties.amenity === 'parking'))
  buildingsP.push(f.geometry.coordinates[0].map(c => toXZ(c)))
 const boxes = pavingP.map(p => ({p, x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])),
  z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1]))}))
 const paved = (x, z) => boxes.some(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && vnutri(x, z, q.p))
 const counts = {gazon: 0, ploshchad: 0, derevya: 0, skameyki: 0, fonari: 0, klumby: 0, memorial: 0}
 const errors = []
 for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'indice.json')) {
  const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  const cellOK = (x, z) => assert.equal(Math.round(x / 256) + '_' + Math.round((z + 115) / 256) + '.json', f, 'Парк Победы: чужая клетка ' + x + ',' + z)
  for (const [x, z, w, l, kind] of d.pobedaPokrov || []) {
   cellOK(x, z)
   assert.ok([0, 1, 2].includes(kind))
   if (kind) counts.ploshchad += w * l; else counts.gazon += w * l
   for (let a = x - w / 2 + .5; a < x + w / 2; a++) for (let b = z - l / 2 + .5; b < z + l / 2; b++)
    if (!vnutri(a, b, parkP)) errors.push('покрытие вне парка ' + a + ',' + b)
  }
  for (const m of d.pobedaMemorial || []) {
   counts.memorial++
   cellOK(m.x, m.z)
   assert.equal(m.osm, 3608775783)
   assert.ok(Math.hypot(m.x - obelisk[0], m.z - obelisk[1]) < .1, 'Обелиск Славы смещён')
   const c = Math.cos(m.ang), s = Math.sin(m.ang)
   for (const [u0, u1, v0, v1] of [[-4.8, 4.8, -5.6, 5.6], [5.5, 8.5, -1.5, 1.5], [7, 25, -13.55, -12.05]]) {
    for (let u = u0; u <= u1; u += .5) for (let v = v0; v <= v1; v += .5) {
     const x = m.x + c * u + s * v, z = m.z - s * u + c * v
     if (!vnutri(x, z, plazaP) || paved(x, z)) errors.push('мемориал на дорожке или вне площади ' + x.toFixed(1) + ',' + z.toFixed(1))
     if (roadsP.some(r => dline(x, z, r[3]) < r[0] / 100) || buildingsP.some(b => vnutri(x, z, b)))
      errors.push('мемориал на дороге или в здании')
     if (treesP.some(t => Math.hypot(t[0] - x, t[1] - z) < .8)) errors.push('мемориал пересекает дерево игры')
    }
   }
  }
  for (const [key, r] of [['Derevya', .8], ['Skameyki', .95], ['Fonari', .3], ['Klumby', .4]]) {
   for (const [x, z] of d['pobeda' + key] || []) {
    cellOK(x, z); n++
    counts[key.toLowerCase()]++
    let why = ''
    if (!vnutri(x, z, parkP)) why = 'вне парка'
    else if (vnutri(x, z, plazaP)) why = 'на мемориальной площади'
    else if (pathsP.some(p => dline(x, z, p.pts) < p.w / 2 + r - .02)) why = 'на дорожке OSM'
    else if (paved(x, z)) why = 'на дорожке или тротуаре игры'
    else if (roadsP.some(v => dline(x, z, v[3]) < v[0] / 100 + r)) why = 'на дороге'
    else if (buildingsP.some(b => vnutri(x, z, b) || dline(x, z, [...b, b[0]]) < r)) why = 'в здании'
    else if (key === 'Derevya' && treesP.some(t => Math.hypot(t[0] - x, t[1] - z) < 5.5)) why = 'дублирует дерево игры'
    if (why) errors.push(key + ' ' + x + ',' + z + ': ' + why)
   }
  }
 }
 assert.equal(errors.length, 0, errors.slice(0, 20).join('\n'))
 assert.equal(counts.memorial, 1, 'должен быть один Обелиск Славы')
 assert.ok(counts.gazon > 40000 && counts.ploshchad > 1500 && counts.derevya > 200 &&
  counts.skameyki > 15 && counts.fonari > 15 && counts.klumby > 10, JSON.stringify(counts))
 console.log('OK Парк Победы:', counts)
}

if (problemy.length) { console.error(problemy.slice(0, 40).join('\n')); console.error('всего проблем:', problemy.length) }
assert.equal(problemy.length, 0, 'объекты ландшафта перекрывают проходы, велодорожки или фонтаны')
console.log('OK raskladka: проверено объектов', n, 'проходов', prohody.length, 'велодорожек', velo.length, 'фонтанов', fontCount)
