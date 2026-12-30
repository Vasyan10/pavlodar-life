// Una cuenta juega en una sola pestaña. Web Locks libera el bloqueo solo si la pestaña
// se cierra, se recarga o se cae. La marca aparte impide que una pestaña que perdió la
// cuenta escriba encima, aunque todavía no le haya llegado el aviso. El guardado no cambia.
import {clasificarErrorAlmacen} from './almacenCuenta.js'

export const claveMarca=id=>'pavlodar.pestana.'+id

function nuevoToken(){
 const b=new Uint8Array(12)
 globalThis.crypto.getRandomValues(b)
 return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
}
const dormir=ms=>new Promise(r=>setTimeout(r,ms))

export function crearBloqueo({id,almacen,locks=null,alPerder=()=>{},canal=null,esperaRespaldo=250,intervalo=1000}){
 const nombre='pavlodar-cuenta:'+id
 const marca=claveMarca(id)
 let token=null,estado='espera',soltar=null,vigilante=null,cerrado=false

 const avisar=m=>{try{canal?.postMessage({cuenta:id,...m})}catch{}}

 function perder(){
  if(estado!=='mia')return
  estado='perdida'
  detenerVigilancia()
  const f=soltar;soltar=null
  try{f?.()}catch{}
  alPerder()
 }

 // Comprobación síncrona antes de cada escritura.
 function puedeEscribir(){
  if(estado!=='mia')return false
  let actual
  try{actual=almacen.getItem(marca)}catch{return false}
  if(actual===token)return true
  perder()
  return false
 }

 function detenerVigilancia(){
  if(vigilante){clearInterval(vigilante);vigilante=null}
 }
 function vigilar(){
  detenerVigilancia()
  vigilante=setInterval(()=>puedeEscribir(),intervalo)
  vigilante?.unref?.()
 }

 function marcar(){
  const t=nuevoToken()
  almacen.setItem(marca,t)
  token=t
  estado='mia'
  vigilar()
  avisar({tipo:'cambio'})
 }

 function pedirWeb(forzar,esperarMs=0){
  return new Promise((resolve,reject)=>{
   let concedido=false,terminado=false
   const control=esperarMs>0&&!forzar?new AbortController():null
   const reloj=control?setTimeout(()=>control.abort(),esperarMs):null
   const opciones=forzar?{mode:'exclusive',steal:true}:control?{mode:'exclusive',signal:control.signal}:{mode:'exclusive',ifAvailable:true}
   const limpiar=()=>{if(reloj)clearTimeout(reloj)}
   let p
   try{
    p=locks.request(nombre,opciones,lock=>{
     limpiar()
     if(!lock){terminado=true;resolve(false);return}
     if(cerrado){terminado=true;resolve(false);return}
     concedido=true
     try{marcar()}catch(e){
      estado='espera';terminado=true
      resolve({error:clasificarErrorAlmacen(e)})
      return
     }
     terminado=true
     return new Promise(fin=>{
      soltar=fin
      resolve(true)
     })
    })
   }catch(e){limpiar();reject(e);return}
   Promise.resolve(p).catch(e=>{
    limpiar()
    if(concedido){
     // Otra pestaña tomó el bloqueo.
     perder()
     return
    }
    if(control?.signal.aborted){if(!terminado){terminado=true;resolve(false)}return}
    if(!terminado){terminado=true;reject(e)}
   })
  })
 }

 // Los cambios de dueño van de uno en uno, para que el bloqueo y la marca digan lo mismo.
 async function conWeb(forzar,esperarMs){
  return locks.request(nombre+':cambio',{mode:'exclusive'},()=>pedirWeb(forzar,esperarMs))
 }

 // Respaldo para navegadores sin Web Locks: la pestaña nueva pregunta si otra tiene la cuenta.
 function preguntar(){
  return new Promise(resolve=>{
   if(!canal){resolve(null);return}
   const q=nuevoToken()
   let hay=false
   const oir=e=>{
    const m=e.data
    if(m?.cuenta===id&&m.tipo==='hay'&&m.q===q)hay=true
   }
   canal.addEventListener('message',oir)
   canal.start?.()
   avisar({tipo:'pregunta',q})
   setTimeout(()=>{canal.removeEventListener('message',oir);resolve(hay)},esperaRespaldo)
  })
 }

 async function conRespaldo(forzar){
  if(!forzar){
   let hay
   if(canal)hay=await preguntar()
   else{
    try{
     const v=JSON.parse(almacen.getItem(marca+'.vivo')||'null')
     hay=!!(v&&Date.now()-v.t<8000)
    }catch{hay=false}
   }
   if(hay)return false
  }
  try{marcar()}catch(e){return {error:clasificarErrorAlmacen(e)}}
  const mio=token
  latir()
  const latido=setInterval(latir,2000)
  latido?.unref?.()
  soltar=()=>{
   clearInterval(latido)
   try{
    if(almacen.getItem(marca)===mio)almacen.removeItem(marca+'.vivo')
   }catch{}
  }
  if(!forzar){
   await dormir(Math.min(esperaRespaldo,120))
   let mioSigue=false
   try{mioSigue=almacen.getItem(marca)===mio}catch{}
   if(!mioSigue||estado!=='mia'){
    // Perdió la carrera inicial: todavía no empezó a jugar.
    estado='espera'
    detenerVigilancia()
    const f=soltar;soltar=null;try{f?.()}catch{}
    return false
   }
  }
  return true
 }

 function latir(){
  if(estado!=='mia')return
  try{almacen.setItem(marca+'.vivo',JSON.stringify({token,t:Date.now()}))}catch{}
 }

 if(canal){
  canal.addEventListener('message',e=>{
   const m=e.data
   if(!m||m.cuenta!==id)return
   if(m.tipo==='pregunta'){
    if(puedeEscribir())avisar({tipo:'hay',q:m.q})
   }else if(m.tipo==='cambio')puedeEscribir()
  })
  canal.start?.()
 }

 let enCurso=null
 async function adquirir({forzar=false,esperarMs=0}={}){
  if(estado==='mia')return true
  if(estado==='perdida'||cerrado)return false
  if(enCurso)return enCurso
  enCurso=(async()=>{
   try{
    if(locks){
     try{return await conWeb(forzar,esperarMs)}
     catch(e){
      // Si el navegador no deja usar Web Locks, se usa el respaldo.
      if(estado==='mia')return puedeEscribir()
      locks=null
      return await conRespaldo(forzar)
     }
    }
    return await conRespaldo(forzar)
   }finally{enCurso=null}
  })()
  return enCurso
 }

 // Suelta el bloqueo al salir. La marca queda: el juego aún puede guardar mientras se cierra,
 // hasta que otra pestaña tome la cuenta y la cambie.
 function liberar({definitivo=false}={}){
  if(definitivo){
   estado='cerrada'
   cerrado=true
   detenerVigilancia()
  }
  const anterior=estado
  const f=soltar;soltar=null
  if(!locks&&f){
   try{f()}catch{}
  }else if(f)try{f()}catch{}
  if(!definitivo&&anterior==='mia'){
   // La página se está cerrando. Conservamos la marca para los últimos guardados.
   detenerVigilancia()
  }
 }

 return {
  adquirir,puedeEscribir,liberar,
  get estado(){return estado},
  get token(){return token},
  cerrarCanal(){try{canal?.close()}catch{}}
 }
}
