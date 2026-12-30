// Taxi NPC para pasajeros en Pavlodar: destinos, rutas reales, despachador, controlador y contratos.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PAVLODAR,enPavlodar} from '../dist/pavlodarMundo.js'
import {CENTRO_TRABAJO} from '../dist/centroTrabajo.js'
import {crearGrafo,calcularRuta} from '../dist/rutas.js'
import {DESTINOS_FIJOS,destinosTaxi,crearDespachadorTaxi,elegirOrigenTaxi,crearControladorRuta,taxiNpc} from '../dist/taxiNpc.js'
import ingles from '../dist/ingles.js'
import ruso from '../dist/ruso.js'
import kazajo from '../dist/kazajo.js'

// 1. Destinos nombrados: Centro de empleo dinámico desde CENTRO_TRABAJO + АвтоЦОН.
const lista=destinosTaxi()
const centroDest=lista.find(d=>d.id==='centroTrabajo')
const autoCzon=lista.find(d=>d.id==='autoczon')
assert.ok(centroDest,'Falta el Centro de empleo en destinosTaxi()')
assert.equal(centroDest.x,CENTRO_TRABAJO.x)
assert.equal(centroDest.z,CENTRO_TRABAJO.z)
assert.equal(centroDest.calle,CENTRO_TRABAJO.direccion)
assert.equal(centroDest.nombre,CENTRO_TRABAJO.nombre)
assert.equal(autoCzon.calle,'ул. Космонавтов, 2')
assert.ok(autoCzon,'Falta АвтоЦОН en destinosTaxi()')
assert.equal(autoCzon.nombre,'АвтоЦОН')
assert.ok(enPavlodar(autoCzon.x,autoCzon.z),'АвтоЦОН fuera de Pavlodar')
assert.ok(autoCzon.bajada&&Number.isFinite(autoCzon.bajada.x),'Falta punto de bajada en АвтоЦОН')
assert.ok(DESTINOS_FIJOS.some(d=>d.id==='autoczon'))

// Traducciones RU/KK/EN completas.
for(const texto of [
 'Taxi','Pedir taxi','Pedir','Viaje gratis como pasajero. Sin licencia.',
 'También puedes elegir cualquier calle en el mapa.','Taxi en camino…',
 'El taxi llegó · acércate para subir','En camino a {d}','Llegaste a {d}',
 'Bajar (E)','Bajaste del taxi','Viaje en taxi cancelado',
 'Bájate del vehículo para pedir un taxi.','Termina primero tu turno o misión para pedir un taxi.',
 'No hay ruta vial hasta ese destino.','АвтоЦОН',
]){
 assert.ok(ingles[texto]?.trim(),'Falta EN: '+texto)
 assert.ok(ruso[texto]?.trim(),'Falta RU: '+texto)
 assert.ok(kazajo[texto]?.trim(),'Falta KK: '+texto)
}

// 2. Ruta real en Pavlodar: spawn -> АвтоЦОН (~3.3 km en línea recta) y vuelta al Centro de empleo.
const [vias]=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))))
const grafo=crearGrafo(vias)
const [sx,sz]=PAVLODAR.spawn
const rutaAutoCzon=calcularRuta(grafo,sx,sz,autoCzon.x,autoCzon.z,{pie:false})
assert.ok(rutaAutoCzon&&rutaAutoCzon.puntos.length>=10,'Debe existir ruta vial desde spawn hasta АвтоЦОН')
assert.ok(rutaAutoCzon.distancia>3000&&rutaAutoCzon.distancia<9000,'Distancia inesperada a АвтоЦОН: '+rutaAutoCzon.distancia)
const rutaVuelta=calcularRuta(grafo,autoCzon.x,autoCzon.z,CENTRO_TRABAJO.x,CENTRO_TRABAJO.z,{pie:false})
assert.ok(rutaVuelta&&rutaVuelta.puntos.length>=10,'Debe existir ruta vial de vuelta al Centro de empleo')
const llegada=elegirOrigenTaxi(grafo,rutaAutoCzon.puntos[0][0],rutaAutoCzon.puntos[0][1],autoCzon.x,autoCzon.z)
assert.ok(llegada&&llegada.puntos.length>=2,'elegirOrigenTaxi debe hallar una aproximación vial')

// Simulación del controlador de ruta en el recorrido completo spawn -> АвтоЦОН.
{
 const ctrl=crearControladorRuta(rutaAutoCzon.puntos)
 const [x0,z0]=rutaAutoCzon.puntos[0],[x1,z1]=rutaAutoCzon.puntos[1]
 const est={x:x0,z:z0,a:Math.atan2(x1-x0,-(z1-z0)),v:0}
 let simS=0,llegado=false
 while(simS<900){
  const r=ctrl.paso(est,0.1)
  simS+=0.1
  if(r.atasco==='completar')assert.fail('El controlador no debe atascarse en la ruta limpia a АвтоЦОН')
  if(r.llegado){llegado=true;break}
 }
 assert.equal(llegado,true,'El taxi NPC debe llegar a АвтоЦОН по el grafo vial');console.log('sim spawn->АвтоЦОН: ruta',Math.round(rutaAutoCzon.distancia),'m, tiempo',Math.round(simS),'s')
 const fin=rutaAutoCzon.puntos.at(-1)
 assert.ok(Math.hypot(est.x-fin[0],est.z-fin[1])<10,'Debe detenerse junto al destino')
}

// Detección de atasco: dos empujes y luego respaldo de finalización.
{
 const ctrl=crearControladorRuta([[0,0],[200,0],[400,0]])
 const est={x:0,z:0,a:Math.PI/2,v:0}
 const eventos=[]
 for(let i=0;i<300;i++){
  const r=ctrl.paso(est,0.1,{frenar:true})
  if(r.atasco){eventos.push(r.atasco);est.x=0;est.z=0;est.v=0}
  if(r.atasco==='completar')break
 }
 assert.deepEqual(eventos,['empujar','empujar','completar'])
}

// 3. Interfaz única de despacho: conductor en línea primero, NPC como respaldo.
{
 const llamados=[]
 const desp=crearDespachadorTaxi({proveedores:[{id:'npc',async solicitar(){llamados.push('npc');return {ok:true,modo:'npc'}}}]})
 desp.registrar({id:'vivo',async solicitar(p){llamados.push('vivo');return p.aceptarVivo?{ok:true,modo:'vivo'}:null}},{primero:true})
 assert.deepEqual(desp.proveedores(),['vivo','npc'])
 const r1=await desp.solicitar({aceptarVivo:false})
 assert.equal(r1.proveedor,'npc')
 const r2=await desp.solicitar({aceptarVivo:true})
 assert.equal(r2.proveedor,'vivo')
 assert.deepEqual(llamados,['vivo','npc','vivo'])
}

// 4. Controlador taxiNpc con stubs ligeros de DOM.
const mkEl=tag=>({tag,id:'',hidden:false,innerHTML:'',textContent:'',style:{},dataset:{},children:[],
 appendChild(c){this.children.push(c);return c},addEventListener(){},querySelector(){return {onclick:null}},querySelectorAll(){return []}})
globalThis.document={head:mkEl('head'),body:mkEl('body'),createElement:mkEl}

// 4a. Bogotá (activo=false): desactivado.
{
 const hud=mkEl('div')
 const tx=taxiNpc({hud,p:{x:0,z:0,a:0,v:0,seat:null},say(){},parqueo:{},ubicarAuto(){},activo:false})
 assert.equal(tx.activo,false)
 assert.equal(hud.children.length,0)
}

// 4b. Pavlodar (activo=true): validaciones, sin pila de carros, cancelar, bajar temprano, muerte.
{
 let vivos=0,ocupado=false,policia=false,muerto=false
 const mensajes=[],quitados=[]
 const parqueo={
  prestar(spec){vivos++;return {x:0,z:0,a:0,v:0,taxi:!!spec.taxi,salud:100,obj:{visible:false}}},
  quitar(q){if(q){q.obj.visible=false;q.deTrabajo=null;quitados.push(q);vivos--}}
 }
 const p={x:sx,z:sz,a:0,v:0,steer:0,aim:0,pitch:0,seat:null}
 const tx=taxiNpc({
  hud:mkEl('div'),p,say:m=>mensajes.push(m),
  gente:{abrir(){},soltar(){}},
  parqueo,ubicarAuto(q,x,z,a){q.x=x;q.z=z;q.a=a},
  obtenerGrafo:()=>grafo,blocked:()=>false,
  enOcupado:()=>ocupado,enPolicia:()=>policia,enMuerto:()=>muerto,
  activo:true,
 })
 // Rechaza si está en un carro, en turno/misión, buscado o destino inalcanzable.
 p.seat={x:sx,z:sz}
 assert.equal(await tx.pedir(autoCzon),false)
 p.seat=null;ocupado=true
 assert.equal(await tx.pedir(autoCzon),false)
 ocupado=false;policia=true
 assert.equal(await tx.pedir(autoCzon),false)
 policia=false
 assert.equal(await tx.pedir({x:sx+5,z:sz+5,nombre:'Cerca'}),false,'Debe rechazar destino a menos de 25 m')
 assert.equal(await tx.pedir({x:999999,z:999999,nombre:'Lejos'}),false,'Debe rechazar destino sin ruta')
 assert.equal(vivos,0)

 // Pedir taxi emite 1 carro y pedir otra vez no acumula carros.
 assert.equal(await tx.pedir(autoCzon),true)
 assert.equal(vivos,1)
 assert.equal(tx.activo,true)
 assert.equal(await tx.pedir(autoCzon),true)
 assert.equal(vivos,1,'Llamadas repetidas no deben acumular carros')
 tx.cancelar()
 assert.equal(tx.activo,false)
 assert.equal(vivos,0)

 // Simular llegada, subida y bajada temprana.
 assert.equal(await tx.pedir(autoCzon),true)
 for(let i=0;i<250&&tx.estado().fase!=='esperando'&&!tx.enViaje;i++)tx.actualizar(0.1,i*100)
 assert.equal(tx.enViaje,false,'Без нажатия F пассажир не садится сам')
 for(let i=0;i<100&&!tx.esperaAbordar;i++){p.x=tx.estado().auto.x;p.z=tx.estado().auto.z;tx.actualizar(0.1,i*100)}
 assert.equal(tx.abordar(),true,'F рядом с ожидающим такси сажает пассажира')
 assert.equal(tx.enViaje,true,'El taxi debe llegar y subir al pasajero')
 assert.ok(p.seat&&p.seat.pasajeroNpc,'El jugador debe ir sentado como pasajero')
 tx.actualizar(0.2,26000)
 assert.equal(tx.bajarTemprano(),true)
 assert.equal(tx.activo,false)
 assert.equal(p.seat,null)
 tx.actualizar(4,31000)
 assert.equal(vivos,0,'El taxi debe liberarse tras bajarse')

 // Muerte durante el viaje cancela y libera el carro.
 assert.equal(await tx.pedir(autoCzon),true)
 muerto=true
 tx.actualizar(0.1,32000)
 assert.equal(tx.activo,false)
 assert.equal(vivos,0)
}

// 5. Contratos en juego.js: ?prueba mantiene teletransporte, Pavlodar normal pide taxi.
const juegoSrc=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.ok(juegoSrc.includes("if(esPavlodar&&(!modoPrueba||opciones.get('taxi')==='1'))return taxiNpc.pedir"),'En Pavlodar normal el mapa debe pedir taxi en lugar de teletransportar')
assert.match(juegoSrc,/modoPrueba=opciones\.has\('prueba'\)/,'?prueba debe mantener el teletransporte')

console.log('Taxi NPC pasajero: destinos, ruta a АвтоЦОН, despachador y ciclo verificados')

// Автодром: высадка у АвтоЦОНа и маршрут не заходят на учебную площадку.
{
 const {enAutodromo}=await import('../dist/taxiNpc.js')
 assert.equal(enAutodromo(40305.79,36791.59),true,'центр автодрома должен быть внутри')
 assert.equal(enAutodromo(autoCzon.x,autoCzon.z),false,'taxiDropoff должен быть вне автодрома')
 for(const r of [rutaAutoCzon,rutaVuelta]){
  for(let i=1;i<r.puntos.length;i++){
   const [x1,z1]=r.puntos[i-1],[x2,z2]=r.puntos[i],n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/4))
   for(let k=0;k<=n;k++)assert.equal(enAutodromo(x1+(x2-x1)*k/n,z1+(z2-z1)*k/n),false,'маршрут такси заходит на автодром')
  }
 }
}
