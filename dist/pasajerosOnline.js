// Клиентская логика совместных поездок (пассажиры в онлайн-режиме).
import {tr} from './idioma.js'
import {capacidadVehiculo,desplazamientoAsiento,rangoAbordaje,tipoVehiculo} from './asientos.js'

const {cos,sin,hypot}=Math
const TIMEOUT_PEDIDO_MS=5000

const ESTILO=`
#pasajerosHud{position:fixed;right:var(--mx,14px);top:calc(var(--top,14px) + 56px);z-index:12;
 max-width:min(280px,62vw);background:#0c171cd9;color:#eef6f8;border:1px solid #35c9bc66;
 border-radius:12px;padding:7px 11px;font-size:12px;line-height:1.35;pointer-events:none;
 box-shadow:0 4px 16px #0006}
#pasajerosHud b{display:block;color:#7ff0e4;font-weight:650}
#pasajerosHud span{display:block;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:730px){#pasajerosHud{top:calc(var(--top,14px) + 46px);font-size:11px;padding:5px 9px}}
`

export function crearPasajerosOnline({
 p,piso,blocked,say,hud,enviar,obtenerOtros,obtenerYo,obtenerVehiculoPropio,alCambiarEstado,
}){
 let caja=null
 if(typeof document!=='undefined'&&hud){
  const st=document.createElement('style')
  st.textContent=ESTILO
  document.head?.appendChild(st)
  caja=document.createElement('div')
  caja.id='pasajerosHud'
  caja.hidden=true
  hud.appendChild(caja)
 }

 let miViaje=null // { c: driverId, a: seatIndex, ve, cupo, seatObj }
 let pendiente=null // { c: driverId, hasta }
 let ultimoHud=''

 function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

 function contarPasajeros(driverId){
  let n=0
  for(const o of obtenerOtros().values())if(o.vj&&o.vj[0]===driverId)n++
  if(miViaje&&miViaje.c===driverId)n++
  return n
 }

 function listarPasajeros(driverId){
  const lista=[]
  for(const o of obtenerOtros().values())if(o.vj&&o.vj[0]===driverId)lista.push({id:o.id,nombre:o.nombre||'…',a:o.vj[1]})
  lista.sort((x,y)=>x.a-y.a)
  return lista
 }

 function puntoSalida(x,z,a,ve,nivel=0){
  const t=tipoVehiculo(ve)
  const sep=t.bus?2.2:t.moto?.95:1.85
  const desplazamientos=[0,-.8,.8,-1.6,1.6]
  for(const lado of [1,-1])for(const d of desplazamientos){
   const bx=x+lado*sep*cos(a)+d*sin(a)
   const bz=z+lado*sep*sin(a)-d*cos(a)
   if(!blocked||!blocked(bx,bz,.31,null,true,nivel))return {x:bx,z:bz,a:a-lado*1.21}
  }
  return {x,z,a}
 }

 function soltarLocal({silencio=false,motivo='',ubicacion=null}={}){
  if(!miViaje)return false
  const prev=miViaje
  miViaje=null
  pendiente=null
  const driver=obtenerOtros().get(prev.c)
  const base=ubicacion||(driver?.listo?{x:driver.ahora.x,z:driver.ahora.z,a:driver.ahora.a,n:driver.ahora.n}:{x:p.x,z:p.z,a:p.a,n:piso?.offset||0})
  const sal=puntoSalida(base.x,base.z,base.a,prev.ve,base.n||0)
  if(p.seat===prev.seatObj){
   p.seat=null
   p.v=0;p.steer=0;p.aim=0;p.pitch=-.08
   p.x=sal.x;p.z=sal.z;p.a=sal.a
   piso?.bajar?.(prev.seatObj)
  }
  alCambiarEstado?.(false,prev.seatObj)
  if(!silencio&&motivo)say?.(motivo)
  pintarHud()
  return true
 }

 function actualizarModelo(s,driver){
  const q=driver?.movil?.auto
  if(!q)return
  if(q.semiancho>0)s.semiancho=q.semiancho*(q.obj?.scale?.x||1)
  if(q.semilargo>0)s.semilargo=q.semilargo*(q.obj?.scale?.z||1)
  s.centroZ=(q.centroZ||0)*(q.obj?.scale?.z||1)
  s.apoyo=q.apoyo||0
 }

 function subirLocal(driverId,asiento,cupo){
  const driver=obtenerOtros().get(driverId)
  const ve=driver?.ve||''
  const t=tipoVehiculo(ve)
  const seatObj={
   pasajeroOnline:true,
   conductorId:driverId,
   asiento,
   ve,
   ride:t.moto,
   tipo:t.moto?'moto':undefined,
   bus:t.bus?{puerta:0}:undefined,
   suv:t.suv,
   real:t.modelo||undefined,
   // El modelo real del conductor puede cargarse o cambiar durante el viaje.
   get obj(){return obtenerOtros().get(driverId)?.movil?.obj||null},
   get visibilidadRemota(){return obtenerOtros().get(driverId)?.movil?.visible},
   semiancho:t.bus?1.3:t.moto?.55:t.suv?1.12:1.05,
   semilargo:t.bus?5.8:t.moto?1.25:t.suv?2.65:2.45,
   centroZ:0,
   x:driver?.ahora?.x??p.x,
   z:driver?.ahora?.z??p.z,
   a:driver?.ahora?.a??p.a,
   nivel:driver?.ahora?.n??(piso?.offset||0),
   salud:100,
  }
  actualizarModelo(seatObj,driver)
  miViaje={c:driverId,a:asiento,ve,cupo:cupo||capacidadVehiculo(ve),seatObj}
  pendiente=null
  p.seat=seatObj
  p.x=seatObj.x;p.z=seatObj.z;p.a=seatObj.a;p.v=driver?.ahora?.v||0;p.steer=0;p.aim=0;p.pitch=0
  alCambiarEstado?.(true,seatObj)
  say?.(tr('Subiste de pasajero con {nombre}',{nombre:driver?.nombre||tr('otro jugador')}))
  pintarHud()
 }

 function pintarHud(){
  if(!caja)return
  const yo=obtenerYo()
  let html=''
  if(miViaje){
   const driver=obtenerOtros().get(miViaje.c)
   const otrosPas=listarPasajeros(miViaje.c)
   const ocupados=1+1+otrosPas.length
   const nombres=[driver?.nombre||'…',...otrosPas.map(x=>x.nombre)]
   html=`<b>🚗 ${esc(tr('Pasajero · {ocupados}/{cupo}',{ocupados,cupo:miViaje.cupo}))}</b><span>${esc(nombres.join(', '))}</span>`
  }else if(yo&&p.seat&&!p.seat.pasajeroOnline){
   const lista=listarPasajeros(yo)
   if(lista.length){
    const ve=obtenerVehiculoPropio?.()||''
    const cupo=capacidadVehiculo(ve)
    html=`<b>🚗 ${esc(tr('Pasajeros · {ocupados}/{cupo}',{ocupados:1+lista.length,cupo:cupo||1+lista.length}))}</b><span>${esc(lista.map(x=>x.nombre).join(', '))}</span>`
   }
  }
  if(html!==ultimoHud){
   ultimoHud=html
   caja.hidden=!html
   if(html)caja.innerHTML=html
  }
 }

 function candidato(){
  const yo=obtenerYo()
  if(!yo||p.seat)return null
  let mejor=null
  const nivel=piso?.offset||0
  for(const o of obtenerOtros().values()){
   if(!o.listo||!o.ahora.s||!o.ve||o.vj)continue
   const cupo=capacidadVehiculo(o.ve)
   if(cupo<=1)continue
   if(Math.abs((o.ahora.n||0)-nivel)>1.6)continue
   const d=hypot(o.ahora.x-p.x,o.ahora.z-p.z)
   if(d>rangoAbordaje(o.ve))continue
   if(!mejor||d<mejor.dist){
    const ocupados=1+contarPasajeros(o.id)
    const libres=Math.max(0,cupo-ocupados)
    mejor={id:o.id,nombre:o.nombre||'…',ve:o.ve,cupo,ocupados,libres,lleno:libres<=0,dist:d}
   }
  }
  return mejor
 }

 function pedir(driverId){
  const yo=obtenerYo()
  if(!yo||p.seat||!driverId)return false
  const ahora=performance.now()
  if(pendiente&&pendiente.c===driverId&&ahora<pendiente.hasta)return true
  pendiente={c:driverId,hasta:ahora+TIMEOUT_PEDIDO_MS}
  enviar({t:'vj',op:'subir',c:driverId})
  return true
 }

 function bajar(silencio=false){
  if(!miViaje)return false
  enviar({t:'vj',op:'bajar'})
  return soltarLocal({silencio})
 }

 function aplicarHola(jugadores){
  if(!Array.isArray(jugadores))return
  const otros=obtenerOtros()
  for(const j of jugadores){
   const o=otros.get(j.id)
   if(!o)continue
   o.vj=Array.isArray(j.vj)&&typeof j.vj[0]==='string'&&Number.isInteger(j.vj[1])&&j.vj[1]>=1?[j.vj[0],j.vj[1]]:null
  }
  pintarHud()
 }

 function recibir(m){
  const yo=obtenerYo()
  if(!yo||!m||m.t!=='vj')return false
  if(m.op==='entra'&&typeof m.id==='string'&&typeof m.c==='string'&&Number.isInteger(m.a)&&m.a>=1){
   if(m.id===yo){
    subirLocal(m.c,m.a,Number.isInteger(m.cupo)?m.cupo:0)
   }else{
    const o=obtenerOtros().get(m.id)
    if(o)o.vj=[m.c,m.a]
    if(m.c===yo&&o)say?.(tr('{nombre} subió de pasajero',{nombre:o.nombre||tr('Otro jugador')}))
    pintarHud()
   }
   return true
  }
  if(m.op==='sale'&&typeof m.id==='string'){
   if(m.id===yo){
    const motivo=m.motivo==='conductor_salio'||m.motivo==='cambio_vehiculo'
     ?tr('El conductor bajó del vehículo')
     :''
    soltarLocal({motivo})
   }else{
    const o=obtenerOtros().get(m.id)
    const eraMio=o?.vj?.[0]===yo
    if(o)o.vj=null
    if(eraMio&&o&&m.motivo==='bajo')say?.(tr('{nombre} bajó del vehículo',{nombre:o.nombre||tr('Otro jugador')}))
    pintarHud()
   }
   return true
  }
  if(m.op==='no'){
   pendiente=null
   const mapa={
    lleno:tr('No quedan asientos libres'),
    lejos:tr('Acércate más al vehículo'),
    conduciendo:tr('Bájate primero de tu vehículo'),
   }
   say?.(mapa[m.motivo]||tr('El vehículo ya no está disponible'))
   return true
  }
  return true
 }

 function alSalirJugador(id){
  for(const o of obtenerOtros().values())if(o.vj&&o.vj[0]===id)o.vj=null
  if(miViaje&&miViaje.c===id){
   soltarLocal({motivo:tr('El conductor se desconectó')})
  }else{
   pintarHud()
  }
 }

 function alDesconectar(){
  pendiente=null
  if(miViaje)soltarLocal({motivo:tr('Conexión perdida · bajaste del vehículo')})
  else pintarHud()
 }

 function poseRemoto(o){
  if(!o?.vj)return null
  const [driverId,asiento]=o.vj
  const yo=obtenerYo()
  let bx,bz,ba,bn,ve
  if(driverId===yo){
   if(!p.seat||p.seat.pasajeroOnline)return null
   bx=p.x;bz=p.z;ba=p.seat.a??p.a;bn=piso?.offset||0
   ve=obtenerVehiculoPropio?.()||''
  }else{
   const driver=obtenerOtros().get(driverId)
   if(!driver||!driver.listo||!driver.ahora.s||!driver.ve)return null
   bx=driver.ahora.x;bz=driver.ahora.z;ba=driver.ahora.a;bn=driver.ahora.n||0
   ve=driver.ve
  }
  const off=desplazamientoAsiento(ve,asiento)
  const wx=bx+off.x*cos(ba)-off.z*sin(ba)
  const wz=bz+off.x*sin(ba)+off.z*cos(ba)
  const t=tipoVehiculo(ve)
  return {x:wx,z:wz,a:ba,n:bn,yOff:off.y,moto:t.moto,ve,asiento}
 }

 function actualizar(){
  if(pendiente&&performance.now()>=pendiente.hasta)pendiente=null
  if(miViaje){
   const driver=obtenerOtros().get(miViaje.c)
   if(!driver||!driver.listo||(!driver.ahora.s&&!driver.ve)){
    soltarLocal({motivo:tr('El conductor bajó del vehículo')})
    return
   }
   const a=driver.ahora,s=miViaje.seatObj
   s.x=a.x;s.z=a.z;s.a=a.a;s.nivel=a.n||0
   actualizarModelo(s,driver)
   p.x=a.x;p.z=a.z;p.a=a.a;p.v=a.v||0
  }
  pintarHud()
 }

 return {
  get enPasajero(){return !!miViaje},
  get viaje(){return miViaje},
  candidato,pedir,bajar,aplicarHola,recibir,alSalirJugador,alDesconectar,poseRemoto,actualizar,
  etiquetaAccion(cand=candidato()){
   if(!cand)return ''
   return cand.lleno
    ?tr('Vehículo lleno ({ocupados}/{cupo})',{ocupados:cand.ocupados,cupo:cand.cupo})
    :tr('Subir de pasajero con {nombre} ({ocupados}/{cupo})',{nombre:cand.nombre,ocupados:cand.ocupados,cupo:cand.cupo})
  },
 }
}
