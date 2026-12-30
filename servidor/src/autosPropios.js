// Личные (гаражные) машины в онлайне как самостоятельные сущности сервера.
// Владелец хранит список вызванных машин в attachment.aps (до 5 у обычных игроков, без практического лимита у владельца игры),
// каждый занявший место — в attachment.as = [duenoId, asiento, cid].
// Никаких записей в DO storage: состояние переживает гибернацию Durable Object в рамках бесплатного тарифа.
import {capacidadVehiculo} from './asientos.js'

const idValido=id=>typeof id==='string'&&/^[\w-]{1,32}$/.test(id)
const r2=n=>Math.round(n*100)/100
const r3=n=>Math.round(n*1000)/1000

export const LIMITE_AUTOS_NORMAL=5
export const LIMITE_AUTOS_DUENO=20

export function limpiarAp(raw){
 if(!raw||typeof raw!=='object')return null
 const ve=typeof raw.ve==='string'?raw.ve.slice(0,48):''
 if(!ve)return null
 const x=+raw.x,z=+raw.z,n=+(raw.n||0),a=+(raw.a||0)
 if(![x,z,n,a].every(Number.isFinite))return null
 const pid=typeof raw.pid==='string'&&idValido(raw.pid)?raw.pid:''
 const cid=idValido(raw.cid)?raw.cid:(pid||'default')
 const cerrado=raw.cerrado===true
 return {cid,ve,x:r2(x),z:r2(z),n:r2(n),a:r3(a),...(pid?{pid}:{}),...(cerrado?{cerrado:true}:{})}
}

export function limpiarAps(rawAps,rawAp=null){
 const lista=[]
 const vistos=new Set()
 const fuente=Array.isArray(rawAps)?rawAps:(rawAp?[rawAp]:[])
 for(const item of fuente){
  const c=limpiarAp(item)
  if(!c||vistos.has(c.cid))continue
  vistos.add(c.cid)
  lista.push(c)
  if(lista.length>=LIMITE_AUTOS_DUENO)break
 }
 return lista
}

export function limpiarAs(raw){
 if(!Array.isArray(raw)||(raw.length!==2&&raw.length!==3))return null
 if(!idValido(raw[0])||!Number.isInteger(raw[1])||raw[1]<0||raw[1]>=50)return null
 const cid=raw.length===3&&idValido(raw[2])?raw[2]:'default'
 return [raw[0],raw[1],cid]
}

export function crearAutosPropios(mesa,{esVehiculoDueno,CUPO=50}){
 function buscar(id,todos){
  for(const w of todos){
   const o=mesa.recordar(w)
   if(!o.expulsado&&o.nombre&&o.id===id)return o
  }
  return null
 }

 function listaDe(dueno){
  return Array.isArray(dueno?.aps)?dueno.aps:[]
 }

 function buscarAuto(dueno,cid,posRef=null){
  const lista=listaDe(dueno)
  if(!lista.length)return null
  if(idValido(cid))return lista.find(c=>c.cid===cid)||null
  if(lista.length===1)return lista[0]
  if(posRef){
   let mejor=null,dist=Infinity
   for(const c of lista){
    const d=Math.hypot(posRef[0]-c.x,posRef[1]-c.z)
    if(d<dist){dist=d;mejor=c}
   }
   return mejor
  }
  return lista[0]
 }

 function coincideAuto(as,duenoId,cid){
  if(!as||as[0]!==duenoId)return false
  return (as[2]||'default')===(cid||'default')
 }

 function ocupantesDe(duenoId,cid,todos){
  // Совместимость со старым вызовом ocupantesDe(duenoId, todos)
  if(Array.isArray(cid)){todos=cid;cid=null}
  const lista=[]
  for(const w of todos){
   const o=mesa.recordar(w)
   if(o.expulsado||!o.as||o.as[0]!==duenoId)continue
   if(cid&&!coincideAuto(o.as,duenoId,cid))continue
   lista.push({j:o,asiento:o.as[1],cid:o.as[2]||'default'})
  }
  return lista
 }

 function conductorDe(duenoId,cid,todos){
  for(const w of todos){
   const o=mesa.recordar(w)
   if(!o.expulsado&&o.as&&o.as[1]===0&&coincideAuto(o.as,duenoId,cid))return o
  }
  return null
 }

 function posActual(dueno,car,todos){
  if(!car)return null
  const drv=conductorDe(dueno.id,car.cid,todos)
  if(drv?.d)return {x:r2(drv.d[0]),z:r2(drv.d[1]),n:r2(drv.d[2]||0),a:r3(drv.d[4]||0)}
  return {x:car.x,z:car.z,n:car.n,a:car.a}
 }

 function sacarTodos(duenoId,cid,motivo,todos){
  // Совместимость со старым вызовом sacarTodos(duenoId, motivo, todos)
  if(Array.isArray(motivo)){todos=motivo;motivo=cid;cid=null}
  const lista=ocupantesDe(duenoId,cid,todos)
  for(const {j:oc,asiento,cid:cId} of lista){
   oc.as=null
   mesa.guardar(oc)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'sale',id:oc.id,dueno:duenoId,cid:cId,a:asiento,motivo}),todos)
  }
 }

 function bajarUno(j,motivo,todos,pose){
  if(!j.as)return
  const [duenoId,asiento,cidRaw]=j.as
  const cid=cidRaw||'default'
  j.as=null
  mesa.guardar(j)
  if(asiento===0){
   const dueno=buscar(duenoId,todos)
   const car=buscarAuto(dueno,cid)
   if(dueno&&car){
    const x=Number.isFinite(pose?.x)?r2(pose.x):j.d?r2(j.d[0]):car.x
    const z=Number.isFinite(pose?.z)?r2(pose.z):j.d?r2(j.d[1]):car.z
    const n=Number.isFinite(pose?.n)?r2(pose.n):j.d?r2(j.d[2]||0):car.n
    const a=Number.isFinite(pose?.a)?r3(pose.a):j.d?r3(j.d[4]||0):car.a
    car.x=x;car.z=z;car.n=n;car.a=a
    mesa.guardar(dueno)
    mesa.difundirTodos(JSON.stringify({t:'ap',op:'parquea',dueno:duenoId,cid,x,z,n,a}),todos)
   }
  }
  mesa.difundirTodos(JSON.stringify({t:'ap',op:'sale',id:j.id,dueno:duenoId,cid,a:asiento,motivo}),todos)
 }

 function puedeConducirDueno(j,todos){
  if(!j?.as||j.as[1]!==0)return false
  const dueno=buscar(j.as[0],todos)
  if(!dueno?.dueno)return false
  const car=buscarAuto(dueno,j.as[2])
  return !!(car&&esVehiculoDueno(car.ve))
 }

 function alMover(j,todos){
  if(!j?.as||j.as[1]!==0||!j.d)return
  const dueno=buscar(j.as[0],todos)
  const car=buscarAuto(dueno,j.as[2])
  if(!car)return
  car.x=r2(j.d[0])
  car.z=r2(j.d[1])
  car.n=r2(j.d[2]||0)
  car.a=r3(j.d[4]||0)
 }

 function alSalir(j,resto){
  if(j.as)bajarUno(j,'desconecto',resto)
  const lista=listaDe(j)
  if(lista.length){
   const duenoId=j.id
   j.aps=[]
   for(const car of lista){
    sacarTodos(duenoId,car.cid,'dueno_salio',resto)
    mesa.difundirTodos(JSON.stringify({t:'ap',op:'quita',dueno:duenoId,cid:car.cid}),resto)
   }
  }
 }

 function listaParaHola(todos,wsPropio){
  const lista=[]
  for(const w of todos){
   if(w===wsPropio)continue
   const o=mesa.recordar(w)
   if(o.expulsado||!o.nombre)continue
   for(const car of listaDe(o)){
    const pos=posActual(o,car,todos)||car
    const cupo=Math.min(CUPO,capacidadVehiculo(car.ve))
    lista.push({
     dueno:o.id,cid:car.cid,nombre:o.nombre,ve:car.ve,
     x:pos.x,z:pos.z,n:pos.n,a:pos.a,cupo,
     ...(car.pid?{pid:car.pid}:{}),
     ...(car.cerrado?{cerrado:true}:{}),
    })
   }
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
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',cid:ap.cid,motivo:'no_dueno'}));return true
   }
   const cupo=Math.min(CUPO,capacidadVehiculo(ap.ve))
   if(cupo<1){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',cid:ap.cid,motivo:'invalido'}));return true}
   if(!Array.isArray(j.aps))j.aps=[]
   const idx=j.aps.findIndex(c=>c.cid===ap.cid)
   const limite=j.dueno?LIMITE_AUTOS_DUENO:LIMITE_AUTOS_NORMAL
   if(idx<0&&j.aps.length>=limite){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',cid:ap.cid,motivo:'limite',limite}));return true
   }
   if(idx>=0){
    const prev=j.aps[idx]
    if(m.cerrado===undefined&&prev.cerrado)ap.cerrado=true
    sacarTodos(j.id,ap.cid,'reubicado',todos)
    j.aps[idx]=ap
   }else{
    j.aps.push(ap)
   }
   mesa.guardar(j)
   const restaurar=m.restaurar===true&&(!j.f?.ve||j.f.ve===ap.ve)&&!j.vj
   if(restaurar){
    if(j.as)bajarUno(j,'cambio',todos)
    j.as=[j.id,0,ap.cid]
    if(esVehiculoDueno(ap.ve)&&j.dueno&&j.f&&!j.f.ve){j.f={...j.f,ve:ap.ve};mesa.avisar(j,JSON.stringify({t:'f',de:j.id,...j.f}),todos)}
    mesa.guardar(j)
   }
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'pone',dueno:j.id,nombre:j.nombre,...ap,cupo}),todos)
   if(restaurar)mesa.difundirTodos(JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:j.id,cid:ap.cid,a:0,cupo,restaurado:true}),todos)
   return true
  }
  if(op==='quitar'){
   const lista=listaDe(j)
   if(!lista.length)return true
   const cid=idValido(m.cid)?m.cid:''
   if(cid){
    const idx=lista.findIndex(c=>c.cid===cid)
    if(idx<0)return true
    lista.splice(idx,1)
    mesa.guardar(j)
    sacarTodos(j.id,cid,'retirado',todos)
    mesa.difundirTodos(JSON.stringify({t:'ap',op:'quita',dueno:j.id,cid}),todos)
   }else{
    const retirados=lista.splice(0)
    mesa.guardar(j)
    for(const car of retirados){
     sacarTodos(j.id,car.cid,'retirado',todos)
     mesa.difundirTodos(JSON.stringify({t:'ap',op:'quita',dueno:j.id,cid:car.cid}),todos)
    }
   }
   return true
  }
  if(op==='cerrar'){
   if(j.pocas<1)return true
   j.pocas--
   const car=buscarAuto(j,m.cid)
   if(!car){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',cid:idValido(m.cid)?m.cid:'',motivo:'sin_auto'}));return true}
   const cerrado=!!m.cerrado
   if(cerrado)car.cerrado=true
   else delete car.cerrado
   mesa.guardar(j)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'candado',dueno:j.id,cid:car.cid,cerrado}),todos)
   return true
  }
  if(op==='expulsar'){
   if(j.pocas<1)return true
   j.pocas--
   const car=buscarAuto(j,m.cid)
   if(!car){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',cid:idValido(m.cid)?m.cid:'',motivo:'sin_auto'}));return true}
   const objetivo=idValido(m.objetivo)?m.objetivo:''
   const lista=ocupantesDe(j.id,car.cid,todos).filter(x=>x.j.id!==j.id&&(!objetivo||x.j.id===objetivo))
   for(const {j:oc} of lista){
    bajarUno(oc,'expulsado',todos)
   }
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
   const car=buscarAuto(dueno,m.cid,j.d)
   if(!dueno||!car){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:idValido(m.cid)?m.cid:'',motivo:'sin_auto'}));return true}
   // Замок проверяется на сервере: в закрытую машину чужой не сядет ни за руль, ни пассажиром.
   if(car.cerrado&&j.id!==duenoId){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:car.cid,motivo:'cerrado'}));return true
   }
   const cupo=Math.min(CUPO,capacidadVehiculo(car.ve))
   const pideConductor=m.asiento===0
   const yaEnEste=!!(j.as&&coincideAuto(j.as,duenoId,car.cid))
   if(!yaEnEste&&j.f?.ve){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:car.cid,motivo:'conduciendo'}));return true
   }
   const pos=posActual(dueno,car,todos)
   if(!yaEnEste&&j.d&&pos&&Math.hypot(j.d[0]-pos.x,j.d[1]-pos.z)>18){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:car.cid,motivo:'lejos'}));return true
   }
   const ocupados=ocupantesDe(duenoId,car.cid,todos)
   if(pideConductor){
    if(yaEnEste&&j.as[1]===0){
     mesa.mandar(j,JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,cid:car.cid,a:0,cupo}));return true
    }
    if(ocupados.some(x=>x.asiento===0)){
     mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:car.cid,motivo:'ocupado',cupo}));return true
    }
    if(j.vj)mesa.bajarPasajero(j,'cambio',todos)
    if(j.as&&!yaEnEste)bajarUno(j,'cambio',todos)
    const cambio=yaEnEste
    j.as=[duenoId,0,car.cid]
    mesa.guardar(j)
    mesa.difundirTodos(JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,cid:car.cid,a:0,cupo,...(cambio?{cambio:true}:{})}),todos)
    return true
   }
   // Asiento de pasajero (1..cupo-1)
   if(cupo<=1){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:car.cid,motivo:'lleno',cupo}));return true}
   if(yaEnEste&&j.as[1]>=1){
    mesa.mandar(j,JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,cid:car.cid,a:j.as[1],cupo}));return true
   }
   const usados=new Set(ocupados.map(x=>x.asiento))
   let asiento=0
   for(let a=1;a<cupo;a++)if(!usados.has(a)){asiento=a;break}
   if(!asiento){mesa.mandar(j,JSON.stringify({t:'ap',op:'no',dueno:duenoId,cid:car.cid,motivo:'lleno',cupo}));return true}
   if(j.vj)mesa.bajarPasajero(j,'cambio',todos)
   if(j.as)bajarUno(j,'cambio',todos)
   j.as=[duenoId,asiento,car.cid]
   mesa.guardar(j)
   mesa.difundirTodos(JSON.stringify({t:'ap',op:'entra',id:j.id,dueno:duenoId,cid:car.cid,a:asiento,cupo}),todos)
   return true
  }
  return true
 }

 return {recibir,alMover,alSalir,puedeConducirDueno,listaParaHola,bajarUno,sacarTodos,ocupantesDe}
}
