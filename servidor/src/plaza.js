// Adapted from Bogotown (https://github.com/juliannunezbarrero/bogotown)
// Copyright (c) 2026 Julián Núñez and Bogotown contributors — MIT License
//
// Runtime-agnostic shared room core for Pavlodar Life online mode.
// Batches player positions into compact packets and delivers them without timers
// or Durable Object storage writes, so the room can hibernate when idle.
// Incoming JSON messages (field t):
//   entrar {nombre} · p {d:[x,z,n,h,a,v,s,m,ap,pi,sa], q?:1} · f {ve,b,v} · tiro · puno · golpe {a,daño,p} · baja {a} · cae · chat · partida
//   voz {on:0|1} (activar o apagar la voz) · vs {a:id, d:{k:'o'|'a',sdp}|{k:'i',c}|{k:'b'}} (señalización WebRTC de la voz)
//   dueno {codigo}|{token} (verificación privada del coche personal del dueño; nunca se reenvía)
//   vj {op:'subir',c:driverId}|{op:'bajar'} (asientos de pasajeros confirmados por el servidor)
// Outgoing JSON messages:
//   hola {v,id,cupo,jugadores} · l {j:[[id,...d],...]} · forwarded messages with de:<senderId> · sale {de}
//   voz {de,on} · vs {de,d} (sólo al destinatario) · dueno {ok,token?,revalidado?,motivo?} (sólo al remitente)
import {Economia} from './economia.js'
import {Empresas} from './empresas.js'
import {Admin} from './admin.js'
import {golosAkim} from './adminAkim.js'
import {capacidadVehiculo} from './asientos.js'
import {crearAutosPropios,limpiarAps,limpiarAs} from './autosPropios.js'
export {capacidadVehiculo}
export const CUPO=50,LARGO=1024,MAX_NOMBRE=20,SALA_PAVLODAR='pavlodar'
export const APODO_DUENO='Vasyan',AUTO_DUENO_ID='grandeur2017'
export const MAX_INTENTOS_DUENO=5,BLOQUEO_DUENO_MS=15*60*1000,TOKEN_DUENO_MS=30*24*3600*1000

export function normalizarApodo(apodo){
 return String(apodo??'').trim().normalize('NFC').toLowerCase()
}

export function esVehiculoDueno(ve){
 return typeof ve==='string'&&/(?:^|\/)grandeur2017(?:\/|$)/i.test(ve)
}

const enc=new TextEncoder()
function igualesConstante(a,b){
 if(!a||!b||a.length!==b.length)return false
 let d=0
 for(let i=0;i<a.length;i++)d|=a[i]^b[i]
 return d===0
}
function bytesAB64Url(u8){
 let s=''
 for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i])
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
function b64UrlABytes(str){
 if(typeof str!=='string'||!/^[A-Za-z0-9_-]{16,128}$/.test(str))return null
 const pad=str.length%4===0?'':'='.repeat(4-(str.length%4))
 try{
  const bin=atob(str.replace(/-/g,'+').replace(/_/g,'/')+pad)
  const out=new Uint8Array(bin.length)
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i)
  return out
 }catch{return null}
}
async function sha256Bytes(texto){
 const buf=await crypto.subtle.digest('SHA-256',enc.encode(texto))
 return new Uint8Array(buf)
}
async function firmarHmac(secreto,carga){
 const key=await crypto.subtle.importKey('raw',enc.encode(secreto),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const sig=await crypto.subtle.sign('HMAC',key,enc.encode(carga))
 return new Uint8Array(sig)
}
export async function compararCodigoConstante(secreto,intento){
 if(typeof secreto!=='string'||!secreto||typeof intento!=='string'||!intento)return false
 const [a,b]=await Promise.all([sha256Bytes(secreto),sha256Bytes(intento)])
 return igualesConstante(a,b)
}
export async function emitirTokenDueno(secreto,apodoNorm,expMs){
 const payload='v1.'+apodoNorm+'.'+String(expMs)
 const sig=bytesAB64Url(await firmarHmac(secreto,payload))
 return payload+'.'+sig
}
export async function verificarTokenDueno(secreto,token,apodoNorm,ahoraMs){
 if(typeof secreto!=='string'||!secreto||typeof token!=='string'||token.length>256)return false
 const partes=token.split('.')
 if(partes.length!==4)return false
 const [ver,ap,expStr,sigStr]=partes
 if(ver!=='v1'||ap!==apodoNorm)return false
 const exp=Number(expStr)
 if(!Number.isSafeInteger(exp)||exp<=ahoraMs)return false
 const sigBytes=b64UrlABytes(sigStr)
 if(!sigBytes)return false
 const esperado=await firmarHmac(secreto,'v1.'+ap+'.'+expStr)
 return igualesConstante(sigBytes,esperado)
}

// Allowed browser origins: GitHub Pages for Pavlodar Life, localhost, and private LAN addresses.
export const deCasa=origen=>/^https:\/\/vasyan10\.github\.io$|^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origen||'')

// 5 Hz batching interval (ms). Near players receive every batch; distant ones every LEJOS batches.
const CADA=180,CERCA=450,LEJOS=10,DATOS=11
// Posiciones para los puntos del mapa: hasta aquí se mandan en cada paquete (5 Hz), más lejos una de cada diez.
const CERCA_MAPA=520
// Per-player rate limit: burst of 120 messages and 60/s sustained; persistent abuse closes socket.
const RAFAGA=120,RITMO=60,PACIENCIA=400
// Slow events (chat, match start, death): burst of 8 then 1/s. Hits only count within ALCANCE meters.
const POCAS=8,LENTAS=new Set(['chat','partida','cae']),ALCANCE=200
// Pavlodar es un juego tranquilo: el servidor no reparte golpes, bajas, puños ni partidas a muerte.
// tiro se deja pasar: sólo dibuja el rastro de la bala y no hace daño por sí solo.
const PVP=new Set(['golpe','baja','puno','partida'])
const REENVIAR=new Set(['tiro','puno','golpe','baja','cae','chat','partida'])
// Voz por cercanía (Pavlodar): la señalización WebRTC va sólo al destinatario y sólo si los dos tienen la voz encendida
// y están a menos de VOZ_ALCANCE metros (el cliente conecta hasta 36 m y corta a 44 m; el margen cubre el retraso de posiciones).
// Los mensajes de señalización pueden pasar de LARGO, hasta LARGO_VOZ, y tienen su propio límite de ritmo.
export const LARGO_VOZ=16384,VOZ_ALCANCE=60
const VOZ_RAFAGA=40,VOZ_RITMO=20,VOZ_TIPOS=new Set(['o','a','i','b'])
const idValido=id=>typeof id==='string'&&/^[\w-]{1,32}$/.test(id)
// Devuelve la carga limpia o null si la forma no es válida.
export function senalValida(d){
 if(!d||typeof d!=='object'||Array.isArray(d)||!VOZ_TIPOS.has(d.k))return null
 if(d.k==='o'||d.k==='a'){
  if(typeof d.sdp!=='string'||d.sdp.length<10||d.sdp.length>LARGO_VOZ-200||!d.sdp.startsWith('v=0'))return null
  return {k:d.k,sdp:d.sdp}
 }
 if(d.k==='b')return {k:'b'}
 const c=d.c
 if(c===null||c===undefined)return {k:'i',c:null}
 if(typeof c!=='object'||Array.isArray(c))return null
 if(typeof c.candidate!=='string'||c.candidate.length>1000)return null
 const limpia={candidate:c.candidate}
 if(c.sdpMid!==undefined&&c.sdpMid!==null){if(typeof c.sdpMid!=='string'||c.sdpMid.length>32)return null;limpia.sdpMid=c.sdpMid}
 if(c.sdpMLineIndex!==undefined&&c.sdpMLineIndex!==null){if(!Number.isInteger(c.sdpMLineIndex)||c.sdpMLineIndex<0||c.sdpMLineIndex>32)return null;limpia.sdpMLineIndex=c.sdpMLineIndex}
 if(typeof c.usernameFragment==='string'&&c.usernameFragment.length<=256)limpia.usernameFragment=c.usernameFragment
 return {k:'i',c:limpia}
}

// Un solo aviso breve: entrega lo aplazado aunque nadie vuelva a mandar mensajes. No escribe en disco.
function programarEnvio(fn,ms){const id=setTimeout(fn,ms);id?.unref?.()}

export class Mesa{
 constructor(ahora=()=>Date.now(),programar=programarEnvio,opciones={}){
  this.ahora=ahora;this.gente=new Map();this.ultimo=0;this.vuelta=0;this.programar=programar;this.programado=false
  this.codigoDueno=typeof opciones?.codigoDueno==='string'&&opciones.codigoDueno.length>0?opciones.codigoDueno:''
  this.apodoDueno=normalizarApodo(opciones?.apodoDueno||APODO_DUENO)
  this.intentosDueno={fallos:0,hasta:0}
  this.economia=new Economia({almacen:opciones?.almacen,ahora:this.ahora})
  this.empresas=new Empresas({economia:this.economia,almacen:opciones?.almacen,ahora:this.ahora})
  this._pendiente=Promise.resolve()
  this.admin=new Admin(this)
  this.autos=crearAutosPropios(this,{esVehiculoDueno,CUPO})
 }
 encolarAsync(fn){
  const tarea=this._pendiente.then(fn).catch(()=>{})
  this._pendiente=tarea
  return tarea
 }
 esperar(){return this._pendiente}
 // Restore minimal per-connection state after hibernation (id, nickname, public status f).
 // Positions are never persisted to Durable Object storage.
 recordar(ws){
  let j=this.gente.get(ws)
  if(!j){
   const att=ws.deserializeAttachment()||{}
   const {id,nombre='',f=null,secreto=null,expulsado=false,dueno=false,vj=null,ap=null,aps=null,as=null,cuentaAuth=false,apodoNorm=''}=att
   const vjLimpio=Array.isArray(vj)&&typeof vj[0]==='string'&&Number.isInteger(vj[1])&&vj[1]>=1?[vj[0],vj[1]]:null
   this.gente.set(ws,j={ws,id,nombre,d:Array.isArray(att.pos)&&att.pos.length===5&&att.pos.every(Number.isFinite)?[att.pos[0],att.pos[1],att.pos[2],0,att.pos[4]]:null,f,secreto,expulsado,dueno:!!dueno,vj:vjLimpio,aps:limpiarAps(aps,ap),as:limpiarAs(as),cuentaAuth:!!cuentaAuth,apodoNorm,pocas:POCAS,golpeo:null,nuevo:false,debe:false,fichas:RAFAGA,visto:this.ahora(),ultimoQ:0,sobra:0,voz:!!att.voz,vozFichas:VOZ_RAFAGA,vozVisto:this.ahora()})
  }
  return j
 }
 sumar(ws,todos){
  const usados=new Set(todos.filter(w=>w!==ws).map(w=>this.recordar(w).id))
  let id;do id=Math.random().toString(36).slice(2,7);while(id.length<5||usados.has(id))
  const secreto=crypto.randomUUID()
  ws.serializeAttachment({id,nombre:'',secreto})
  this.recordar(ws)
  const autos=this.autos.listaParaHola(todos,ws)
  ws.send(JSON.stringify({t:'hola',v:2,id,secreto,cupo:CUPO,...(autos.length?{autos}:{}),jugadores:todos.filter(w=>w!==ws).map(w=>this.recordar(w)).filter(j=>j.nombre&&!j.expulsado).map(j=>({id:j.id,nombre:j.nombre,d:j.d,f:j.f,...(j.vj?{vj:j.vj}:{}),...(j.as?{as:j.as}:{})}))}))
 }
 // Returns false when the connection must be closed for flooding.
 frenar(j){
  const t=this.ahora()
  j.fichas=Math.min(RAFAGA,j.fichas+(t-j.visto)*RITMO/1000);j.pocas=Math.min(POCAS,j.pocas+(t-j.visto)/1000);j.visto=t
  if(j.fichas>=1){j.fichas--;j.sobra=Math.max(0,j.sobra-.5);return true}
  j.sobra++
  return j.sobra<=PACIENCIA?null:false
 }
 mandar(j,texto){if(j.expulsado)return;try{j.ws.send(texto)}catch{}}
 guardar(j){
  j.ws.serializeAttachment({id:j.id,nombre:j.nombre,...(j.d?{pos:[j.d[0],j.d[1],j.d[2],0,j.d[4]]}:{}),f:j.f,secreto:j.secreto,voz:!!j.voz,...(j.dueno?{dueno:true}:{}),...(j.vj?{vj:j.vj}:{}),...(j.aps?.length?{aps:j.aps}:{}),...(j.as?{as:j.as}:{}),...(j.cuentaAuth?{cuentaAuth:true,apodoNorm:j.apodoNorm}:{}),...(j.expulsado?{expulsado:true}:{})})
 }
 pasajerosDe(driverId,todos){
  const lista=[]
  for(const w of todos){
   const o=this.recordar(w)
   if(!o.expulsado&&o.vj&&o.vj[0]===driverId)lista.push({j:o,asiento:o.vj[1]})
  }
  return lista
 }
 difundirTodos(texto,todos){
  for(const w of todos){
   const o=this.gente.get(w)??this.recordar(w)
   if(!o.expulsado&&o.nombre)this.mandar(o,texto)
  }
 }
 sacarPasajeros(driverId,motivo,todos){
  const lista=this.pasajerosDe(driverId,todos)
  for(const {j:pas} of lista){
   pas.vj=null;this.guardar(pas)
   this.difundirTodos(JSON.stringify({t:'vj',op:'sale',id:pas.id,c:driverId,motivo}),todos)
  }
 }
 bajarPasajero(j,motivo,todos){
  if(!j.vj)return
  const c=j.vj[0]
  j.vj=null;this.guardar(j)
  this.difundirTodos(JSON.stringify({t:'vj',op:'sale',id:j.id,c,motivo}),todos)
 }
 viaje(j,m,todos){
  if(m.op==='bajar'){this.bajarPasajero(j,'bajo',todos);return true}
  if(m.op!=='subir')return true
  if(j.pocas<1)return true
  j.pocas--
  const c=typeof m.c==='string'?m.c:''
  if(!idValido(c)||c===j.id){this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'sin_conductor'}));return true}
  if(j.f?.ve){this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'conduciendo'}));return true}
  let driver=null
  for(const w of todos){
   const o=this.recordar(w)
   if(!o.expulsado&&o.nombre&&o.id===c){driver=o;break}
  }
  if(!driver){this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'sin_conductor'}));return true}
  const ve=driver.f?.ve||''
  if(!ve||driver.vj){this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'no_conduce'}));return true}
  const cupo=Math.min(CUPO,capacidadVehiculo(ve))
  if(cupo<=1){this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'lleno',cupo}));return true}
  if(j.d&&driver.d&&Math.hypot(j.d[0]-driver.d[0],j.d[1]-driver.d[1])>18){
   this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'lejos'}));return true
  }
  if(j.vj&&j.vj[0]===c){
   this.mandar(j,JSON.stringify({t:'vj',op:'entra',id:j.id,c,a:j.vj[1],cupo}));return true
  }
  if(j.vj)this.bajarPasajero(j,'cambio',todos)
  const ocupados=new Set(this.pasajerosDe(c,todos).map(x=>x.asiento))
  let asiento=0
  for(let a=1;a<cupo;a++)if(!ocupados.has(a)){asiento=a;break}
  if(!asiento){this.mandar(j,JSON.stringify({t:'vj',op:'no',c,motivo:'lleno',cupo}));return true}
  j.vj=[c,asiento]
  this.guardar(j)
  this.difundirTodos(JSON.stringify({t:'vj',op:'entra',id:j.id,c,a:asiento,cupo}),todos)
  return true
 }
 encolarDueno(j,m){
  const codigo=typeof m.codigo==='string'?m.codigo:''
  const token=typeof m.token==='string'?m.token:''
  const tarea=this._pendiente.then(()=>this.verificarDueno(j,{codigo,token})).catch(()=>{})
  this._pendiente=tarea
  return tarea
 }
 async verificarDueno(j,{codigo,token}){
  if(j.expulsado||!j.nombre)return
  if(!this.codigoDueno){
   j.dueno=false;this.guardar(j)
   this.mandar(j,JSON.stringify({t:'dueno',ok:false,motivo:'no_configurado'}))
   return
  }
  const apodoNorm=normalizarApodo(j.nombre)
  if(!this.apodoDueno||apodoNorm!==this.apodoDueno){
   j.dueno=false;this.guardar(j)
   this.mandar(j,JSON.stringify({t:'dueno',ok:false,motivo:'cuenta'}))
   return
  }
  const t=this.ahora()
  if(token){
   const valido=await verificarTokenDueno(this.codigoDueno,token,apodoNorm,t)
   j.dueno=valido
   this.guardar(j)
   this.mandar(j,JSON.stringify(valido?{t:'dueno',ok:true,revalidado:true}:{t:'dueno',ok:false,motivo:'token'}))
   return
  }
  if(this.intentosDueno.hasta>t){
   this.mandar(j,JSON.stringify({t:'dueno',ok:false,motivo:'bloqueado',esperaMs:this.intentosDueno.hasta-t}))
   return
  }
  if(this.intentosDueno.hasta&&this.intentosDueno.hasta<=t){
   this.intentosDueno.fallos=0;this.intentosDueno.hasta=0
  }
  if(!codigo||codigo.length>256){
   this.mandar(j,JSON.stringify({t:'dueno',ok:false,motivo:'codigo'}))
   return
  }
  const ok=await compararCodigoConstante(this.codigoDueno,codigo)
  if(!ok){
   this.intentosDueno.fallos++
   if(this.intentosDueno.fallos>=MAX_INTENTOS_DUENO){
    this.intentosDueno.hasta=t+BLOQUEO_DUENO_MS
    this.mandar(j,JSON.stringify({t:'dueno',ok:false,motivo:'bloqueado',esperaMs:BLOQUEO_DUENO_MS}))
   }else{
    this.mandar(j,JSON.stringify({t:'dueno',ok:false,motivo:'codigo',restantes:MAX_INTENTOS_DUENO-this.intentosDueno.fallos}))
   }
   return
  }
  this.intentosDueno.fallos=0;this.intentosDueno.hasta=0
  j.dueno=true
  this.guardar(j)
  const firmado=await emitirTokenDueno(this.codigoDueno,apodoNorm,t+TOKEN_DUENO_MS)
  this.mandar(j,JSON.stringify({t:'dueno',ok:true,token:firmado}))
 }
 recibir(ws,texto,todos){
  if(ws.deserializeAttachment()?.expulsado)return true
  const j=this.recordar(ws),paso=this.frenar(j)
  if(!paso)return paso
  if(typeof texto!=='string'||texto.length>LARGO_VOZ)return true
  let m;try{m=JSON.parse(texto)}catch{return true}
  if(!m||typeof m!=='object')return true
  // Más de LARGO sólo se admite para la señalización de voz.
  if(texto.length>LARGO&&m.t!=='vs')return true
  if(m.t==='p'){
   if(!j.nombre||!Array.isArray(m.d)||m.d.length!==DATOS||!m.d.every(Number.isFinite))return true
   // La primera posición y la de parada llegan a todos: quien está lejos y quieto no vuelve a enviar.
   if(!j.d)j.aTodos=true
   const primera=!j.d;j.d=m.d;j.nuevo=true;this.autos.alMover(j,todos)
   if(primera||m.q===1||this.ahora()-(j.posGuardada||0)>=5000){j.posGuardada=this.ahora();this.guardar(j)}
   this.admin.alMover(j,todos)
   this.empresas.actualizarPosicion(j,todos,(d,txt)=>this.mandar(d,txt),w=>this.recordar(w))
   const t=this.ahora()
   // Flush on the 5 Hz cadence, or immediately on a stop confirmation (q:1) rate-limited per player
   // so the final resting position is never stranded when everyone stops moving.
   const parada=m.q===1&&t-j.ultimoQ>=CADA
   if(parada)j.aTodos=true
   if(t-this.ultimo>=CADA||parada){
    if(parada)j.ultimoQ=t
    this.repartir(todos)
   }else if(this.programar&&!this.programado){
    this.programado=true
    this.programar(()=>{
     this.programado=false
     if([...this.gente.values()].some(o=>o.nuevo))this.repartir([...this.gente.keys()])
    },Math.max(1,CADA-(t-this.ultimo)))
   }
   return true
  }
  if(m.t==='entrar'){
   const estaba=!!j.nombre
   // Sólo quien conoce el secreto emitido para su conexión anterior puede cerrar esa conexión.
   const anteriores=Array.isArray(m.anteriores)?m.anteriores.slice(-3):[]
   for(const a of anteriores){
    if(!a||typeof a.id!=='string'||typeof a.secreto!=='string'||!a.secreto)continue
    for(const w of todos){
     if(w===ws)continue
     const o=this.recordar(w)
     if(o.expulsado||o.id!==a.id||!o.secreto||o.secreto!==a.secreto)continue
     const restoEv=todos.filter(x=>x!==w)
     this.sacarPasajeros(o.id,'conductor_salio',restoEv)
     this.autos.alSalir(o,restoEv)
     this.empresas.alSalir(o,restoEv,(d,txt)=>this.mandar(d,txt),w2=>this.recordar(w2))
     o.vj=null;o.aps=[];o.as=null;o.expulsado=true;o.nuevo=false;o.debe=false;o.secreto=null
     this.guardar(o);this.gente.delete(w)
     if(o.nombre)this.avisar(o,JSON.stringify({t:'sale',de:o.id}),todos.filter(x=>x!==w&&x!==ws))
     try{w.close(1000,'Reconectado')}catch{}
    }
   }
   const nuevoNombre=(typeof m.nombre==='string'?m.nombre:'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,MAX_NOMBRE)||'Jugador'
   if(nuevoNombre!==j.nombre){j.cuentaAuth=false;j.apodoNorm=''}
   j.nombre=nuevoNombre
   if(normalizarApodo(j.nombre)!==this.apodoDueno)j.dueno=false
   this.guardar(j)
   if(!estaba)this.avisar(j,JSON.stringify({t:'entrar',de:j.id,nombre:j.nombre}),todos)
   this.admin.alEntrar(j,todos)
   return true
  }
  if(!j.nombre)return true
  if(m.t==='dueno'){this.encolarDueno(j,m);return true}
  if(m.t==='admin')return this.admin.recibir(j,m,todos)
  if(m.t==='akim'){
   this.encolarAsync(async()=>{this.mandar(j,JSON.stringify(await golosAkim(this,j,m,todos)))})
   return true
  }
  if(this.economia.esMensaje(m.t)){this.encolarAsync(async()=>{await this.economia.manejar(j,m,(d,txt)=>this.mandar(d,txt));if(!j.expulsado)this.guardar(j)});return true}
  if(this.empresas.esMensaje(m.t)){this.encolarAsync(()=>this.empresas.manejar(j,m,todos,(d,txt)=>this.mandar(d,txt),w=>this.recordar(w)));return true}
  if(m.t==='voz')return this.voz(j,m,todos)
  if(m.t==='vs')return this.senal(j,m,todos)
  if(m.t==='vj')return this.viaje(j,m,todos)
  if(m.t==='ap')return this.autos.recibir(j,m,todos)
  if(m.t==='f'){
   const prevVe=j.f?.ve||''
   let ve=typeof m.ve==='string'?m.ve.slice(0,40):''
   if(esVehiculoDueno(ve)&&!j.dueno&&!this.autos.puedeConducirDueno(j,todos))ve=''
   j.f={ve,b:Number.isSafeInteger(m.b)&&m.b>=0?m.b:0,v:Number.isInteger(m.v)&&m.v>=0&&m.v<=100?m.v:100}
   if(ve&&j.vj)this.bajarPasajero(j,'conduce',todos)
   if(ve&&j.as&&j.as[1]>=1)this.autos.bajarUno(j,'conduce',todos)
   if(prevVe&&prevVe!==ve&&j.as&&j.as[1]===0)this.autos.bajarUno(j,ve?'cambio':'bajo',todos)
   if(prevVe&&prevVe!==ve)this.sacarPasajeros(j.id,ve?'cambio_vehiculo':'conductor_salio',todos)
   this.guardar(j)
   this.avisar(j,JSON.stringify({t:'f',de:j.id,...j.f}),todos)
   return true
  }
  if(m.t==='chat'&&typeof m.texto==='string'&&/^\/(?:owner|admin)\b/i.test(m.texto.trim()))return true
  if(!REENVIAR.has(m.t)||PVP.has(m.t))return true
  if(LENTAS.has(m.t)){if(j.pocas<1)return true;j.pocas--}
  m.de=j.id
  const salida=JSON.stringify(m),solo=m.t==='golpe'||m.t==='baja'
  for(const w of todos){
   const o=this.recordar(w)
   if(o===j||solo&&o.id!==m.a)continue
   if(m.t==='golpe'){if(!j.d||!o.d||!this.cerca(j,o,ALCANCE))continue;o.golpeo=j.id}
   if(m.t==='baja'){if(j.golpeo!==o.id)continue;j.golpeo=null}
   if((m.t==='tiro'||m.t==='puno')&&!this.cerca(j,o))continue
   this.mandar(o,salida)
  }
  return true
 }
 // Guarda el estado de voz en el adjunto para que sobreviva a la hibernación.
 voz(j,m,todos){
  if(j.pocas<1)return true
  j.pocas--
  const on=m.on===1||m.on===true
  if(on===j.voz){
   // Repetido: sólo se le devuelve al que enciende quién más tiene la voz, por si se reconectó.
   if(on)for(const w of todos){const o=this.recordar(w);if(o!==j&&o.voz&&o.nombre)this.mandar(j,JSON.stringify({t:'voz',de:o.id,on:1}))}
   return true
  }
  j.voz=on;this.guardar(j)
  const aviso=JSON.stringify({t:'voz',de:j.id,on:on?1:0})
  for(const w of todos){
   const o=this.recordar(w)
   if(o===j||!o.nombre)continue
   // A los demás con voz se les avisa siempre; al encender, el propio jugador recibe la lista de los que ya la tienen.
   if(o.voz)this.mandar(o,aviso)
   if(on&&o.voz)this.mandar(j,JSON.stringify({t:'voz',de:o.id,on:1}))
  }
  return true
 }
 senal(j,m,todos){
  if(!idValido(m.a)||m.a===j.id)return true
  // Quien apagó la voz todavía puede colgar ('b') las conexiones que quedaron.
  if(!j.voz&&m.d?.k!=='b')return true
  const d=senalValida(m.d)
  if(!d)return true
  const t=this.ahora()
  j.vozFichas=Math.min(VOZ_RAFAGA,j.vozFichas+(t-j.vozVisto)*VOZ_RITMO/1000);j.vozVisto=t
  if(j.vozFichas<1)return true
  j.vozFichas--
  for(const w of todos){
   const o=this.recordar(w)
   if(o.id!==m.a||o===j)continue
   // 'b' (colgar) llega aunque el otro ya se haya alejado o apagado la voz.
   if(d.k!=='b'&&(!o.voz||!this.cerca(j,o,VOZ_ALCANCE)))return true
   if(d.k==='b'&&!o.voz&&!j.voz)return true
   this.mandar(o,JSON.stringify({t:'vs',de:j.id,d}))
   break
  }
  return true
 }
 cerca(a,b,d=CERCA){return !a.d||!b.d||Math.hypot(a.d[0]-b.d[0],a.d[1]-b.d[1])<d}
 avisar(j,texto,todos){for(const w of todos)if(w!==j.ws){const o=this.gente.get(w);if(o)this.mandar(o,texto);else if(!w.deserializeAttachment()?.expulsado)this.mandar(this.recordar(w),texto)}}
 repartir(todos){
  this.ultimo=this.ahora();this.vuelta++
  const movidos=[]
  todos=todos.filter(w=>!this.recordar(w).expulsado)
  for(const w of todos){const j=this.recordar(w);if(j.nuevo||j.debe){movidos.push([j,JSON.stringify([j.id,...j.d])]);j.debe=true}}
  const lejos=this.vuelta%LEJOS===0
  for(const w of todos){
   const o=this.recordar(w),partes=[]
   for(const [j,texto] of movidos)if(j!==o&&(lejos||j.aTodos||j.nuevo&&this.cerca(j,o,CERCA_MAPA)))partes.push(texto)
   if(partes.length)this.mandar(o,'{"t":"l","j":['+partes.join(',')+']}')
  }
  for(const [j] of movidos){j.nuevo=false;if(lejos||j.aTodos)j.debe=false;j.aTodos=false}
 }
 // When full, evict a socket that never joined within 15s or has been silent for 2 minutes.
 mudo(todos){
  const t=this.ahora()
  return todos.map(w=>this.recordar(w)).filter(j=>t-j.visto>(j.nombre?120e3:15e3)).sort((a,b)=>a.visto-b.visto)[0]?.ws
 }
 salir(ws,todos){
  if(ws.deserializeAttachment()?.expulsado){this.gente.delete(ws);return}
  const j=this.gente.get(ws)??this.recordar(ws)
  const resto=todos.filter(w=>w!==ws)
  if(j.nombre){this.sacarPasajeros(j.id,'conductor_salio',resto);this.autos.alSalir(j,resto)}
  j.vj=null;j.aps=[];j.as=null
  this.gente.delete(ws)
  this.empresas.alSalir(j,resto,(d,txt)=>this.mandar(d,txt),w=>this.recordar(w))
  if(j.nombre)this.avisar(j,JSON.stringify({t:'sale',de:j.id}),resto)
  j.voz=false
 }
}
