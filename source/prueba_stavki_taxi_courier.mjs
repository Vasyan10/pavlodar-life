import * as licenciasPrueba from './licencias_trabajo_prueba.mjs'
licenciasPrueba.concederLicenciasPrueba()
// Новые ставки такси и курьера из ceny.json и аренда служебной машины 10%.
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
 arsenal:{sumar(n){pagos.push(n);this.plata+=n},plata:0},pesos:n=>n+' ₸',
 calleCercana:()=>[-3,'',0],bloqueo:()=>false,SIN_CALLE:'—',interiorMapa:()=>true,
 tr:(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s,
 etiquetaLugar:L.etiquetaLugar,marcarLugar:()=>false,
 avisoSinLicencia,PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana,
 distancia:n=>Math.round(n)+' m',segun:a=>a,hospitalPara:()=>['',0,0,0]
}
const src=leer('dist/trabajos.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')
const context=vm.createContext({...deps,document:{head:mkEl(),createElement:mkEl},console,Math,Object,Set,Map,JSON,Number,String,performance})
context.globalThis=context
new vm.Script(src+'\nthis.trabajos=trabajos;this.PAGO_REPARTO_MOTO=PAGO_REPARTO_MOTO;').runInContext(context)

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

const r50=n=>Math.round(n)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

assert.deepEqual({...PAGO_REPARTO},{base:234,metro:.372,multaTarde:.5,propina:47})

// Прогнать заказ и вернуть путь и сумму.
function заказ(g,ожидание=0){
 let s=g.api.estado()
 if(s.fase==='pausa'){g.tick(3);s=g.api.estado()}
 assert.equal(s.fase,'recoger')
 g.mover(s.origen);g.tick()
 assert.equal(g.api.estado().fase,'llevar')
 const st=g.api.estado(),путь=dist(st.origen,st.destino)
 assert.equal(st.tarifaKm,s.tarifaKm,'ставка не меняется во время заказа')
 if(ожидание)g.tick(ожидание)
 assert.equal(g.api.estado().tarifaKm,st.tarifaKm)
 const n=pagos.length
 g.mover(st.destino);g.tick()
 assert.equal(pagos.length,n+1,'одна выплата за заказ')
 return {путь,оплата:pagos.at(-1),тариф:st.tarifaKm}
}

// Велокурьер: 20 смен по 20 заказов, все заказы быстрые (чаев заслуживают почти всегда).
{
 let сумма=0,число=0,всегоПуть=0
 for(let смена=0;смена<20;смена++){
  const g=sesion()
  g.p.seat={ride:true,tipo:'bike',x:g.p.x,z:g.p.z,salud:100,courier:'bicisInicio'}
  g.tick()
  assert.match(g.panel.innerHTML,/Pago: 234 ₸ . 372 ₸ por km/)
  g.api.alternar()
  for(let i=0;i<20;i++){
   const {путь,оплата}=заказ(g)
   assert.equal(оплата,r50((234+.372*путь+47)*(1+Math.min(.5,.1*i))),'оплата курьера без аренды')
   сумма+=оплата;число++;всегоПуть+=путь
  }
  assert.doesNotMatch(g.panel.innerHTML,/Alquiler/)
 }
 const средняя=сумма/число
 // 56 с: оценка по физике игры с учётом подачи, выдачи и паузы 2,6 с.
 const вЧас=средняя*3600/56
 assert.ok(вЧас>=34000&&вЧас<=36200,'доход велокурьера в час '+вЧас+' ₸, средняя оплата '+средняя)
 console.log('Курьер: средняя оплата '+Math.round(средняя)+' ₸, средний путь '+Math.round(всегоПуть/число)+' м, заказов '+число)
}

// Поздняя доставка: половина, без чаевых.
{
 const g=sesion()
 g.p.seat={ride:true,tipo:'bike',x:g.p.x,z:g.p.z,salud:100,courier:'bicisInicio'}
 g.api.alternar()
 const {путь,оплата}=заказ(g,1000)
 assert.equal(оплата,r50((234+.372*путь)*.5))
}

// Аренда при нулевом балансе: смена начинается, 10% удерживается из каждой выплаты, баланс не уходит в минус.
{
 deps.arsenal.plata=0
 const g=sesion()
 const info=g.api.infoPago('taxi')
 assert.match(info,/Pago: 800 ₸–2000 ₸ por km, depende del pedido/)
 assert.match(info,/10%/)
 assert.match(info,/No tienes dinero/)
 assert.equal(deps.arsenal.plata,0)
 const c=servicio();g.p.seat=c
 assert.equal(g.api.empezarDesdeCentro('taxi',c),true)
 assert.equal(deps.arsenal.plata,0,'предоплаты нет')
 assert.match(g.panel.innerHTML,/Alquiler 10%: retenido 0 ₸/)
 let аренда=0
 for(let i=0;i<3;i++){
  const {путь,оплата,тариф}=заказ(g)
  const брутто=Math.round(тариф*путь/1000)
  const удержание=Math.round(брутто*.1)
  аренда+=удержание
  assert.equal(оплата,брутто-удержание)
  assert.ok(g.mensajes.at(-1).includes('Alquiler 10%'),g.mensajes.at(-1))
  assert.ok(deps.arsenal.plata>=0)
 }
 const st=g.api.estado()
 assert.equal(st.turno.alquiler,аренда)
 assert.equal(st.turno.ganado,deps.arsenal.plata)
 assert.ok(g.panel.innerHTML.includes('Alquiler 10%: retenido '+аренда+' ₸'))
 g.api.terminar()
 assert.equal(st.turno.alquiler,аренда)
 assert.ok(g.mensajes.at(-1).includes('Alquiler retenido: '+аренда+' ₸'),g.mensajes.at(-1))

 // Завершить аренду без заказов: ничего не списывается.
 const до=deps.arsenal.plata
 g.api.empezarDesdeCentro('taxi',c);g.api.terminar()
 assert.equal(deps.arsenal.plata,до)
 assert.doesNotMatch(g.api.infoPago('taxi'),/No tienes dinero/)
}

// Своя машина, включая Grandeur: полная оплата такси без аренды.
{
 const g=sesion()
 g.p.seat=propia();g.api.alternar()
 assert.equal(g.api.estado().propio,true)
 const {путь,оплата,тариф}=заказ(g)
 assert.equal(оплата,Math.round(тариф*путь/1000))
 assert.equal(g.api.estado().turno.alquiler||0,0)
 assert.doesNotMatch(g.panel.innerHTML,/Alquiler/)
 assert.doesNotMatch(g.mensajes.at(-1),/Alquiler/)
 g.api.terminar()
}

// Другие работы не изменились.
const srcTrabajos=leer('dist/trabajos.js')
assert.match(srcTrabajos,/ambulancia:{nombre:'Conductor de ambulancia',base:6000,metro:14,/)
assert.match(srcTrabajos,/app:{nombre:'Conductor de plataforma',base:3000,metro:11,/)
assert.match(srcTrabajos,/const ENCOMIENDA={nombre:'Conductor de ambulancia',base:8000,metro:12,/)

// Диспетчер показывает оплату и условия аренды.
{
 const mk=tag=>({tag,id:'',hidden:false,innerHTML:'',textContent:'',style:{},dataset:{},children:[],
  appendChild(c){this.children.push(c);return c},addEventListener(){},querySelector(){return {}},querySelectorAll(){return []}})
 globalThis.document={head:mk('head'),body:mk('body'),createElement:mk}
 const {centroTrabajo}=await import('../dist/centroTrabajo.js')
 const g=sesion()
 deps.arsenal.plata=0
 const hud=mk('div')
 const gente={lista:[],crear(d){this.lista.push(d);return d},abrir(){},soltar(){}}
 centroTrabajo({hud,say(){},gente,parqueo:{},camello:g.api,activo:true})
 gente.lista[0].alHablar()
 const caja=hud.children[0]
 assert.match(caja.innerHTML,/800 ₸–2000 ₸/)
 assert.match(caja.innerHTML,/10%/)
 assert.match(caja.innerHTML,/sin adelanto|No tienes dinero|без|предоплат/i)
}
const sessionAmbulance=soloCentro=>{
 const g=sesion()
 const p={x:40000,z:40000,v:0,seat:null}
 p.seat={x:40000,z:40000,salud:100,real:'ambulancia',obj:{visible:true}}
 const api=context.trabajos({T,scene:new Obj(),p,altura:()=>0,say(){},hud:mkEl(),
  gente:{crear:q=>Object.assign(q,{g:new Obj()})},paradas:[],soloCentro,tieneLicencia:()=>true,repartoBici:true})
 return {api}
}

// Мотокурьер: отдельная ставка за более длинные доставки, требование прав сохраняется.
{
 const c=context.PAGO_REPARTO_MOTO
 assert.deepEqual({...c},{base:230,metro:.39,multaTarde:.5,propina:58})
 let сумма=0,число=0
 for(let смена=0;смена<10;смена++){
  const g=sesion()
  g.p.seat={ride:true,tipo:'moto',modelo:'Honda PCX 160',x:g.p.x,z:g.p.z,salud:100}
  g.tick()
  assert.match(g.panel.innerHTML,/Pago: 230 ₸ . 390 ₸ por km/)
  g.api.alternar()
  assert.match(g.panel.innerHTML,/Pago: 230 ₸ . 390 ₸ por km/)
  for(let i=0;i<20;i++){
   const {путь,оплата}=заказ(g)
   assert.equal(оплата,r50((230+.39*путь+58)*(1+Math.min(.5,.1*i))),'оплата мотокурьера')
   сумма+=оплата;число++
  }
 }
 const мотоЧас=сумма/число*3600/69
 assert.ok(мотоЧас>36200&&мотоЧас<46776*.9,'доход мотокурьера в час '+мотоЧас)
 console.log('Мотокурьер: средняя оплата '+Math.round(сумма/число)+' ₸')

 const поздний=sesion()
 поздний.p.seat={ride:true,tipo:'moto',x:поздний.p.x,z:поздний.p.z,salud:100}
 поздний.api.alternar()
 const {путь,оплата}=заказ(поздний,1000)
 assert.equal(оплата,r50((230+.39*путь)*.5))

 const без=sesion({licencia:false})
 без.p.seat={ride:true,tipo:'moto',x:без.p.x,z:без.p.z,salud:100}
 без.api.alternar()
 assert.equal(без.api.activo,false)

 const e=sesion()
 e.p.seat={ride:true,tipo:'ebike',x:e.p.x,z:e.p.z,salud:100}
 e.tick()
 assert.match(e.panel.innerHTML,/Pago: 234 ₸ . 372 ₸ por km/)
 e.api.alternar()
 const v=заказ(e)
 assert.equal(v.оплата,r50(234+.372*v.путь+47))
}

// Такси: только ставка за км, выбранная для заказа и показанная игроку; без серии и чаевых.
{
 const g=sesion()
 g.p.seat=propia();g.api.alternar()
 const ставки=new Set()
 let сумма=0,расстояние=0
 for(let i=0;i<60;i++){
  let s=g.api.estado()
  if(s.fase==='pausa'){g.tick(3);s=g.api.estado()}
  assert.equal(s.fase,'recoger')
  const тариф=s.tarifaKm
  assert.ok(тариф>=800&&тариф<=2000,'тариф '+тариф)
  assert.equal(тариф%100,0)
  ставки.add(тариф)
  const текст='Pago: '+тариф+' ₸ por km, sin tarifa fija'
  assert.ok(g.panel.innerHTML.includes(текст),g.panel.innerHTML)
  assert.ok(g.mensajes.some(m=>m.includes(текст)))
  assert.doesNotMatch(g.panel.innerHTML,/racha /)
  const длина=i%2?1600:800
  s.destino.fijo=true
  s.destino.x=s.origen.x+длина;s.destino.z=s.origen.z
  g.mover(s.origen);g.tick()
  assert.equal(g.api.estado().fase,'llevar')
  assert.equal(g.api.estado().tarifaKm,тариф)
  assert.ok(g.panel.innerHTML.includes(текст))
  // Чередуем быструю и медленную поездки: оплата зависит только от расстояния.
  g.tick(i%3===0?1000:i%3===1?20:1)
  const столкновение=i===59
  if(столкновение)g.api.choque(10)
  const ожидалось=Math.round(тариф*длина/1000*(столкновение?.85:1))
  s=g.api.estado()
  // Дальний пункт в тесте может оставаться на месте; фиксируем его.
  s.destino.fijo=true
  g.mover(s.destino);g.tick()
  assert.equal(pagos.at(-1),ожидалось,'оплата такси за км, заказ '+i)
  assert.doesNotMatch(g.mensajes.at(-1),/propina|racha/)
  if(!столкновение){сумма+=pagos.at(-1);расстояние+=тариф*длина/1000}
 }
 assert.ok(ставки.size>=5,'у разных заказов разные ставки')
 assert.ok(Math.abs(сумма-расстояние)<=60,'округление до 1 ₸')
 console.log('Такси: ставки заказов '+[...ставки].sort((a,b)=>a-b).join(', ')+' ₸/км')
}

// Соотношения часового дохода из ceny.json.
{
 const {MALLS_GRUZCHIK,PAGO_GRUZCHIK,pagoCaja}=await import('../dist/datosGruzchik.js')
 let сумма=0,время=0
 for(const t of MALLS_GRUZCHIK[0].destinos){
  сумма+=pagoCaja(t.d)
  время+=t.d/PAGO_GRUZCHIK.velocidadCarga+Math.max(0,t.d-6.4)/5.25
 }
 const такси=46776,грузчик=сумма/время*3600
 const среднее=c=>Array.from({length:20},(_,i)=>c*(1+Math.min(.5,.1*i))).reduce((a,b)=>a+b,0)/20
 const курьер=среднее(PAGO_REPARTO.base+PAGO_REPARTO.metro*265+PAGO_REPARTO.propina)*3600/55.5
 assert.ok(Math.abs(курьер/такси-.75)<.02,'курьер / такси: '+курьер/такси)
 assert.ok(Math.abs(грузчик/такси-.51)<.02,'грузчик / такси: '+грузчик/такси)
}

// В Павлодаре нельзя начать работу на скорой с улицы.
{
 const {SOLO_CENTRO}=await import('../dist/centroTrabajo.js')
 const g=sessionAmbulance(SOLO_CENTRO)
 g.api.alternar()
 assert.equal(g.api.activo,false)
 assert.equal(SOLO_CENTRO.has('domicilio'),false)
}

console.log('Ставки такси и курьера и аренда служебной машины проверены')
