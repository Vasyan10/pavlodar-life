// Автотест автосалона Aster.kz: каталог, поиск места, покупка, защита денег, гараж и характеристики у гостя.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {AUTOS_SALON,AUTO_DUENO,buscarAutoCatalogo,rendimientoPersonal,generarPlacaKz,esPlacaKz,normalizarAutoGuardado} from '../dist/garajeConfig.js'

// 1. Каталог: ровно 6 машин, Grandeur нет, цены совпадают с ceny.json, подержанная ровно 250 000 ₸ и <= 150 км/ч.
assert.equal(AUTOS_SALON.length,6,'должно быть 6 машин в автосалоне')
assert.ok(!AUTOS_SALON.some(a=>a.id===AUTO_DUENO.id||/grandeur/i.test(a.nombre)),'Grandeur не продаётся')

const esperados={
 dealer_cobalt_15:[2450000,150],
 dealer_sonata_20:[4950000,150],
 dealer_k5_25:[6000000,180],
 dealer_camry_25:[6900000,180],
 dealer_camry_35:[8250000,220],
 dealer_used_nexia_15:[250000,140],
}
for(const [id,[precio,kmh]] of Object.entries(esperados)){
 const a=buscarAutoCatalogo(id)
 assert.ok(a,'нет машины '+id)
 assert.equal(a.precio,precio,'цена '+id)
 assert.equal(a.velocidadMaxKmh,kmh,'скорость '+id)
 assert.ok(esPlacaKz(a.placaSalon),'номер KZ у '+id)
 assert.ok(Array.isArray(a.rendimiento)&&a.rendimiento[0]>0,'rendimiento у '+id)
 assert.deepEqual(rendimientoPersonal(id,'c/'+a.base+'/ffffff/'+a.placaSalon+'/0'),a.rendimiento)
}
const usada=AUTOS_SALON.find(a=>a.usado)
assert.ok(usada&&usada.precio===250000&&usada.velocidadMaxKmh<=150,'подержанная за 250 000 ₸ и <= 150 км/ч')
assert.ok(esPlacaKz(generarPlacaKz('tester:dealer_used_nexia_15')),'генератор номеров KZ')

// 2. Нормализация сохранённой машины в гараже (включая отказ для Grandeur)
assert.equal(normalizarAutoGuardado({id:AUTO_DUENO.id}),null)
const norm=normalizarAutoGuardado({id:'dealer_used_nexia_15',placa:'412 BKA 14'})
assert.equal(norm.velocidadMaxKmh,140)
assert.deepEqual(norm.rendimiento,usada.rendimiento)

// 3. Проверка ключевых требований в модулях
const src=fs.readFileSync(new URL('../dist/concesionario.js',import.meta.url),'utf8')
for(const kw of ['Автосалон Aster.kz','ул. Торговая, 1','автосалон','машины','купить авто']){
 assert.ok(src.includes(kw),'в concesionario.js должно быть: '+kw)
}
assert.ok(src.includes('arsenal.pagar('),'оплата через arsenal.pagar')
assert.ok(src.includes('if(comprando)'),'защита от двойного клика')

const garSrc=fs.readFileSync(new URL('../dist/garaje.js',import.meta.url),'utf8')
assert.ok(garSrc.includes('_respaldo'),'резервная копия старого формата сохранения гаража')
assert.ok(garSrc.includes('q.deGaraje=true')&&garSrc.includes('q.personalId=auto.id'),'купленная машина помечается как своя (#118)')

const juegoSrc=fs.readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.ok(juegoSrc.includes('rendimientoPersonal(auto.pid,auto.ve)'),'гость получает характеристики машины автосалона')
assert.ok(juegoSrc.includes('q.deGaraje=false;q.personalId=null'),'чужая машина не считается своей для такси (#118)')

console.log('OK prueba_concesionario (6 машин, 250k б/у, KZ-номера, защита оплаты, гараж и характеристики гостя)')
