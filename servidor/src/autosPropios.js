// Личные (гаражные) машины в онлайне как самостоятельные сущности сервера.
// Владелец хранит состояние машины в attachment.ap, каждый занявший место — в attachment.as = [duenoId, asiento].
// Никаких записей в DO storage: состояние переживает гибернацию Durable Object в рамках бесплатного тарифа.
import {capacidadVehiculo} from './asientos.js'

const idValido=id=>typeof id==='string'&&/^[\w-]{1,32}$/.test(id)
const r2=n=>Math.round(n*100)/100
const r3=n=>Math.round(n*1000)/1000

export function limpiarAp(raw){
 if(!raw||typeof raw!=='object')return null
 const ve=typeof raw.ve==='string'?raw.ve.slice(0,48):''
 if(!ve)return null
 const x=+raw.x,z=+raw.z,n=+(raw.n||0),a=+(raw.a||0)
 if(![x,z,n,a].every(Number.isFinite))return null
 const pid=typeof raw.pid==='string'?raw.pid.slice(0,32):''
 return {ve,x:r2(x),z:r2(z),n:r2(n),a:r3(a),...(pid?{pid}:{})}
}

export function limpiarAs(raw){
 if(!Array.isArray(raw)||raw.length!==2)return null
 if(!idValido(raw[0])||!Number.isInteger(raw[1])||raw[1]<0||raw[1]>=50)return null
 return [raw[0],raw[1]]
}

export function crearAutosPropios(mesa,{esVehiculoDueno,CUPO=50}){
 function buscar(id,todos){
  for(const w of todos){
   const o=mesa.recordar(w)
   if(!o.expulsado&&o.nombre&&o.id===id)return o
  }
  return null
 }

 function ocupantesDe(duenoId,todos){
  const lista=[]
  for(const w of todos){
   const o=mesa.recordar(w)
   if(!o.expulsado&&o.as&&o.as[0]===duenoId)lista.push({j:o,asiento:o.as[1]})
  }
  return lista
 }

 function conductorDe(duenoId,todos){
  for(const w of todos){
   const o=mesa.recordar(w)
   if(!o.expulsado&&o.as&&o.as[0]===duenoId&&o.as[1]===0)return o
  }
  return null
 }

 function posActual(dueno,todos){
  const drv=conductorDe(dueno.id,todos)
  if(drv?.d)return {x:r2(drv.d[0]),z:r2(drv.d[1]),n:r2(drv.d[2]||0),a:r3(drv.d[4]||0)}
  return dueno.ap?{x:dueno.ap.x,z:dueno.ap.z,n:dueno.ap.n,a:dueno.ap.a}:null
 }

 function sacarTodos(duenoId,motivo,todos){
  const lista=ocupantesDe(duenoId,todos)
  for(const {j:oc,asiento} of lista){
   oc.as=null
   mesa.guardar(oc)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'sale',id:oc.id,dueno:duenoId,a:asiento,motivo}),todos)
  }
 }

 function bajarUno(j,motivo,todos,pose){
  if(!j.as)return
  const [duenoId,asiento]=j.as
  j.as=null
  mesa.guardar(j)
  if(asiento===0){
   const dueno=buscar(duenoId,todos)
   if(dueno?.ap){
    const x=Number.isFinite(pose?.x)?r2(pose.x):j.d?r2(j.d[0]):dueno.ap.x
    const z=Number.isFinite(pose?.z)?r2(pose.z):j.d?r2(j.d[1]):dueno.ap.z
    const n=Number.isFinite(pose?.n)?r2(pose.n):j.d?r2(j.d[2]||0):dueno.ap.n
    const a=Number.isFinite(pose?.a)?r3(pose.a):j.d?r3(j.d[4]||0):dueno.ap.a
    dueno.ap={...dueno.ap,x,z,n,a}
    mesa.guardar(dueno)
    mesa.difundirTodos(JSON.stringify({t:'ap',op:'parquea',dueno:duenoId,x,z,n,a}),todos)
   }
  }
  mesa.difundirTodos(JSON.stringify({t:'ap',op:'sale',id:j.id,dueno:duenoId,a:asiento,motivo}),todos)
 }

 function puedeConducirDueno(j,todos){
  if(!j?.as||j.as[1]!==0)return false
  const dueno=buscar(j.as[0],todos)
  return !!(dueno&&dueno.dueno&&dueno.ap&&esVehiculoDueno(dueno.ap.ve))
 }

 function alMover(j,todos){
  if(!j?.as||j.as[1]!==0||!j.d)return
  const dueno=buscar(j.as[0],todos)
  if(!dueno?.ap)return
  dueno.ap.x=r2(j.d[0])
  dueno.ap.z=r2(j.d[1])
  dueno.ap.n=r2(j.d[2]||0)
  dueno.ap.a=r3(j.d[4]||0)
 }

 function alSalir(j,resto){
  if(j.as)bajarUno(j,'desconecto',resto)
  if(j.ap){
   const duenoId=j.id
   j.ap=null
   sacarTodos(duenoId,'dueno_salio',resto)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'quita',dueno:duenoId}),resto)
  }
 }

 function listaParaHola(todos,wsPropio){
  const lista=[]
  for(const w of todos){
   if(w===wsPropio)continue
   const o=mesa.recordar(w)
   if(o.expulsado||!o.nombre||!o.ap)continue
   const pos=posActual(o,todos)||o.ap
   const cupo=Math.min(CUPO,capacidadVehiculo(o.ap.ve))
   lista.push({dueno:o.id,nombre:o.nombre,ve:o.ap.ve,x:pos.x,z:pos.z,n:pos.n,a:pos.a,cupo,...(o.ap.pid?{pid:o.ap.pid}:{})})
  }
  return lista
 }

 function recibir(j,m,todos){
  const op=m.op
  if(op==='poner'){
   if(j.pocas<1)return true
   j.pocas--
   const ap=limpiarAp(m)
   if(!ap){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',motivo:'invalido'}));return true}
   if(esVehiculoDueno(ap.ve)&&!j.dueno){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',motivo:'no_dueno'}));return true
   }
   const cupo=Math.min(CUPO,capacidadVehiculo(ap.ve))
   if(cupo<1){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',motivo:'invalido'}));return true}
   if(j.ap)sacarTodos(j.id,'reubicado',todos)
   j.ap=ap
   mesa.guardar(j)
   const restaurar=m.restaurar===true&&(!j.f?.ve||j.f.ve===ap.ve)&&!j.vj
   if(restaurar){
    if(j.as)bajarUno(j,'cambio',todos)
    j.as=[j.id,0]
    if(esVehiculoDueno(ap.ve)&&j.dueno&&j.f&&!j.f.ve){j.f={...j.f,ve:ap.ve};mesa.avisar(j,JSON.stringify({t:'f',de:j.id,...j.f}),todos)}
    mesa.guardar(j)
   }
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'pone',dueno:j.id,nombre:j.nombre,...ap,cupo}),todos)
   if(restaurar)mesa.difundirTodos(JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:j.id,a:0,cupo,restaurado:true}),todos)
   return true
  }
  if(op==='quitar'){
   if(!j.ap)return true
   j.ap=null
   mesa.guardar(j)
   sacarTodos(j.id,'retirado',todos)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'quita',dueno:j.id}),todos)
   return true
  }
  if(op==='bajar'){
   bajarUno(j,'bajo',todos,{x:+m.x,z:+m.z,n:+m.n,a:+m.a})
   return true
  }
  if(op==='subir'){
   if(j.pocas<1)return true
   j.pocas--
   const duenoId=typeof m.dueno==='string'?m.dueno:''
   if(!idValido(duenoId)){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'sin_auto'}));return true}
   const dueno=buscar(duenoId,todos)
   if(!dueno?.ap){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'sin_auto'}));return true}
   const cupo=Math.min(CUPO,capacidadVehiculo(dueno.ap.ve))
   const pideConductor=m.asiento===0
   const yaEnEste=!!(j.as&&j.as[0]===duenoId)
   if(!yaEnEste&&j.f?.ve){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'conduciendo'}));return true
   }
   const pos=posActual(dueno,todos)
   if(!yaEnEste&&j.d&&pos&&Math.hypot(j.d[0]-pos.x,j.d[1]-pos.z)>18){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'lejos'}));return true
   }
   const ocupados=ocupantesDe(duenoId,todos)
   if(pideConductor){
    if(yaEnEste&&j.as[1]===0){
     mesa.mandar(j,JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,a:0,cupo}));return true
    }
    if(ocupados.some(x=>x.asiento===0)){
     mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'ocupado',cupo}));return true
    }
    if(j.vj)mesa.bajarPasajero(j,'cambio',todos)
    if(j.as&&j.as[0]!==duenoId)bajarUno(j,'cambio',todos)
    const cambio=yaEnEste
    j.as=[duenoId,0]
    mesa.guardar(j)
    mesa.difundirTodos(JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,a:0,cupo,...(cambio?{cambio:true}:{})}),todos)
    return true
   }
   // Asiento de pasajero (1..cupo-1)
   if(cupo<=1){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'lleno',cupo}));return true}
   if(yaEnEste&&j.as[1]>=1){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,a:j.as[1],cupo}));return true
   }
   const usados=new Set(ocupados.map(x=>x.asiento))
   let asiento=0
   for(let a=1;a<cupo;a++)if(!usados.has(a)){asiento=a;break}
   if(!asiento){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,motivo:'lleno',cupo}));return true}
   if(j.vj)mesa.bajarPasajero(j,'cambio',todos)
   if(j.as)bajarUno(j,'cambio',todos)
   j.as=[duenoId,asiento]
   mesa.guardar(j)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,a:asiento,cupo}),todos)
   return true
  }
  return true
 }

 return {recibir,alMover,alSalir,puedeConducirDueno,listaParaHola,bajarUno,sacarTodos,ocupantesDe}
}
