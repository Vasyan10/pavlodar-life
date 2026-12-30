// node source/prueba_garaje_dueno.mjs
// Проверка личной машины владельца (Hyundai Grandeur 2017), серверного кода OWNER_CAR_CODE,
// подписанного токена, фильтра модели в мультиплеере, данных парковок и физики 350 км/ч.
import assert from 'node:assert/strict'
import {Mesa,compararCodigoConstante,emitirTokenDueno,verificarTokenDueno,esVehiculoDueno} from '../servidor/src/plaza.js'
import {AUTO_DUENO,APODO_DUENO_GRANDEUR,esApodoDueno,esPlacaKz,ordenarParkovki,elegirLugarParkovka,claveVehiculoDueno} from '../dist/garajeConfig.js'
import {PARKOVKI_PAVLODAR} from '../dist/parkovkiDatos.js'
import {CLAVES_CUENTA} from '../dist/almacenCuenta.js'

const DUMMY_CODE='test-dummy-owner-code-9876'

// 1. Конфигурация личной машины владельца и парковок
assert.equal(APODO_DUENO_GRANDEUR,'Vasyan')
assert.equal(AUTO_DUENO.id,'grandeur2017')
assert.equal(AUTO_DUENO.nombre,'Hyundai Grandeur 2017')
assert.equal(AUTO_DUENO.motor,'3.0 L')
assert.equal(AUTO_DUENO.placa,'697 AKJ 14')
assert.equal(AUTO_DUENO.velocidadMaxKmh,350)
assert.equal(AUTO_DUENO.comprable,false)
assert.equal(AUTO_DUENO.transferible,false)
assert.equal(AUTO_DUENO.exclusivoDueno,true)
assert.ok(esPlacaKz(AUTO_DUENO.placa))
assert.ok(!esPlacaKz('BOG 093'))
assert.ok(esApodoDueno('Vasyan'))
assert.ok(esApodoDueno('  vasyan  '))
assert.ok(esApodoDueno('VASYAN'))
assert.ok(!esApodoDueno('Vasyan2'))
assert.ok(!esApodoDueno('Player'))
assert.ok(!esApodoDueno(''))
assert.ok(esVehiculoDueno(claveVehiculoDueno()))
assert.ok(!esVehiculoDueno('c/mazda3/0d0e11/BOG 093/0'))
assert.ok(CLAVES_CUENTA.includes('garaje'))

assert.ok(Array.isArray(PARKOVKI_PAVLODAR)&&PARKOVKI_PAVLODAR.length>=30,'мало парковок: '+PARKOVKI_PAVLODAR.length)
for(const l of PARKOVKI_PAVLODAR){
 assert.ok(l.id&&!/dealer|aster/i.test(l.id),'в списке парковок не должно быть автосалона: '+l.id)
 assert.ok(l.nombre&&l.direccion&&Number.isFinite(l.x)&&Number.isFinite(l.z))
 assert.ok(Array.isArray(l.spots)&&l.spots.length>0)
}
const ordenadas=ordenarParkovki(PARKOVKI_PAVLODAR,40071,39955)
assert.ok(ordenadas[0].dist<=ordenadas[1].dist&&ordenadas[1].dist<=ordenadas[ordenadas.length-1].dist)
const elegido=elegirLugarParkovka(ordenadas[0],[{x:ordenadas[0].spots[0].x,z:ordenadas[0].spots[0].z}])
assert.notEqual(elegido,ordenadas[0].spots[0])

// 2. Физика разгона до 350 км/ч (97.23 м/с) с переопределением rendimiento
{
 const [maxSpeed,potencia,,arrastre]=AUTO_DUENO.rendimiento
 let v=0
 const dt=1/60
 for(let i=0;i<60*20;i++){
  const friccion=0.95+arrastre*v*v
  const fuerza=potencia*(1-0.28*v/maxSpeed)
  v=Math.min(maxSpeed,Math.max(0,v+(fuerza-friccion)*dt))
 }
 assert.ok(Math.round(v*3.6)>=350,'Grandeur должна достигать 350 км/ч, вышло '+Math.round(v*3.6))
}

// 3. Серверная проверка OWNER_CAR_CODE, постоянное время, токен, лимит попыток и фильтр модели
function crearWs(){
 let att=null
 const enviados=[]
 return {
  enviados,
  serializeAttachment(v){att=structuredClone(v)},
  deserializeAttachment(){return att},
  send(t){enviados.push(JSON.parse(t))},
  close(){}
 }
}

assert.equal(await compararCodigoConstante(DUMMY_CODE,DUMMY_CODE),true)
assert.equal(await compararCodigoConstante(DUMMY_CODE,DUMMY_CODE+'x'),false)
assert.equal(await compararCodigoConstante('',DUMMY_CODE),false)

// 3a. Если OWNER_CAR_CODE не задан — доступ закрыт даже для Vasyan
{
 const mesa=new Mesa(()=>1000,null,{codigoDueno:''})
 const w1=crearWs(),w2=crearWs(),todos=[w1,w2]
 mesa.sumar(w1,todos);mesa.sumar(w2,todos)
 mesa.recibir(w1,JSON.stringify({t:'entrar',nombre:'Vasyan'}),todos)
 mesa.recibir(w2,JSON.stringify({t:'entrar',nombre:'Aidos'}),todos)
 mesa.recibir(w1,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 const resp=w1.enviados.find(m=>m.t==='dueno')
 assert.deepEqual(resp,{t:'dueno',ok:false,motivo:'no_configurado'})
 assert.ok(!w2.enviados.some(m=>m.t==='dueno'),'ответ dueno не должен рассылаться другим')
 w2.enviados.length=0
 mesa.recibir(w1,JSON.stringify({t:'f',ve:claveVehiculoDueno(),b:0,v:100}),todos)
 const f2=w2.enviados.find(m=>m.t==='f')
 assert.equal(f2.ve,'','неподтверждённый игрок не может транслировать grandeur2017')
}

// 3b. Настроенный OWNER_CAR_CODE: чужой аккаунт, лимит попыток, успешная проверка и токен
{
 let reloj=1_700_000_000_000
 const mesa=new Mesa(()=>reloj,null,{codigoDueno:DUMMY_CODE})
 const wOwner=crearWs(),wOther=crearWs(),todos=[wOwner,wOther]
 mesa.sumar(wOwner,todos);mesa.sumar(wOther,todos)
 mesa.recibir(wOwner,JSON.stringify({t:'entrar',nombre:'vasyan'}),todos)
 mesa.recibir(wOther,JSON.stringify({t:'entrar',nombre:'OtherPlayer'}),todos)

 // Чужой аккаунт даже с правильным кодом не получает доступ
 mesa.recibir(wOther,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 assert.equal(wOther.enviados.findLast(m=>m.t==='dueno')?.motivo,'cuenta')
 wOwner.enviados.length=0
 mesa.recibir(wOther,JSON.stringify({t:'f',ve:claveVehiculoDueno(),b:0,v:100}),todos)
 assert.equal(wOwner.enviados.find(m=>m.t==='f')?.ve,'')

 // 5 неверных попыток -> блокировка
 for(let i=0;i<5;i++){
  mesa.recibir(wOwner,JSON.stringify({t:'dueno',codigo:'wrong-'+i}),todos)
  await mesa.esperar()
 }
 assert.equal(wOwner.enviados.findLast(m=>m.t==='dueno')?.motivo,'bloqueado')
 // Во время блокировки даже верный код отклоняется
 mesa.recibir(wOwner,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 assert.equal(wOwner.enviados.findLast(m=>m.t==='dueno')?.motivo,'bloqueado')

 // После истечения паузы верный код подтверждает доступ и выдаёт подписанный токен
 reloj+=16*60*1000
 mesa.recibir(wOwner,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 const okResp=wOwner.enviados.findLast(m=>m.t==='dueno')
 assert.equal(okResp?.ok,true)
 assert.ok(typeof okResp?.token==='string'&&okResp.token.startsWith('v1.vasyan.'))
 assert.ok(!wOther.enviados.some(m=>m.t==='dueno'&&m.token),'токен не должен уходить другим игрокам')

 // Подтверждённый владелец транслирует Grandeur другим игрокам
 wOther.enviados.length=0
 mesa.recibir(wOwner,JSON.stringify({t:'f',ve:claveVehiculoDueno(),b:0,v:100}),todos)
 assert.equal(wOther.enviados.find(m=>m.t==='f')?.ve,claveVehiculoDueno())

 // Чат /owner никогда не ретранслируется
 wOther.enviados.length=0
 mesa.recibir(wOwner,JSON.stringify({t:'chat',texto:'/owner '+DUMMY_CODE}),todos)
 assert.ok(!wOther.enviados.some(m=>m.t==='chat'))

 // Повторное подключение с сохранённым токеном
 const wReconn=crearWs(),todos2=[wReconn,wOther]
 mesa.sumar(wReconn,todos2)
 mesa.recibir(wReconn,JSON.stringify({t:'entrar',nombre:'Vasyan'}),todos2)
 mesa.recibir(wReconn,JSON.stringify({t:'dueno',token:okResp.token}),todos2)
 await mesa.esperar()
 assert.deepEqual(wReconn.enviados.findLast(m=>m.t==='dueno'),{t:'dueno',ok:true,revalidado:true})

 // Поддельный и просроченный токены отклоняются
 assert.equal(await verificarTokenDueno(DUMMY_CODE,okResp.token+'x','vasyan',reloj),false)
 const expToken=await emitirTokenDueno(DUMMY_CODE,'vasyan',reloj-1)
 assert.equal(await verificarTokenDueno(DUMMY_CODE,expToken,'vasyan',reloj),false)
}

console.log('OK prueba_garaje_dueno: Grandeur 350 км/ч, OWNER_CAR_CODE, токен, фильтр модели и '+PARKOVKI_PAVLODAR.length+' парковок')
