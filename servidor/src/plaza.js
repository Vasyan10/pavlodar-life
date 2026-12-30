// Adapted from Bogotown (https://github.com/juliannunezbarrero/bogotown)
// Copyright (c) 2026 Julián Núñez and Bogotown contributors — MIT License
//
// Runtime-agnostic shared room core for Pavlodar Life online mode.
// Batches player positions into compact packets and delivers them without timers
// or Durable Object storage writes, so the room can hibernate when idle.
// Incoming JSON messages (field t):
//   entrar {nombre} · p {d:[x,z,n,h,a,v,s,m,ap,pi,sa], q?:1} · f {ve,b,v} · tiro · puno · golpe {a,daño,p} · baja {a} · cae · chat · partida
// Outgoing JSON messages:
//   hola {v,id,cupo,jugadores} · l {j:[[id,...d],...]} · forwarded messages with de:<senderId> · sale {de}
export const CUPO=50,LARGO=1024,MAX_NOMBRE=20,SALA_PAVLODAR='pavlodar'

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

// Un solo aviso breve: entrega lo aplazado aunque nadie vuelva a mandar mensajes. No escribe en disco.
function programarEnvio(fn,ms){const id=setTimeout(fn,ms);id?.unref?.()}

export class Mesa{
 constructor(ahora=()=>Date.now(),programar=programarEnvio){this.ahora=ahora;this.gente=new Map();this.ultimo=0;this.vuelta=0;this.programar=programar;this.programado=false}
 // Restore minimal per-connection state after hibernation (id, nickname, public status f).
 // Positions are never persisted to Durable Object storage.
 recordar(ws){
  let j=this.gente.get(ws)
  if(!j){
   const {id,nombre='',f=null,secreto=null,expulsado=false}=ws.deserializeAttachment()||{}
   this.gente.set(ws,j={ws,id,nombre,d:null,f,secreto,expulsado,pocas:POCAS,golpeo:null,nuevo:false,debe:false,fichas:RAFAGA,visto:this.ahora(),ultimoQ:0,sobra:0})
  }
  return j
 }
 sumar(ws,todos){
  const usados=new Set(todos.filter(w=>w!==ws).map(w=>this.recordar(w).id))
  let id;do id=Math.random().toString(36).slice(2,7);while(id.length<5||usados.has(id))
  const secreto=crypto.randomUUID()
  ws.serializeAttachment({id,nombre:'',secreto})
  this.recordar(ws)
  ws.send(JSON.stringify({t:'hola',v:2,id,secreto,cupo:CUPO,jugadores:todos.filter(w=>w!==ws).map(w=>this.recordar(w)).filter(j=>j.nombre&&!j.expulsado).map(j=>({id:j.id,nombre:j.nombre,d:j.d,f:j.f}))}))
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
  j.ws.serializeAttachment({id:j.id,nombre:j.nombre,f:j.f,secreto:j.secreto,...(j.expulsado?{expulsado:true}:{})})
 }
 recibir(ws,texto,todos){
  if(ws.deserializeAttachment()?.expulsado)return true
  const j=this.recordar(ws),paso=this.frenar(j)
  if(!paso)return paso
  if(typeof texto!=='string'||texto.length>LARGO)return true
  let m;try{m=JSON.parse(texto)}catch{return true}
  if(!m||typeof m!=='object')return true
  if(m.t==='p'){
   if(!j.nombre||!Array.isArray(m.d)||m.d.length!==DATOS||!m.d.every(Number.isFinite))return true
   // La primera posición y la de parada llegan a todos: quien está lejos y quieto no vuelve a enviar.
   if(!j.d)j.aTodos=true
   j.d=m.d;j.nuevo=true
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
     o.expulsado=true;o.nuevo=false;o.debe=false;o.secreto=null
     this.guardar(o);this.gente.delete(w)
     if(o.nombre)this.avisar(o,JSON.stringify({t:'sale',de:o.id}),todos.filter(x=>x!==w&&x!==ws))
     try{w.close(1000,'Reconectado')}catch{}
    }
   }
   j.nombre=(typeof m.nombre==='string'?m.nombre:'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,MAX_NOMBRE)||'Jugador'
   this.guardar(j)
   if(!estaba)this.avisar(j,JSON.stringify({t:'entrar',de:j.id,nombre:j.nombre}),todos)
   return true
  }
  if(!j.nombre)return true
  if(m.t==='f'){
   j.f={ve:typeof m.ve==='string'?m.ve.slice(0,40):'',b:Number.isSafeInteger(m.b)&&m.b>=0?m.b:0,v:Number.isInteger(m.v)&&m.v>=0&&m.v<=100?m.v:100}
   this.guardar(j)
   this.avisar(j,JSON.stringify({t:'f',de:j.id,...j.f}),todos)
   return true
  }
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
  this.gente.delete(ws)
  if(j.nombre)this.avisar(j,JSON.stringify({t:'sale',de:j.id}),todos.filter(w=>w!==ws))
 }
}
