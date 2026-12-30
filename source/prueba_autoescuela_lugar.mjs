// Место автошколы «АвтоЦОН»: вывеска у входа и учебная площадка на автодроме.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const src = readFileSync(new URL('../dist/autoescuelaLugar.js', import.meta.url), 'utf8')
assert.match(src, /export const AUTOESCUELA=/)
assert.match(src, /export function autoescuelaLugar/)
assert.match(src, /nombre:'АвтоЦОН'/)
assert.match(src, /school:\{x:40325\.0,z:36650\.2\}/)
assert.match(src, /sign:\{x:40324\.5,z:36640\.0,heading:1\.5708,text:'АвтоЦОН'\}/)
assert.match(src, /center:\{x:40289\.0,z:36835\.0\}/)
assert.match(src, /altura\(/)
assert.match(src, /ALCANCE/)
assert.match(src, /activo=true/)
assert.doesNotMatch(src, /registrarLugar/)
assert.equal((src.match(/id:[1-4],x:/g) || []).length, 4)

const dentro = (r, x, z) => {
  let si = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) si = !si
  }
  return si
}
const celda = (x, z) => {
  const i = Math.floor((x + 128) / 256), j = Math.floor((z + 243) / 256)
  return JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/' + i + '_' + j + '.bin', import.meta.url))))
}
const puntos = [[40325.0, 36650.2], [40324.5, 36640.0], [40289.0, 36835.0], [40284.0, 36835.0], [40287.2, 36835.0], [40290.4, 36835.0], [40293.6, 36835.0]]
for (const [x, z] of puntos) {
  const d = celda(x, z)
  for (const b of d[1]) assert.equal(dentro(b[3], x, z), false, 'Точка внутри здания')
}

const juego = readFileSync(new URL('../dist/juego.js', import.meta.url), 'utf8')
assert.match(juego, /import \{autoescuelaLugar\} from '\.\/autoescuelaLugar\.js'/)
assert.match(juego, /autoescuelaLugar\(\{activo:esPavlodar\}\)/)

console.log('АвтоЦОН: вывеска и площадка на автодроме проверены')
