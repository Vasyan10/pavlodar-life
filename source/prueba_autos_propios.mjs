// Pruebas de coches personales compartidos (feat/shared-cars):
// entidad independiente del conductor, estacionamiento persistente, pasajeros que permanecen sentados,
// Grandeur conducido por invitado con 350 km/h, selección por puerta, paso al volante (U),
// carreras simultáneas, hibernación DO y registro en autosDejados.js.
import assert from 'node:assert/strict'
import {Mesa} from '../servidor/src/plaza.js'
import {crearAutosPropios,esLadoConductor} from '../dist/autosPropios.js'
import {claveVehiculoDueno} from '../dist/garajeConfig.js'

function hacerWs(){
 const enviados=[]
 let adj=null,cerrado=null
 return {
  enviados,id:'',
  get cerrado(){return cerrado},
  send(t){enviados.push(JSON.parse(t))},
  close(c,r){cerrado={c,r}},
  serializeAttachment(v){adj=structuredClone(v)},
  deserializeAttachment(){return adj?structuredClone(adj):null},
  limpiar(){enviados.length=0},
 }
}
function hacerMesa(env={},socketsComp=null){
 const sockets=socketsComp||[]
 const estado={
  acceptWebSocket(w){sockets.push(w)},
  getWebSockets(){return sockets.filter(w=>!w.cerrado)},
 }
 const mesa=new Mesa(()=>Date.now(),()=>{},env)
 mesa.msg=(ws,obj)=>mesa.recibir(ws,JSON.stringify(obj),estado.getWebSockets())
 mesa.cerrar=ws=>{mesa.salir(ws,estado.getWebSockets());ws.close(1000,'bye')}
 return {mesa,sockets,estado}
}
function unir(mesa,estado,nombre,x=10,z=10){
 const ws=hacerWs()
 estado.acceptWebSocket(ws)
 mesa.sumar(ws,estado.getWebSockets())
 ws.id=ws.enviados.find(m=>m.t==='hola').id
 mesa.msg(ws,{t:'entrar',nombre})
 mesa.msg(ws,{t:'p',d:[x,z,0,0,0,0,0,0,0,0,0]})
 ws.limpiar()
 return ws
}

const veGr=claveVehiculoDueno()

// 1. Invocación, Grandeur de dueño, invitado conduciendo Grandeur, salida dejando pasajeros sentados
{
 const {mesa,estado}=hacerMesa({codigoDueno:'clave-ok'})
 const dueno=unir(mesa,estado,'Vasyan',0,0)
 const inv1=unir(mesa,estado,'Invitado1',1,0)
 const inv2=unir(mesa,estado,'Invitado2',2,0)

 // No-dueño no puede invocar Grandeur ni enviarlo en f
 mesa.msg(inv1,{t:'ap',op:'poner',ve:veGr,x:0,z:0,n:0,a:0,pid:'grandeur2017'})
 assert.equal(inv1.enviados.find(m=>m.t==='ap')?.motivo,'no_dueno')
 mesa.msg(inv1,{t:'f',ve:veGr,b:0,v:100})
 assert.equal(inv1.deserializeAttachment().f.ve,'')

 // Dueño se autentica e invoca el Grandeur
 mesa.msg(dueno,{t:'dueno',codigo:'clave-ok'})
 await mesa.esperar()
 inv1.limpiar();inv2.limpiar()
 mesa.msg(dueno,{t:'ap',op:'poner',ve:veGr,x:0,z:0,n:0,a:0.5,pid:'grandeur2017'})
 assert.equal(inv1.enviados.find(m=>m.t==='ap'&&m.op==='pone')?.ve,veGr)

 // Un recién llegado ve el coche estacionado en hola.autos
 const tarde=hacerWs()
 estado.acceptWebSocket(tarde)
 mesa.sumar(tarde,estado.getWebSockets())
 const holaTarde=tarde.enviados.find(m=>m.t==='hola')
 assert.equal(holaTarde.autos?.length,1)
 assert.equal(holaTarde.autos[0].ve,veGr)

 // Invitado2 sube de pasajero al coche estacionado (sin conductor) y espera
 mesa.msg(inv2,{t:'ap',op:'subir',dueno:dueno.id,asiento:1})
 assert.equal(inv2.enviados.find(m=>m.t==='ap'&&m.op==='entra')?.a,1)

 // Carrera simultánea al volante libre: Invitado1 y Dueño piden asiento 0 -> Invitado1 gana, Dueño recibe 'ocupado'
 inv1.limpiar();dueno.limpiar()
 mesa.msg(inv1,{t:'ap',op:'subir',dueno:dueno.id,asiento:0})
 mesa.msg(dueno,{t:'ap',op:'subir',dueno:dueno.id,asiento:0})
 assert.equal(inv1.enviados.find(m=>m.t==='ap'&&m.op==='entra')?.a,0)
 assert.equal(dueno.enviados.find(m=>m.t==='ap'&&m.op==='no')?.motivo,'ocupado')

 // Mientras Invitado1 tiene el asiento 0 del Grandeur del dueño verificado, el servidor le permite ve=grandeur2017
 mesa.msg(inv1,{t:'f',ve:veGr,b:0,v:100})
 assert.equal(inv1.deserializeAttachment().f.ve,veGr,'invitado en asiento 0 puede conducir Grandeur')

 // Invitado1 conduce hasta (120, -40) y se baja -> el coche queda estacionado ahí e Invitado2 SIGUE SENTADO!
 mesa.msg(inv1,{t:'p',d:[120,-40,0,0,1.2,10,1,0,0,0,0]})
 inv2.limpiar()
 mesa.msg(inv1,{t:'ap',op:'bajar',x:120,z:-40,n:0,a:1.2})
 const parq=inv2.enviados.find(m=>m.t==='ap'&&m.op==='parquea')
 assert.equal(parq?.x,120)
 assert.equal(parq?.z,-40)
 assert.ok(!inv2.enviados.some(m=>m.t==='ap'&&m.op==='sale'&&m.id===inv2.id),'pasajero permanece sentado al bajar conductor')
 assert.deepEqual(inv2.deserializeAttachment().as,[dueno.id,1,'grandeur2017'])

 // Tras bajarse, Invitado1 ya NO puede enviar grandeur2017 en f
 mesa.msg(inv1,{t:'f',ve:veGr,b:0,v:100})
 assert.equal(inv1.deserializeAttachment().f.ve,'')

 // Invitado2 pasa desde el asiento de pasajero al volante libre (cambio: true)
 inv2.limpiar()
 mesa.msg(inv2,{t:'ap',op:'subir',dueno:dueno.id,asiento:0})
 const cambio=inv2.enviados.find(m=>m.t==='ap'&&m.op==='entra'&&m.id===inv2.id)
 assert.equal(cambio?.a,0)
 assert.equal(cambio?.cambio,true)

 // Dueño vuelve a llamar su coche vía /car (poner) -> Invitado2 es expulsado con motivo 'reubicado'
 inv2.limpiar()
 mesa.msg(dueno,{t:'ap',op:'poner',ve:veGr,x:-50,z:80,n:0,a:0,pid:'grandeur2017'})
 assert.equal(inv2.enviados.find(m=>m.t==='ap'&&m.op==='sale'&&m.id===inv2.id)?.motivo,'reubicado')
 assert.equal(inv2.deserializeAttachment().as,undefined)
}

// 2. Desconexión de conductor invitado deja pasajeros sentados; desconexión del dueño saca a todos
{
 const {mesa,estado}=hacerMesa()
 const dueno=unir(mesa,estado,'Owner',0,0)
 const drv=unir(mesa,estado,'GuestDrv',1,0)
 const pas=unir(mesa,estado,'GuestPas',2,0)
 mesa.msg(dueno,{t:'ap',op:'poner',ve:'c/logan2/ffffff/111 AAA 14/0',x:0,z:0,n:0,a:0})
 mesa.msg(drv,{t:'ap',op:'subir',dueno:dueno.id,asiento:0})
 mesa.msg(pas,{t:'ap',op:'subir',dueno:dueno.id,asiento:1})
 mesa.msg(drv,{t:'p',d:[77,88,0,0,0.4,5,1,0,0,0,0]})
 pas.limpiar()
 mesa.cerrar(drv)
 // Coche parqueado en (77, 88), pasajero sigue sentado
 assert.equal(pas.enviados.find(m=>m.t==='ap'&&m.op==='parquea')?.x,77)
 assert.deepEqual(pas.deserializeAttachment().as,[dueno.id,1,'default'])
 // Al desconectarse el dueño, el pasajero sí baja y el coche desaparece
 pas.limpiar()
 mesa.cerrar(dueno)
 assert.equal(pas.enviados.find(m=>m.t==='ap'&&m.op==='sale'&&m.id===pas.id)?.motivo,'dueno_salio')
 assert.ok(pas.enviados.some(m=>m.t==='ap'&&m.op==='quita'&&m.dueno===dueno.id))
}

// 3. Hibernación de Durable Object: nueva instancia de Mesa restaura ap y as
{
 const {mesa:m1,sockets,estado:e1}=hacerMesa()
 const dueno=unir(m1,e1,'HibOwner',10,20)
 const pas=unir(m1,e1,'HibPas',11,20)
 m1.msg(dueno,{t:'ap',op:'poner',ve:'c/logan2/ffffff',x:10,z:20,n:0,a:0})
 m1.msg(pas,{t:'ap',op:'subir',dueno:dueno.id,asiento:1})

 // Simular despertar DO
 const {mesa:m2,estado:e2}=hacerMesa({},sockets)
 const nuevo=hacerWs()
 e2.acceptWebSocket(nuevo)
 m2.sumar(nuevo,e2.getWebSockets())
 const hola=nuevo.enviados.find(m=>m.t==='hola')
 assert.equal(hola.autos?.length,1,'coche personal sobrevive hibernación DO')
 assert.deepEqual(hola.jugadores.find(j=>j.id===pas.id)?.as,[dueno.id,1,'default'],'asiento sobrevive hibernación DO')
 // Retirar el coche tras hibernación expulsa al pasajero restaurado
 pas.limpiar()
 m2.msg(dueno,{t:'ap',op:'quitar'})
 assert.equal(pas.enviados.find(m=>m.t==='ap'&&m.op==='sale')?.motivo,'retirado')
}

// 4. Cliente crearAutosPropios: selección por puerta, sin licencia, seguimiento del dueño,
//    objeto 3D seguro (antialiasing + C) y registro en autosDejados.js sin duplicar coche propio
{
 // esLadoConductor (a=0: frente = -Z, izquierda/conductor = -X, derecha = +X)
 assert.equal(esLadoConductor({x:0,z:0,a:0},-1.8,0),true,'puerta izquierda = conductor')
 assert.equal(esLadoConductor({x:0,z:0,a:0},1.8,0),false,'puerta derecha = pasajero')
 assert.equal(esLadoConductor({x:0,z:0,a:0},-1.8,1.5),false,'puerta trasera izquierda = pasajero')

 const p={x:-1.8,z:0,a:0,v:0,vy:0,seat:null}
 const piso={offset:0,ponerBase(){},bajar(){}}
 const otros=new Map()
 let yo=null,licencia=true
 const autoLocal={x:0,z:0,a:0,nivel:0,deGaraje:true,obj:{visible:true,rotation:{x:0,y:0,z:0},matrixWorld:{decompose(){}}}}
 const enviados=[]
 let fuenteDejados=null
 const ap=crearAutosPropios({
  registrarFuenteDejados:fn=>{fuenteDejados=fn},
  p,piso,blocked:()=>false,say:()=>{},hud:null,enviar:m=>enviados.push(m),
  obtenerOtros:()=>otros,obtenerYo:()=>yo,
  crearMovil:()=>({obj:{visible:true,rotation:{x:0,y:0,z:0},matrixWorld:{decompose(){}}},contorno:{ancho:1.85,largo:4.8},mover(){},soltar(){}}),
  obtenerAutoLocal:()=>autoLocal,
  ubicarAuto:(q,x,z,a)=>{q.x=x;q.z=z;q.a=a},
  tieneLicencia:()=>licencia,
 })
 // Offline: sin candidatos
 assert.equal(ap.candidato(),null)

 // Online como invitado cerca de coche remoto estacionado
 yo='guest1'
 ap.recibir({t:'ap',op:'pone',dueno:'owner1',nombre:'Vasyan',ve:veGr,x:0,z:0,n:0,a:0,cupo:5})
 // En puerta izquierda con licencia -> asiento 0 (volante)
 assert.equal(ap.candidato()?.asiento,0)
 // En puerta derecha con licencia -> asiento 1 (pasajero)
 p.x=1.8
 assert.equal(ap.candidato()?.asiento,1)
 // Dueño SIN licencia en su propio coche -> asiento 1 (pasajero, nunca volante 0) y etiqueta de pasajero
 {
  const prevYo=yo
  yo='owner1';licencia=false;p.x=-1.8
  const c=ap.candidato()
  assert.equal(c?.esDueno,true)
  assert.equal(c?.asiento,1,'dueño sin licencia entra como pasajero')
  assert.ok(ap.etiquetaAccion(c).includes('pasajero')||ap.etiquetaAccion(c).includes('Esperar'),'etiqueta de pasajero para dueño sin licencia')
  assert.equal(ap.puedePasarAlVolante,false)
  yo=prevYo;licencia=true
 }
 // En puerta izquierda SIN licencia -> asiento 1 (solo pasajero)
 p.x=-1.8;licencia=false
 assert.equal(ap.candidato()?.asiento,1)

 // El coche remoto estacionado aparece en la fuente de autosDejados.js para NPC
 const dejados=fuenteDejados?.()||[]
 assert.ok(dejados.some(c=>c.x===0&&c.z===0),'coche remoto estacionado registrado en autosDejados')

 // Sentarse de pasajero -> seatObj.obj seguro para propio.js (matrixWorld.decompose) y tecla C (rotation)
 ap.recibir({t:'ap',op:'entra',id:'guest1',dueno:'owner1',a:1,cupo:5})
 assert.equal(p.seat?.pasajeroOnline,true)
 assert.equal(typeof p.seat.obj.matrixWorld.decompose,'function')
 assert.equal(typeof p.seat.obj.rotation.x,'number')
 // Sin licencia no puede pasar al volante; con licencia sí
 assert.equal(ap.puedePasarAlVolante,false)
 licencia=true
 assert.equal(ap.puedePasarAlVolante,true)
 assert.equal(ap.pasarAlVolante(),true)
 assert.deepEqual(enviados.at(-1),{t:'ap',op:'subir',dueno:'owner1',asiento:0,cid:'default'})

 // Como dueño: su autoLocal sigue al invitado que lo conduce y NO se duplica en autosDejados
 ap.alDesconectar()
 yo='owner1';p.x=1.8;p.z=0;p.seat=null
 const drvRem={id:'guest1',nombre:'Guest',listo:true,ahora:{x:55,z:-22,n:0,a:0.7,v:20}}
 otros.set('guest1',drvRem)
 ap.recibir({t:'ap',op:'pone',dueno:'owner1',nombre:'Vasyan',ve:veGr,x:0,z:0,n:0,a:0,cupo:5})
 assert.equal((fuenteDejados?.()||[]).length,0,'el coche propio local no se duplica en autosDejados')
 // Dueño en puerta derecha igualmente toma el volante (asiento 0)
 assert.equal(ap.candidato()?.asiento,0,'dueño toma el volante desde cualquier lado')
 // Invitado conduce el coche del dueño -> autoLocal sigue al invitado
 ap.recibir({t:'ap',op:'entra',id:'guest1',dueno:'owner1',a:0,cupo:5})
 ap.actualizar()
 assert.equal(autoLocal.x,55)
 assert.equal(autoLocal.z,-22)
}


// 5. Múltiples coches simultáneos (límite 5 normal, sin límite práctico dueño), candado L, expulsar y hibernación
{
 const {mesa,sockets,estado}=hacerMesa({codigoDueno:'test-secret-2026'})
 const normal=unir(mesa,estado,'Normal5',0,0)
 const vasyan=unir(mesa,estado,'Vasyan',0,0)
 const guest=unir(mesa,estado,'GuestLock',2,0)
 const guest2=unir(mesa,estado,'GuestPas2',3,0)

 // Verificar Vasyan como dueño
 mesa.msg(vasyan,{t:'dueno',codigo:'test-secret-2026'})
 await mesa.esperar()
 assert.equal(vasyan.deserializeAttachment().dueno,true)

 // Jugador normal puede invocar hasta 5 coches distintos; el 6º se rechaza con motivo 'limite'
 for(let i=1;i<=5;i++){
  mesa.msg(normal,{t:'ap',op:'poner',cid:'car_'+i,pid:'car_'+i,ve:'c/logan2/ffffff',x:i*5,z:0,n:0,a:0})
 }
 assert.equal(normal.deserializeAttachment().aps?.length,5)
 // Re-invocar car_1 reemplaza la misma copia (sigue en 5)
 mesa.msg(normal,{t:'ap',op:'poner',cid:'car_1',pid:'car_1',ve:'c/logan2/ffffff',x:99,z:0,n:0,a:0})
 assert.equal(normal.deserializeAttachment().aps?.length,5)
 normal.limpiar()
 mesa.msg(normal,{t:'ap',op:'poner',cid:'car_6',pid:'car_6',ve:'c/logan2/ffffff',x:30,z:0,n:0,a:0})
 assert.equal(normal.enviados.find(m=>m.t==='ap'&&m.op==='no')?.motivo,'limite')

 // Dueño verificado puede invocar más de 5 coches (6+)
 for(let i=1;i<=6;i++){
  mesa.recordar(vasyan).pocas=20;mesa.recordar(normal).pocas=20
  mesa.msg(vasyan,{t:'ap',op:'poner',cid:'own_'+i,pid:'own_'+i,ve:'c/mazda3/111111',x:i*4,z:10,n:0,a:0})
 }
 assert.equal(vasyan.deserializeAttachment().aps?.length,6)

 // Retirar un coche concreto deja los otros 4
 mesa.msg(normal,{t:'ap',op:'quitar',cid:'car_2'})
 assert.equal(normal.deserializeAttachment().aps?.length,4)

 // Candado: dueño cierra car_1 -> servidor bloquea al invitado como conductor Y como pasajero
 normal.limpiar();guest.limpiar()
 mesa.msg(normal,{t:'ap',op:'cerrar',cid:'car_1',cerrado:true})
 assert.equal(guest.enviados.find(m=>m.t==='ap'&&m.op==='candado'&&m.cid==='car_1')?.cerrado,true)

 // Invitado intenta subir a car_1 (conductor y pasajero) -> rechazado con 'cerrado'
 mesa.msg(guest,{t:'p',d:[99,0,0,0,0,0,0,0,0,0,0]})
 guest.limpiar()
 mesa.msg(guest,{t:'ap',op:'subir',dueno:normal.id,cid:'car_1',asiento:0})
 assert.equal(guest.enviados.find(m=>m.t==='ap'&&m.op==='no')?.motivo,'cerrado')
 guest.limpiar()
 mesa.msg(guest,{t:'ap',op:'subir',dueno:normal.id,cid:'car_1',asiento:1})
 assert.equal(guest.enviados.find(m=>m.t==='ap'&&m.op==='no')?.motivo,'cerrado')

 mesa.recordar(normal).pocas=20;mesa.recordar(guest).pocas=20;mesa.recordar(guest2).pocas=20
 // El dueño SIEMPRE puede subir a su coche cerrado
 normal.limpiar()
 mesa.msg(normal,{t:'p',d:[99,0,0,0,0,0,0,0,0,0,0]})
 mesa.msg(normal,{t:'ap',op:'subir',dueno:normal.id,cid:'car_1',asiento:0})
 assert.equal(normal.enviados.find(m=>m.t==='ap'&&m.op==='entra'&&m.cid==='car_1')?.a,0)
 mesa.msg(normal,{t:'ap',op:'bajar',x:99,z:0,n:0,a:0})

 // El invitado NO puede desbloquear el coche del dueño
 guest.limpiar()
 mesa.msg(guest,{t:'ap',op:'cerrar',cid:'car_1',cerrado:false})
 assert.equal(normal.deserializeAttachment().aps.find(c=>c.cid==='car_1')?.cerrado,true)

 // Dueño abre car_1 -> invitados suben (driver + pasajero) -> dueño los expulsa con op:'expulsar'
 mesa.msg(normal,{t:'ap',op:'cerrar',cid:'car_1',cerrado:false})
 mesa.msg(guest2,{t:'p',d:[99,1,0,0,0,0,0,0,0,0,0]})
 mesa.msg(guest,{t:'ap',op:'subir',dueno:normal.id,cid:'car_1',asiento:0})
 mesa.msg(guest2,{t:'ap',op:'subir',dueno:normal.id,cid:'car_1',asiento:1})
 guest.limpiar();guest2.limpiar()
 mesa.msg(normal,{t:'ap',op:'expulsar',cid:'car_1'})
 assert.equal(guest.enviados.find(m=>m.t==='ap'&&m.op==='sale'&&m.id===guest.id)?.motivo,'expulsado')
 assert.equal(guest2.enviados.find(m=>m.t==='ap'&&m.op==='sale'&&m.id===guest2.id)?.motivo,'expulsado')
 assert.equal(guest.deserializeAttachment().as,undefined)
 assert.equal(guest2.deserializeAttachment().as,undefined)

 // Hibernación DO conserva múltiples coches y su estado cerrado
 mesa.msg(normal,{t:'ap',op:'cerrar',cid:'car_1',cerrado:true})
 const {mesa:m2,estado:e2}=hacerMesa({},sockets)
 const nuevo=hacerWs()
 e2.acceptWebSocket(nuevo)
 m2.sumar(nuevo,e2.getWebSockets())
 const hola=nuevo.enviados.find(m=>m.t==='hola')
 const normAutos=hola.autos.filter(a=>a.dueno===normal.id)
 assert.equal(normAutos.length,4,'4 coches sobreviven hibernación')
 assert.equal(normAutos.find(a=>a.cid==='car_1')?.cerrado,true,'candado sobrevive hibernación')
}

console.log('OK prueba_autos_propios (entidad servidor, Grandeur invitado, puerta/U, carreras, hibernación DO y autosDejados)')
