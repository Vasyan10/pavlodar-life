// Коллизия повёрнутого объекта ландшафта должна совпадать с его мешем.
// Сравниваем направление длинной стороны коробки solidoSuelto с направлением локальной оси Z меша (поворот ry вокруг Y).
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const src = readFileSync(new URL('../dist/paisajePavlodar.js', import.meta.url), 'utf8')
const esp = readFileSync(new URL('../dist/espacio.js', import.meta.url), 'utf8')

const m = src.match(/const tverdoe=\(x,z,ancho,largo,giro=0\)=>tverdye\.push\(solidoSuelto\(x,z,ancho,largo,([^)]*)\)\)/)
assert.ok(m, 'не найдено определение tverdoe')
const znak = m[1].trim() === '-giro' ? -1 : m[1].trim() === 'giro' ? 1 : NaN
assert.ok(znak === 1 || znak === -1, 'непонятный знак giro: ' + m[1])

// Формула solidoSuelto из espacio.js: длинная сторона (d) идёт вдоль (-sin giro, cos giro).
assert.ok(esp.includes('u*s*ancho-v*d*largo') && esp.includes('v*s*ancho+u*d*largo'), 'формула solidoSuelto изменилась, проверьте знак')
const storonaKolizii = giro => [-Math.sin(giro), Math.cos(giro)]
// Меш: локальная ось Z после поворота ry вокруг Y идёт вдоль (sin ry, cos ry).
const storonaMesha = ry => [Math.sin(ry), Math.cos(ry)]

for (const grad of [-60, -35, -8.6, 0, 12, 40, 75]) {
 const ry = grad * Math.PI / 180
 const a = storonaMesha(ry), b = storonaKolizii(znak * ry)
 const ugol = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]))
 const otkl = Math.min(ugol, Math.PI - ugol)
 assert.ok(otkl < 1e-9, 'коллизия повёрнута не как меш при ' + grad + '°, расхождение ' + (otkl * 180 / Math.PI).toFixed(1) + '°')
}

// Все вызовы tverdoe передают тот же угол, что и меш рядом (ry или ang), без своей правки знака.
for (const call of src.matchAll(/tverdoe\(([^)]*)\)/g)) {
 const args = call[1].split(',').map(s => s.trim())
 if (args.length === 5) assert.ok(['ry', 'a.ang', 'ang', '0'].includes(args[4]), 'неожиданный угол коллизии: ' + call[0])
}
console.log('OK kolizii: поворот коллизий совпадает с мешами на диагоналях')
