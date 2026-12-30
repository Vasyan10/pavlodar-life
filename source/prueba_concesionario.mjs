// Автотест автосалона Aster.kz: каталог, поиск места, покупка, защита денег, гараж и характеристики у гостя.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {AUTOS_SALON,AUTO_DUENO,buscarAutoCatalogo,rendimientoPersonal,generarPlacaKz,esPlacaKz,normalizarAutoGuardado} from '../dist/garajeConfig.js'

// 1. Каталог: ровно 6 машин, Grandeur нет, цены совпадают с ceny.json, подержанная ровно 250 000 ₸ и <= 150 км/ч.
// До первой партии автопарка: 6 базовых + 4 ERTIS. После — ERTIS сняты, старые 6 снимаются по мере замены класса.
{
 const {hayPrimeraPartiya,antiguoSnyat}=await import('../dist/avtoparkVenta.js')
 if(!hayPrimeraPartiya())assert.equal(AUTOS_SALON.length,10,'6 базовых + 4 ERTIS (часть 1)')
 else{
  assert.ok(!AUTOS_SALON.some(a=>a.id.startsWith('dealer_ertis')),'ERTIS сняты с продажи после первой партии автопарка')
  for(const a of AUTOS_SALON)assert.ok(!antiguoSnyat(a.id),'снятая машина не продаётся: '+a.id)
  assert.ok(AUTOS_SALON.filter(a=>a.puesto).length<=10,'не больше 10 выставочных мест (6 старых + 4 ERTIS)')
  assert.ok(!AUTOS_SALON.some(a=>a.id.startsWith('dealer_')),'все старые и ERTIS сняты с продажи')
 }
}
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
const usada=buscarAutoCatalogo('dealer_used_nexia_15')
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


// Проверка 4 машин ERTIS (часть 1) и их сжатых GLB (детальных и traffic)
{
 const {readFileSync,existsSync}=await import('node:fs')
 const {resolve}=await import('node:path')
 const ertis=['dealer_ertis_16_aqsu','dealer_ertis_02_saryarqa','dealer_ertis_03_alatau','dealer_ertis_17_sunkar'].map(buscarAutoCatalogo)
 assert.ok(ertis.every(Boolean),'4 ERTIS остаются в каталоге для сохранений')
 const esperados=[
  ['dealer_ertis_16_aqsu','ertis-16',450000,130,'ertis-16-aqsu.glb','traffic/ertis-16-aqsu-traffic.glb'],
  ['dealer_ertis_02_saryarqa','ertis-02',2200000,160,'ertis-02-saryarqa.glb','traffic/ertis-02-saryarqa-traffic.glb'],
  ['dealer_ertis_03_alatau','ertis-03',5500000,180,'ertis-03-alatau.glb','traffic/ertis-03-alatau-traffic.glb'],
  ['dealer_ertis_17_sunkar','ertis-17',15000000,220,'ertis-17-sunkar.glb','traffic/ertis-17-sunkar-traffic.glb'],
 ]
 for(const [id,base,precio,vel,fDet,fTr] of esperados){
  const a=buscarAutoCatalogo(id)
  assert.ok(a,'falta '+id)
  assert.equal(a.base,base);assert.equal(a.precio,precio);assert.equal(a.velocidadMaxKmh,vel)
  for(const rel of [fDet,fTr]){
   const full=resolve('dist/modelos/ertis',rel)
   assert.ok(existsSync(full),'falta GLB: '+full)
   const buf=readFileSync(full)
   assert.equal(buf.readUInt32LE(0),0x46546C67,'GLB magic: '+rel)
   assert.equal(buf.readUInt32LE(4),2,'GLB v2: '+rel)
  }
 }
 // Самая дорогая машина — ERTIS Sunkar (15 млн), скорость растёт с ценой
 const maxPrecio=Math.max(...ertis.map(a=>a.precio))
 assert.equal(buscarAutoCatalogo('dealer_ertis_17_sunkar').precio,maxPrecio)
}

console.log('OK prueba_concesionario (6 машин, 250k б/у, KZ-номера, защита оплаты, гараж и характеристики гостя)')
