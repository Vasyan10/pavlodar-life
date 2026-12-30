// Voz por cercanía en Pavlodar (primera versión): audio WebRTC en malla sólo entre jugadores cercanos
// (hasta ALCANCE metros) que encendieron la voz. La señalización va por el WebSocket de la sala
// (mensajes voz y vs, servidor/src/plaza.js). Sólo STUN público gratuito, sin TURN: en algunas redes
// (NAT simétrico, cortafuegos estrictos) la conexión directa puede no establecerse.
// La voz está apagada por defecto; el micrófono se pide sólo al encenderla. Sin micrófono o sin permiso se puede escuchar.
import {tr} from './idioma.js'
import {telefono,tactil} from './telefono.js'

export const ALCANCE=36,CORTE=44,MAX_PARES=6
const STUN=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]
const REVISION_MS=400,REINTENTO_MS=6000,ESPERA_CONEXION_MS=15000

// 1 hasta 4 m, baja linealmente hasta 0 en ALCANCE.
export function volumenPorDistancia(d,alcance=ALCANCE){
 if(!Number.isFinite(d))return 0
 if(d<=4)return 1
 if(d>=alcance)return 0
 return 1-(d-4)/(alcance-4)
}

// candidatos: [{id,d,conectado}]. Entran los más cercanos dentro de ALCANCE; los ya conectados se mantienen hasta CORTE.
export function elegirVecinos(candidatos,max=MAX_PARES){
 return candidatos.filter(c=>c.d<=(c.conectado?CORTE:ALCANCE)).sort((a,b)=>a.d-b.d||(a.id<b.id?-1:1)).slice(0,max).map(c=>c.id)
}


export const TECLA_VOZ='N'
export function ignorarTeclaVoz(e,doc=globalThis.document){
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return true
 for(const n of [...(e.composedPath?.()||[]),e.target,doc?.activeElement]){
  if(!n||!n.matches)continue
  if(n.isContentEditable||n.matches('input,textarea,select,[contenteditable]:not([contenteditable="false"]),#tecladoMando,[role="textbox"]'))return true
 }
 return !!doc?.querySelector('#chat form:not([hidden]),#tecladoMando:not([hidden]),#help:not([hidden]),#otraPestana,#cuentaCaja')
}

export function crearVoz({hud,say}){
 const pulsarParaHablar=!(telefono||(tactil&&!globalThis.matchMedia?.('(any-pointer:fine)').matches))
 let activo=false,mudo=false,sinMicro=false,flujo=null,pidiendo=false,mantenida=false,alCambiar=null,ultimoCambio=''
 const silenciados=new Set(),nombresConocidos=new Map()
 let sesion=null,enviar=null,ultimoAviso=0,ultimaRevision=0
 const conVoz=new Set(),pares=new Map(),pendientes=new Map()
 let audioCtx=null,medidorPropio=null,hablandoPropio=false

 const caja=document.createElement('div')
 caja.id='vozCerca';caja.hidden=true
 caja.innerHTML=`<button type="button" class="vozPrincipal" aria-pressed="false"></button><button type="button" class="vozMudo" hidden></button><small class="vozEstado" hidden></small><span class="vozPulsar" hidden></span><div class="vozAudios" hidden></div>`
 const estilo=document.createElement('style')
 estilo.textContent=`#vozCerca{position:absolute;left:calc(var(--mx) + 118px);top:calc(var(--top) + 70px);z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:5px;max-width:440px;pointer-events:auto;font-size:12px}
  #vozCerca[hidden]{display:none}
  #vozCerca .vozPulsar{border-radius:16px;padding:6px 11px;background:#0b1518d9;color:#dfe9ec;font:650 12px system-ui;white-space:nowrap}
  #vozCerca .vozPulsar[hidden]{display:none}
  #vozCerca .vozPulsar.activo{background:#1f6f4ad9;color:#eafff1}
  #vozPausa[hidden]{display:none}
  #panel #vozPausa small{margin-top:5px;font-size:12px}
  #vozCerca button{border:0;border-radius:16px;padding:6px 11px;background:#0b1518d9;color:#dfe9ec;font:650 12px system-ui;cursor:pointer;box-shadow:0 2px 9px #0005;white-space:nowrap}
  #vozCerca .vozPrincipal[aria-pressed=true]{background:#1f6f4ad9;color:#eafff1}
  #vozCerca .vozPrincipal.habla{box-shadow:0 0 0 2px #7dff9b,0 2px 9px #0005}
  #vozCerca .vozMudo.mudo{background:#8a2b2bd9;color:#fff}
  #vozCerca small{flex-basis:100%;background:#0b1518d9;border-radius:9px;padding:3px 8px;color:#ffd9a0}
  #vozCerca small[hidden]{display:none}
  body:has(#tienda:not([hidden]),#ropa:not([hidden]),#ropero:not([hidden]),#taller:not([hidden]),#casa:not([hidden]),#charla:not([hidden]),#help:not([hidden]),#barrio:not([hidden]),#creditos:not([hidden]),#tecladoMando:not([hidden]),#finPartida:not([hidden])) #vozCerca{display:none!important}
  @media(pointer:coarse),(max-width:730px){
   #vozCerca{left:auto;right:var(--mx);top:calc(var(--top) + 172px);justify-content:flex-end;max-width:60vw}
   #vozCerca button{padding:8px 12px;font-size:13px}
   #vozCerca small{text-align:right}
  }
  @media(pointer:coarse) and (max-height:480px){#vozCerca{top:calc(var(--top) + 136px)}}`
 document.head.appendChild(estilo)
 hud.appendChild(caja)
 // Tras un clic el foco vuelve al juego para que WASD siga funcionando.
 caja.addEventListener('click',e=>{if(e.detail)e.target.closest?.('button')?.blur()})
 caja.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space')e.stopPropagation()})
 caja.addEventListener('pointerdown',e=>e.stopPropagation())
 const boton=caja.querySelector('.vozPrincipal'),botonMudo=caja.querySelector('.vozMudo'),estado=caja.querySelector('.vozEstado'),audios=caja.querySelector('.vozAudios')

 const pausaCaja=document.getElementById('panel')?document.createElement('div'):null
 if(pausaCaja){
  pausaCaja.id='vozPausa';pausaCaja.hidden=true
  pausaCaja.innerHTML='<button type="button" class="wide" aria-pressed="false"></button><small></small>'
  const cerrar=document.getElementById('close')
  if(cerrar)cerrar.after(pausaCaja);else document.getElementById('panel').prepend(pausaCaja)
  pausaCaja.querySelector('button').onclick=()=>{if(activo)apagar(true);else encender()}
 }
 function silenciado(id,nombre=''){
  nombre=nombre||pares.get(id)?.nombre||''
  if(nombre)nombresConocidos.set(id,nombre)
  else nombre=nombresConocidos.get(id)||''
  return silenciados.has('id:'+id)||!!nombre&&silenciados.has('n:'+nombre)
 }
 function alternarSilencio(id,nombre=''){
  const q=pares.get(id)
  nombre=nombre||q?.nombre||''
  if(silenciado(id,nombre)){
   silenciados.delete('id:'+id)
   if(nombre)silenciados.delete('n:'+nombre)
  }else silenciados.add(nombre?'n:'+nombre:'id:'+id)
  if(q){
   if(q.audio)q.audio.muted=silenciado(id,q.nombre)
   if(silenciado(id,q.nombre))q.habla=false
  }
  ultimoCambio=''
  pintar()
 }

 function pintar(){
  boton.setAttribute('aria-pressed',String(activo))
  const principal='🎙 '+(activo?tr('Voz: activada'):tr('Voz: desactivada'))
  const textoPrincipal=principal+(pulsarParaHablar&&!activo?' ['+TECLA_VOZ+']':'')
  if(boton.textContent!==textoPrincipal)boton.textContent=textoPrincipal
  boton.title=tr('Voz por cercanía: se oye a los jugadores a menos de {n} m',{n:ALCANCE})+(pulsarParaHablar?' · '+tr('Mantén {tecla} para hablar',{tecla:TECLA_VOZ}):'')
  botonMudo.hidden=!activo||sinMicro||pulsarParaHablar
  const pulsar=caja.querySelector('.vozPulsar')
  pulsar.hidden=!activo||sinMicro||!pulsarParaHablar
  const textoPulsar=activo&&!mudo?'🎙 '+tr('Transmitiendo'):'🎤 '+tr('Mantén {tecla} para hablar',{tecla:TECLA_VOZ})
  if(pulsar.textContent!==textoPulsar)pulsar.textContent=textoPulsar
  pulsar.classList.toggle('activo',activo&&!mudo)
  botonMudo.textContent=mudo?'🔇 '+tr('Micrófono apagado'):'🎤 '+tr('Micrófono encendido')
  botonMudo.classList.toggle('mudo',mudo)
  let texto=''
  if(activo&&sinMicro)texto=tr('Sin micrófono: solo escuchas')
  else if(activo){
   const hablan=[...pares.values()].filter(q=>q.habla).map(q=>q.nombre).filter(Boolean)
   if(hablan.length)texto=tr('Habla: {nombres}',{nombres:hablan.join(', ')})
   else if([...pares.values()].some(q=>q.fallo))texto=tr('No se pudo conectar la voz con un jugador cercano')
  }
  estado.hidden=!texto
  if(estado.textContent!==texto)estado.textContent=texto
  boton.classList.toggle('habla',activo&&hablandoPropio)
  if(pausaCaja){
   pausaCaja.hidden=!sesion
   const b=pausaCaja.querySelector('button'),h=pausaCaja.querySelector('small')
   const t=activo?tr('Apagar la voz'):tr('Activar la voz')
   if(b.textContent!=='🎙 '+t)b.textContent='🎙 '+t
   b.setAttribute('aria-pressed',String(activo))
   const texto=pulsarParaHablar?tr('Mantén {tecla} para hablar',{tecla:TECLA_VOZ}):''
   if(h.textContent!==texto)h.textContent=texto
   h.hidden=!texto
  }
  const firma=JSON.stringify([activo,mudo,sinMicro,!!sesion])
  if(firma!==ultimoCambio){ultimoCambio=firma;alCambiar?.()}
 }
 function soltarHabla(){
  mantenida=false
  if(!pulsarParaHablar)return
  const cambio=!mudo
  mudo=true
  for(const t of flujo?.getAudioTracks()||[])t.enabled=false
  hablandoPropio=false
  if(cambio)pintar()
 }
 pintar()
 boton.onclick=()=>{if(activo)apagar(true);else encender()}
 botonMudo.onclick=()=>{
  if(pulsarParaHablar)return
  mudo=!mudo
  for(const t of flujo?.getAudioTracks()||[])t.enabled=!mudo
  pintar()
 }

 function contexto(){
  if(!audioCtx)try{audioCtx=new (window.AudioContext||window.webkitAudioContext)()}catch{}
  if(audioCtx?.state==='suspended')audioCtx.resume().catch(()=>{})
  return audioCtx
 }
 function medidor(stream){
  const ctx=contexto();if(!ctx)return null
  try{
   const fuente=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser()
   an.fftSize=512;fuente.connect(an)
   return {an,datos:new Uint8Array(an.fftSize),fuente}
  }catch{return null}
 }
 function nivel(m){
  if(!m)return 0
  m.an.getByteTimeDomainData(m.datos)
  let s=0;for(const v of m.datos){const x=(v-128)/128;s+=x*x}
  return Math.sqrt(s/m.datos.length)
 }

 async function encender(){
  if(activo||pidiendo||!sesion)return
  pidiendo=true
  // El gesto del usuario permite luego reproducir el audio recibido.
  contexto()
  let motivo=''
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error('sin mediaDevices'),{name:'NotFoundError'})
   flujo=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})
  }catch(e){
   flujo=null
   motivo=e?.name==='NotAllowedError'||e?.name==='SecurityError'?tr('Sin acceso al micrófono: solo escuchas'):tr('Sin micrófono: solo escuchas')
  }
  pidiendo=false
  if(!sesion){for(const t of flujo?.getTracks()||[])t.stop();flujo=null;return}
  activo=true;mudo=pulsarParaHablar&&!mantenida;sinMicro=!flujo
  if(flujo){
   for(const t of flujo.getAudioTracks())t.enabled=!mudo
   medidorPropio=medidor(flujo)
  }
  enviar?.({t:'voz',on:1})
  say?.(motivo||tr('Voz activada: se oye a los jugadores cercanos'))
  ultimaRevision=0
  pintar()
 }
 function apagar(avisar){
  mantenida=false
  if(!activo)return
  for(const id of [...pares.keys()])cerrarPar(id,true)
  activo=false;hablandoPropio=false;conVoz.clear();pendientes.clear()
  for(const t of flujo?.getTracks()||[])t.stop()
  flujo=null;medidorPropio=null
  if(sesion)enviar?.({t:'voz',on:0})
  if(avisar)say?.(tr('Voz desactivada'))
  pintar()
 }

 function mandarSenal(id,d){if(sesion)enviar?.({t:'vs',a:id,d})}

 function crearPar(id,nombre){
  const pc=new RTCPeerConnection({iceServers:STUN})
  const q={id,nombre,pc,audio:null,medidor:null,pend:[],remoto:false,haciendoOferta:false,ignorado:false,cortes:false,habla:false,fallo:false,creado:performance.now(),reintentar:0,dist:0}
  pares.set(id,q)
  if(flujo)for(const t of flujo.getAudioTracks())pc.addTrack(t,flujo)
  else pc.addTransceiver('audio',{direction:'recvonly'})
  pc.onicecandidate=e=>{
   const c=e.candidate
   mandarSenal(id,{k:'i',c:c?{candidate:c.candidate,sdpMid:c.sdpMid,sdpMLineIndex:c.sdpMLineIndex,usernameFragment:c.usernameFragment}:null})
  }
  pc.ontrack=e=>{
   const stream=e.streams?.[0]||new MediaStream([e.track])
   if(!q.audio){
    const a=document.createElement('audio')
    a.autoplay=true;a.playsInline=true;a.setAttribute('playsinline','')
    audios.appendChild(a);q.audio=a
   }
   q.audio.srcObject=stream
   q.audio.muted=silenciado(id,q.nombre)
   q.audio.play?.().catch(()=>{})
   q.medidor=medidor(stream)
  }
  pc.onconnectionstatechange=()=>{
   if(pares.get(id)!==q)return
   if(pc.connectionState==='connected'){q.fallo=false;q.creado=performance.now()}
   if(pc.connectionState==='failed'){q.fallo=true;q.reintentar=performance.now()+REINTENTO_MS;cerrarPar(id,false,true)}
  }
  const cola=pendientes.get(id)
  if(cola){pendientes.delete(id);queueMicrotask(async()=>{for(const d of cola)await recibirSenal(id,d)})}
  return q
 }
 function cerrarPar(id,avisar,conservar=false){
  const q=pares.get(id);if(!q)return
  pares.delete(id)
  try{q.pc.onicecandidate=q.pc.ontrack=q.pc.onconnectionstatechange=null;q.pc.close()}catch{}
  if(q.audio){q.audio.srcObject=null;q.audio.remove()}
  try{q.medidor?.fuente.disconnect()}catch{}
  if(avisar)mandarSenal(id,{k:'b'})
  if(conservar)fallidos.set(id,q.reintentar)
 }
 const fallidos=new Map()

 async function ofrecer(q){
  try{
   q.haciendoOferta=true
   await q.pc.setLocalDescription(await q.pc.createOffer())
   mandarSenal(q.id,{k:'o',sdp:q.pc.localDescription.sdp})
  }catch(e){}finally{q.haciendoOferta=false}
 }

 // Negociación perfecta: el jugador con id menor es el cortés y cede ante una oferta simultánea.
 async function recibirSenal(de,d){
  if(!activo||!d||typeof d!=='object')return
  let q=pares.get(de)
  if(d.k==='b'){if(q)cerrarPar(de,false);pendientes.delete(de);return}
  if(!q){
   // Una oferta de alguien cercano que todavía no está entre nuestros pares: se acepta si hay sitio.
   if(d.k!=='o'||pares.size>=MAX_PARES)return
   q=crearPar(de,'')
  }
  const cortes=sesion<de
  try{
   if(d.k==='o'||d.k==='a'){
    if(typeof d.sdp!=='string')return
    const choque=d.k==='o'&&(q.haciendoOferta||q.pc.signalingState!=='stable')
    q.ignorado=!cortes&&choque
    if(q.ignorado)return
    if(choque)try{await q.pc.setLocalDescription({type:'rollback'})}catch{}
    await q.pc.setRemoteDescription({type:d.k==='o'?'offer':'answer',sdp:d.sdp})
    q.remoto=true
    for(const c of q.pend.splice(0))try{await q.pc.addIceCandidate(c)}catch{}
    if(d.k==='o'){
     await q.pc.setLocalDescription(await q.pc.createAnswer())
     mandarSenal(de,{k:'a',sdp:q.pc.localDescription.sdp})
    }
   }else if(d.k==='i'){
    const c=d.c&&typeof d.c.candidate==='string'?d.c:null
    if(!q.remoto){if(q.pend.length<64)q.pend.push(c);return}
    try{await q.pc.addIceCandidate(c)}catch(e){if(!q.ignorado)throw e}
   }
  }catch(e){}
 }

 function revisar(ahora,p,otros){
  const lista=[]
  for(const id of conVoz){
   const o=otros.get(id)
   if(!o||!o.listo)continue
   lista.push({id,d:Math.hypot(o.ahora.x-p.x,o.ahora.z-p.z),conectado:pares.has(id)})
  }
  for(const id of [...conVoz])if(!otros.has(id))conVoz.delete(id)
  const quiere=new Set(elegirVecinos(lista))
  for(const id of [...pares.keys()])if(!quiere.has(id))cerrarPar(id,true)
  for(const id of quiere){
   const espera=fallidos.get(id)
   if(pares.has(id))continue
   if(espera&&ahora<espera)continue
   fallidos.delete(id)
   const q=crearPar(id,otros.get(id)?.nombre||'')
   // Ofrece sólo uno de los dos para no duplicar: el de id menor.
   if(sesion<id)ofrecer(q)
  }
  for(const [id,q] of pares){
   q.nombre=otros.get(id)?.nombre||q.nombre
   if(q.audio)q.audio.muted=silenciado(id,q.nombre)
   const o=otros.get(id)
   q.dist=o?Math.hypot(o.ahora.x-p.x,o.ahora.z-p.z):CORTE
   if(q.audio)q.audio.volume=Math.max(0,Math.min(1,volumenPorDistancia(q.dist)))
   // Sin conexión en ESPERA_CONEXION_MS: se cierra y se vuelve a intentar más tarde.
   if(q.pc.connectionState!=='connected'&&ahora-q.creado>ESPERA_CONEXION_MS){fallidos.set(id,ahora+REINTENTO_MS);q.fallo=true;cerrarPar(id,true)}
  }
 }

 function medir(){
  if(!activo)return
  const antes=hablandoPropio
  hablandoPropio=!!flujo&&!mudo&&nivel(medidorPropio)>.035
  let cambio=antes!==hablandoPropio
  for(const q of pares.values()){
   const h=!silenciado(q.id,q.nombre)&&!!q.medidor&&q.pc.connectionState==='connected'&&nivel(q.medidor)>.02
   if(h!==q.habla){q.habla=h;cambio=true}
  }
  if(cambio)pintar()
 }

 window.addEventListener('keydown',e=>{
  if(e.code!=='Key'+TECLA_VOZ||!pulsarParaHablar||!sesion||ignorarTeclaVoz(e))return
  e.preventDefault()
  if(e.repeat||mantenida)return
  if(!activo){
   if(pidiendo)return
   mantenida=true
   encender()
   return
  }
  if(sinMicro||!flujo)return
  mantenida=true;mudo=false
  for(const t of flujo.getAudioTracks())t.enabled=true
  pintar()
 },true)
 window.addEventListener('keyup',e=>{if(e.code==='Key'+TECLA_VOZ)soltarHabla()},true)
 window.addEventListener('blur',soltarHabla)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)soltarHabla()})
 document.addEventListener('focusin',e=>{
  const n=e.target
  if(n?.isContentEditable||n?.matches?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),#tecladoMando,[role="textbox"]'))soltarHabla()
 },true)

 const api={
  pulsarParaHablar,soltarHabla,silenciado,alternarSilencio,
  alCambiar(fn){alCambiar=fn},
  alternar(){if(activo)apagar(true);else encender()},
  alternarMicro(){botonMudo.onclick()},
  vista:()=>({activo,mudo,sinMicro}),
  // Llamado en cada cuadro desde multijugador.js. id: nuestro id en la sala o null si no estamos dentro.
  actualizar(id,p,otros,mandar){
   enviar=mandar
   if(id!==sesion){
    // Entrada, salida o reconexión (id nuevo): se cierran los pares viejos y se vuelve a anunciar la voz.
    for(const k of [...pares.keys()])cerrarPar(k,false)
    pendientes.clear();conVoz.clear();fallidos.clear()
    soltarHabla()
    sesion=id
    if(sesion&&activo)enviar?.({t:'voz',on:1})
   }
   caja.hidden=!sesion
   if(pausaCaja&&pausaCaja.hidden===!!sesion)pintar()
   if(!sesion||!activo)return
   const ahora=performance.now()
   if(ahora-ultimaRevision>=REVISION_MS){ultimaRevision=ahora;revisar(ahora,p,otros)}
   else for(const [k,q] of pares){const o=otros.get(k);if(o&&q.audio)q.audio.volume=Math.max(0,Math.min(1,volumenPorDistancia(Math.hypot(o.ahora.x-p.x,o.ahora.z-p.z))))}
   if(ahora-ultimoAviso>=150){ultimoAviso=ahora;medir()}
  },
  recibir(m){
   if(typeof m.de!=='string')return
   if(m.t==='voz'){
    if(m.on)conVoz.add(m.de)
    else{conVoz.delete(m.de);cerrarPar(m.de,false);pendientes.delete(m.de)}
    ultimaRevision=0
    return
   }
   if(m.t==='vs'){
    if(!activo)return
    const q=pares.get(m.de)
    // Oferta que llega antes de que revisemos vecinos: se guarda y se atiende al crear el par.
    if(!q&&m.d?.k==='o'){recibirSenal(m.de,m.d);return}
    if(!q&&m.d?.k==='i'){const c=pendientes.get(m.de)||[];if(c.length<64)c.push(m.d);pendientes.set(m.de,c);return}
    recibirSenal(m.de,m.d)
   }
  },
  salio(id){conVoz.delete(id);cerrarPar(id,false);pendientes.delete(id);fallidos.delete(id)},
  reiniciar(){
   soltarHabla()
   for(const k of [...pares.keys()])cerrarPar(k,false)
   pendientes.clear();conVoz.clear();fallidos.clear();sesion=null;caja.hidden=true
   pintar()
  },
  // Para pruebas
  estado:()=>({activo,mudo,sinMicro,sesion,conVoz:[...conVoz],pares:[...pares.values()].map(q=>({id:q.id,estado:q.pc.connectionState,sig:q.pc.signalingState,ice:q.pc.iceConnectionState,volumen:q.audio?.volume??null,dist:q.dist,pistas:q.audio?.srcObject?.getAudioTracks().length||0}))})
 }
 // Sólo para pruebas locales (?servidor=ws://127.0.0.1:…)
 return api
}
