// Проверка автопарка: каталог 49 машин, продажа только готовых, миграция гаража, возврат на сервере.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const dist=new URL('../dist/',import.meta.url)
const {AVTOPARK,CLASES_AVTOPARK}=await import(new URL('avtoparkCatalogo.js',dist))
assert.equal(AVTOPARK.length,49)
assert.ok(!AVTOPARK.some(a=>a.n===32),'№32 не продаётся')
const orden=['bich','norm','komfort','biznes','sport']
let prevMax=0
for(const c of CLASES_AVTOPARK){
 const en=AVTOPARK.filter(a=>a.clase===c.id)
 assert.equal(en.length,c.id==='biznes'?9:10,'число машин '+c.id)
 for(const a of en){
  assert.ok(a.precio>=c.precio[0]&&a.precio<=c.precio[1],'цена вне класса '+a.id)
  assert.ok(a.velocidadMaxKmh<350,'ниже 350 '+a.id)
  if(c.id==='sport')assert.ok(a.velocidadMaxKmh<=285,'спорт до ~280 '+a.id)
 }
 const mn=Math.min(...en.map(a=>a.velocidadMaxKmh))
 assert.ok(mn>prevMax,'скорость растёт с классом '+c.id)
 prevMax=Math.max(...en.map(a=>a.velocidadMaxKmh))
}
assert.equal(orden.length,5)

// Сервер: длина ve, места
const {capacidadVehiculo}=await import(new URL('../servidor/src/asientos.js',import.meta.url))
for(const a of AVTOPARK){
 const ve='c/'+a.modelo+'/d8d8d5/903 BKH 14/0'
 assert.ok(ve.length<=40,'ve длиннее 40: '+ve)
 assert.equal(capacidadVehiculo(ve),5)
}

// Сценарии с готовыми моделями: копируем dist во временную папку и подставляем модели.
async function escenario(modelos){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'avtopark-'))
 fs.cpSync(new URL('.',dist),tmp,{recursive:true})
 fs.writeFileSync(path.join(tmp,'avtoparkModelos.js'),'export const AVTOPARK_MODELOS=Object.freeze('+JSON.stringify(modelos)+')\n')
 const u=f=>pathToFileURL(path.join(tmp,f)).href
 return {tmp,gc:await import(u('garajeConfig.js')),venta:await import(u('avtoparkVenta.js'))}
}

// 0 готовых: продажа как раньше
{
 const {gc}=await escenario({})
 assert.equal(gc.AUTOS_SALON.length,10)
}

// Первая партия: 33 (lexus-gs350), 31, 40 — бизнес
{
 const {gc,venta}=await escenario({
  'avto-33':{modelo:'avto33',archivo:'./modelos/avtopark/avto33/car.glb',nombre:'lexus-gs350',anio:2013},
  'avto-31':{modelo:'avto31',archivo:'./modelos/avtopark/avto31/car.glb'},
  'avto-40':{modelo:'avto40',archivo:'./modelos/avtopark/avto40/car.glb'},
 })
 const ids=gc.AUTOS_SALON.map(a=>a.id)
 assert.ok(!ids.some(id=>id.startsWith('dealer_ertis')),'ERTIS сняты с первой партией')
 assert.ok(!ids.includes('dealer_camry_25')&&!ids.includes('dealer_camry_35'),'Camry сняты: бизнес заменён')
 assert.ok(!ids.some(id=>id.startsWith('dealer_')),'все 6 старых сняты вместе с ERTIS (владелец 01:03)')
 assert.equal(ids.filter(id=>id.startsWith('avto-')).length,3)
 assert.ok(gc.AUTOS_SALON.filter(a=>a.puesto).length<=10)
 assert.equal(gc.buscarAutoCatalogo('avto-33').nombre,'lexus-gs350 2013')
 assert.ok(gc.enVenta('avto-31')&&!gc.enVenta('dealer_ertis_16_aqsu'))
 const owned=new Set()
 assert.equal(venta.zamenaDlya('dealer_ertis_17_sunkar',15000000,owned).ficha.id,'avto-33')
 assert.equal(venta.zamenaDlya('dealer_ertis_16_aqsu',450000,owned).ficha.id,'avto-31','нет своего класса: ближайшая по цене любого класса')
 assert.equal(venta.zamenaDlya('dealer_cobalt_15',2450000,owned).ficha.id,'avto-31','нет новой машины класса норм: ближайшая любого класса')
 assert.equal(venta.zamenaDlya('dealer_camry_35',8250000,new Set(['avto-31','avto-33','avto-40'])),null,'все новые уже есть: старая машина остаётся')
}

// Миграция гаража
{
 const {tmp}=await escenario({
  'avto-33':{modelo:'avto33',archivo:'x'},
  'avto-31':{modelo:'avto31',archivo:'x'},
  'avto-40':{modelo:'avto40',archivo:'x'},
 })
 const {migrarAvtopark}=await import(pathToFileURL(path.join(tmp,'avtoparkMigracion.js')).href)
 const guardado={v:2,autos:[
  {id:'dealer_ertis_17_sunkar',base:'ertis-17',placa:'111 AAA 14',color:1},
  {id:'dealer_ertis_16_aqsu',base:'ertis-16',placa:'222 BBB 14',color:2},
  {id:'dealer_cobalt_15',base:'symbol',placa:'333 CCC 14',color:3},
  {id:'dealer_camry_25',base:'mazda3',placa:'444 DDD 14',color:4},
 ],tokenDueno:'',pribory:{dealer_ertis_17_sunkar:{km:12,fuel:30}}}
 let raw=JSON.stringify(guardado)
 const estado={...JSON.parse(raw),autos:JSON.parse(raw).autos}
 const io={leer:()=>raw,guardar:e=>{
  const prev=JSON.parse(raw)
  const limpio={v:2,autos:e.autos,tokenDueno:e.tokenDueno||''}
  if(e.vozvrat>0)limpio.vozvrat=e.vozvrat
  if(e.zamenaAvtoparka)limpio.zamenaAvtoparka=e.zamenaAvtoparka
  if(prev.respaldoAvtopark)limpio.respaldoAvtopark=prev.respaldoAvtopark
  else if(e.respaldoAvtopark)limpio.respaldoAvtopark=e.respaldoAvtopark
  if(prev.pribory)limpio.pribory=prev.pribory
  raw=JSON.stringify(limpio)
 }}
 io.guardar.raw=t=>{raw=t}
 assert.equal(migrarAvtopark(estado,io),true)
 const st=JSON.parse(raw)
 console.log('после миграции',raw)
 const ids=st.autos.map(a=>a.id).sort()
 assert.deepEqual(ids,['avto-31','avto-33','avto-40','dealer_camry_25'],'все новые заняты: старая машина остаётся в гараже')
 assert.equal(st.autos.find(a=>a.id==='avto-33').placa,'111 AAA 14','номер сохраняется')
 assert.ok(!(st.vozvrat>0),'денежных возвратов нет')
 assert.ok(st.respaldoAvtopark&&st.respaldoAvtopark.includes('dealer_ertis_17_sunkar'),'резервная копия')
 assert.equal(st.pribory['avto-33'].km,12,'пробег перенесён')
 // повторная миграция ничего не меняет
 const estado2={...st,autos:st.autos}
 assert.equal(migrarAvtopark(estado2,io),false)
 assert.equal(JSON.parse(raw).autos.length,4)
 assert.ok(!(JSON.parse(raw).vozvrat>0),'возврат не появляется снова')
}

// Сервер: reembolso
{
 const {Mesa}=await import(new URL('../servidor/src/plaza.js',import.meta.url))
 assert.ok(Mesa)
 const src=fs.readFileSync(new URL('../servidor/src/economia.js',import.meta.url),'utf8')
 assert.ok(src.includes("reembolso_otkluchen"),"сервер отклоняет reembolso")
}
// Возврат, накопленный прежней версией: вместо денег выдаётся новая машина, один раз.
{
 const {tmp}=await escenario({'avto-33':{modelo:'avto33',archivo:'x'},'avto-31':{modelo:'avto31',archivo:'x'}})
 const {migrarAvtopark}=await import(pathToFileURL(path.join(tmp,'avtoparkMigracion.js')).href)
 let raw=JSON.stringify({v:2,autos:[{id:'avto-31',base:'avto31',placa:'555 CCC 14'}],vozvrat:2450000})
 const estado=JSON.parse(raw)
 const io={leer:()=>raw,guardar:e=>{raw=JSON.stringify({v:2,autos:e.autos,vozvrat:e.vozvrat||0,zamenaAvtoparka:e.zamenaAvtoparka||[]})}}
 assert.equal(migrarAvtopark(estado,io),true)
 const st=JSON.parse(raw)
 assert.equal(st.autos.length,2,'вместо возврата выдана машина')
 assert.ok(st.autos.some(a=>a.id==='avto-33'))
 assert.equal(st.vozvrat,0)
 const estado2={...st,autos:st.autos}
 assert.equal(migrarAvtopark(estado2,io),false,'повторно машина не выдаётся')
 assert.equal(JSON.parse(raw).autos.length,2)
}
console.log('OK prueba_avtopark')
// Возврат прежней версии, уже забранный из vozvrat (есть только в журнале): один раз машина вместо денег.
{
 const {tmp}=await escenario({'avto-33':{modelo:'avto33',archivo:'x'},'avto-31':{modelo:'avto31',archivo:'x'}})
 const {migrarAvtopark}=await import(pathToFileURL(path.join(tmp,'avtoparkMigracion.js')).href)
 let raw=JSON.stringify({v:2,autos:[],zamenaAvtoparka:[{iz:'dealer_cobalt_15',v:null,vozvrat:2450000}]})
 let estado=JSON.parse(raw)
 const io={leer:()=>raw,guardar:e=>{raw=JSON.stringify({v:2,autos:e.autos,vozvrat:e.vozvrat||0,zamenaAvtoparka:e.zamenaAvtoparka||[],kompensaciyaVozvrata:!!e.kompensaciyaVozvrata})}}
 assert.equal(migrarAvtopark(estado,io),true)
 let st=JSON.parse(raw)
 assert.equal(st.autos.length,1)
 assert.equal(st.kompensaciyaVozvrata,true)
 estado={...st,autos:st.autos}
 assert.equal(migrarAvtopark(estado,io),false)
 assert.equal(JSON.parse(raw).autos.length,1)
}
console.log('OK journal')
