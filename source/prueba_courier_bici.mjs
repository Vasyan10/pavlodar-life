import * as licenciasPrueba from './licencias_trabajo_prueba.mjs'
licenciasPrueba.concederLicenciasPrueba()
// Курьер на велосипеде: стоянки, реестр мест, заказ без прав, оплата и отмена.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import * as L from '../dist/lugaresJuego.js'
import {ESTACIONES_BICI,PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana} from '../dist/courierBici.js'
import {lugarJuego} from '../dist/lugaresJuego.js'
import '../dist/inicio.js'
const ENTRADA_AUTOCZON=lugarJuego('autoczon')
import {MONTURAS} from '../dist/monturasPavlodar.js'
import {lector,estorbo} from './pavlodar/monturas.mjs'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const celdas=lector(new URL('../dist/',import.meta.url))
const anclas=[{x:39999,z:39987.2},{x:ENTRADA_AUTOCZON.x,z:ENTRADA_AUTOCZON.z}]
assert.deepEqual(ESTACIONES_BICI.map(e=>e.bicis.length),[3,2])
const todas=MONTURAS.map(([x,z])=>({x,z}))
ESTACIONES_BICI.forEach((e,i)=>{
 for(const [x,z,a] of e.bicis){
  assert.equal(estorbo(celdas,x,z),'','Место занято: '+e.id+' '+x+','+z)
  assert.ok(Number.isFinite(a))
  const distancia=d({x,z},anclas[i])
  assert.ok(distancia<20,e.id+': далеко '+distancia)
  if(e.id==='bicisAutoczon')assert.ok(distancia>5,'Велосипед мешает экзаменатору')
  for(const q of todas)assert.ok(d(q,{x,z})>1.6,'Велосипеды слишком близко: '+e.id)
  todas.push({x,z})
 }
 const lugar=L.lugarJuego(e.id)
 assert.equal(lugar.nombre,e.nombre)
 assert.equal(lugar.direccion,e.direccion)
 assert.ok(lugar.direccion.length>0)
 for(const k of ['курьер','велосипед','доставка']){
  assert.ok(lugar.palabrasClave.includes(k))
  assert.ok(L.buscarLugares(k).some(l=>l.id===e.id),'Не найдено: '+k)
 }
 assert.equal(estacionBiciCercana(anclas[i]).id,e.id)
})

// Детерминированный случайный выбор, чтобы проверка не зависела от запуска.
let semilla=123456789
Math.random=()=>{semilla=(Math.imul(semilla,1664525)+1013904223)>>>0;return semilla/4294967296}

// Запускаем настоящий trabajos.js с простой картой и подставным DOM.
const mkEl=()=>({id:'',hidden:false,innerHTML:'',textContent:'',style:{},title:'',children:[],
 classList:{toggle(){}},appendChild(c){this.children.push(c);return c},addEventListener(){}})
class Obj{
 constructor(){this.material={};this.position={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}};this.rotation={};this.scale={set(){}}}
 add(){}
}
class Base{constructor(...a){this.args=a}}
const T={Group:Obj,Mesh:Obj,CylinderGeometry:Base,MeshBasicMaterial:Base,TorusGeometry:Base,DoubleSide:2}
const pagos=[]
const deps={
 ...licenciasPrueba,
 cierre:{dentro:null},puntoMini(){},leerPartida(){return null},guardarPartida(){},
 arsenal:{sumar(n){pagos.push(n)}},pesos:n=>n+' ₸',
 calleCercana:()=>[-3,'',0],bloqueo:()=>false,SIN_CALLE:'—',interiorMapa:()=>true,
 tr:(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s,
 etiquetaLugar:L.etiquetaLugar,marcarLugar:()=>false,
 avisoSinLicencia:(await import('../dist/accesoVehiculo.js')).avisoSinLicencia,
 PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana,
 distancia:n=>Math.round(n)+' m',segun:a=>a,hospitalPara:()=>['',0,0,0]
}
let src=leer('dist/trabajos.js')
src=src.replace(/^import .*$/gm,'').replace(/^export /gm,'')
const document={head:mkEl(),createElement:mkEl}
const context=vm.createContext({...deps,document,console,Math,Object,Set,Map,JSON,Number,String,performance})
context.globalThis=context
new vm.Script(src+'\nthis.trabajos=trabajos;').runInContext(context)

function partida(conLicencia=false){
 const hud=mkEl(),mensajes=[]
 const p={x:39999,z:39987.2,v:0,seat:null}
 const api=context.trabajos({T,scene:new Obj(),p,altura:()=>0,say:m=>mensajes.push(m),hud,
  gente:{crear:q=>Object.assign(q,{g:new Obj()})},paradas:[['Далеко','',41000,39987]],
  soloCentro:new Set(['taxi','app','ambulancia']),tieneLicencia:()=>conLicencia,repartoBici:true})
 const mover=q=>{p.x=q.x;p.z=q.z;p.v=0;if(p.seat){p.seat.x=q.x;p.seat.z=q.z}}
 const tick=(dt=.1)=>api.actualizar(dt,0)
 return {api,p,hud,mensajes,mover,tick,panel:hud.children[0]}
}
const bici=()=>({ride:true,tipo:'bike',x:39991,z:39984,salud:100,courier:'bicisInicio'})

{
 const g=partida(),b=bici()
 g.p.seat=b;g.tick()
 assert.ok(g.mensajes.some(m=>m.includes('Pulsa K')&&m.includes('sin licencia')),'Нет подсказки при посадке')
 assert.match(g.panel.innerHTML,/K: tomar un pedido/)
 const n=g.mensajes.length;g.tick()
 assert.equal(g.mensajes.length,n,'Подсказка повторяется каждый кадр')

 // Отмена до получения заказа и после получения: сначала подтверждение, оплаты нет.
 for(const recoger of [false,true]){
  g.api.alternar()
  assert.equal(g.api.activo,true)
  assert.equal(g.api.estado().fase,'recoger')
  if(recoger){g.mover(g.api.estado().origen);g.tick();assert.equal(g.api.estado().fase,'llevar')}
  g.api.alternar()
  assert.equal(g.api.activo,true,'Первое нажатие только запрашивает подтверждение')
  assert.equal(g.api.estado().confirmar,true)
  g.api.alternar()
  assert.equal(g.api.activo,false)
  assert.equal(pagos.length,0,'Отмена не оплачивается')
 }

 let anteriores=0
 for(let i=0;i<12;i++){
  if(!g.api.activo)g.api.alternar()
  let s=g.api.estado()
  if(s.fase==='pausa'){g.tick(3);s=g.api.estado()}
  assert.equal(s.fase,'recoger')
  const ida=d(g.p,s.origen),ruta=d(s.origen,s.destino)
  assert.ok(ida>=DISTANCIAS_BICI.desde[0]-.01&&ida<=DISTANCIAS_BICI.desde[1]+.01,'До заказа: '+ida)
  assert.ok(ruta>=DISTANCIAS_BICI.min-DISTANCIAS_BICI.ajuste-.01&&ruta<=DISTANCIAS_BICI.max+DISTANCIAS_BICI.ajuste+.01,'Маршрут доставки: '+ruta)

  // Без получения заказа доставка не оплачивается.
  const inicio={x:g.p.x,z:g.p.z}
  g.mover(s.destino);g.tick()
  assert.equal(pagos.length,anteriores)
  g.mover(inicio)
  g.mover(s.origen);g.p.v=4;g.tick()
  assert.equal(g.api.estado().fase,'recoger','Нужно остановиться')
  g.p.v=0;g.tick()
  assert.equal(g.api.estado().fase,'llevar')
  const limite=g.api.estado().limite
  assert.ok(limite>=40+ruta/3.5-.01)
  if(i===1)g.tick(limite*.8)
  if(i===2)g.tick(limite+1)
  const destino=s.destino
  g.mover(destino);g.tick();g.tick();g.tick()
  assert.equal(pagos.length,++anteriores,'Одна выплата за заказ')
  let esperado=PAGO_REPARTO.base+PAGO_REPARTO.metro*ruta
  if(i===2)esperado*=PAGO_REPARTO.multaTarde
  else if(i!==1)esperado+=PAGO_REPARTO.propina
  esperado=Math.round(esperado*(1+Math.min(.5,.1*i)))
  assert.equal(pagos[pagos.length-1],esperado)
 }
 assert.deepEqual({...PAGO_REPARTO},{base:234,metro:.372,multaTarde:.5,propina:47})

 // Прежнее время на подтверждение истекает.
 g.api.alternar();assert.equal(g.api.estado().confirmar,true)
 g.tick(6);assert.equal(g.api.activo,true)
 g.api.alternar();assert.equal(g.api.activo,true)
 const antes=pagos.length
 g.api.alternar();assert.equal(g.api.activo,false)
 assert.equal(pagos.length,antes)
}
{
 // Мотоцикл без прав: доставка запрещена, отказ как у такси с маршрутом в АвтоЦОН.
 {
  const g=partida()
  g.p.seat={ride:true,tipo:'moto',x:g.p.x,z:g.p.z,salud:100}
  g.tick();g.api.alternar()
  assert.equal(g.api.activo,false,'Мотоцикл без прав не должен начинать доставку')
  assert.ok(g.mensajes.at(-1).includes('АвтоЦОН'),g.mensajes.at(-1))
  assert.ok(g.mensajes.at(-1).includes('Sin licencia puedes repartir en bicicleta'),g.mensajes.at(-1))
 }
 // С правами мотоциклы сохраняют длинные доставки.
 const g=partida(true)
 g.p.seat={ride:true,tipo:'moto',x:g.p.x,z:g.p.z,salud:100}
 g.tick();g.api.alternar()
 const s=g.api.estado()
 assert.equal(s.tipo,'domicilio')
 assert.ok(d(g.p,s.origen)>=70-.01&&d(g.p,s.origen)<=280+.01)
 const original={x:s.destino.x0,z:s.destino.z0}
 assert.ok(d(s.origen,original)>=260-.01&&d(s.origen,original)<=950*1.25+.01)
 assert.equal(s.destino.bici,undefined)
 g.api.alternar();g.api.alternar()
}
{
 // В машине без прав такси недоступно, подсказка предлагает велокурьера.
 const g=partida()
 g.p.seat={x:g.p.x,z:g.p.z,salud:100}
 g.api.alternar()
 assert.equal(g.api.activo,false)
 assert.ok(g.mensajes.at(-1).includes('Sin licencia puedes repartir en bicicleta'),g.mensajes.at(-1))
 assert.ok(g.mensajes.at(-1).includes('АвтоЦОН'),g.mensajes.at(-1))
}

{
 // Смена велосипеда на мотоцикл посреди заказа без прав не передаёт заказ мотоциклу.
 const g=partida()
 const b=bici()
 g.p.seat=b;g.tick();g.api.alternar()
 assert.equal(g.api.activo,true)
 const moto={ride:true,tipo:'moto',x:g.p.x,z:g.p.z,salud:100}
 g.p.seat=moto
 g.tick();g.tick()
 assert.equal(g.api.activo,true)
 assert.equal(g.api.estado().carro?.deTrabajo??null,null)
 assert.ok(g.mensajes.some(m=>m.includes('АвтоЦОН')&&m.includes('Sin licencia puedes repartir en bicicleta')),'Нет отказа при пересадке на мотоцикл')
 g.p.seat=b;g.tick()
 assert.equal(g.api.activo,true,'Возврат на велосипед не должен срывать заказ')
}

const textos=['Велосипеды для курьеров','Велосипеды у АвтоЦОНа','ул. Кривенко','ул. Космонавтов, 2',
 'Mensajero en bicicleta','Recogiste el pedido. Detente en el punto de entrega: {d}',
 'Pulsa de nuevo para terminar el reparto. El pedido sin entregar no se paga.',
 'Toca aquí para tomar un pedido','K: tomar un pedido','Cruceta ↓: tomar un pedido',
 'Toca el aviso de mensajero','Pulsa K','Pulsa la cruceta ↓',
 '{tecla} para trabajar de mensajero: recoge el pedido y llévalo al cliente. Para cobrar, detente en cada punto.',
 '{tecla} para trabajar de mensajero, sin licencia: recoge el pedido y llévalo al cliente. Para cobrar, detente en cada punto.',
 'Sin licencia puedes repartir en bicicleta: {lugar}.',
 'Sin licencia puedes repartir en bicicleta. Busca «курьер» en el mapa; hay bicicletas cerca del inicio y del АвтоЦОН.']
for(const f of ['ruso','kazajo','ingles']){
 const dic=(await import('../dist/'+f+'.js')).default
 for(const k of textos){
  assert.ok(dic[k]?.trim(),f+': нет перевода '+k)
  assert.deepEqual((dic[k].match(/\{\w+\}/g)||[]).sort(),(k.match(/\{\w+\}/g)||[]).sort(),f+': '+k)
 }
}
assert.match(leer('dist/juego.js'),/repartoBici:/)
assert.match(leer('dist/misiones.js'),/Sin licencia puedes repartir en bicicleta/)
assert.match(leer('dist/centroTrabajo.js'),/Sin licencia puedes repartir en bicicleta/)
assert.match(leer('dist/mapa.js'),/courierBici\.js/)
console.log('Курьер на велосипеде: стоянки, реестр, подсказки, доставка, оплата, отмена и переводы проверены')
