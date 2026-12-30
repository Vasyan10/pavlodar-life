// Личные (гаражные) машины в онлайне: стоянка после выхода, видимость всем,
// выбор места по двери, пересадка за свободный руль (U + сенсорная кнопка) и вождение гостями (включая Grandeur).
import {capacidadVehiculo,desplazamientoAsiento,rangoAbordaje,tipoVehiculo} from './asientos.js'
import {AUTO_DUENO,esVehiculoDueno,rendimientoPersonal} from './garajeConfig.js'
import {tr} from './idioma.js'

const {sin,cos,hypot,abs}=Math
const TIMEOUT_PEDIDO_MS=5000

function stubObj(){
 return {
  visible:true,
  rotation:{x:0,y:0,z:0},
  position:{x:0,y:0,z:0},
  matrixWorld:{decompose(pos,quat,scale){pos?.set?.(0,0,0);quat?.set?.(0,0,0,1);scale?.set?.(1,1,1)}},
  updateMatrixWorld(){},
 }
}

// Дверь водителя (левый руль): +lateral вправо, -lateral влево (водительская сторона), +long вперёд.
export function esLadoConductor(auto,px,pz){
 if(!auto)return false
 const dx=px-auto.x,dz=pz-auto.z
 const lateral=dx*cos(auto.a)+dz*sin(auto.a)
 const longitudinal=dx*sin(auto.a)-dz*cos(auto.a)
 return lateral<-.2&&longitudinal>-.85
}

export function crearAutosPropios({
 p,piso,blocked,say,hud,enviar,obtenerOtros,obtenerYo,
 crearMovil,obtenerAutoLocal,ubicarAuto,
 alConducirAjeno,alSoltarAjeno,alCambiarPasajero,
 tieneLicencia=()=>true,
 registrarFuenteDejados=null,
}){
 // "duenoId:cid" -> { key, dueno, cid, nombre, ve, x, z, n, a, pid, cupo, cerrado, movil, asientos: Map<playerId, seatIdx>, conductorId }
 const autos=new Map()
 const normCid=c=>typeof c==='string'&&c?c:'default'
 const claveAuto=(dueno,cid)=>dueno+':'+normCid(cid)
 function buscarAuto(dueno,cid){
  if(!dueno)return null
  if(cid){const exacto=autos.get(claveAuto(dueno,cid));if(exacto)return exacto}
  const def=autos.get(claveAuto(dueno,'default'))
  if(def&&!cid)return def
  for(const a of autos.values())if(a.dueno===dueno&&(!cid||a.cid===cid))return a
  return null
 }
 let miAsiento=null // { dueno, cid, asiento, ve, cupo, seatObj, ajenoObj }
 let pendiente=null // { dueno, cid, asiento, hasta }
 let ultimoHud=''
 let ultimoBtnVolante=''
 let listaDejados=[]
 registrarFuenteDejados?.(()=>listaDejados)

 // Сенсорная кнопка пересадки за свободный руль из салона
 let botonVolante=null
 if(hud&&typeof document!=='undefined'){
  botonVolante=document.createElement('button')
  botonVolante.id='botonVolante'
  botonVolante.type='button'
  botonVolante.hidden=true
  botonVolante.style.cssText='position:fixed;left:50%;bottom:132px;transform:translateX(-50%);pointer-events:auto;z-index:18;padding:8px 16px;border-radius:999px;background:#102933eb;color:#9fe6ff;border:1px solid #4fc3ff88;font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 4px 16px #0007;cursor:pointer'
  botonVolante.textContent=tr('Pasar al volante')
  botonVolante.onclick=()=>pasarAlVolante()
  hud.appendChild(botonVolante)
 }

 function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

 function poseDe(auto){
  if(!auto)return null
  const yo=obtenerYo()
  if(auto.conductorId===yo&&p.seat&&!p.seat.pasajeroOnline){
   return {x:p.seat.x??p.x,z:p.seat.z??p.z,n:p.seat.nivel??piso?.offset??0,a:p.seat.a??p.a,v:p.v||0}
  }
  if(auto.conductorId){
   const drv=obtenerOtros().get(auto.conductorId)
   if(drv?.listo)return {x:drv.ahora.x,z:drv.ahora.z,n:drv.ahora.n||0,a:drv.ahora.a,v:Number.isFinite(drv.meta?.v)?drv.meta.v:(drv.ahora.v||0)}
  }
  return {x:auto.x,z:auto.z,n:auto.n||0,a:auto.a||0,v:0}
 }

 function obtenerObj3D(auto){
  if(!auto)return stubObj()
  const yo=obtenerYo()
  if(auto.dueno===yo){
   const loc=obtenerAutoLocal?.(auto.cid)
   if(loc?.obj)return loc.obj
  }
  if(auto.movil?.obj)return auto.movil.obj
  return stubObj()
 }

 function asegurarMovil(auto){
  const yo=obtenerYo()
  // Своя машина уже существует в мире как autoActivo (garaje.js) — дубль не создаём.
  if(auto.dueno===yo){
   if(auto.movil){auto.movil.soltar();auto.movil=null}
   return null
  }
  if(!auto.movil&&crearMovil)auto.movil=crearMovil(auto.ve)
  return auto.movil
 }

 function quitarAuto(duenoId,cid=null){
  const claves=[]
  if(cid){
   const k=claveAuto(duenoId,cid)
   if(autos.has(k))claves.push(k)
  }else{
   for(const [k,a] of autos)if(a.dueno===duenoId||k===duenoId)claves.push(k)
  }
  if(!claves.length)return
  for(const k of claves){
   const auto=autos.get(k)
   if(!auto)continue
   if(auto.movil){auto.movil.soltar();auto.movil=null}
   for(const o of obtenerOtros().values()){
    if(o.as&&o.as[0]===auto.dueno&&normCid(o.as[2])===auto.cid)o.as=null
   }
   autos.delete(k)
  }
  publicarGlobal()
 }

 function puntoSalida(x,z,a,ve,nivel=0){
  const t=tipoVehiculo(ve)
  const sep=t.bus?2.2:t.moto?.95:1.85
  const desplazamientos=[0,-.8,.8,-1.6,1.6]
  for(const lado of [-1,1])for(const d of desplazamientos){
   const bx=x+lado*sep*cos(a)+d*sin(a)
   const bz=z+lado*sep*sin(a)-d*cos(a)
   if(!blocked||!blocked(bx,bz,.31,null,true,nivel))return {x:bx,z:bz,a:a-lado*1.21}
  }
  return {x,z,a}
 }

 function contarOcupados(auto){
  if(!auto)return 0
  return auto.asientos.size
 }

 function pintarHud(){
  const yo=obtenerYo()
  const enPas=miAsiento&&miAsiento.asiento>=1
  const auto=miAsiento?buscarAuto(miAsiento.dueno,miAsiento.cid):null
  const puedePasar=!!(enPas&&auto&&!auto.conductorId&&tieneLicencia())
  if(botonVolante){
   const txt=puedePasar?tr('Pasar al volante'):''
   if(txt!==ultimoBtnVolante){
    ultimoBtnVolante=txt
    botonVolante.hidden=!puedePasar
    if(puedePasar)botonVolante.textContent=txt
   }
  }
  if(!hud||typeof document==='undefined')return
  let box=hud.querySelector('#autosPropiosHud')
  let html=''
  if(enPas&&auto){
   const ocup=contarOcupados(auto),cupo=auto.cupo||capacidadVehiculo(auto.ve)
   const sub=auto.conductorId
    ?(auto.conductorId===yo?'':(obtenerOtros().get(auto.conductorId)?.nombre||auto.nombre||''))
    :tr('Esperando conductor')
   html=`<span>🚗 ${esc(tr('Pasajero · {ocupados}/{cupo}',{ocupados:ocup,cupo}))}</span><small>${esc(sub)}</small>`
  }else if(miAsiento&&miAsiento.asiento===0&&auto&&auto.asientos.size>1){
   const ocup=contarOcupados(auto),cupo=auto.cupo||capacidadVehiculo(auto.ve)
   html=`<span>🚗 ${esc(tr('Pasajeros · {ocupados}/{cupo}',{ocupados:ocup,cupo}))}</span>`
  }
  if(html===ultimoHud)return
  ultimoHud=html
  if(!html){if(box)box.hidden=true;return}
  if(!box){
   box=document.createElement('div')
   box.id='autosPropiosHud'
   box.style.cssText='position:fixed;left:14px;top:126px;pointer-events:none;z-index:12;padding:6px 11px;border-radius:11px;background:#0c171cd9;border:1px solid #4fc3ff55;color:#eef6f8;font:600 12px/1.35 system-ui,sans-serif;display:flex;flex-direction:column;gap:2px;box-shadow:0 4px 16px #0006'
   hud.appendChild(box)
  }
  box.innerHTML=html
  box.hidden=false
 }

 function publicarGlobal(){
  const yo=obtenerYo()
  const lista=[]
  const dejados=[]
  for(const auto of autos.values()){
   const pos=poseDe(auto)
   if(!pos)continue
   const c=auto.movil?.contorno
   lista.push({
    id:auto.key,
    dueno:auto.dueno,
    cid:auto.cid,
    cerrado:!!auto.cerrado,
    ve:auto.ve,
    x:pos.x,z:pos.z,n:pos.n,a:pos.a,
    ancho:c?.ancho??1.85,
    largo:c?.largo??4.7,
    estacionado:!auto.conductorId,
    conductorId:auto.conductorId||null,
    esPropio:auto.dueno===yo,
   })
  }
  for(const item of lista){
   // Своя локальная машина уже лежит в cars/traffic — не дублируем её для NPC-объезда.
   if(!item.esPropio&&item.estacionado){
    dejados.push({x:item.x,z:item.z,a:item.a,nivel:item.n,contorno:{ancho:item.ancho,largo:item.largo},obj:{visible:true}})
   }
  }
  listaDejados=dejados
  globalThis.__autosOnline=lista
  return lista
 }
 globalThis.__autosOnline=[]
 globalThis.autosOnline=()=>publicarGlobal()

 function soltarLocal({silencio=false,motivo='',ubicacion=null}={}){
  if(!miAsiento)return false
  const prev=miAsiento
  miAsiento=null
  pendiente=null
  const auto=buscarAuto(prev.dueno,prev.cid)
  const base=ubicacion||poseDe(auto)||{x:p.x,z:p.z,a:p.a,n:piso?.offset||0}
  if(prev.asiento===0){
   if(prev.ajenoObj){
    const sal=puntoSalida(base.x,base.z,base.a,prev.ve,base.n||0)
    if(p.seat===prev.ajenoObj){
     p.seat=null;p.v=0;p.steer=0;p.aim=0;p.pitch=-.08
     p.x=sal.x;p.z=sal.z;p.a=sal.a
     piso?.bajar?.(prev.ajenoObj)
    }
    alSoltarAjeno?.(prev.ajenoObj,auto)
    if(auto){
     auto.x=base.x;auto.z=base.z;auto.n=base.n||0;auto.a=base.a
     if(auto.movil){auto.movil.obj.visible=true;auto.movil.mover(auto.x,auto.z,auto.a,auto.n)}
    }
    alCambiarPasajero?.(false,prev.ajenoObj)
   }
  }else if(prev.seatObj){
   const sal=puntoSalida(base.x,base.z,base.a,prev.ve,base.n||0)
   if(p.seat===prev.seatObj){
    p.seat=null;p.v=0;p.steer=0;p.aim=0;p.pitch=-.08
    p.x=sal.x;p.z=sal.z;p.a=sal.a
    piso?.bajar?.(prev.seatObj)
   }
   alCambiarPasajero?.(false,prev.seatObj)
  }
  if(!silencio&&motivo)say?.(motivo)
  pintarHud()
  publicarGlobal()
  return true
 }

 function entrarPasajeroLocal(auto,asiento,cupo){
  const t=tipoVehiculo(auto.ve)
  const pos=poseDe(auto)
  const seatObj={
   pasajeroOnline:true,
   autoPropioDueno:auto.dueno,
   conductorId:auto.conductorId||null,
   asiento,
   ve:auto.ve,
   ride:t.moto,
   tipo:t.moto?'moto':t.bus?'bus':'auto',
   bus:t.bus,
   suv:t.suv,
   real:t.modelo||'',
   obj:obtenerObj3D(auto),
   x:pos.x,z:pos.z,a:pos.a,nivel:pos.n,
   salud:100,
  }
  seatObj.autoPropioCid=auto.cid;seatObj.cerrado=!!auto.cerrado
  miAsiento={dueno:auto.dueno,cid:auto.cid,asiento,ve:auto.ve,cupo:cupo||auto.cupo,seatObj,ajenoObj:null}
  pendiente=null
  p.seat=seatObj
  p.x=pos.x;p.z=pos.z;p.a=pos.a;p.v=pos.v||0;p.vy=0;p.steer=0;p.aim=0
  if((piso?.offset||0)!==(pos.n||0))piso?.instalar?.(false,pos.n||0)
  alCambiarPasajero?.(true,seatObj)
  say?.(auto.conductorId
   ?tr('Subiste de pasajero con {nombre}',{nombre:obtenerOtros().get(auto.conductorId)?.nombre||auto.nombre||tr('otro jugador')})
   :tr('Subiste de pasajero · esperando conductor'))
  pintarHud()
  publicarGlobal()
 }

 function entrarConductorLocal(auto,cupo){
  const yo=obtenerYo()
  const prevPas=miAsiento?.seatObj||null
  const pos=poseDe(auto)
  if(auto.dueno===yo){
   // Владелец садится в свою собственную машину (autoActivo)
   const loc=obtenerAutoLocal?.(auto.cid)
   if(loc){
    if(ubicarAuto){loc.nivel=pos.n;ubicarAuto(loc,pos.x,pos.z,pos.a)}
    loc.obj.visible=true
    loc.cerrado=!!auto.cerrado
    if(prevPas&&p.seat===prevPas)p.seat=null
    miAsiento={dueno:auto.dueno,cid:auto.cid,asiento:0,ve:auto.ve,cupo:cupo||auto.cupo,seatObj:null,ajenoObj:null}
    pendiente=null
    alConducirAjeno?.(auto,loc,true)
    pintarHud();publicarGlobal()
    return
   }
  }
  // Гость берёт руль чужой личной машины (включая Grandeur с 350 км/ч)
  if(auto.movil)auto.movil.obj.visible=false
  if(prevPas&&p.seat===prevPas)p.seat=null
  const ajeno=alConducirAjeno?.(auto,null,false)
  if(!ajeno){
   if(auto.movil)auto.movil.obj.visible=true
   enviar({t:'ap',op:'bajar',x:pos.x,z:pos.z,n:pos.n,a:pos.a})
   say?.(tr('No se pudo subir al vehículo ahora'))
   return
  }
  ajeno.autoPropioDueno=auto.dueno
  ajeno.autoPropioCid=auto.cid
  ajeno.deGarajeAjeno=true
  ajeno.cerrado=!!auto.cerrado
  miAsiento={dueno:auto.dueno,cid:auto.cid,asiento:0,ve:auto.ve,cupo:cupo||auto.cupo,seatObj:null,ajenoObj:ajeno}
  pendiente=null
  say?.(tr('Tomaste el volante del vehículo de {nombre}',{nombre:auto.nombre||tr('otro jugador')}))
  pintarHud()
  publicarGlobal()
 }

 function aplicarAuto(raw){
  if(!raw||typeof raw.dueno!=='string'||typeof raw.ve!=='string')return null
  const cid=normCid(raw.cid||raw.pid)
  const key=claveAuto(raw.dueno,cid)
  const prev=autos.get(key)
  const cupo=Number.isInteger(raw.cupo)?raw.cupo:capacidadVehiculo(raw.ve)
  const cerrado=raw.cerrado===true
  if(prev){
   const cambioVe=prev.ve!==raw.ve
   prev.nombre=raw.nombre||prev.nombre
   prev.ve=raw.ve;prev.x=+raw.x||0;prev.z=+raw.z||0;prev.n=+raw.n||0;prev.a=+raw.a||0
   prev.pid=raw.pid||'';prev.cupo=cupo;prev.cerrado=cerrado
   if(cambioVe&&prev.movil){prev.movil.soltar();prev.movil=null}
   asegurarMovil(prev)
   if(prev.movil&&!prev.conductorId){prev.movil.obj.visible=true;prev.movil.mover(prev.x,prev.z,prev.a,prev.n)}
   publicarGlobal()
   return prev
  }
  const auto={
   key,dueno:raw.dueno,cid,nombre:raw.nombre||'',ve:raw.ve,
   x:+raw.x||0,z:+raw.z||0,n:+raw.n||0,a:+raw.a||0,
   pid:raw.pid||'',cupo,cerrado,movil:null,asientos:new Map(),conductorId:null,
  }
  autos.set(key,auto)
  asegurarMovil(auto)
  if(auto.movil){auto.movil.obj.visible=true;auto.movil.mover(auto.x,auto.z,auto.a,auto.n)}
  publicarGlobal()
  return auto
 }

 function aplicarHola(m){
  const lista=Array.isArray(m?.autos)?m.autos:[]
  for(const raw of lista)aplicarAuto(raw)
  const jugadores=Array.isArray(m?.jugadores)?m.jugadores:[]
  const otros=obtenerOtros()
  for(const j of jugadores){
   if(!Array.isArray(j.as)||(j.as.length!==2&&j.as.length!==3))continue
   const cid=normCid(j.as[2])
   const auto=buscarAuto(j.as[0],cid)
   if(!auto)continue
   auto.asientos.set(j.id,j.as[1])
   if(j.as[1]===0)auto.conductorId=j.id
   const o=otros.get(j.id)
   if(o)o.as=[j.as[0],j.as[1],auto.cid]
  }
  publicarGlobal()
 }

 function recibir(m){
  const yo=obtenerYo()
  if(!yo||!m||m.t!=='ap')return false
  if(m.op==='pone'){
   const auto=aplicarAuto(m)
   if(auto){auto.asientos.clear();auto.conductorId=null}
   return true
  }
  if(m.op==='quita'&&typeof m.dueno==='string'){
   const cid=typeof m.cid==='string'&&m.cid?m.cid:null
   if(miAsiento&&miAsiento.dueno===m.dueno&&(!cid||miAsiento.cid===cid))soltarLocal({motivo:tr('El propietario retiró el vehículo')})
   quitarAuto(m.dueno,cid)
   return true
  }
  if(m.op==='candado'&&typeof m.dueno==='string'){
   const auto=buscarAuto(m.dueno,m.cid)
   if(auto){
    auto.cerrado=!!m.cerrado
    if(auto.dueno===yo){
     const loc=obtenerAutoLocal?.(auto.cid)
     if(loc){loc.cerrado=auto.cerrado;loc.parpadeoHasta=performance.now()+900}
    }
    if(miAsiento&&miAsiento.dueno===auto.dueno&&miAsiento.cid===auto.cid){
     if(miAsiento.ajenoObj)miAsiento.ajenoObj.cerrado=auto.cerrado
     if(miAsiento.seatObj)miAsiento.seatObj.cerrado=auto.cerrado
    }
    publicarGlobal()
   }
   return true
  }
  if(m.op==='parquea'&&typeof m.dueno==='string'){
   const auto=buscarAuto(m.dueno,m.cid)
   if(auto){
    auto.x=+m.x||0;auto.z=+m.z||0;auto.n=+m.n||0;auto.a=+m.a||0
    if(auto.dueno===yo){
     const loc=obtenerAutoLocal?.(auto.cid)
     if(loc&&p.seat!==loc&&ubicarAuto){loc.nivel=auto.n;ubicarAuto(loc,auto.x,auto.z,auto.a);loc.obj.visible=true}
    }else if(auto.movil){
     auto.movil.obj.visible=true;auto.movil.mover(auto.x,auto.z,auto.a,auto.n)
    }
    publicarGlobal()
   }
   return true
  }
  if(m.op==='entra'&&typeof m.id==='string'&&typeof m.dueno==='string'&&Number.isInteger(m.a)){
   const auto=buscarAuto(m.dueno,m.cid)
   if(!auto)return true
   auto.asientos.set(m.id,m.a)
   if(m.a===0)auto.conductorId=m.id
   if(m.id===yo){
    if(m.restaurado&&m.a===0&&auto.dueno===yo){
     const loc=obtenerAutoLocal?.(auto.cid)
     if(loc&&p.seat===loc){miAsiento={dueno:auto.dueno,cid:auto.cid,asiento:0,ve:auto.ve,cupo:m.cupo||auto.cupo,seatObj:null,ajenoObj:null};pendiente=null}
     else enviar({t:'ap',op:'bajar',x:auto.x,z:auto.z,n:auto.n,a:auto.a})
     pintarHud()
    }else if(m.a===0)entrarConductorLocal(auto,m.cupo)
    else entrarPasajeroLocal(auto,m.a,m.cupo)
   }else{
    const o=obtenerOtros().get(m.id)
    if(o)o.as=[m.dueno,m.a,auto.cid]
    if(miAsiento?.dueno===m.dueno&&miAsiento.cid===auto.cid&&m.a===0&&miAsiento.seatObj){
     miAsiento.seatObj.conductorId=m.id
     say?.(tr('{nombre} tomó el volante',{nombre:o?.nombre||tr('Otro jugador')}))
    }else if(miAsiento?.dueno===m.dueno&&miAsiento.cid===auto.cid&&miAsiento.asiento===0&&m.a>=1&&o){
     say?.(tr('{nombre} subió de pasajero',{nombre:o.nombre||tr('Otro jugador')}))
    }
    pintarHud()
   }
   publicarGlobal()
   return true
  }
  if(m.op==='sale'&&typeof m.id==='string'&&typeof m.dueno==='string'){
   const auto=buscarAuto(m.dueno,m.cid)
   const eraConductor=auto&&auto.conductorId===m.id
   if(auto){
    auto.asientos.delete(m.id)
    if(eraConductor)auto.conductorId=null
   }
   if(m.id===yo){
    const textos={
     reubicado:tr('El propietario llamó su vehículo a otro lugar'),
     retirado:tr('El propietario retiró el vehículo'),
     dueno_salio:tr('El propietario se desconectó'),
     expulsado:tr('El propietario te bajó del vehículo'),
    }
    soltarLocal({motivo:textos[m.motivo]||''})
   }else{
    const o=obtenerOtros().get(m.id)
    if(o&&o.as?.[0]===m.dueno&&(!auto||normCid(o.as[2])===auto.cid)){
     if(o.as[1]===0&&m.motivo!=='cambio')o.salioAutoPropio=true;
     o.as=null;
    }
    if(miAsiento?.dueno===m.dueno&&(!auto||miAsiento.cid===auto.cid)&&eraConductor&&miAsiento.seatObj){
     miAsiento.seatObj.conductorId=null
     // По ТЗ владельца 21:18 пассажиры остаются сидеть в припаркованной машине!
     say?.(tr('El conductor bajó · sigues en el vehículo'))
    }
    pintarHud()
   }
   publicarGlobal()
   return true
  }
  if(m.op==='no'){
   pendiente=null
   const mapa={
    lleno:tr('No quedan asientos libres'),
    ocupado:tr('El asiento del conductor está ocupado'),
    lejos:tr('Acércate más al vehículo'),
    conduciendo:tr('Bájate primero de tu vehículo'),
    no_dueno:tr('Solo disponible para el propietario verificado'),
    cerrado:tr('El vehículo está cerrado'),
    limite:tr('Límite de vehículos simultáneos alcanzado ({n})',{n:m.limite||5}),
   }
   say?.(mapa[m.motivo]||tr('El vehículo ya no está disponible'))
   return true
  }
  return true
 }

 function publicarPropio(q,ve){
  if(!q||!ve||!obtenerYo())return false
  const cid=normCid(q.personalId)
  enviar({t:'ap',op:'poner',cid,ve,x:q.x||0,z:q.z||0,n:q.nivel||0,a:q.a||0,pid:q.personalId||'',cerrado:!!q.cerrado,...(p.seat===q?{restaurar:true}:{})})
  return true
 }

 function retirarPropio(cid=null){
  if(!obtenerYo())return false
  enviar({t:'ap',op:'quitar',...(cid?{cid}:{})})
  return true
 }

 function fijarCandado(cid,cerrado){
  if(!obtenerYo())return false
  enviar({t:'ap',op:'cerrar',cid:normCid(cid),cerrado:!!cerrado})
  return true
 }

 function expulsar(cid,objetivo=null){
  if(!obtenerYo())return false
  enviar({t:'ap',op:'expulsar',cid:normCid(cid),...(objetivo?{objetivo}:{})})
  return true
 }

 function posePropio(cid){
  const yo=obtenerYo()
  if(!yo)return null
  const auto=buscarAuto(yo,cid)
  return auto?poseDe(auto):null
 }

 function ocupantesPropio(cid){
  const yo=obtenerYo()
  if(!yo)return 0
  const auto=buscarAuto(yo,cid)
  if(!auto)return 0
  let n=0
  for(const id of auto.asientos.keys())if(id!==yo)n++
  return n
 }

 function candidato(){
  const yo=obtenerYo()
  if(!yo||p.seat)return null
  const nivel=piso?.offset||0
  let mejor=null
  for(const auto of autos.values()){
   const pos=poseDe(auto)
   if(!pos)continue
   if(abs((pos.n||0)-nivel)>1.6)continue
   const d=hypot(pos.x-p.x,pos.z-p.z)
   if(d>rangoAbordaje(auto.ve))continue
   const esDueno=auto.dueno===yo
   const libreVolante=!auto.conductorId
   const ladoVolante=esLadoConductor({x:pos.x,z:pos.z,a:pos.a},p.x,p.z)
   const quiereConducir=libreVolante&&tieneLicencia()&&(esDueno||ladoVolante)
   const ocupados=contarOcupados(auto),cupo=auto.cupo||capacidadVehiculo(auto.ve)
   const libresPas=Math.max(0,cupo-ocupados-(libreVolante?1:0))
   const asiento=quiereConducir?0:1
   const lleno=asiento===1&&libresPas<=0
   if(!mejor||d<mejor.dist){
    mejor={dueno:auto.dueno,cid:auto.cid,cerrado:!!auto.cerrado,nombre:auto.nombre||'…',ve:auto.ve,asiento,esDueno,libreVolante,ocupados,cupo,lleno,dist:d,estacionado:libreVolante}
   }
  }
  return mejor
 }

 function pedir(duenoId,asiento=1,cid=null){
  const yo=obtenerYo()
  if(!yo||!duenoId)return false
  const cId=cid?normCid(cid):''
  const ahora=performance.now()
  if(pendiente&&pendiente.dueno===duenoId&&pendiente.cid===cId&&pendiente.asiento===asiento&&ahora<pendiente.hasta)return true
  pendiente={dueno:duenoId,cid:cId,asiento,hasta:ahora+TIMEOUT_PEDIDO_MS}
  enviar({t:'ap',op:'subir',dueno:duenoId,asiento,...(cId?{cid:cId}:{})})
  return true
 }

 function pasarAlVolante(){
  if(!miAsiento||miAsiento.asiento<1)return false
  const auto=buscarAuto(miAsiento.dueno,miAsiento.cid)
  if(!auto||auto.conductorId)return false
  if(!tieneLicencia()){say?.(tr('Necesitas licencia para conducir'));return false}
  return pedir(miAsiento.dueno,0,miAsiento.cid)
 }

 function bajar(silencio=false,pose=null){
  if(!miAsiento)return false
  const q=pose||poseDe(buscarAuto(miAsiento.dueno,miAsiento.cid))||{x:p.x,z:p.z,n:piso?.offset||0,a:p.a}
  enviar({t:'ap',op:'bajar',x:q.x,z:q.z,n:q.n||0,a:q.a||0})
  return soltarLocal({silencio,ubicacion:q})
 }

 function notificarEntradaPropia(q){
  const yo=obtenerYo()
  if(!yo||!q?.deGaraje)return false
  const cid=normCid(q.personalId)
  const auto=buscarAuto(yo,cid)
  if(!auto)return false
  if(miAsiento?.dueno===yo&&miAsiento.cid===auto.cid&&miAsiento.asiento===0)return true
  miAsiento={dueno:yo,cid:auto.cid,asiento:0,ve:auto.ve,cupo:auto.cupo,seatObj:null,ajenoObj:null}
  enviar({t:'ap',op:'subir',dueno:yo,cid:auto.cid,asiento:0})
  return true
 }

 function notificarSalidaPropia(q){
  if(!miAsiento||miAsiento.asiento!==0)return false
  const pose=q?{x:q.x,z:q.z,n:q.nivel||0,a:q.a}:{x:p.x,z:p.z,n:piso?.offset||0,a:p.a}
  return bajar(true,pose)
 }

 function estaConduciendoPropio(playerId){
  for(const auto of autos.values())if(auto.conductorId===playerId)return true
  return false
 }

 function poseRemoto(o){
  if(!o?.as)return null
  const [duenoId,asiento,cid]=o.as
  if(asiento===0)return null
  const auto=buscarAuto(duenoId,cid)
  if(!auto)return null
  const pos=poseDe(auto)
  if(!pos)return null
  const off=desplazamientoAsiento(auto.ve,asiento)
  const wx=pos.x+off.x*cos(pos.a)+off.z*sin(pos.a)
  const wz=pos.z+off.x*sin(pos.a)-off.z*cos(pos.a)
  return {x:wx,z:wz,n:pos.n,a:pos.a,yOff:off.y,moto:tipoVehiculo(auto.ve).moto,asiento}
 }

 function actualizar(){
  const yo=obtenerYo()
  for(const auto of autos.values()){
   const pos=poseDe(auto)
   if(!pos)continue
   auto.x=pos.x;auto.z=pos.z;auto.n=pos.n;auto.a=pos.a
   if(auto.dueno===yo){
    // Если гость ведёт нашу личную машину — двигаем локальный autoActivo вслед за гостем!
    const loc=obtenerAutoLocal?.(auto.cid)
    if(loc&&auto.conductorId&&auto.conductorId!==yo&&p.seat!==loc){
     loc.nivel=pos.n
     if(ubicarAuto)ubicarAuto(loc,pos.x,pos.z,pos.a)
     else{loc.x=pos.x;loc.z=pos.z;loc.a=pos.a}
     loc.obj.visible=true
    }
   }else if(auto.movil){
    const soyConductor=auto.conductorId===yo&&!!miAsiento?.ajenoObj
    if(soyConductor){
     auto.movil.obj.visible=false
    }else{
     const lejos=hypot(pos.x-p.x,pos.z-p.z)
     auto.movil.obj.visible=lejos<530
     if(auto.movil.obj.visible)auto.movil.mover(pos.x,pos.z,pos.a,pos.n)
    }
   }
  }
  // Если я пассажир личной машины (припаркованной или едущей), следую за ней
  if(miAsiento&&miAsiento.asiento>=1&&miAsiento.seatObj){
   const auto=buscarAuto(miAsiento.dueno,miAsiento.cid)
   if(!auto){soltarLocal({motivo:tr('El vehículo ya no está disponible')});return}
   const pos=poseDe(auto)
   const s=miAsiento.seatObj
   s.x=pos.x;s.z=pos.z;s.a=pos.a;s.nivel=pos.n
   s.conductorId=auto.conductorId||null
   s.obj=obtenerObj3D(auto)
   p.x=pos.x;p.z=pos.z;p.a=pos.a;p.v=pos.v||0
   if((piso?.offset||0)!==(pos.n||0))piso?.instalar?.(false,pos.n||0)
  }
  pintarHud()
  publicarGlobal()
 }

 function alSalirJugador(id){
  if(miAsiento&&miAsiento.dueno===id)soltarLocal({motivo:tr('El propietario se desconectó')})
  quitarAuto(id)
  for(const auto of autos.values()){
   if(auto.asientos.has(id)){
    auto.asientos.delete(id)
    if(auto.conductorId===id){
     auto.conductorId=null
     if(miAsiento?.dueno===auto.dueno&&miAsiento.seatObj){
      miAsiento.seatObj.conductorId=null
      say?.(tr('El conductor se desconectó · sigues en el vehículo'))
     }
    }
   }
  }
  pintarHud()
  publicarGlobal()
 }

 function alDesconectar(){
  pendiente=null
  const loc=miAsiento?obtenerAutoLocal?.(miAsiento.cid):obtenerAutoLocal?.()
  // Владелец остаётся за рулём своей машины при потере связи и регистрирует её снова после подключения.
  if(miAsiento&&miAsiento.asiento===0&&!miAsiento.ajenoObj&&loc&&p.seat===loc)miAsiento=null
  else if(miAsiento)soltarLocal({motivo:tr('Conexión perdida · bajaste del vehículo')})
  for(const k of [...autos.keys()])quitarAuto(k)
  pintarHud()
  publicarGlobal()
 }

 function etiquetaAccion(cand){
  if(!cand)return ''
  if(cand.cerrado&&!cand.esDueno)return '🔒 '+tr('Vehículo cerrado')
  if(cand.asiento===0||(cand.esDueno&&!tieneLicencia())){
   return cand.esDueno
    ?tr('Subir al carro')
    :tr('Conducir vehículo de {nombre}',{nombre:cand.nombre})
  }
  if(cand.lleno)return tr('Vehículo lleno ({ocupados}/{cupo})',{ocupados:cand.ocupados,cupo:cand.cupo})
  return cand.estacionado
   ?tr('Esperar de pasajero ({ocupados}/{cupo})',{ocupados:cand.ocupados,cupo:cand.cupo})
   :tr('Subir de pasajero con {nombre} ({ocupados}/{cupo})',{nombre:cand.nombre,ocupados:cand.ocupados,cupo:cand.cupo})
 }

 return {
  get enPasajero(){return !!(miAsiento&&miAsiento.asiento>=1)},
  get enConductorAjeno(){return !!(miAsiento&&miAsiento.asiento===0&&miAsiento.ajenoObj)},
  get puedePasarAlVolante(){
   if(!miAsiento||miAsiento.asiento<1)return false
   const auto=buscarAuto(miAsiento.dueno,miAsiento.cid)
   return !!(auto&&!auto.conductorId&&tieneLicencia())
  },
  get miAsiento(){return miAsiento},
  publicarPropio,retirarPropio,fijarCandado,expulsar,posePropio,ocupantesPropio,notificarEntradaPropia,notificarSalidaPropia,
  candidato,pedir,pasarAlVolante,bajar,
  aplicarHola,recibir,alSalirJugador,alDesconectar,
  estaConduciendoPropio,poseRemoto,actualizar,etiquetaAccion,
  autos:()=>autos,
  esGrandeur:ve=>esVehiculoDueno(ve),
  rendimientoDe:(ve,pid)=>rendimientoPersonal(pid,ve),
 }
}
