import * as licenciasPrueba from './licencias_trabajo_prueba.mjs'
licenciasPrueba.concederLicenciasPrueba()
// Такси на своей машине: устройство в Region один раз, смена за рулём своей машины по K или кнопке,
// без служебной машины и аренды, отдельный счётчик заказов такси и ставки такси из ceny.json.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import * as L from '../dist/lugaresJuego.js'
import {PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana} from '../dist/courierBici.js'
import {avisoSinLicencia} from '../dist/accesoVehiculo.js'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

const mkEl=()=>({id:'',hidden:false,innerHTML:'',textContent:'',style:{},title:'',children:[],
 classList:{toggle(){}},appendChild(c){this.children.push(c);return c},addEventListener(){}})
class Obj{
 constructor(){this.material={};this.position={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}};this.rotation={};this.scale={set(){}}}
 add(){}
}
class Base{constructor(...a){this.args=a}}
const T={Group:Obj,Mesh:Obj,CylinderGeometry:Base,MeshBasicMaterial:Base,TorusGeometry:Base,DoubleSide:2}

let semilla=987654321
Math.random=()=>{semilla=(Math.imul(semilla,1664525)+1013904223)>>>0;return semilla/4294967296}

// Хранилище аккаунта: переживает «перезагрузку» (повторный вызов trabajos).
let disco=null
const pagos=[],liberados=[]
const deps={
 ...licenciasPrueba,
 cierre:{dentro:null},puntoMini(){},leerPartida:()=>disco,guardarPartida:(k,v)=>{disco=v},
 arsenal:{sumar(n){pagos.push(n)}},pesos:n=>n+' ₸',
 calleCercana:()=>[-3,'',0],bloqueo:()=>false,SIN_CALLE:'—',interiorMapa:()=>true,
 tr:(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s,
 etiquetaLugar:L.etiquetaLugar,marcarLugar:()=>false,
 avisoSinLicencia,PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana,
 distancia:n=>Math.round(n)+' m',segun:a=>a,hospitalPara:()=>['',0,0,0]
}
const src=leer('dist/trabajos.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')
const context=vm.createContext({...deps,document:{head:mkEl(),createElement:mkEl},console,Math,Object,Set,Map,JSON,Number,String,performance})
context.globalThis=context
new vm.Script(src+'\nthis.trabajos=trabajos;').runInContext(context)

function sesion({licencia=true}={}){
 const hud=mkEl(),mensajes=[]
 const p={x:40000,z:40000,v:0,seat:null}
 const api=context.trabajos({T,scene:new Obj(),p,altura:()=>0,say:m=>mensajes.push(m),hud,
  gente:{crear:q=>Object.assign(q,{g:new Obj()})},paradas:[],
  soloCentro:new Set(['taxi','app']),tieneLicencia:()=>licencia,repartoBici:true,
  alTerminar:d=>liberados.push(d)})
 const tick=(dt=.1)=>api.actualizar(dt,0)
 const mover=q=>{p.x=q.x;p.z=q.z;p.v=0;if(p.seat&&!p.seat.pasajeroOnline){p.seat.x=q.x;p.seat.z=q.z}}
 return {api,p,hud,mensajes,tick,mover,panel:hud.children[0]}
}
const propia=(id='grandeur2017')=>({x:40000,z:40000,salud:100,deGaraje:true,personalId:id,obj:{visible:true}})
const calle=()=>({x:40000,z:40000,salud:100,obj:{visible:true}})
const servicio=()=>({x:40000,z:40000,salud:100,taxi:true,deTrabajo:'taxi',obj:{visible:true}})

function выполнитьЗаказ(g){
 let s=g.api.estado()
 if(s.fase==='pausa'){g.tick(3);s=g.api.estado()}
 assert.equal(s.fase,'recoger')
 g.mover(s.origen);g.tick()
 assert.equal(g.api.estado().fase,'llevar')
 const d=g.api.estado().destino
 g.mover(d);g.tick()
}

// 1. Ставки такси только за километр: 800–2000 ₸/км.
assert.match(leer('dist/trabajos.js'),/export const TARIFA_TAXI=\{base:0,metro:1\.4,referencia:800,minKm:800,maxKm:2000,pasoKm:100\}/)
assert.match(leer('dist/trabajos.js'),/taxi:\{nombre:'Taxista',base:TARIFA_TAXI\.base,metro:TARIFA_TAXI\.metro,/)

// 2. До устройства в Region своя машина (в том числе Grandeur) только отправляет в таксопарк.
{
 disco=null
 const g=sesion()
 g.p.seat=propia();g.tick()
 assert.equal(g.panel.hidden,false,'кнопка своей машины видна')
 assert.match(g.panel.innerHTML,/Primero postúlate/)
 assert.ok(g.mensajes.some(m=>m.includes('Para trabajar de taxista')),'подсказка про Region')
 g.api.alternar()
 assert.equal(g.api.activo,false,'без устройства смена не начинается')
}

// 3. Аренда служебной машины в Region: устройство сохраняется, аренда работает как раньше.
{
 const g=sesion()
 const s=servicio()
 g.p.seat=s
 assert.equal(g.api.empezarDesdeCentro('taxi',s),true)
 assert.equal(g.api.contratadoTaxi(),true)
 assert.equal(JSON.parse(disco).taxista,true,'устройство записано в сохранение trabajos')
 assert.equal(g.api.estado().propio,false)
 const до=pagos.length
 выполнитьЗаказ(g)
 assert.equal(pagos.length,до+1)
 const st=g.api.estado()
 assert.equal(g.api.totales.taxi,1,'заказ арендованного такси идёт в счётчик такси')
 g.api.alternar();assert.equal(g.api.activo,true,'первое нажатие — подтверждение')
 g.api.alternar();assert.equal(g.api.activo,false)
 assert.equal(liberados.length,1,'служебная машина возвращается после арендованной смены')
 assert.ok(st)
}

// 4. После перезагрузки устройство сохранено: смена на своей машине по K, без служебной машины.
{
 const g=sesion()
 assert.equal(g.api.contratadoTaxi(),true,'устройство переживает перезагрузку')
 const car=propia()
 g.p.seat=car;g.p.v=12;g.tick()
 assert.equal(g.panel.hidden,false,'кнопка видна и на ходу')
 assert.match(g.panel.innerHTML,/K para empezar el turno/)
 const lib=liberados.length
 g.api.alternar()
 let s=g.api.estado()
 assert.equal(g.api.activo,true)
 assert.equal(s.tipo,'taxi');assert.equal(s.propio,true)
 assert.match(g.panel.innerHTML,/Taxi en tu auto/)
 const taxiДо=g.api.totales.taxi,viajesДо=g.api.totales.viajes,до=pagos.length
 выполнитьЗаказ(g)
 assert.equal(pagos.length,до+1)
 assert.equal(g.api.totales.taxi,taxiДо+1,'заказ на своей машине идёт в общий счётчик такси')
 assert.equal(g.api.totales.viajes,viajesДо+1)
 // Оплата по ставке такси за километр, без надбавок.
 const путь=Math.hypot(s.destino?.x??0,0)
 const оплата=pagos.at(-1)
 assert.ok(оплата>=100&&оплата<=2*3000+100,'оплата вне диапазона ставки такси: '+оплата+' '+путь)
 // Завершение: двойное нажатие, машина остаётся у игрока.
 g.api.alternar();assert.equal(g.api.activo,true)
 g.api.alternar();assert.equal(g.api.activo,false)
 assert.equal(liberados.length,lib,'своя машина не изымается как служебная')
 assert.equal(car.deGaraje,true);assert.equal(car.obj.visible,true)
 assert.equal(g.p.seat,car,'игрок остаётся в своей машине')

 // 5. Вышел посреди смены: 15 с на возврат, потом смена заканчивается, машина остаётся.
 g.api.alternar();assert.equal(g.api.estado().propio,true)
 g.p.seat=null
 g.tick(5);assert.equal(g.api.activo,true)
 g.p.seat=car;g.tick();assert.equal(g.api.activo,true,'вернулся — смена продолжается')
 g.p.seat=null;g.tick(16);assert.equal(g.api.activo,false,'ушёл надолго — смена закончена')

 // Камера C скрывает модель своей машины: смена не обрывается.
 g.p.seat=car
 g.api.alternar();assert.equal(g.api.estado().propio,true)
 car.obj.visible=false;g.tick();g.tick()
 assert.equal(g.api.activo,true,'скрытая камерой модель не должна обрывать смену')
 car.obj.visible=true
 g.api.terminar()

 // 6. Машину убрали или отозвали (/car): смена заканчивается сразу.
 g.p.seat=car;g.api.alternar();assert.equal(g.api.estado().propio,true)
 car.deGaraje=false;car.personalId=null
 g.tick();assert.equal(g.api.activo,false)
 assert.ok(g.mensajes.at(-1).includes('retirado'),g.mensajes.at(-1))
 car.deGaraje=true;car.personalId='grandeur2017'

 // 7. Другая смена уже идёт: K в своей машине не начинает вторую, а завершает текущую (с подтверждением).
 const s2=servicio()
 g.p.seat=s2
 g.api.empezarDesdeCentro('taxi',s2)
 g.p.seat=car
 g.api.alternar()
 assert.equal(g.api.activo,true);assert.equal(g.api.estado().confirmar,true)
 assert.equal(g.api.estado().propio,false)
 g.api.alternar();assert.equal(g.api.activo,false)
 g.api.alternar();assert.equal(g.api.estado().propio,true,'после завершения аренды можно начать смену на своей машине')
 g.api.terminar()
}

// 8. Чужая машина, уличная машина и пассажир не начинают смену на своей машине.
{
 const g=sesion()
 for(const c of [calle(),{...calle(),ajeno:true,deGaraje:true,personalId:'x'},{pasajeroOnline:true,conductorId:'a'}]){
  g.p.seat=c;g.tick();g.api.alternar()
  assert.equal(g.api.activo,false,'смена не должна начаться: '+JSON.stringify(c))
 }
 g.p.seat=calle();g.tick();g.api.alternar()
 assert.equal(g.api.contratadoTaxi(),true)
 assert.equal(g.api.activo,false)
 assert.match(g.mensajes.at(-1),/Ya trabajas en Region/)
 assert.match(g.mensajes.at(-1),/\/car/)
 assert.doesNotMatch(g.mensajes.at(-1),/postúlate/)
 g.p.seat=servicio();g.tick();g.api.alternar()
 assert.equal(g.api.activo,false)
 assert.match(g.mensajes.at(-1),/Ya trabajas en Region/)
 const nuevo=disco
 disco=null
 const h=sesion();h.p.seat=calle();h.api.alternar()
 assert.match(h.mensajes.at(-1),/Para trabajar de taxista/,'неустроенный водитель отправляется в Region')
 disco=nuevo
 // Купленная в салоне машина тоже подходит.
 g.p.seat=propia('cobalt');g.api.alternar()
 assert.equal(g.api.estado().propio,true)
 g.api.terminar()
}

// 9. Без прав смена на своей машине не начинается.
{
 const g=sesion({licencia:false})
 g.p.seat=propia();g.api.alternar()
 assert.equal(g.api.activo,false)
}

// 10. Курьер не попадает в счётчик такси.
{
 const g=sesion()
 const taxiДо=g.api.totales.taxi
 g.p.seat={ride:true,tipo:'bike',x:g.p.x,z:g.p.z,salud:100,courier:'bicisInicio'}
 g.api.alternar()
 assert.equal(g.api.estado().tipo,'domicilio')
 выполнитьЗаказ(g)
 assert.equal(g.api.totales.taxi,taxiДо,'доставка курьера не считается заказом такси')
}

// 11. Код гаража не менялся ради этой функции, клавиша смены — K.
assert.match(leer('dist/garaje.js'),/q\.deGaraje=true/)
assert.match(leer('dist/juego.js'),/e\.code==='KeyK'/)
// 12. Кнопка «Работать на своей машине» у диспетчера: устройство без аренды, смена сразу, без служебной машины.
{
 disco=null
 context.__garaje=undefined
 const g=sesion()
 const car=propia()
 g.p.seat=car
 const lib=liberados.length
 assert.equal(g.api.empezarPropioDesdeCentro(),true)
 assert.equal(g.api.contratadoTaxi(),true)
 assert.equal(JSON.parse(disco).taxista,true)
 assert.equal(g.api.estado().propio,true)
 assert.equal(g.api.estado().fase,'recoger')
 assert.equal(liberados.length,lib)
 g.api.terminar()
 // Не за рулём, но своя машина вызвана рядом: смена ждёт посадки.
 const g2=sesion()
 g2.p.seat=null
 context.__garaje={estado:()=>({autoActivo:car})}
assert.equal(g2.api.empezarPropioDesdeCentro(),true)
 assert.equal(g2.api.estado().fase,'abordar')
 g2.tick()
 assert.match(g2.panel.innerHTML,/Sube a tu propio auto \(\d+ s\)/)
 assert.doesNotMatch(g2.panel.innerHTML,/vehículo asignado/)
 g2.p.seat=car;g2.tick()
 assert.equal(g2.api.estado().fase,'recoger')
 g2.api.terminar()
 // Своей машины нет: устройство не записывается? Записывается только при старте — здесь отказ с подсказкой.
 context.__garaje={estado:()=>({autoActivo:null})}
 const g3=sesion()
 disco=null
 g3.p.seat=null
 assert.equal(g3.api.empezarPropioDesdeCentro(),false)
 assert.ok(g3.mensajes.at(-1).includes('/car'),g3.mensajes.at(-1))
 context.__garaje=undefined
}
assert.match(leer('dist/centroTrabajo.js'),/data-propio/)
assert.equal((await import('../dist/ruso.js')).default['Trabajar en tu auto'],'Работать на своей машине')

// 13. Оплата такси: расстояние между точками, зафиксированное при посадке пассажира.
{
 disco=null;context.__garaje=undefined
 const суммы=[]
 for(const объезд of [false,true]){
  const g=sesion();g.p.seat=propia();context.__garaje={estado:()=>({autoActivo:g.p.seat})}
  assert.equal(g.api.empezarPropioDesdeCentro(),true)
  let s=g.api.estado()
  s.destino.x0=s.destino.x=s.origen.x+800
  s.destino.z0=s.destino.z=s.origen.z
  s.destino.fijo=false
  g.mover(s.origen);g.tick()
  s=g.api.estado()
  assert.equal(s.fase,'llevar')
  assert.equal(s.recorrido,800)
  const тариф=s.tarifaKm
  g.p.seat.odometro=123456
  if(объезд){
   // Длинный объезд и последующее уточнение точки назначения не меняют оплату.
   for(const [dx,dz] of [[0,300],[400,300],[400,-200]]){
    g.mover({x:s.origen.x+dx,z:s.origen.z+dz});g.p.v=10;g.tick(1)
   }
   assert.equal(g.api.estado().recorrido,800)
  }
  s.destino.fijo=true;s.destino.x=s.origen.x+830
  g.mover(s.destino);g.tick()
  assert.equal(pagos.at(-1),Math.round(тариф*800/1000),'оплата за 800 м, зафиксированные при посадке')
  суммы.push(pagos.at(-1)/тариф)
  context.__garaje=undefined
 }
 assert.ok(Math.abs(суммы[0]-.8)<.001&&Math.abs(суммы[1]-.8)<.001)

 // Служебная машина: панель по-прежнему просит сесть в служебный автомобиль.
 const g=sesion()
 assert.equal(g.api.empezarDesdeCentro('taxi',servicio()),true)
 g.tick()
 assert.match(g.panel.innerHTML,/Sube al vehículo asignado/)
 g.api.terminar()

 for(const lang of ['ruso','ingles','kazajo']){
  const dic=(await import('../dist/'+lang+'.js')).default
  for(const k of ['Sube a tu propio auto ({n} s)','No subiste a tu propio auto','Ya trabajas en Region. En este carro no se puede empezar un turno de taxi. Usa tu propio auto (/car) o el del taxipark: {lugar}.'])
   assert.ok(dic[k]?.trim(),lang+': '+k)
 }
}

console.log('Такси на своей машине: устройство, смена, счётчик, ставки и крайние случаи проверены')
