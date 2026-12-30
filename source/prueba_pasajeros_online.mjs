import fs from 'node:fs'
import vm from 'node:vm'
import * as T from '../dist/three.module.min.js'
import {propio} from '../dist/propio.js'
// Pruebas de pasajeros online: capacidad, confirmación en servidor, carreras, hibernación DO,
// Grandeur del dueño, cliente crearPasajerosOnline y prueba real con dos clientes WebSocket.
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import http from 'node:http'
import {Mesa,capacidadVehiculo as capServidor} from '../servidor/src/plaza.js'
import {CAPACIDAD_POR_MODELO as capMapaSrv} from '../servidor/src/asientos.js'
import {capacidadVehiculo as capCliente,CAPACIDAD_POR_MODELO as capMapaCli,desplazamientoAsiento,rangoAbordaje,tipoVehiculo} from '../dist/asientos.js'
import {crearPasajerosOnline} from '../dist/pasajerosOnline.js'
import {AUTO_DUENO,claveVehiculoDueno} from '../dist/garajeConfig.js'

// 1. Paridad de capacidades entre servidor y cliente
{
 const muestras=[
  ['',0],['m/0',1],['m/1',1],['m/2',1],['m/bike',1],['m/ebike',1],
  ['m',2],['m/3',2],['m/5',2],['a',2],['s/ff0000',2],
  ['c/logan2/ffffff',5],['c/twingo/ffffff',4],
  ['c/fortuner/000000',7],['c/prado150/000000',7],['c/spin/000000',7],['c/n300/000000',7],
  ['c/kangoo/ffffff',2],['c/ducato/ffffff',3],['c/trafic/ffffff',3],['c/nhr/ffffff',3],
  ['c/ambulancia/ffffff',4],['c/h1/ffffff',9],['c/sprinter/ffffff',15],
  ['c/buseta/ffffff',40],['c/intermunicipal/ffffff',45],['c/dual/ffffff',50],['c/padron/ffffff',50],
  [claveVehiculoDueno(),5],['c/modelo_desconocido/ffffff',5],
 ]
 for(const [ve,esperado] of muestras){
  assert.equal(capServidor(ve),esperado,'servidor '+ve)
  assert.equal(capCliente(ve),esperado,'cliente '+ve)
 }
 assert.deepEqual(capMapaSrv,capMapaCli,'tabla de capacidades idéntica servidor/cliente')
 for(const id of Object.keys(capMapaSrv)){
  const ve='c/'+id+'/ffffff'
  assert.equal(capServidor(ve),capCliente(ve),'paridad catálogo '+ve)
  assert.ok(capServidor(ve)>=2,'todo auto del catálogo tiene >=2 plazas: '+ve)
 }
 assert.equal(tipoVehiculo('m').moto,true)
 assert.equal(tipoVehiculo('m/3').moto,true)
 assert.equal(tipoVehiculo('m/1').bici,true)
 assert.equal(tipoVehiculo('c/buseta/ffffff').bus,true)
 assert.ok(rangoAbordaje('c/buseta/ffffff')>rangoAbordaje('c/logan2/ffffff'))
 const off=desplazamientoAsiento('m',1)
 assert.ok(off.z>0,'en moto el pasajero va detrás')
}

// Helpers para simular Mesa (Durable Object)
function hacerWs(){
 const enviados=[]
 let adj=null,cerrado=null
 return {
  enviados,
  id:'',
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
function unir(mesa,estado,nombre,x=10,z=10,ve=''){
 const ws=hacerWs()
 estado.acceptWebSocket(ws)
 mesa.sumar(ws,estado.getWebSockets())
 ws.id=ws.enviados.find(m=>m.t==='hola').id
 mesa.msg(ws,{t:'entrar',nombre})
 mesa.msg(ws,{t:'p',d:[x,z,0,0,0,0,ve?1:0,0,0,0,0]})
 if(ve)mesa.msg(ws,{t:'f',ve,b:0,v:100})
 ws.limpiar()
 return ws
}

// 2. Cupos, carreras simultáneas, bajada del conductor, desconexión y late joiner
{
 const {mesa,estado}=hacerMesa()
 const cond=unir(mesa,estado,'Водитель',0,0,'c/logan2/ffffff')
 const pas=[]
 for(let i=1;i<=5;i++)pas.push(unir(mesa,estado,'Пас'+i,2,0))
 // Sedán = 5 plazas (conductor + 4 pasajeros)
 for(let i=0;i<4;i++){
  mesa.msg(pas[i],{t:'vj',op:'subir',c:cond.id})
  const entra=pas[i].enviados.find(m=>m.t==='vj'&&m.op==='entra'&&m.id===pas[i].id)
  assert.ok(entra,'pasajero '+(i+1)+' confirmado')
  assert.equal(entra.a,i+1)
  assert.equal(entra.cupo,5)
 }
 // El 5.º pasajero excede la capacidad -> rechazado con lleno
 mesa.msg(pas[4],{t:'vj',op:'subir',c:cond.id})
 const no=pas[4].enviados.find(m=>m.t==='vj'&&m.op==='no')
 assert.equal(no?.motivo,'lleno')

 // Un recién llegado recibe hola con vj de los 4 pasajeros (retrocompatible: los clientes viejos ignoran vj)
 const tarde=hacerWs()
 estado.acceptWebSocket(tarde)
 mesa.sumar(tarde,estado.getWebSockets())
 const hola=tarde.enviados.find(m=>m.t==='hola')
 const conVj=hola.jugadores.filter(j=>Array.isArray(j.vj))
 assert.equal(conVj.length,4,'hola incluye vj de los 4 pasajeros')
 assert.deepEqual(conVj.find(j=>j.id===pas[0].id).vj,[cond.id,1])

 // Si un pasajero se desconecta, libera su asiento para el 5.º
 pas[4].limpiar()
 mesa.cerrar(pas[1])
 mesa.msg(pas[4],{t:'vj',op:'subir',c:cond.id})
 const entra5=pas[4].enviados.find(m=>m.t==='vj'&&m.op==='entra'&&m.id===pas[4].id)
 assert.equal(entra5?.a,2,'reutiliza el asiento liberado #2')

 // Si el conductor sale del coche, todos los pasajeros bajan automáticamente
 pas[0].limpiar();pas[4].limpiar()
 mesa.msg(cond,{t:'f',ve:'',b:0,v:100})
 assert.ok(pas[0].enviados.some(m=>m.t==='vj'&&m.op==='sale'&&m.id===pas[0].id&&m.motivo==='conductor_salio'))
 assert.ok(pas[4].enviados.some(m=>m.t==='vj'&&m.op==='sale'&&m.id===pas[4].id&&m.motivo==='conductor_salio'))
}

// 3. Solicitudes simultáneas al último asiento (moto: 2 plazas = 1 pasajero) y bici (1 plaza = 0 pasajeros)
{
 const {mesa,estado}=hacerMesa()
 const moto=unir(mesa,estado,'Мото',0,0,'m')
 const bici=unir(mesa,estado,'Вело',30,0,'m/0')
 const p1=unir(mesa,estado,'P1',1,0)
 const p2=unir(mesa,estado,'P2',1,1)
 const pLejos=unir(mesa,estado,'P3',100,100)
 // Lejos -> rechazado
 mesa.msg(pLejos,{t:'vj',op:'subir',c:moto.id})
 assert.equal(pLejos.enviados.find(m=>m.t==='vj')?.motivo,'lejos')
 // Dos solicitudes seguidas al único asiento de la moto: primera gana, segunda lleno
 mesa.msg(p1,{t:'vj',op:'subir',c:moto.id})
 mesa.msg(p2,{t:'vj',op:'subir',c:moto.id})
 assert.equal(p1.enviados.find(m=>m.t==='vj'&&m.op==='entra')?.a,1)
 assert.equal(p2.enviados.find(m=>m.t==='vj'&&m.op==='no')?.motivo,'lleno')
 // Desconexión del conductor de la moto saca al pasajero
 p1.limpiar()
 mesa.cerrar(moto)
 assert.ok(p1.enviados.some(m=>m.t==='vj'&&m.op==='sale'&&m.id===p1.id&&m.motivo==='conductor_salio'))
 // Bici: 1 plaza, nadie puede subir de pasajero
 const pBici=unir(mesa,estado,'PB',31,0)
 mesa.msg(pBici,{t:'vj',op:'subir',c:bici.id})
 assert.equal(pBici.enviados.find(m=>m.t==='vj'&&m.op==='no')?.motivo,'lleno')
}

// 4. Hibernación de Durable Object: una nueva instancia de Mesa recupera vj desde deserializeAttachment
{
 const {mesa:mesa1,sockets,estado:est1}=hacerMesa()
 const drv=unir(mesa1,est1,'Водитель',0,0,'m')
 const pasA=unir(mesa1,est1,'ПасA',1,0)
 const pasB=unir(mesa1,est1,'ПасB',1,0)
 mesa1.msg(pasA,{t:'vj',op:'subir',c:drv.id})
 assert.equal(pasA.enviados.find(m=>m.t==='vj'&&m.op==='entra')?.a,1)

 // Simular hibernación: nueva Mesa con this.gente vacío pero los mismos WebSockets y sus attachments
 const {mesa:mesa2,estado:est2}=hacerMesa({},sockets)
 pasB.limpiar();pasA.limpiar()
 // pasB intenta subir a la moto tras despertar DO -> debe seguir llena porque pasA ocupa asiento 1
 mesa2.msg(pasB,{t:'vj',op:'subir',c:drv.id})
 assert.equal(pasB.enviados.find(m=>m.t==='vj'&&m.op==='no')?.motivo,'lleno','asiento persiste tras hibernación DO')
 // Nuevo jugador recibe vj restaurado en hola
 const nuevo=hacerWs()
 est2.acceptWebSocket(nuevo)
 mesa2.sumar(nuevo,est2.getWebSockets())
 const hola=nuevo.enviados.find(m=>m.t==='hola')
 assert.deepEqual(hola.jugadores.find(j=>j.id===pasA.id)?.vj,[drv.id,1])
 // Al bajarse el conductor tras hibernación, pasA es expulsado correctamente
 mesa2.msg(drv,{t:'f',ve:'',b:0,v:100})
 assert.ok(pasA.enviados.some(m=>m.t==='vj'&&m.op==='sale'&&m.id===pasA.id&&m.motivo==='conductor_salio'))
}

// 5. Restricciones del Grandeur personal del dueño: pasajero sí, conducir nunca
{
 const {mesa,estado}=hacerMesa({codigoDueno:'secreto-ok'})
 const dueno=unir(mesa,estado,'Vasyan',0,0)
 const otro=unir(mesa,estado,'Гость',1,0)
 const veDueno=claveVehiculoDueno()
 // Invitado intenta conducir el Grandeur -> el servidor limpia ve
 mesa.msg(otro,{t:'f',ve:veDueno,b:0,v:100})
 assert.equal(otro.deserializeAttachment().f.ve,'','un no-dueño nunca puede conducir el Grandeur')
 // Dueño se autentica y conduce el Grandeur
 mesa.msg(dueno,{t:'dueno',codigo:'secreto-ok'})
 await mesa.esperar()
 assert.equal(dueno.enviados.find(m=>m.t==='dueno')?.ok,true)
 mesa.msg(dueno,{t:'f',ve:veDueno,b:0,v:100})
 assert.equal(dueno.deserializeAttachment().f.ve,veDueno)
 // Invitado sube de pasajero al Grandeur del dueño -> permitido (5 plazas)
 otro.limpiar()
 mesa.msg(otro,{t:'vj',op:'subir',c:dueno.id})
 const entra=otro.enviados.find(m=>m.t==='vj'&&m.op==='entra'&&m.id===otro.id)
 assert.ok(entra,'pasajero puede viajar en el Grandeur del dueño')
 assert.equal(entra.cupo,5)
 assert.equal(otro.deserializeAttachment().f.ve,'','sigue sin conducir el Grandeur')
 assert.equal(AUTO_DUENO.id,'grandeur2017')
}

// 6. Módulo cliente crearPasajerosOnline (incluye offline, jugador sin licencia, salida segura y desconexión)
{
 const p={x:2,z:0,a:0,v:0,vy:0,seat:null}
 const piso={offset:0,ponerBase(){}}
 const mensajes=[],enviados=[],cambios=[]
 const otros=new Map()
 let yo=null
 const pas=crearPasajerosOnline({
  p,piso,blocked:(x,z)=>x<-50,say:t=>mensajes.push(t),hud:null,
  enviar:m=>enviados.push(m),obtenerOtros:()=>otros,obtenerYo:()=>yo,
  obtenerVehiculoPropio:()=>'',alCambiarEstado:(s,q)=>cambios.push({s,q}),
 })
 // Offline: sin candidatos, no toca el estado
 assert.equal(pas.candidato(),null)
 assert.equal(pas.enPasajero,false)

 // Online con un conductor cercano
 yo='yo1'
 const driver={id:'drv1',nombre:'Алексей',ve:'c/logan2/ffffff',vj:null,listo:true,meta:{s:true},ahora:{x:0,z:0,a:0,n:0,v:12,s:true}}
 otros.set('drv1',driver)
 const cand=pas.candidato()
 assert.equal(cand?.id,'drv1')
 assert.equal(cand?.cupo,5)
 assert.equal(cand?.ocupados,1)
 // Pedir asiento (jugador sin licencia: nunca llama a enter())
 assert.equal(pas.pedir('drv1'),true)
 assert.deepEqual(enviados.at(-1),{t:'vj',op:'subir',c:'drv1'})
 // Confirmación del servidor
 pas.recibir({t:'vj',op:'entra',id:'yo1',c:'drv1',a:1,cupo:5})
 assert.equal(pas.enPasajero,true)
 assert.equal(p.seat?.pasajeroOnline,true)
 assert.equal(p.seat?.conductorId,'drv1')
 assert.equal(cambios.at(-1)?.s,true)
 // Seguir al conductor en actualizar()
 driver.ahora.x=40;driver.ahora.z=-15;driver.ahora.a=0.5;driver.ahora.v=18
 pas.actualizar()
 assert.equal(p.x,40)
 assert.equal(p.z,-15)
 assert.equal(p.v,18)
 // Posición de un pasajero remoto en moto
 const rem={id:'rem1',vj:['drv1',1],listo:true}
 driver.ve='m'
 const pose=pas.poseRemoto(rem)
 assert.equal(pose?.moto,true)
 // Bajar del vehículo
 pas.bajar()
 assert.equal(pas.enPasajero,false)
 assert.equal(p.seat,null)
 assert.deepEqual(enviados.at(-1),{t:'vj',op:'bajar'})
 assert.ok(Math.hypot(p.x-40,p.z+15)>=1.5,'baja a un costado seguro del vehículo')
 // Si el conductor se desconecta mientras viajamos, baja automáticamente
 pas.recibir({t:'vj',op:'entra',id:'yo1',c:'drv1',a:1,cupo:2})
 assert.equal(pas.enPasajero,true)
 pas.alSalirJugador('drv1')
 assert.equal(pas.enPasajero,false)
 assert.equal(p.seat,null)
}

// 7. Prueba de integración real con DOS clientes WebSocket contra servidor local con Mesa
async function probarDosClientesWs(){
 const sockets=[]
 const estado={acceptWebSocket(w){sockets.push(w)},getWebSockets(){return sockets.filter(w=>!w._cerrado)}}
 const mesa=new Mesa(()=>Date.now(),()=>{},{})
 const GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

 function codificarFrame(texto){
  const data=Buffer.from(texto,'utf8')
  const len=data.length
  const hdr=len<126?Buffer.from([0x81,len]):Buffer.from([0x81,126,(len>>8)&255,len&255])
  return Buffer.concat([hdr,data])
 }

 const server=http.createServer((req,res)=>{res.writeHead(404);res.end()})
 server.on('upgrade',(req,socket)=>{
  const key=req.headers['sec-websocket-key']
  const accept=crypto.createHash('sha1').update(key+GUID).digest('base64')
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n')
  let adj=null,buf=Buffer.alloc(0)
  const w={
   _cerrado:false,
   send(t){if(!this._cerrado)socket.write(codificarFrame(t))},
   close(){if(!this._cerrado){this._cerrado=true;socket.end()}},
   serializeAttachment(v){adj=structuredClone(v)},
   deserializeAttachment(){return adj?structuredClone(adj):null},
  }
  estado.acceptWebSocket(w)
  mesa.sumar(w,estado.getWebSockets())
  socket.on('data',chunk=>{
   buf=Buffer.concat([buf,chunk])
   while(buf.length>=2){
    const op=buf[0]&0x0f,masked=(buf[1]&0x80)!==0
    let len=buf[1]&0x7f,off=2
    if(len===126){if(buf.length<4)return;len=buf.readUInt16BE(2);off=4}
    else if(len===127){if(buf.length<10)return;len=Number(buf.readBigUInt64BE(2));off=10}
    const need=off+(masked?4:0)+len
    if(buf.length<need)return
    let payload=buf.subarray(off+(masked?4:0),need)
    if(masked){
     const mask=buf.subarray(off,off+4)
     payload=Buffer.from(payload)
     for(let i=0;i<payload.length;i++)payload[i]^=mask[i&3]
    }
    buf=buf.subarray(need)
    if(op===8){w._cerrado=true;mesa.salir(w,estado.getWebSockets());socket.end();return}
    if(op===1)mesa.recibir(w,payload.toString('utf8'),estado.getWebSockets())
   }
  })
  socket.on('close',()=>{if(!w._cerrado){w._cerrado=true;mesa.salir(w,estado.getWebSockets())}})
 })

 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const {port}=server.address()

 function conectarCliente(){
  return new Promise((resolve,reject)=>{
   const ws=new WebSocket(`ws://127.0.0.1:${port}/`)
   const cola=[],esperas=[]
   ws.addEventListener('message',e=>{
    const m=JSON.parse(e.data)
    const idx=esperas.findIndex(w=>w.fn(m))
    if(idx>=0)esperas.splice(idx,1)[0].res(m)
    else cola.push(m)
   })
   const esperar=(fn,ms=3000)=>{
    const idx=cola.findIndex(fn)
    if(idx>=0)return Promise.resolve(cola.splice(idx,1)[0])
    return new Promise((res,rej)=>{
     const t=setTimeout(()=>rej(new Error('timeout esperando mensaje WS')),ms)
     esperas.push({fn,res:m=>{clearTimeout(t);res(m)}})
    })
   }
   ws.addEventListener('open',()=>resolve({ws,enviar:m=>ws.send(JSON.stringify(m)),esperar}))
   ws.addEventListener('error',reject)
  })
 }

 try{
  const c1=await conectarCliente()
  const c2=await conectarCliente()
  const h1=await c1.esperar(m=>m.t==='hola')
  const h2=await c2.esperar(m=>m.t==='hola')
  const id1=h1.id,id2=h2.id
  c1.enviar({t:'entrar',nombre:'ВодительWS'})
  c2.enviar({t:'entrar',nombre:'ПассажирWS'})
  await c1.esperar(m=>m.t==='entrar'&&m.de===id2)
  await c2.esperar(m=>m.t==='entrar'&&m.de===id1)
  c1.enviar({t:'p',d:[5,5,0,0,0,0,1,0,0,0,0]})
  c2.enviar({t:'p',d:[6,5,0,0,0,0,0,0,0,0,0]})
  c1.enviar({t:'f',ve:'c/logan2/ffffff',b:0,v:100})
  await c2.esperar(m=>m.t==='f'&&m.de===id1&&m.ve==='c/logan2/ffffff')

  // Pasajero pide subir por WebSocket real -> ambos clientes reciben la confirmación
  c2.enviar({t:'vj',op:'subir',c:id1})
  const [e1,e2]=await Promise.all([
   c1.esperar(m=>m.t==='vj'&&m.op==='entra'&&m.id===id2),
   c2.esperar(m=>m.t==='vj'&&m.op==='entra'&&m.id===id2),
  ])
  assert.equal(e1.a,1);assert.equal(e2.a,1);assert.equal(e2.cupo,5)

  // Conductor sale del coche -> pasajero recibe expulsión automática
  c1.enviar({t:'f',ve:'',b:0,v:100})
  const sale=await c2.esperar(m=>m.t==='vj'&&m.op==='sale'&&m.id===id2)
  assert.equal(sale.motivo,'conductor_salio')

  c1.ws.close();c2.ws.close()
 }finally{
  server.close()
 }
}


// Regresión: el pasajero usa el modelo real del conductor para suavizado y cámara
{
 const juego=fs.readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
 const redFuente=fs.readFileSync(new URL('../dist/multijugador.js',import.meta.url),'utf8')
 function tramo(inicio,fin){
  const a=juego.indexOf(inicio)
  assert.ok(a>=0,'falta '+inicio)
  const b=juego.indexOf(fin,a)
  assert.ok(b>=0,'falta '+fin)
  return juego.slice(a,b)
 }
 const linea=(texto,fn)=>{const l=texto.split('\n').find(fn);assert.ok(l,'falta la línea del juego');return l}
 const camaras=tramo('let cabina=null,pidiendoCabina=false',"\n$('#speed').style.pointerEvents")
 const salida=linea(juego,l=>l.trimStart().startsWith('alPasajero:(subio,q)=>'))
 const inclinacion=linea(juego,l=>l.includes('if(p.seat&&hood)')&&l.includes('camera.rotation.x+='))
 const seleccion=tramo('  vistaPasajeroOnline()\n  const modeloPropio','  try{draw(medirFase,diagnostico?.detalle,avioneta)}')
 const lineaRed=linea(redFuente,l=>l.includes('if(movil){movil.visible='))
 assert.match(redFuente,/return \{obj:q\.obj,auto:q,contorno:q\.contorno/)

 const p={x:0,z:0,a:0,v:0,seat:null},otros=new Map(),camera=new T.PerspectiveCamera()
 const vista=propio(camera)
 let enviado=null,argumentos=null
 const ctx=vm.createContext({
  p,camera,ruidos:{puerta(){}},jugador:{reiniciar(){},estado:{visible:false,figura:null}},updateUI(){},
  suavizado:{invalidar(){},propio(o,...args){enviado=o;argumentos=args;vista.fijar(o,...args)}}
 })
 vm.runInContext(['let hood=false,uiTime=0;',camaras,
  'globalThis.alPasajero=({' + '\n' + salida + '\n}).alPasajero;',
  'globalThis.cambiar=switchCam;'].join('\n')+'\n'+
  'globalThis.cuadro=function(){'+inclinacion+'\n cabinaPropia(1/60);\n'+seleccion+'};\n'+
  'globalThis.enCapo=()=>hood;',ctx)
 const pas=crearPasajerosOnline({
  p,piso:{offset:0},blocked:()=>false,say(){},hud:null,enviar(){},
  obtenerOtros:()=>otros,obtenerYo:()=> 'yo',obtenerVehiculoPropio:()=>'',
  alCambiarEstado:(subio,q)=>ctx.alPasajero(subio,q)
 })
 const driver={id:'drv',nombre:'Водитель',ve:'c/logan2/ffffff',vj:null,listo:true,movil:null,meta:{s:true},ahora:{x:0,z:0,a:0,n:0,v:0,s:true}}
 otros.set('drv',driver)
 function modelo(semiancho=.91,semilargo=2.2,centroZ=.1){
  const obj=new T.Group()
  obj.position.set(3,1,4);obj.rotation.set(.12,-.4,0,'YXZ');obj.updateMatrixWorld(true)
  return {obj,auto:{obj,semiancho,semilargo,centroZ,apoyo:.2},mover(){obj.updateMatrixWorld(true)}}
 }
 function cuadro(lejos=0){
  if(driver.movil)vm.runInNewContext(lineaRed,{movil:driver.movil,o:{lejos},a:driver.ahora})
  camera.rotation.set(0,0,0)
  ctx.cuadro()
  vista.preparar({valido:true,anterior:new T.Matrix4()})
  for(const u of Object.values(vista.uniforms))for(const v of u.value.elements||[])assert.ok(Number.isFinite(v))
 }
 const entrar=()=>pas.recibir({t:'vj',op:'entra',id:'yo',c:'drv',a:1,cupo:5})

 // El asiento llega antes que el modelo: ni la cámara ni el suavizado deben fallar.
 entrar()
 assert.equal(p.seat.obj,null)
 assert.ok(p.seat.semiancho>0&&p.seat.semilargo>p.seat.semiancho)
 cuadro();assert.equal(enviado,null)
 ctx.cambiar();cuadro();assert.equal(ctx.enCapo(),true)
 ctx.cambiar();cuadro();assert.equal(ctx.enCapo(),false)

 const primero=modelo()
 driver.movil=primero
 pas.actualizar();cuadro()
 assert.equal(p.seat.obj,primero.obj)
 assert.equal(enviado,primero.obj)
 assert.deepEqual(argumentos,[.91,.77,2.2,.74,.1])

 // C oculta el carro en cada cuadro, aunque la red restablezca su visibilidad.
 ctx.cambiar()
 for(let i=0;i<3;i++){
  cuadro()
  assert.equal(primero.obj.visible,false)
  assert.ok(Math.abs(camera.rotation.x-.12)<1e-9)
  assert.equal(enviado,null)
 }
 ctx.cambiar()
 assert.equal(primero.obj.visible,true)
 cuadro();assert.equal(enviado,primero.obj)

 // Cambiar de modelo durante la vista interior no revela el que volvió a la reserva.
 ctx.cambiar();cuadro()
 primero.obj.visible=false
 const segundo=modelo(1.22,5.4,-.3)
 segundo.obj.scale.set(1,1,2)
 driver.movil=segundo
 pas.actualizar();cuadro()
 assert.equal(primero.obj.visible,false)
 assert.equal(segundo.obj.visible,false)
 assert.equal(p.seat.obj,segundo.obj)

 // Un vehículo lejano sigue oculto al salir de la vista interior.
 cuadro(600);ctx.cambiar()
 assert.equal(segundo.obj.visible,false)
 cuadro();assert.equal(segundo.obj.visible,true)
 assert.deepEqual(argumentos,[1.22,.77,10.8,.74,-.6])

 // Bajar desde la cámara de capó restablece el carro.
 ctx.cambiar();cuadro()
 pas.bajar()
 assert.equal(p.seat,null);assert.equal(ctx.enCapo(),false)
 assert.equal(segundo.obj.visible,true)
 cuadro();assert.equal(segundo.obj.visible,true)

 // La desconexión durante la vista interior también restablece la cámara.
 entrar();ctx.cambiar();cuadro()
 assert.equal(segundo.obj.visible,false)
 pas.alSalirJugador('drv')
 assert.equal(segundo.obj.visible,true)
 assert.equal(ctx.enCapo(),false)

 // Cabina del autobús sin modelo cargado.
 entrar()
 driver.movil=null
 p.seat.bus={puerta:0,ojo:[0,2,0]}
 ctx.cambiar();assert.doesNotThrow(()=>cuadro())
 driver.movil={obj:{visible:true},mover(){}}
 assert.doesNotThrow(()=>cuadro())
 ctx.cambiar();cuadro()
 assert.equal(enviado,null)
 for(const o of [null,undefined,{visible:true},{}]){
  assert.doesNotThrow(()=>{vista.fijar(o,1,1,1,1);vista.preparar({valido:true,anterior:new T.Matrix4()})})
 }
 pas.bajar()
 driver.movil=null
 driver.ve='c/buseta/ffffff';entrar()
 assert.ok(p.seat.semilargo>5);pas.bajar()
 driver.ve='m/3';entrar()
 assert.equal(p.seat.semiancho,.55);pas.bajar()

 // El conductor conserva el comportamiento anterior de su cámara.
 const propioAuto={obj:new T.Group()}
 p.seat=propioAuto
 ctx.cambiar();cuadro()
 assert.equal(propioAuto.obj.visible,false)
 ctx.cambiar();cuadro()
 assert.equal(propioAuto.obj.visible,true)
 assert.equal(enviado,propioAuto.obj)
 p.seat=null
}

await probarDosClientesWs()
console.log('OK prueba_pasajeros_online (capacidades, carreras, hibernación DO, Grandeur, cliente y 2 clientes WS)')
