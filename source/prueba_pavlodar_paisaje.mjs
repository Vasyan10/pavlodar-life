// Проверка отдельного ландшафтного слоя Павлодара (dist/pavlodar-paisaje/).
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const base = new URL('../dist/pavlodar-paisaje/', import.meta.url)
const indice = JSON.parse(readFileSync(new URL('indice.json', base), 'utf8'))
assert.equal(indice.version, 1)
assert.ok(indice.celdas && Object.keys(indice.celdas).length >= 3, 'должны быть клетки участка Естая — Каирбаева')

let barandas = 0, pergolas = 0, senderos = 0, canteros = 0, fuentes = 0, arboles = 0, arbustos = 0, bancas = 0
for (const [id, hash] of Object.entries(indice.celdas)) {
 const raw = readFileSync(new URL(id + '.json', base))
 const real = createHash('sha256').update(raw).digest('hex').slice(0, 10)
 assert.equal(real, hash, 'хэш не совпал для ' + id)
 const d = JSON.parse(raw.toString('utf8'))
 assert.equal((d.escaleras || []).length, 0, 'в PR 1 не должно быть лестниц и перепадов высоты')
 for (const b of d.barandas || []) {
  assert.ok(Array.isArray(b.pts) && b.pts.length >= 2)
  barandas++
 }
 for (const s of d.senderos || []) {
  assert.ok(Array.isArray(s.pts) && s.pts.length >= 2 && s.w > 1)
  senderos++
 }
 for (const p of d.pergolas || []) {
  assert.ok(Number.isFinite(p.x0) && Number.isFinite(p.z0) && Number.isFinite(p.x1) && Number.isFinite(p.z1))
  pergolas++
 }
 canteros += (d.canteros || []).length
 fuentes += (d.fuentes || []).length
 arboles += (d.arboles || []).length
 arbustos += (d.arbustos || []).length
 bancas += (d.bancas || []).length
}

assert.ok(barandas >= 15, 'мало ограждений: ' + barandas)
assert.ok(senderos >= 20, 'мало дорожек: ' + senderos)
assert.ok(pergolas >= 2, 'мало пергол: ' + pergolas)
assert.ok(canteros >= 10, 'мало клумб: ' + canteros)
assert.ok(fuentes >= 4, 'мало фонтанных чаш: ' + fuentes)
assert.ok(arboles >= 40, 'мало деревьев: ' + arboles)
assert.ok(arbustos >= 40, 'мало кустарников: ' + arbustos)
assert.ok(bancas >= 20, 'мало скамеек: ' + bancas)
console.log('OK paisaje:', {celdas: Object.keys(indice.celdas).length, barandas, senderos, pergolas, fuentes, canteros, arbustos, arboles, bancas})

await import('./prueba_pavlodar_paisaje_raskladka.mjs')
await import('./prueba_pavlodar_paisaje_kolizii.mjs')
await import('./prueba_pavlodar_gorsad.mjs')
