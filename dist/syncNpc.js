// Клиентская синхронизация NPC (этапы 0–1): протокол, серверное время/светофоры и машины.
// До получения hola с npc:1 модуль неактивен и игра работает точно как раньше.
import {enAutodromo,cruzaAutodromo} from './zonaAutodromo.js'
import {enCampoNpc,fijarAlfaNpc,limpiarTransicionNpc,esperarSalidaNpc} from './transicionNpc.js'
import {fijarFuenteTiempo} from './horaKazajstan.js'

const {sin,cos,abs,min,max,hypot,round,floor,atan2,PI}=Math

export const CELDA_M=256
export const RADIO_SUSCRIPCION_M=530
export const RETRASO_INTERP_MS=1200
export const MAX_EXTRAP_MS=500
export const UMBRAL_SALTO_M=8
export const INTERVALO_ENVIO_MS=1000
export const INTERVALO_VIDA_MS=2000
export const TTL_CELDA_MS=5000
export const INTERVALO_NQ_MS=5000
export const INTERVALO_NT_MS=60000
export const MAX_BYTES_PAQUETE=3600
export const TIPOS_SYNC_NPC=new Set(['nt','no','nu','nf','nm','nr','nz','nx'])

export function celdaDe(x,z){
 return round(x/CELDA_M)+'_'+round((z+115)/CELDA_M)
}

export function parsearCelda(a){
 if(typeof a!=='string')return null
 const p=a.split('_')
 if(p.length!==2)return null
 const i=Number(p[0]),j=Number(p[1])
 return Number.isInteger(i)&&Number.isInteger(j)?[i,j]:null
}

export function celdasEnRadio(x,z,radio=RADIO_SUSCRIPCION_M){
 const r=max(0,radio),sem=CELDA_M/2
 const i0=floor((x-r-sem)/CELDA_M),i1=floor((x+r+sem)/CELDA_M)+1
 const j0=floor((z+115-r-sem)/CELDA_M),j1=floor((z+115+r+sem)/CELDA_M)+1
 const out=[]
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const cx=i*CELDA_M,cz=j*CELDA_M-115
  const dx=max(0,abs(x-cx)-sem),dz=max(0,abs(z-cz)-sem)
  if(dx*dx+dz*dz<=r*r)out.push(i+'_'+j)
 }
 return out
}

export function deltaAngulo(a,b){
 let d=(b-a)%(PI*2)
 if(d>PI)d-=PI*2
 if(d<-PI)d+=PI*2
 return d
}

// Чистая выборка позы из буфера снимков: интерполяция с задержкой 1,2 с,
// экстраполяция не более 0,5 с и запрет заезда/пересечения автодрома АвтоЦОНа.
export function muestrearTrayectoria(muestras,tRender){
 if(!muestras||!muestras.length)return null
 const primero=muestras[0]
 if(tRender<=primero.ts){
  return {x:primero.x,z:primero.z,a:primero.a,v:primero.v,f:primero.f}
 }
 const ultimo=muestras[muestras.length-1]
 if(tRender>=ultimo.ts){
  const excede=tRender-ultimo.ts
  const dt=min(MAX_EXTRAP_MS,excede)/1000
  const x=ultimo.x+sin(ultimo.a)*ultimo.v*dt
  const z=ultimo.z-cos(ultimo.a)*ultimo.v*dt
  if(enAutodromo(x,z)||cruzaAutodromo(ultimo.x,ultimo.z,x,z)){
   return {x:ultimo.x,z:ultimo.z,a:ultimo.a,v:0,f:ultimo.f}
  }
  return {x,z,a:ultimo.a,v:excede>MAX_EXTRAP_MS?0:ultimo.v,f:ultimo.f}
 }
 for(let i=0;i<muestras.length-1;i++){
  const A=muestras[i],B=muestras[i+1]
  if(tRender>=A.ts&&tRender<=B.ts){
   const u=(tRender-A.ts)/max(1,B.ts-A.ts)
   const x=A.x+(B.x-A.x)*u,z=A.z+(B.z-A.z)*u
   const a=A.a+deltaAngulo(A.a,B.a)*u
   const v=A.v+(B.v-A.v)*u
   if(enAutodromo(x,z)||cruzaAutodromo(A.x,A.z,x,z)){
    return {x:A.x,z:A.z,a:A.a,v:0,f:A.f}
   }
   return {x,z,a,v,f:B.f}
  }
 }
 return {x:ultimo.x,z:ultimo.z,a:ultimo.a,v:0,f:ultimo.f}
}

export function modeloDeAuto(q){
 if(!q)return 'car_0'
 if(typeof q.real==='string'&&q.real)return q.real
 if(q.ambulancia)return 'ambulancia'
 if(q.bus)return 'bus'
 if(q.taxi)return 'taxi'
 return 'car_'+(q.id??0)
}

export function semillaDeAuto(q,indice=0){
 if(Number.isInteger(q?.seed))return q.seed
 return (indice*31+(q?.id||0)*7+(q?.taxi?3:0))&0xffff
}

// Синхронизация часов с сервером: 3 пробы nt при входе, затем 1 раз в 60 с;
// берётся оценка с минимальным RTT.
export function crearRelojServidor({enviar,ahoraLocal=()=>Date.now(),ahoraMono=()=>globalThis.performance?.now?.()??Date.now()}={}){
 let activo=false,offset=0,mejorRtt=Infinity,seq=0,rafagaRestante=0,ultimoEnvioMono=-Infinity
 const pendientes=new Map()

 function enviarProba(){
  if(!activo||typeof enviar!=='function')return
  const c=++seq,tEnvio=ahoraLocal(),mEnvio=ahoraMono()
  pendientes.set(c,{tEnvio,mEnvio})
  if(pendientes.size>8){
   const primero=pendientes.keys().next().value
   pendientes.delete(primero)
  }
  ultimoEnvioMono=mEnvio
  enviar({t:'nt',c})
 }

 function iniciar(nowServidor){
  activo=true;mejorRtt=Infinity;pendientes.clear()
  if(Number.isFinite(nowServidor))offset=nowServidor-ahoraLocal()
  rafagaRestante=3
  ultimoEnvioMono=-Infinity
  enviarProba()
  rafagaRestante--
 }

 function detener(){
  activo=false;rafagaRestante=0;pendientes.clear();mejorRtt=Infinity
 }

 function recibir(m){
  if(!activo||!m||m.t!=='nt'||!Number.isFinite(m.now))return false
  const reg=pendientes.get(m.c)
  if(!reg)return false
  pendientes.delete(m.c)
  const tRecibo=ahoraLocal(),mRecibo=ahoraMono()
  const rtt=max(0,mRecibo-reg.mEnvio)
  const est=m.now-(reg.tEnvio+tRecibo)/2
  if(rtt<=mejorRtt){
   mejorRtt=rtt;offset=est
  }else if(mejorRtt<Infinity&&rtt<mejorRtt*1.5){
   offset=offset*.7+est*.3
  }
  return true
 }

 function actualizar(){
  if(!activo)return
  const m=ahoraMono()
  if(rafagaRestante>0&&m-ultimoEnvioMono>=250){
   rafagaRestante--
   enviarProba()
  }else if(rafagaRestante===0&&m-ultimoEnvioMono>=INTERVALO_NT_MS){
   mejorRtt=Infinity
   enviarProba()
  }
 }

 const serverNow=()=>ahoraLocal()+offset
 const serverSec=()=>serverNow()/1000

 return {
  iniciar,detener,recibir,actualizar,serverNow,serverSec,
  get activo(){return activo},
  get offset(){return offset},
  get mejorRtt(){return mejorRtt},
 }
}

function tieneParametroAhora(){
 try{
  const v=globalThis.location?.search&&new URLSearchParams(globalThis.location.search).get('ahora')
  return !!(v&&Number.isFinite(Date.parse(v)))
 }catch{return false}
}

function poseValida(p){
 return Array.isArray(p)&&p.length>=5&&p.slice(0,5).every(Number.isFinite)
}

function poseCompacta(q){
 const f=(q.enParada?1:0)|(q.recogiendo?2:0)|(q.emergencia?4:0)
 return [+q.x.toFixed(1),+q.z.toFixed(1),+q.a.toFixed(2),+(q.marcha||0).toFixed(1),f]
}

function cambioSignificativo(a,b){
 if(!a||!b)return true
 return abs(a[0]-b[0])>.15||abs(a[1]-b[1])>.15||abs(deltaAngulo(a[2],b[2]))>.03||abs(a[3]-b[3])>.3||a[4]!==b[4]
}

export function crearSyncNpc({
 p,movilidad=null,traffic=[],ubicarAuto,
 autosCirculando=()=>new Map(),
 liberarAutoLocal=()=>{},
 adoptarAutoLocal=()=>false,
 retirarAutoRemoto=()=>{},
 enviar=()=>{},
 otrosJugadores=()=>[],
 cargando=()=>false,
 ahoraLocal=()=>Date.now(),
 ahoraMono=()=>globalThis.performance?.now?.()??Date.now(),
 esPavlodar=true,
}={}){
 const reloj=crearRelojServidor({enviar,ahoraLocal,ahoraMono})
 let activo=false,miId=null,boot='',listoTerreno=false,pestanaActiva=true
 let seq=0,idContador=0,ultimoEnvioMono=-Infinity,ultimoNsActivo=null
 let horaOverride=false
 let vecinos=[]

 const celdas=new Map()
 const locales=new Map()
 const localPorAuto=new WeakMap()
 const remotos=new Map()
 const buffersNf=new Map()
 const ultimoNq=new Map()

 function enviarNs(forzar=false){
  if(!activo||!listoTerreno)return
  if(!forzar&&ultimoNsActivo===pestanaActiva)return
  ultimoNsActivo=pestanaActiva
  enviar({t:'ns',v:1,active:pestanaActiva})
 }

 function aplicarReloj(encender){
  if(encender){
   movilidad?.fijarRelojServidor?.(()=>reloj.serverSec())
   if(!tieneParametroAhora()){
    fijarFuenteTiempo(()=>reloj.serverNow())
    horaOverride=true
   }
  }else{
   movilidad?.fijarRelojServidor?.(null)
   if(horaOverride){fijarFuenteTiempo(null);horaOverride=false}
  }
 }

 function elegirAutoLibre(modelo){
  let respaldo=null
  for(const q of traffic){
   if(!q||q===p?.seat||q.remotoNpc||q.desplazado===true||localPorAuto.has(q))continue
   if(autosCirculando().has(q)||q.obj?.visible)continue
   if(q.ambulancia&&modelo!=='ambulancia')continue
   if(q.bus&&modelo!=='bus')continue
   if(modeloDeAuto(q)===modelo)return q
   if(!respaldo&&!q.bus&&!q.ambulancia)respaldo=q
  }
  return respaldo
 }

 function soltarAutoRemoto(reg,inmediato=false){
  const q=reg.car
  if(!q){remotos.delete(reg.id);return}
  if(inmediato||!p||esperarSalidaNpc(q,p,cargando())){
   q.remotoNpc=false
   q.syncId=null
   retirarAutoRemoto(q)
   reg.car=null
   remotos.delete(reg.id)
  }else{
   reg.saliendo=true
  }
 }

 function empujarMuestra(reg,muestra){
  const prev=reg.muestras[reg.muestras.length-1]
  if(prev){
   if(muestra.ts<prev.ts)return
   if(enAutodromo(muestra.x,muestra.z)||cruzaAutodromo(prev.x,prev.z,muestra.x,muestra.z))return
   if(muestra.ts===prev.ts){reg.muestras[reg.muestras.length-1]=muestra;return}
  }else if(enAutodromo(muestra.x,muestra.z))return
  reg.muestras.push(muestra)
  if(reg.muestras.length>8)reg.muestras.shift()
 }

 function crearOActualizarRemoto(cellKey,e,item,ts,inicial){
  if(!item||typeof item.id!=='string'||item.k!=='car'||!poseValida(item.p))return
  const [x,z,a,v,f]=item.p
  if(enAutodromo(x,z))return
  const loc=locales.get(item.id)
  if(loc&&loc.car){
   liberarAutoLocal(loc.car)
   localPorAuto.delete(loc.car)
   locales.delete(item.id)
   const q=loc.car
   q.remotoNpc=true;q.syncId=item.id
   remotos.set(item.id,{
    id:item.id,cell:cellKey,e,k:'car',m:item.m||loc.m,seed:item.seed??loc.seed,
    muestras:[{ts,x,z,a,v,f}],car:q,x:q.x,z:q.z,a:q.a,v:q.marcha||v,f,
    ultimoMs:ahoraMono(),saliendo:false,fadeMove:null,
   })
   return
  }
  const reg=remotos.get(item.id)
  if(reg){
   reg.cell=cellKey;reg.e=e;reg.saliendo=false;reg.ultimoMs=ahoraMono()
   if(reg.car&&reg.car.salidaNpc)reg.car.salidaNpc=false
   empujarMuestra(reg,{ts,x,z,a,v,f})
   return
  }
  const q=elegirAutoLibre(item.m)
  if(!q)return
  q.remotoNpc=true;q.syncId=item.id;q.exterior=true;q.inactivo=false;q.reincorporar=false
  limpiarTransicionNpc(q)
  ubicarAuto(q,x,z,a)
  q.marcha=v
  if(q.obj)q.obj.visible=true
  if(!inicial&&p&&enCampoNpc(x,z,p))fijarAlfaNpc(q,0)
  remotos.set(item.id,{
   id:item.id,cell:cellKey,e,k:'car',m:item.m||modeloDeAuto(q),seed:item.seed??0,
   muestras:[{ts,x,z,a,v,f}],car:q,x,z,a,v,f,
   ultimoMs:ahoraMono(),saliendo:false,fadeMove:null,
  })
 }

 function promoverRemotoALocal(reg,cellKey,e){
  const q=reg.car
  remotos.delete(reg.id)
  if(!q||enAutodromo(q.x,q.z)){
   if(q){q.remotoNpc=false;q.syncId=null;retirarAutoRemoto(q)}
   return
  }
  q.remotoNpc=false;q.syncId=reg.id
  const ok=adoptarAutoLocal(q,reg.x,reg.z,reg.a,reg.v)
  if(!ok){
   q.syncId=null;retirarAutoRemoto(q);return
  }
  const pose=poseCompacta(q)
  locales.set(reg.id,{id:reg.id,car:q,cell:cellKey,e,k:'car',m:reg.m,seed:reg.seed,ultimoPose:pose,pendMove:false})
  localPorAuto.set(q,reg.id)
 }

 function degradarLocalARemoto(loc,cellKey,e){
  const q=loc.car
  locales.delete(loc.id)
  if(!q)return
  localPorAuto.delete(q)
  liberarAutoLocal(q)
  q.remotoNpc=true;q.syncId=loc.id
  const ts=reloj.serverNow()
  const [x,z,a,v,f]=poseCompacta(q)
  remotos.set(loc.id,{
   id:loc.id,cell:cellKey,e,k:'car',m:loc.m,seed:loc.seed,
   muestras:[{ts,x,z,a,v,f}],car:q,x,z,a,v,f,
   ultimoMs:ahoraMono(),saliendo:false,fadeMove:null,
  })
 }

 function aplicarSnapshot(a,e,ts,lista){
  const info=celdas.get(a)
  if(!info||e<info.e)return
  info.e=e;info.ultimoMs=ahoraMono();info.esperandoSnap=false
  const soyDueno=info.owner===miId
  const vistos=new Set()
  const inicial=cargando()
  for(const item of lista){
   if(!item||typeof item.id!=='string'||item.k!=='car'||!poseValida(item.p))continue
   if(enAutodromo(item.p[0],item.p[1]))continue
   vistos.add(item.id)
   if(soyDueno){
    if(locales.has(item.id)){
     locales.get(item.id).e=e;locales.get(item.id).cell=a;continue
    }
    const rem=remotos.get(item.id)
    if(rem){promoverRemotoALocal(rem,a,e);continue}
    const q=elegirAutoLibre(item.m)
    if(!q)continue
    const [x,z,ang,v]=item.p
    q.remotoNpc=false;q.syncId=item.id;q.exterior=true;q.inactivo=false;q.reincorporar=false
    limpiarTransicionNpc(q)
    ubicarAuto(q,x,z,ang)
    if(q.obj)q.obj.visible=true
    if(!inicial&&p&&enCampoNpc(x,z,p))fijarAlfaNpc(q,0)
    if(adoptarAutoLocal(q,x,z,ang,v)){
     locales.set(item.id,{id:item.id,car:q,cell:a,e,k:'car',m:item.m||modeloDeAuto(q),seed:item.seed??0,ultimoPose:poseCompacta(q),pendMove:false})
     localPorAuto.set(q,item.id)
    }else{
     q.syncId=null;retirarAutoRemoto(q)
    }
   }else{
    crearOActualizarRemoto(a,e,item,ts,inicial)
   }
  }
  if(!soyDueno){
   for(const reg of [...remotos.values()]){
    if(reg.cell===a&&!vistos.has(reg.id))soltarAutoRemoto(reg,inicial)
   }
  }
 }

 function enviarSnapshotCelda(cellKey){
  const info=celdas.get(cellKey)
  if(!info||info.owner!==miId)return
  const items=[]
  sincronizarLocalesConTransito()
  for(const loc of locales.values()){
   if(loc.cell!==cellKey||!loc.car||loc.pendMove)continue
   if(enAutodromo(loc.car.x,loc.car.z))continue
   const pPose=poseCompacta(loc.car)
   loc.ultimoPose=pPose
   items.push({id:loc.id,k:loc.k,m:loc.m,seed:loc.seed,p:pPose})
  }
  const s=++seq,ts=round(reloj.serverNow())
  const partes=[]
  let actual=[]
  for(const it of items){
   actual.push(it)
   const prueba={t:'nf',boot,a:cellKey,e:info.e,s,ts,part:partes.length,last:false,n:actual}
   if(actual.length>1&&JSON.stringify(prueba).length>MAX_BYTES_PAQUETE){
    actual.pop()
    partes.push(actual)
    actual=[it]
   }
  }
  partes.push(actual)
  for(let i=0;i<partes.length;i++){
   enviar({t:'nf',boot,a:cellKey,e:info.e,s,ts,part:i,last:i===partes.length-1,n:partes[i]})
  }
 }

 function sincronizarLocalesConTransito(){
  const circ=autosCirculando()
  const porCelda=new Map()
  const asegurar=a=>{
   let b=porCelda.get(a)
   if(!b){b={add:[],u:[],move:[],del:[]};porCelda.set(a,b)}
   return b
  }

  for(const [id,loc] of [...locales]){
   const q=loc.car
   const info=celdas.get(loc.cell)
   if(!info||info.owner!==miId){
    degradarLocalARemoto(loc,loc.cell,info?.e??loc.e)
    continue
   }
   loc.e=info.e
   if(!q||!circ.has(q)||q.remotoNpc||q===p?.seat||enAutodromo(q.x,q.z)){
    asegurar(loc.cell).del.push(id)
    if(q){localPorAuto.delete(q);q.syncId=null}
    locales.delete(id)
    continue
   }
   if(loc.pendMove)continue
   const nuevaCelda=celdaDe(q.x,q.z)
   const pose=poseCompacta(q)
   if(nuevaCelda!==loc.cell){
    asegurar(loc.cell).move.push({id,to:nuevaCelda,p:pose})
    loc.ultimoPose=pose
    const dest=celdas.get(nuevaCelda)
    if(dest&&dest.owner===miId){
     loc.cell=nuevaCelda;loc.e=dest.e
    }else{
     loc.pendMove=true
     degradarLocalARemoto(loc,nuevaCelda,dest?.e??loc.e)
    }
    continue
   }
   if(cambioSignificativo(loc.ultimoPose,pose)){
    loc.ultimoPose=pose
    asegurar(loc.cell).u.push([id,...pose])
   }
  }

  let idx=0
  for(const q of circ.keys()){
   idx++
   if(!q||q.remotoNpc||q===p?.seat||localPorAuto.has(q))continue
   if(enAutodromo(q.x,q.z))continue
   const cellKey=celdaDe(q.x,q.z)
   const info=celdas.get(cellKey)
   if(!info||info.owner!==miId)continue
   const id=q.syncId||(boot+'-'+info.e+'-'+(++idContador))
   q.syncId=id
   const m=modeloDeAuto(q),seed=semillaDeAuto(q,idx),pose=poseCompacta(q)
   locales.set(id,{id,car:q,cell:cellKey,e:info.e,k:'car',m,seed,ultimoPose:pose,pendMove:false})
   localPorAuto.set(q,id)
   asegurar(cellKey).add.push({id,k:'car',m,seed,p:pose})
  }
  return porCelda
 }

 function enviarCambiosSiToca(){
  const ahora=ahoraMono()
  if(ahora-ultimoEnvioMono<INTERVALO_ENVIO_MS)return
  const conOtros=[]
  for(const [a,info] of celdas)if(info.owner===miId&&info.otros)conOtros.push([a,info])
  const cambios=sincronizarLocalesConTransito()
  if(!conOtros.length)return

  const bloques=[]
  for(const [a,info] of conOtros){
   const b=cambios.get(a)
   if(b&&(b.add.length||b.u.length||b.move.length||b.del.length)){
    const blk={a,e:info.e}
    if(b.add.length)blk.add=b.add
    if(b.u.length)blk.u=b.u
    if(b.move.length)blk.move=b.move
    if(b.del.length)blk.del=b.del
    bloques.push(blk)
   }
  }
  if(!bloques.length){
   if(ahora-ultimoEnvioMono<INTERVALO_VIDA_MS)return
   ultimoEnvioMono=ahora
   enviar({t:'nu',boot,s:++seq,ts:round(reloj.serverNow()),c:conOtros.map(([a,info])=>({a,e:info.e}))})
   return
  }
  ultimoEnvioMono=ahora
  const ts=round(reloj.serverNow())
  let lote=[]
  for(const blk of bloques){
   lote.push(blk)
   const pkt={t:'nu',boot,s:seq+1,ts,c:lote}
   if(lote.length>1&&JSON.stringify(pkt).length>MAX_BYTES_PAQUETE){
    lote.pop()
    enviar({t:'nu',boot,s:++seq,ts,c:lote})
    lote=[blk]
   }
  }
  if(lote.length)enviar({t:'nu',boot,s:++seq,ts,c:lote})
 }

 function actualizarRemotos(dt){
  const tRender=reloj.serverNow()-RETRASO_INTERP_MS
  const kSuave=1-Math.exp(-dt*10)
  for(const reg of [...remotos.values()]){
   const q=reg.car
   if(!q){remotos.delete(reg.id);continue}
   if(reg.saliendo){
    if(!p||esperarSalidaNpc(q,p,cargando())){
     q.remotoNpc=false;q.syncId=null;retirarAutoRemoto(q);reg.car=null;remotos.delete(reg.id)
    }
    continue
   }
   const pose=muestrearTrayectoria(reg.muestras,tRender)
   if(!pose)continue
   if(enAutodromo(pose.x,pose.z))continue

   if(reg.fadeMove){
    if((q.alfaNpc??1)<=.02){
     reg.x=pose.x;reg.z=pose.z;reg.a=pose.a;reg.v=pose.v
     q.salidaNpc=false
     ubicarAuto(q,reg.x,reg.z,reg.a)
     q.marcha=reg.v
     reg.fadeMove=null
    }
    continue
   }

   const dist=hypot(pose.x-reg.x,pose.z-reg.z)
   if(dist<=UMBRAL_SALTO_M){
    reg.x+=(pose.x-reg.x)*kSuave
    reg.z+=(pose.z-reg.z)*kSuave
    reg.a+=deltaAngulo(reg.a,pose.a)*kSuave
    reg.v=pose.v;reg.f=pose.f
   }else if(!p||!enCampoNpc(reg.x,reg.z,p)&&!enCampoNpc(pose.x,pose.z,p)){
    reg.x=pose.x;reg.z=pose.z;reg.a=pose.a;reg.v=pose.v;reg.f=pose.f
   }else{
    reg.fadeMove=pose
    q.salidaNpc=true
    continue
   }
   if(enAutodromo(reg.x,reg.z)||cruzaAutodromo(q.x,q.z,reg.x,reg.z))continue
   ubicarAuto(q,reg.x,reg.z,reg.a)
   q.marcha=reg.v
   if(q.obj)q.obj.visible=true
  }
 }

 function revisarCeldasVencidas(){
  const ahora=ahoraMono()
  const pedir=[]
  for(const [a,info] of celdas){
   if(!info.owner||info.owner===miId)continue
   if(ahora-info.ultimoMs>TTL_CELDA_MS&&ahora-(ultimoNq.get(a)??-Infinity)>=INTERVALO_NQ_MS){
    ultimoNq.set(a,ahora)
    pedir.push(a)
   }
  }
  if(pedir.length)enviar({t:'nq',a:pedir})
 }

 function desactivar(){
  activo=false;miId=null;boot='';ultimoNsActivo=null
  reloj.detener()
  aplicarReloj(false)
  for(const reg of [...remotos.values()]){
   const q=reg.car
   if(q){q.remotoNpc=false;q.syncId=null;retirarAutoRemoto(q)}
  }
  remotos.clear()
  for(const loc of locales.values()){
   if(loc.car){localPorAuto.delete(loc.car);loc.car.syncId=null}
  }
  locales.clear();celdas.clear();buffersNf.clear();ultimoNq.clear()
 }

 function recibir(m){
  if(!esPavlodar||!m||typeof m.t!=='string')return false
  if(m.t==='desconectar'){desactivar();return true}
  if(m.t==='hola'){
   if(m.npc!==1){desactivar();return false}
   desactivar()
   activo=true
   miId=m.id||null
   boot=typeof m.boot==='string'&&m.boot?m.boot:'b0'
   reloj.iniciar(m.now)
   aplicarReloj(true)
   if(listoTerreno)enviarNs(true)
   return true
  }
  if(!activo)return false
  if(m.t==='nt')return reloj.recibir(m)
  if(m.t==='nz'){
   if(typeof m.boot==='string'&&m.boot)boot=m.boot
   celdas.clear();buffersNf.clear()
   ultimoNsActivo=null
   enviarNs(true)
   return true
  }
  if(m.boot&&m.boot!==boot)return true
  if(m.t==='no'){
   if(Array.isArray(m.cells)){
    for(const item of m.cells){
     if(!Array.isArray(item)||typeof item[0]!=='string')continue
     const [a,owner,e,otros]=item
     if(!Number.isInteger(e))continue
     const prev=celdas.get(a)
     if(prev&&e<prev.e)continue
     const eraMia=prev?.owner===miId
     const esMia=owner===miId
     celdas.set(a,{owner:owner??null,e,otros:otros===undefined?true:!!otros,ultimoMs:ahoraMono(),esperandoSnap:!esMia})
     if(esMia&&!eraMia){
      for(const reg of [...remotos.values()])if(reg.cell===a)promoverRemotoALocal(reg,a,e)
     }else if(eraMia&&!esMia){
      for(const loc of [...locales.values()])if(loc.cell===a)degradarLocalARemoto(loc,a,e)
     }
    }
   }
   if(Array.isArray(m.drop)){
    for(const a of m.drop){
     celdas.delete(a);buffersNf.delete(a)
     for(const reg of [...remotos.values()])if(reg.cell===a)soltarAutoRemoto(reg,false)
     for(const loc of [...locales.values()])if(loc.cell===a){
      if(loc.car){localPorAuto.delete(loc.car);loc.car.syncId=null}
      locales.delete(loc.id)
     }
    }
   }
   return true
  }
  if(m.t==='nr'){
   if(Array.isArray(m.a))for(const a of m.a)enviarSnapshotCelda(a)
   return true
  }
  if(m.t==='nf'){
   if(typeof m.a!=='string'||!Number.isInteger(m.e)||!Array.isArray(m.n))return true
   const part=Number.isInteger(m.part)?m.part:0
   const s=Number.isInteger(m.s)?m.s:0
   const ts=Number.isFinite(m.ts)?m.ts:reloj.serverNow()
   if(part===0&&m.last===true){
    buffersNf.delete(m.a)
    aplicarSnapshot(m.a,m.e,ts,m.n)
    return true
   }
   let buf=buffersNf.get(m.a)
   if(!buf||buf.e!==m.e||buf.s!==s){
    buf={e:m.e,s,ts,partes:new Map(),ultimoPart:null}
    buffersNf.set(m.a,buf)
   }
   buf.partes.set(part,m.n)
   if(m.last===true)buf.ultimoPart=part
   if(buf.ultimoPart!==null&&buf.partes.size===buf.ultimoPart+1){
    const todo=[]
    for(let i=0;i<=buf.ultimoPart;i++)todo.push(...(buf.partes.get(i)||[]))
    buffersNf.delete(m.a)
    aplicarSnapshot(m.a,buf.e,buf.ts,todo)
   }
   return true
  }
  if(m.t==='nu'){
   if(m.de===miId||!Array.isArray(m.c))return true
   const ts=Number.isFinite(m.ts)?m.ts:reloj.serverNow()
   const inicial=cargando()
   for(const blk of m.c){
    if(!blk||typeof blk.a!=='string'||!Number.isInteger(blk.e))continue
    const info=celdas.get(blk.a)
    if(!info||info.owner===miId||blk.e<info.e)continue
    info.e=blk.e;info.ultimoMs=ahoraMono()
    if(Array.isArray(blk.add)){
     for(const item of blk.add)crearOActualizarRemoto(blk.a,blk.e,item,ts,inicial)
    }
    if(Array.isArray(blk.u)){
     for(const u of blk.u){
      if(!Array.isArray(u)||u.length<6||typeof u[0]!=='string')continue
      const [id,x,z,a,v,f]=u
      if(![x,z,a,v,f].every(Number.isFinite)||enAutodromo(x,z))continue
      const reg=remotos.get(id)
      if(!reg)continue
      reg.cell=blk.a;reg.e=blk.e;reg.ultimoMs=ahoraMono()
      empujarMuestra(reg,{ts,x,z,a,v,f})
     }
    }
    if(Array.isArray(blk.del)){
     for(const id of blk.del){
      const reg=remotos.get(id)
      if(reg)soltarAutoRemoto(reg,inicial)
     }
    }
   }
   return true
  }
  if(m.t==='nm'){
   if(typeof m.a!=='string'||!Number.isInteger(m.e)||!m.n||typeof m.n.id!=='string')return true
   if(m.n.k!=='car'||!poseValida(m.n.p)||enAutodromo(m.n.p[0],m.n.p[1]))return true
   const info=celdas.get(m.a)
   if(!info||m.e<info.e)return true
   info.e=m.e;info.ultimoMs=ahoraMono()
   const ts=Number.isFinite(m.ts)?m.ts:reloj.serverNow()
   const soyDueno=info.owner===miId
   if(soyDueno){
    if(locales.has(m.n.id)){
     const loc=locales.get(m.n.id)
     loc.cell=m.a;loc.e=m.e;loc.pendMove=false
     return true
    }
    const rem=remotos.get(m.n.id)
    if(rem){
     empujarMuestra(rem,{ts,x:m.n.p[0],z:m.n.p[1],a:m.n.p[2],v:m.n.p[3],f:m.n.p[4]})
     promoverRemotoALocal(rem,m.a,m.e)
     return true
    }
    aplicarSnapshot(m.a,m.e,ts,[m.n])
   }else{
    crearOActualizarRemoto(m.a,m.e,m.n,ts,cargando())
   }
   return true
  }
  return false
 }

 function puedeGenerar(x,z){
  if(!activo)return true
  if(enAutodromo(x,z))return false
  const info=celdas.get(celdaDe(x,z))
  return !!info&&info.owner===miId
 }

 function marcarTerrenoListo(){
  if(listoTerreno)return
  listoTerreno=true
  enviarNs(true)
 }

 function fijarPestanaActiva(activa){
  const v=!!activa
  if(pestanaActiva===v)return
  pestanaActiva=v
  enviarNs(false)
 }

 function actualizar(dt){
  if(!activo)return
  vecinos=otrosJugadores().filter(o=>!p||hypot(o.x-p.x,o.z-p.z)<800)
  reloj.actualizar()
  actualizarRemotos(max(0,dt||0))
  enviarCambiosSiToca()
  revisarCeldasVencidas()
 }

 return {
  recibir,actualizar,puedeGenerar,marcarTerrenoListo,fijarPestanaActiva,desactivar,
  get activo(){return activo},
  get miId(){return miId},
  get boot(){return boot},
  get reloj(){return reloj},
  get celdas(){return celdas},
  get locales(){return locales},
  get remotos(){return remotos},
  get otrosJugadores(){return vecinos},
 }
}
