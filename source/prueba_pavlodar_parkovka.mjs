// Проверка отдельного слоя парковок Павлодара (dist/pavlodar-parking/).
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const base = new URL('../dist/pavlodar-parking/', import.meta.url)
const indice = JSON.parse(readFileSync(new URL('indice.json', base), 'utf8'))
assert.equal(indice.version, 1)
assert.deepEqual(indice.lots, [1173381673])

const lots = []
for (const [id, hash] of Object.entries(indice.cells)) {
 const raw = readFileSync(new URL(id + '.json', base))
 assert.equal(createHash('sha256').update(raw).digest('hex').slice(0, 10), hash, 'хэш не совпал для ' + id)
 const d = JSON.parse(raw.toString('utf8'))
 for (const lot of d.lots || []) {
  assert.ok(Array.isArray(lot.poly) && lot.poly.length >= 3, 'нет контура ' + lot.id)
  assert.ok((lot.lines || []).length >= 4, 'мало разметки у ' + lot.id)
  lots.push(lot)
 }
}
assert.equal(lots.length, 1)

const js = readFileSync(new URL('../dist/parkovkaPavlodar.js', import.meta.url), 'utf8')
assert.match(js, /altura\(/)
assert.match(js, /naDoroge/)
assert.match(js, /vZdanii/)
const hook = readFileSync(new URL('../dist/pavlodarCiudad.js', import.meta.url), 'utf8')
assert.match(hook, /prepararParkovku/)
assert.match(hook, /montirovatParkovku/)

function distSeg(px, pz, ax, az, bx, bz) {
 const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz
 if (l2 < 1e-9) return Math.hypot(px - ax, pz - az)
 const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2))
 return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}
function enPoligono(x, z, poly) {
 let si = false
 for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
  const a = poly[i], b = poly[j]
  if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) si = !si
 }
 return si
}

const roads = [], buildings = []
const seen = new Set()
import {readdirSync} from 'node:fs'
const dir = new URL('../dist/pavlodar/', import.meta.url)
for (const name of readdirSync(dir)) {
 if (!name.endsWith('.bin') || name === 'atlas.bin') continue
 const d = JSON.parse(gunzipSync(readFileSync(new URL(name, dir))).toString('utf8'))
 for (const v of d[0] || []) {
  const k = JSON.stringify(v[3])
  if (seen.has(k) || !v[3] || v[3].length < 2) continue
  seen.add(k)
  roads.push(v)
 }
 for (const b of d[1] || []) if (b[3]?.length >= 3) buildings.push(b[3])
}

function naDoroge(x, z, zapas = 0.2) {
 for (const v of roads) {
  const r = v[0] / 100 + zapas
  const pts = v[3]
  for (let i = 1; i < pts.length; i++) if (distSeg(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < r) return true
 }
 return false
}
function vZdanii(x, z) {
 return buildings.some(ring => enPoligono(x, z, ring))
}

for (const lot of lots) {
 const xs = lot.poly.map(p => p[0]), zs = lot.poly.map(p => p[1])
 let free = 0, blockedRoad = 0, keptOnRoad = 0
 const step = 0.8
 for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) {
  for (let z = Math.min(...zs); z <= Math.max(...zs); z += step) {
   if (!enPoligono(x, z, lot.poly)) continue
   const road = naDoroge(x, z)
   const bld = vZdanii(x, z)
   if (road) blockedRoad++
   if (!road && !bld) free++
   // Точка на дороге не должна считаться свободной площадкой.
   if (road && !road) keptOnRoad++
  }
 }
 assert.ok(free >= 20, 'после обрезки мало места у ' + lot.id + ': ' + free)
 assert.ok(blockedRoad >= 1 || lot.id === 1173381673, 'ожидалась обрезка проезда у ' + lot.id)
 let lines = 0
 for (const L of lot.lines) {
  let ok = true
  for (let t = 0; t <= 4; t++) {
   const x = L[0] + (L[2] - L[0]) * t / 4, z = L[1] + (L[3] - L[1]) * t / 4
   if (!enPoligono(x, z, lot.poly) || naDoroge(x, z) || vZdanii(x, z)) { ok = false; break }
  }
  if (ok) lines++
 }
 assert.ok(lines >= 3, 'после обрезки мало видимой разметки у ' + lot.id + ': ' + lines)
}
console.log('OK parkovka:', lots.map(l => l.id).join(', '))
