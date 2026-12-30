// Посадка за руль только с водительскими правами.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const memoria=new Map()
globalThis.localStorage={getItem:k=>memoria.has(k)?memoria.get(k):null,setItem:(k,v)=>memoria.set(k,String(v)),removeItem:k=>memoria.delete(k),key:i=>[...memoria.keys()][i]??null,get length(){return memoria.size}}

const {crearAccesoVehiculo,esAvisoConducir}=await import('../dist/accesoVehiculo.js')
const {inicioHabilitado,ENTRADA_AUTOCZON}=await import('../dist/inicio.js')
const {conectarRutaLugares}=await import('../dist/lugaresJuego.js')
const {tieneLicencia}=await import('../dist/licencia.js')

let marcado=null,puedeMarcar=true
conectarRutaLugares(l=>{
 if(!puedeMarcar)return false
 marcado=l.id
 assert.equal(l.x,ENTRADA_AUTOCZON.x);assert.equal(l.z,ENTRADA_AUTOCZON.z)
 return true
})

const control=leer('dist/control.js'),juego=leer('dist/juego.js')
function fragmento(s,desde,hasta){
 const a=s.indexOf(desde),b=s.indexOf(hasta,a+desde.length)
 assert.ok(a>=0&&b>a,'Не найден фрагмент: '+desde)
 return s.slice(a,b).replace(/^export /gm,'')
}
const fuente=fragmento(control,'export function ocupado(','\n// La batalla manda')
const actor={x:39999,z:39987,a:0,v:0,seat:null,movilidad:{ligeros:[]}}
const cars=[],traffic=[],rides=[]
const ctx=vm.createContext({
 actor,cars,traffic,rides,...{cos:Math.cos,sin:Math.sin,abs:Math.abs,hypot:Math.hypot,min:Math.min,max:Math.max},
 clip:(x,a,b)=>Math.min(b,Math.max(a,x)),blocked:()=>false,ubicarAuto(){},poseRide(){},detenerGolpe(){},soltar(){},
})
ctx.enlaceTaxi=globalThis;
new vm.Script("Object.defineProperty(globalThis,'__taxiNpc',{get(){return enlaceTaxi.__taxiNpc}});"+String.fromCharCode(10)+fuente+'\nthis.api={enter,configurarAccesoVehiculo};').runInContext(ctx)
const {enter,configurarAccesoVehiculo}=ctx.api

let licencia=false,robos=0
const vehiculo=(extra={})=>({x:actor.x+1.2,z:actor.z,a:0,salud:100,obj:{visible:true},...extra})
function limpiar(){
 cars.length=traffic.length=rides.length=actor.movilidad.ligeros.length=0
 Object.assign(actor,{x:39999,z:39987,a:0,v:0,seat:null})
 marcado=null;robos=0
}
function mundo(lista,extra){const c=vehiculo(extra);lista.push(c);return c}
const tomar=()=>{robos++}
const configurar=({pavlodar=true,prueba=false,modo='cuenta'}={})=>{
 const inicioActivo=inicioHabilitado({pavlodar,prueba,modo})
 configurarAccesoVehiculo(inicioActivo?crearAccesoVehiculo({tieneLicencia:()=>licencia||tieneLicencia({requerida:inicioActivo}),p:actor}):null)
}
globalThis.__taxiNpc={}
configurar()

// Обычная машина, мотоцикл, маршрутный транспорт и угон из потока.
for(const [nombre,lista,extra] of [
 ['машина',cars,{}],
 ['мотоцикл',rides,{ride:true,tipo:'moto'}],
 ['Grandeur владельца',cars,{deGaraje:true,personalId:'grandeur2017',real:'mazda3'}],
 ['бывшая учебная машина',cars,{deTrabajo:null}],
 ['служебное такси',cars,{deTrabajo:'taxi'}],
 ['машина из потока',traffic,{v:5}],
 ['автобус за рулём',traffic,{bus:{puerta:0}}],
 ['мотоцикл из потока',actor.movilidad.ligeros,{ride:true,tipo:'moto',activo:true}],
 ['TransMilenio за рулём',traffic,{tm:true,tomar(){this.tomado=true}}],
]){
 limpiar()
 const c=mundo(lista,extra),antes={...c}
 const msg=enter({},tomar)
 assert.ok(msg.includes('АвтоЦОН, ул. Космонавтов, 2'),nombre+': '+msg)
 assert.ok(msg.includes('Para conducir necesitas licencia'),nombre+': '+msg)
 assert.ok(msg.includes('Puedes llegar en taxi: botón «🚕 Taxi» → АвтоЦОН.'),nombre+': '+msg)
 assert.ok(esAvisoConducir(msg),nombre)
 assert.equal(marcado,'autoczon',nombre)
 assert.equal(actor.seat,null,nombre)
 assert.equal(robos,0,nombre)
 assert.deepEqual({...c},antes,nombre+': транспорт не должен измениться')
 assert.ok(lista.includes(c),nombre)

 licencia=true
 assert.equal(enter({},tomar),'',nombre+' с правами')
 assert.equal(actor.seat,c,nombre)
 // Выйти можно даже после потери прав.
 licencia=false;actor.v=0
 assert.equal(enter(null,tomar),'',nombre+' выход')
 assert.equal(actor.seat,null,nombre)
}

// Пока NPC-такси нет в игре, показываем подсказку о велосипеде.
limpiar();delete globalThis.__taxiNpc;mundo(cars)
const sinTaxi=enter({},tomar)
assert.ok(sinTaxi.includes('Sin licencia puedes repartir en bicicleta: '),sinTaxi)
assert.ok(!sinTaxi.includes('Puedes llegar en taxi'),sinTaxi)
assert.ok(esAvisoConducir(sinTaxi))
assert.equal(actor.seat,null)

// Пассажир NPC-такси садится без прав; обычный вход за руль этого такси закрыт.
limpiar()
const taxiEspera=mundo(cars,{deTrabajo:'taxiNpc',taxiNpc:true,pasajeroNpc:false,taxi:true})
assert.ok(enter({},tomar).includes('Para conducir necesitas licencia'))
assert.equal(actor.seat,null)
globalThis.__taxiNpc={abordar(){taxiEspera.pasajeroNpc=true;actor.seat=taxiEspera;return true}}
assert.equal(enter({},tomar),'')
assert.equal(actor.seat,taxiEspera)
assert.equal(robos,0)
assert.equal(crearAccesoVehiculo({tieneLicencia:()=>false,p:actor})(taxiEspera),'')

// Без прав доступны велосипеды, включая велосипед из потока, и учебная машина.
for(const [nombre,lista,extra] of [
 ['велосипед',rides,{ride:true,tipo:'bike'}],
 ['электровелосипед',rides,{ride:true,tipo:'ebike'}],
 ['велосипед из потока',actor.movilidad.ligeros,{ride:true,tipo:'bike',activo:true}],
 ['учебная машина',cars,{deTrabajo:'examen'}],
]){
 limpiar()
 const c=mundo(lista,extra)
 assert.equal(enter({},tomar),'',nombre)
 assert.equal(actor.seat,c,nombre)
 assert.equal(marcado,null,nombre)
}

// Пассажир автобуса остаётся пассажиром; кабина водителя по-прежнему закрыта.
limpiar()
const bus=mundo(traffic,{tm:true,disponible:true,offset:0,tomar(){this.tomado=true}})
assert.equal(enter({enBus:bus,enCabina:false},tomar),'Baja en la próxima estación, o ve hasta la cabina para manejar')
assert.equal(marcado,null)
assert.ok(enter({enBus:bus,enCabina:true},tomar).includes('АвтоЦОН'))
assert.equal(bus.tomado,undefined)

// Если маршрут не отмечается, подсказка всё равно содержит адрес.
limpiar();mundo(cars);puedeMarcar=false
const sinRuta=enter({},tomar)
assert.ok(sinRuta.includes('АвтоЦОН, ул. Космонавтов, 2'))
assert.ok(!sinRuta.includes('Ruta marcada'))
puedeMarcar=true

// ?prueba и Богота сохраняют свободную посадку.
for(const modo of [{prueba:true},{pavlodar:false}]){
 limpiar();configurar(modo)
 const c=mundo(traffic)
 assert.equal(enter({},tomar),'')
 assert.equal(actor.seat,c)
 assert.equal(marcado,null)
}

// Все обычные способы входа используют одну и ту же функцию.
assert.equal((juego.match(/\benter\(/g)||[]).length,1)
const uso=fragmento(juego,'function use(){','\n// Interior del bus')
assert.ok(uso.includes('enter(piso,bajarConductor,camionGruz)'))
assert.ok(juego.includes("$('#action').onclick=use"))
// Привязка клавиши на текущем main (E или F) и после перехода только на F.
assert.ok([
"if(e.code==='KeyE'||e.code==='KeyF')use()",
" if(e.code==='KeyF'&&!e.isComposing){\n  const t=e.composedPath?.()[0]||e.target\n  const campo=t?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(t?.tagName)||t?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=\"false\"]),[role=\"textbox\"]')\n  if(!campo)use()",
].some(forma=>juego.includes(forma)),'Клавиша взаимодействия должна вызывать use()')
assert.ok(juego.includes('usar:use,'))
assert.ok(juego.includes('if(inicioActivo)configurarAccesoVehiculo(crearAccesoVehiculo({tieneLicencia:()=>escuela.tieneLicencia(),p}))'))

for(const f of ['ruso','kazajo','ingles']){
 const d=(await import('../dist/'+f+'.js')).default
 for(const k of [
  'Para conducir necesitas licencia de conducir. Rinde el examen aquí: {lugar}. Ruta marcada.',
  'Para conducir necesitas licencia de conducir. Rinde el examen aquí: {lugar}.',
 ])assert.ok(d[k]?.includes('{lugar}'),f+': falta '+k)
}
// Подсказка о такси: названия кнопки и пункта назначения на всех языках.
const esperados={
 ruso:['Доехать можно на такси: кнопка «{boton}» → {destino}.','Такси','АвтоЦОН'],
 kazajo:['Таксимен жетуге болады: «{boton}» түймесі → {destino}.','Такси','АвтоХҚКО'],
 ingles:['You can get there by taxi: «{boton}» button → {destino}.','Taxi','AvtoTsON'],
}
for(const [f,[taxi,boton,destino]] of Object.entries(esperados)){
 const d=(await import('../dist/'+f+'.js')).default
 assert.equal(d['Puedes llegar en taxi: botón «{boton}» → {destino}.'],taxi,f)
 assert.equal(d['Taxi'],boton,f)
 assert.equal(d['АвтоЦОН'],destino,f)
}
assert.equal(esAvisoConducir('Otro mensaje'),false)

// Настоящая функция уведомлений показывает отказ отдельными строками 12 секунд.
let llamadasToast=[]
const toast={style:{},textContent:''}
const ctxToast=vm.createContext({
 clearTimeout(){},setTimeout(fn,ms){llamadasToast.push(ms);return llamadasToast.length},
 $:()=>toast,esPavlodar:true,innerWidth:1280,Math,String,esAvisoConducir,
})
new vm.Script('let timeout;\n'+fragmento(juego,'function say(str){','\nconst puedeSonar')).runInContext(ctxToast)
limpiar();configurar();mundo(cars,{deGaraje:true,personalId:'grandeur2017'})
ctxToast.say(enter({},tomar))
assert.equal(llamadasToast.at(-1),12000)
assert.equal(toast.style.whiteSpace,'pre-line')
ctxToast.say('Otro mensaje')
assert.equal(llamadasToast.at(-1),2310)
assert.equal(toast.style.whiteSpace,'')

console.log('Лицензия на вождение: машины, мотоциклы, трафик, велосипеды, экзамен и исключения проверены')
