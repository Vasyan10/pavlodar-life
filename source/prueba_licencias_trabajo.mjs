// Лицензии на работу: серверная оплата, продление, все точки начала смены и истечение срока.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {Economia,crearAlmacenMemoria} from '../servidor/src/economia.js'

const ls=new Map()
globalThis.localStorage={getItem:k=>ls.get(k)??null,setItem:(k,v)=>ls.set(k,String(v)),removeItem:k=>ls.delete(k),key:i=>[...ls.keys()][i]??null,get length(){return ls.size}}
function el(tag=''){
 const o={tag,id:'',hidden:false,innerHTML:'',textContent:'',style:{},title:'',dataset:{},children:[],buttons:new Map(),
  classList:{toggle(){}},appendChild(c){this.children.push(c);return c},addEventListener(){},remove(){},
  querySelector(sel){if(!this.buttons.has(sel))this.buttons.set(sel,{onclick:null});return this.buttons.get(sel)},
  querySelectorAll(){return []}}
 return o
}
globalThis.document={head:el(),body:el(),createElement:el,addEventListener(){}}

const A=await import('../dist/almacenCuenta.js')
A.activarCuenta('c-lt','Damir')
const {arsenal}=await import('../dist/arsenal.js')
const {iniciarCuentaServidor}=await import('../dist/cuentaServidor.js')
const C=await import('../dist/licenciasTrabajoConfig.js')
const W=await import('../dist/licenciasTrabajo.js')
const {centroTrabajo,oficioDe,CENTRO_TRABAJO}=await import('../dist/centroTrabajo.js')
const {cargaUrbana,PLATAFORMA_GRUZ}=await import('../dist/cargaUrbana.js')
const DIA=86400000
let t=1700000000000
const almacen=crearAlmacenMemoria()
const eco=new Economia({almacen,ahora:()=>t})
const j={nombre:'Damir',d:[CENTRO_TRABAJO.x,CENTRO_TRABAJO.z]}
const respuestas=[]
async function enviar(jugador,m){
 let r=null
 await eco.manejar(jugador,m,(_,txt)=>{r=JSON.parse(txt)})
 return r
}
await enviar(j,{t:'cuenta_auth',token:'A'.repeat(43)})
const saldo=async()=> (await almacen.get('cta:damir')).saldo
const comprar=(opId,trabajo='taxi',dias=14,extra={})=>enviar(j,{t:'cuenta_licencia_trabajo',opId,trabajo,dias,...extra})

if(!C.LICENCIAS_TRABAJO.taxi.oficina)assert.deepEqual({x:C.puntoLicenciaTrabajo('taxi').x,z:C.puntoLicenciaTrabajo('taxi').z},{x:CENTRO_TRABAJO.x,z:CENTRO_TRABAJO.z})
else{
 assert.deepEqual({x:C.puntoLicenciaTrabajo('taxi').x,z:C.puntoLicenciaTrabajo('taxi').z},{x:C.LICENCIAS_TRABAJO.taxi.oficina.x,z:C.LICENCIAS_TRABAJO.taxi.oficina.z})
 j.d=[C.puntoLicenciaTrabajo('taxi').x,C.puntoLicenciaTrabajo('taxi').z]
}
// После переноса в кабинет координаты удалённого сервера и NPC совпадают.
if(!C.LICENCIAS_TRABAJO.carga.oficina)assert.deepEqual([C.puntoLicenciaTrabajo('carga').x,C.puntoLicenciaTrabajo('carga').z],[PLATAFORMA_GRUZ.x+4,PLATAFORMA_GRUZ.z])

const inicio=await saldo()
assert.equal((await enviar({nombre:'Anon'},{t:'cuenta_licencia_trabajo',opId:'x',trabajo:'taxi',dias:14})).codigo,'no_autenticado')
assert.equal((await comprar('bad','taxi',1)).codigo,'plazo_invalido')
assert.equal((await comprar('bad2','toString',14)).codigo,'trabajo_invalido')
if(!C.LICENCIAS_TRABAJO.taxi.oficina){
 j.d=[0,0];assert.equal((await comprar('far')).codigo,'lejos');j.d=[CENTRO_TRABAJO.x,CENTRO_TRABAJO.z]
}
assert.equal(await saldo(),inicio)

// Клиент подключён к тому же серверному кошельку.
const oyentes=new Set()
const flush=async()=>{await new Promise(r=>setTimeout(r,0))}
const red={activo:true,
 enviarExtra(m){enviar(j,m).then(r=>{if(r)for(const f of oyentes)f(r)});return true},
 alMensaje(f){oyentes.add(f)},alConectar(f){this.conectar=f},alDesconectar(f){this.desconectar=f}}
 // Клиент использует токен аккаунта, сохранённый локально.
A.guardarInicioCuenta('servidor',JSON.stringify({version:1,token:'A'.repeat(43),migrado:true}))
const cli=iniciarCuentaServidor({red})
W.conectarLicenciasTrabajo(cli)
red.conectar()
for(let i=0;i<20&&!cli.activo();i++)await flush()
assert.equal(cli.activo(),true)
assert.equal(W.puedeTrabajarConLicencia('taxi'),false)

assert.equal((await W.comprarLicenciaDeTrabajo('taxi',14)).codigo,'sin_confirmar')
const primera=W.comprarLicenciaDeTrabajo('taxi',14,{confirmado:true})
assert.equal((await W.comprarLicenciaDeTrabajo('taxi',14,{confirmado:true})).codigo,'en_curso')
const r1=await primera
assert.equal(r1.ok,true)
assert.equal(r1.hasta,t+14*DIA)
assert.equal(await saldo(),inicio-3000)
assert.equal(arsenal.plata,inicio-3000,'клиент не списывает деньги второй раз')
assert.equal(cli.pendientes(),0)

// Цена и дата от клиента игнорируются; повтор операции не списывает снова.
const dup=await comprar(r1.opId,'taxi',14)
assert.equal(dup.ok,true)
assert.equal(await saldo(),inicio-3000)
const r2=await comprar('renew','taxi',30,{precio:1,hasta:0})
assert.equal(r2.precio,5000)
assert.equal(r2.hasta,t+44*DIA)
assert.equal(await saldo(),inicio-8000)
const par=await Promise.all([comprar('p1','taxi',14),comprar('p1','taxi',14)])
assert.equal(par[0].hasta,par[1].hasta)
assert.equal(await saldo(),inicio-11000)
assert.equal((await almacen.get('cta:damir')).licenciasTrabajo.carga,undefined)

// Отдельная запись локальной копии не смешивается со счётчиками.
A.guardarPartida('trabajos',JSON.stringify({viajes:0,ganado:0,racha:0,taxi:20,taxista:true}))

// Сбрасываем срок такси до одного периода для проверки истечения.
{
 const c=await almacen.get('cta:damir')
 c.licenciasTrabajo={taxi:t+14*DIA}
 await almacen.put('cta:damir',c)
 cli.actualizarEstado()
 for(let i=0;i<5;i++)await flush()
}
async function sync(){cli.actualizarEstado();for(let i=0;i<5;i++)await flush()}
assert.equal(JSON.parse(A.leerInicioCuenta('licenciasTrabajo').valor).taxi,t+14*DIA)

class Obj{constructor(){this.material={};this.position={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}};this.rotation={};this.scale={set(){}}}add(){}}
class Base{}
const T={Group:Obj,Mesh:Obj,CylinderGeometry:Base,MeshBasicMaterial:Base,TorusGeometry:Base,DoubleSide:2}
const {PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana}=await import('../dist/courierBici.js')
const p={x:40000,z:40000,v:0,seat:null}
const mensajes=[]
const gente={lista:[],crear(d){this.lista.push(d);return d},abrir(){},soltar(){}}
let ultimo=null,emitidos=0,orden=[]
const parqueo={prestar(spec){orden.push('vehiculo');emitidos++;ultimo={...spec,x:p.x,z:p.z,salud:100,obj:{visible:true}};return ultimo},quitar(){}}
const deps={...W,cierre:{dentro:null},puntoMini(){},leerPartida:A.leerPartida,guardarPartida:A.guardarPartida,
 arsenal,pesos:n=>n+' тг',calleCercana:()=>[-3,'',0],bloqueo:()=>false,SIN_CALLE:'—',interiorMapa:()=>true,
 tr:(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s,
 etiquetaLugar:()=> 'Region',marcarLugar:()=>false,avisoSinLicencia:()=> 'Sin licencia',
 PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana,distancia:n=>Math.round(n)+' m',segun:a=>a,hospitalPara:()=>['',0,0,0]}
const context=vm.createContext({...deps,document,console,Math,Object,Set,Map,JSON,Number,String,performance})
context.globalThis=context
const src=readFileSync(new URL('../dist/trabajos.js',import.meta.url),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')
new vm.Script(src+';this.trabajos=trabajos;').runInContext(context)
const hud=el()
let centro=null
const camello=context.trabajos({T,scene:new Obj(),p,altura:()=>0,say:m=>mensajes.push(m),hud,gente,paradas:[],
 soloCentro:new Set(['taxi','app']),tieneLicencia:()=>true,alTerminar:()=>centro?.liberarAuto()})
const genteCentro={lista:[],crear(d){this.lista.push(d);return d},abrir(){},soltar(){}}
const hudC=el()
centro=centroTrabajo({hud:hudC,say:m=>mensajes.push(m),gente:genteCentro,parqueo,camello,soltarAuto(){}})
const genteG={lista:[],crear(d){this.lista.push(d);return d},abrir(){},soltar(){}}
const hudG=el()
const gruz=cargaUrbana({T,scene:new Obj(),p,altura:()=>0,say:m=>mensajes.push(m),hud:hudG,gente:genteG,parqueo,camello,soltarAuto(){}})
const rentar=()=>{genteG.lista[0].alHablar();hudG.children[0].querySelector('[data-rent]').onclick()}
const propioPanel=()=>{genteCentro.lista[0].alHablar();hudC.children[0].querySelector('[data-propio]').onclick()}
const propio={x:p.x,z:p.z,salud:100,deGaraje:true,personalId:'mio',obj:{visible:true}}
const ajeno={x:p.x,z:p.z,salud:100,deGaraje:false,personalId:null,deGarajeAjeno:true,autoPropioDueno:'otro',taxi:false,obj:{visible:true}}

// Общая машина не даёт гостю начать такси, даже если у него есть своя машина.
globalThis.__garaje={estado:()=>({autoActivo:propio,verificadoDueno:false})}
p.seat=ajeno
camello.alternar()
assert.equal(camello.activo,false)
propioPanel()
assert.equal(camello.activo,false)
assert.equal(camello.empezarPropioDesdeCentro(),false)
ajeno.deGaraje=true;ajeno.personalId='ajeno'
camello.alternar()
assert.equal(camello.activo,false)

// Начало в кабинете: сначала выход, затем выдача машины.
const kab={adentro:{id:'taxi-region'},esAdentro(){return !!this.adentro},salir(){orden.push('salir');this.adentro=null;return true}}
globalThis.__kabinety=kab
p.seat=null
centro.contratar(oficioDe('taxi'))
assert.deepEqual(orden,['salir','vehiculo'])
assert.equal(camello.activo,true)
camello.terminar()
delete globalThis.__kabinety
if(centro.estado().abierto)hudC.children[0].querySelector('.salir').onclick()

// Лицензия такси не разрешает грузоперевозки.
rentar()
assert.equal(gruz.estado().turno,false)

// Текущий заказ такси завершается и оплачивается, следующий не выдаётся.
p.seat=propio;p.x=propio.x;p.z=propio.z
camello.alternar()
assert.equal(camello.activo,true)
assert.equal(camello.estado().fase,'recoger')
camello.actualizar(.1,0)
assert.match(hud.children[0].innerHTML,/14/)
t+=14*DIA;await sync()
camello.actualizar(.1,0)
assert.equal(camello.activo,true)
function ir(q){p.x=q.x;p.z=q.z;p.v=0;if(p.seat){p.seat.x=q.x;p.seat.z=q.z}}
ir(camello.estado().origen);camello.actualizar(.1,0)
assert.equal(camello.estado().fase,'llevar')
const antes=camello.totales.taxi
ir(camello.estado().destino);camello.actualizar(.1,0)
assert.equal(camello.totales.taxi,antes+1)
camello.actualizar(3,0)
assert.equal(camello.activo,false)
assert.equal(camello.estado().origen,null)

// Все точки старта блокируются после истечения.
camello.alternar();assert.equal(camello.activo,false)
propioPanel();assert.equal(camello.activo,false)
assert.equal(camello.empezarPropioDesdeCentro(),false)
const n=emitidos
centro.contratar(oficioDe('taxi'))
assert.equal(emitidos,n)
assert.equal(camello.empezarDesdeCentro('taxi',{salud:100,x:0,z:0}),false)

// Подтверждённый владелец работает без рабочей лицензии, но без прав не работает.
A.activarCuenta('c-owner','Vasyan')
globalThis.__garaje={estado:()=>({autoActivo:propio,verificadoDueno:true})}
assert.equal(W.puedeTrabajarConLicencia('taxi'),true)
assert.equal(W.puedeTrabajarConLicencia('carga'),true)
rentar();assert.equal(gruz.estado().turno,true);gruz.terminar();p.seat=null
globalThis.__garaje={estado:()=>({autoActivo:propio,verificadoDueno:false})}
assert.equal(W.puedeTrabajarConLicencia('taxi'),false)
A.activarCuenta('c-lt','Damir')
await sync()

// Продление после окончания начинается с текущего серверного времени.
j.d=[C.puntoLicenciaTrabajo('carga').x,C.puntoLicenciaTrabajo('carga').z]
const rc=await W.comprarLicenciaDeTrabajo('carga',30,{confirmado:true})
assert.equal(rc.ok,true)
assert.equal(rc.hasta,t+30*DIA)
assert.equal(rc.precio,5000)

p.seat=null
globalThis.__kabinety=kab;kab.adentro={id:'truck-depot-bekmakhanova'};orden=[]
rentar()
assert.deepEqual(orden,['salir','vehiculo'])
delete globalThis.__kabinety
assert.equal(gruz.estado().turno,true)
p.seat=ultimo
gruz.actualizar()
assert.equal(gruz.estado().fase,'recoger')
ir(gruz.estado().origen);assert.equal(gruz.usar(),true)
t+=30*DIA;await sync()
ir(gruz.estado().destino);assert.equal(gruz.usar(),true)
assert.equal(gruz.estado().entregas,1)
assert.equal(gruz.estado().turno,false,'после доставки смена завершается')

// Недостаточно денег: без списания и без лицензии.
{
 const c=await almacen.get('cta:damir');c.saldo=2999;await almacen.put('cta:damir',c)
 const r=await comprar('poor','carga',14)
 assert.equal(r.codigo,'sin_saldo')
 assert.equal(await saldo(),2999)
 assert.equal((await almacen.get('cta:damir')).licenciasTrabajo.carga,rc.hasta)
}
// Ошибка сохранения не оставляет частичных изменений.
{
 const c=await almacen.get('cta:damir');c.saldo=5000;await almacen.put('cta:damir',c)
 const put=almacen.put
 almacen.put=async()=>{throw new Error('fallo')}
 const r=await comprar('fail','carga',14)
 almacen.put=put
 assert.equal(r.ok,false)
 assert.equal(await saldo(),5000)
 assert.equal((await almacen.get('cta:damir')).licenciasTrabajo.carga,rc.hasta)
}

cli.vaciarCola();for(let i=0;i<10;i++)await flush()
// Свои грузовики: сервер одновременно списывает деньги и записывает владение.
{
 const comprarCamion=(opId,camion='semi',trabajo='carga',extra={})=>enviar(j,{t:'cuenta_camion',opId,camion,trabajo,...extra})
 let c=await almacen.get('cta:damir')
 c.saldo=100000;c.licenciasTrabajo={carga:t+30*DIA,dalnoboi:t+30*DIA};await almacen.put('cta:damir',c)
 j.d=[C.puntoLicenciaTrabajo('carga').x,C.puntoLicenciaTrabajo('carga').z]
 assert.equal((await comprarCamion('tr-poor')).codigo,'sin_saldo')
 assert.equal(await saldo(),100000)
 assert.equal((await comprarCamion('tr-bad','toString')).codigo,'camion_invalido')
 assert.equal((await comprarCamion('tr-bad2','kamaz','dalnoboi')).codigo,'trabajo_invalido')
 c=await almacen.get('cta:damir');c.saldo=100000000;await almacen.put('cta:damir',c)
 await sync()
 j.d=[0,0];assert.equal((await comprarCamion('tr-far')).codigo,'lejos')
 j.d=[C.puntoLicenciaTrabajo('carga').x,C.puntoLicenciaTrabajo('carga').z]

 // Покупка закрыта порогами клиента.
 p.seat=null
 camello.totales.taxi=20
 let entregas=JSON.parse(A.leerPartida('carga')).entregas
 assert.ok(entregas<20)
 const panelG=hudG.children[0]
 genteG.lista[0].alHablar()
 globalThis.__kabinety=null;delete globalThis.__kabinety
 await panelG.querySelector('[data-comprar-camion]').onclick()
 assert.equal(await saldo(),100000000,'первое нажатие только запрашивает подтверждение')
 assert.match(panelG.innerHTML,/Confirmar compra del camión/)

 c=await almacen.get('cta:damir')
 const guardarC=c.licenciasTrabajo
 c.licenciasTrabajo={};await almacen.put('cta:damir',c)
 assert.equal((await comprarCamion('tr-nolic')).codigo,'sin_licencia_trabajo')
 c.licenciasTrabajo=guardarC;await almacen.put('cta:damir',c)

 await panelG.querySelector('[data-comprar-camion]').onclick()
 assert.equal(await saldo(),100000000-14950000)
 assert.equal(arsenal.plata,100000000-14950000)
 assert.deepEqual(gruz.estado().camiones,['kamaz'])
 assert.deepEqual(JSON.parse(A.leerPartida('carga')).camiones,['kamaz'])

 // Новый контроллер с сохранёнными 30 доставками.
 const g2=A.leerPartida('carga')
 A.guardarPartida('carga',JSON.stringify({...JSON.parse(g2),entregas:30}))
 const elementos=el(),gente2={lista:[],crear(d){this.lista.push(d);return d},abrir(){},soltar(){}}
 const g=cargaUrbana({T,scene:new Obj(),p,altura:()=>0,say:m=>mensajes.push(m),hud:elementos,gente:gente2,parqueo,camello,soltarAuto(){}})
 const panel2=elementos.children[0]
 const modos=[]
 panel2.querySelectorAll=sel=>sel==='[data-modo]'?modos:[]
 modos.push({dataset:{modo:'carga'}},{dataset:{modo:'dalnoboi'}})
 gente2.lista[0].alHablar()
 modos[1].onclick()
 await panel2.querySelector('[data-comprar-camion]').onclick()
 await panel2.querySelector('[data-comprar-camion]').onclick()
 assert.equal(await saldo(),100000000-14950000-24850000)
 assert.deepEqual((await almacen.get('cta:damir')).carga.camiones,['kamaz','semi'])

 const pareja=await Promise.all([comprarCamion('tr-a','semi'),comprarCamion('tr-b','semi')])
 assert.deepEqual(pareja.map(r=>r.codigo),['ya_tiene','ya_tiene'])
 assert.equal(await saldo(),100000000-14950000-24850000)

 async function entregar(ctrl){
  p.seat=ultimo;ctrl.actualizar(.1,0)
  assert.equal(ctrl.estado().fase,'recoger')
  const bruta=ctrl.estado().bruta,antes=arsenal.plata
  ir(ctrl.estado().origen);assert.equal(ctrl.usar(),true)
  ir(ctrl.estado().destino);assert.equal(ctrl.usar(),true)
  return {bruta,recibido:arsenal.plata-antes}
 }
 panel2.querySelector('[data-propio]').onclick()
 assert.equal(g.estado().turno,true)
 assert.equal(g.estado().modo,'dalnoboi')
 assert.equal(g.estado().propio,true)
 let e=await entregar(g)
 assert.equal(e.recibido,e.bruta)
 g.terminar();p.seat=null

 gente2.lista[0].alHablar()
 modos[0].onclick()
 panel2.querySelector('[data-propio]').onclick()
 assert.equal(g.estado().propio,true)
 e=await entregar(g);assert.equal(e.recibido,e.bruta)
 g.terminar();p.seat=null

 // Аренда остаётся доступна и по-прежнему удерживает 10%.
 gente2.lista[0].alHablar()
 panel2.querySelector('[data-rent]').onclick()
 assert.equal(g.estado().turno,true)
 assert.equal(g.estado().propio,false)
 e=await entregar(g);assert.equal(e.recibido,e.bruta-Math.round(e.bruta*.1))
 g.terminar();p.seat=null

 // Без лицензии на работу свой грузовик не выдаётся.
 c=await almacen.get('cta:damir');c.licenciasTrabajo={};await almacen.put('cta:damir',c);await sync()
 gente2.lista[0].alHablar();panel2.querySelector('[data-propio]').onclick()
 assert.equal(g.estado().turno,false)
 assert.equal((await comprarCamion('tr-owner','kamaz_mejor')).codigo,'sin_licencia_trabajo')
 j.dueno=true
 assert.equal((await comprarCamion('tr-owner2','kamaz_mejor')).codigo,undefined)
 delete j.dueno
 await sync()
 assert.deepEqual((await enviar(j,{t:'cuenta_estado'})).estado.carga.camiones,['kamaz','semi','kamaz_mejor'])
 assert.deepEqual(JSON.parse(A.leerPartida('carga')).camiones,['kamaz','semi','kamaz_mejor'])
}

console.log('Лицензии на работу: серверная оплата, продление, смены, истечение и чужие машины проверены')
process.exit(0)
