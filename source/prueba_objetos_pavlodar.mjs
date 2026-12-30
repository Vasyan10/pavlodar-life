// Объекты Павлодара, часть 1: данные и оформление ТЦ, АЗС и продуктовых магазинов.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {OBJETOS_PAVLODAR,objetoPavlodar,objetosPavlodarPorTipo} from '../dist/objetosPavlodarDatos.js'

assert.equal(OBJETOS_PAVLODAR.length,47)
const tipos={}
for(const o of OBJETOS_PAVLODAR){
  tipos[o.type]=(tipos[o.type]||0)+1
  assert.ok(o.direccion&&String(o.direccion).trim(), o.id+' без адреса')
  assert.equal(o.realName,undefined,o.id+' содержит realName')
  assert.equal(o.source,undefined,o.id+' содержит source')
}
assert.deepEqual(tipos,{autodealer:1,real_estate_agent:1,bank:8,fuel_station:12,food_shop:12,mall:6,truck_depot:1,industrial:3,warehouse:3})
assert.equal(objetoPavlodar('autodealer-aster')?.nombre,'Автосалон Aster.kz')
assert.equal(objetosPavlodarPorTipo('mall').length,6)

for(const o of objetosPavlodarPorTipo('mall')){
  assert.equal(o.loaderTargets.length,3,o.id)
  assert.deepEqual(o.loaderTargets.map(t=>t.distance),[42,50,58],o.id)
  assert.equal(o.loaderTo.x,o.loaderTargets[0].x,o.id)
  assert.equal(o.loaderTo.z,o.loaderTargets[0].z,o.id)
  const d=Math.hypot(o.loaderFrom.x-o.loaderTo.x,o.loaderFrom.z-o.loaderTo.z)
  assert.ok(d>20,o.id+' точки грузчика слишком близко по прямой: '+d.toFixed(1))
}

const deco=readFileSync(new URL('../dist/objetosPavlodar.js',import.meta.url),'utf8')
assert.match(deco,/loaderTargets/)
assert.match(deco,/'Продавец'/)
assert.match(deco,/'Грузчик'/)
const mallFn=deco.slice(deco.indexOf('function оформитьТЦ'), deco.indexOf('function оформитьАЗС'))
assert.doesNotMatch(mallFn,/o\.nombre/)
assert.match(deco,/for\(const цель of o\.loaderTargets/)
assert.match(deco,/ALCANCE/)
assert.match(deco,/altura\(/)
assert.match(deco,/корень\.remove/)
assert.doesNotMatch(deco,/registrarLugar/)
assert.match(deco,/food-small-satpaeva-47/)

const juego=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.match(juego,/import \{objetosPavlodar\} from '\.\/objetosPavlodar\.js'/)
assert.match(juego,/objetosPavlodar\(\{activo:esPavlodar\}\)/)
const lugares=readFileSync(new URL('../dist/lugaresJuego.js',import.meta.url),'utf8')
assert.doesNotMatch(lugares,/objetosPavlodar|mall-city-centre|fuel-krivenko/)

console.log('Объекты Павлодара, часть 1: данные и оформление проверены')
