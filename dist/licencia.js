// Estado de la licencia de conducir, cooldown de reintento y lógica pura del examen (teoría y ruta).
import {leerInicioCuenta,guardarInicioCuenta,estadoAlmacen} from './almacenCuenta.js'
import {CONFIG_EXAMEN,PREGUNTAS_PDD} from './preguntasPdd.js'
import {AREA_ESTACIONAMIENTO,RUTA_EXAMEN} from './datosAutoescuela.js'

export const ESTADO_LICENCIA_DEFECTO=Object.freeze({
 version:1,
 aprobada:false,
 teoriaAprobada:false,
 reintentoHasta:0,
 fecha:null,
 aciertosTeoria:0,
})

let respaldoMemoria=null

function normalizarEstado(raw){
 if(!raw||typeof raw!=='object')return {...ESTADO_LICENCIA_DEFECTO}
 return {
  version:1,
  aprobada:Boolean(raw.aprobada),
  teoriaAprobada:Boolean(raw.teoriaAprobada||raw.aprobada),
  reintentoHasta:Number.isFinite(+raw.reintentoHasta)?Math.max(0,+raw.reintentoHasta):0,
  fecha:typeof raw.fecha==='string'?raw.fecha:null,
  aciertosTeoria:Number.isFinite(+raw.aciertosTeoria)?Math.max(0,Math.floor(+raw.aciertosTeoria)):0,
 ...(Number.isSafeInteger(raw.revocada)&&raw.revocada>0?{revocada:raw.revocada}:{}),
 }
}

export function leerEstadoLicencia(){
 const r=leerInicioCuenta('licencia')
 if(r.bloqueado)return normalizarEstado(respaldoMemoria)
 if(!r.valor)return {...ESTADO_LICENCIA_DEFECTO}
 try{return normalizarEstado(JSON.parse(r.valor))}
 catch{return {...ESTADO_LICENCIA_DEFECTO}}
}

export function guardarEstadoLicencia(estado){
 const limpio=normalizarEstado(estado)
 const r=guardarInicioCuenta('licencia',JSON.stringify(limpio))
 if(r.ok){respaldoMemoria=limpio;return {ok:true,estado:limpio}}
 // En modo legado (?prueba) mantener el estado en memoria de sesión para pruebas manuales.
 if(estadoAlmacen().modo!=='cuenta'){respaldoMemoria=limpio;return {ok:true,estado:limpio,memoria:true}}
 return {ok:false,codigo:r.codigo,estado:limpio}
}

export function reiniciarMemoriaLicencia(){respaldoMemoria=null}

// En ?prueba o Bogotá no se bloquea la contratación para no romper las pruebas existentes.
export function tieneLicencia({requerida=true}={}){
 if(!requerida)return true
 return leerEstadoLicencia().aprobada
}

export function esperaRestante(estado=leerEstadoLicencia(),ahora=Date.now()){
 const hasta=Number(estado?.reintentoHasta||0)
 if(!hasta||hasta<=ahora)return 0
 return Math.ceil((hasta-ahora)/1000)
}

export function formatearEspera(segundos){
 const s=Math.max(0,Math.ceil(segundos))
 const m=Math.floor(s/60),r=s%60
 return m+':'+String(r).padStart(2,'0')
}

export function barajar(lista,rng=Math.random){
 const a=[...lista]
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}

export function prepararTeoria(preguntas=PREGUNTAS_PDD,config=CONFIG_EXAMEN,rng=Math.random){
 const cantidad=Math.min(config.preguntas||20,preguntas.length)
 const elegidas=barajar(preguntas,rng).slice(0,cantidad)
 return elegidas.map(q=>{
  const pares=q.options.map((texto,idx)=>({texto,esCorrecta:idx===q.correct}))
  const mezcladas=barajar(pares,rng)
  return {
   id:q.id,
   topic:q.topic,
   question:q.question,
   options:mezcladas.map(o=>o.texto),
   correct:mezcladas.findIndex(o=>o.esCorrecta),
   explanation:q.explanation,
   clause:q.clause,
  }
 })
}

export function registrarResultadoTeoria(aprobada,aciertos=0,ahora=Date.now()){
 const prev=leerEstadoLicencia()
 if(aprobada){
  return guardarEstadoLicencia({...prev,teoriaAprobada:true,aciertosTeoria:aciertos,reintentoHasta:0})
 }
 return guardarEstadoLicencia({
  ...prev,
  aciertosTeoria:aciertos,
  reintentoHasta:ahora+CONFIG_EXAMEN.esperaSegundos*1000,
 })
}

// Al fallar la práctica se conserva teoriaAprobada para que el reintento pase directo a la práctica.
export function registrarResultadoPractica(aprobada,ahora=Date.now()){
 const prev=leerEstadoLicencia()
 if(aprobada){
  return guardarEstadoLicencia({
   ...prev,
   aprobada:true,
   teoriaAprobada:true,
   reintentoHasta:0,
   fecha:new Date(ahora).toISOString(),
  })
 }
 return guardarEstadoLicencia({
  ...prev,
  teoriaAprobada:true,
  reintentoHasta:ahora+CONFIG_EXAMEN.esperaSegundos*1000,
 })
}

function distSegmento(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1]
 const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}

export function distanciaARuta(x,z,recorrido=RUTA_EXAMEN.recorrido,salida=AREA_ESTACIONAMIENTO.salida,poligonoPlaza=AREA_ESTACIONAMIENTO.poligono){
 let mejor=Infinity
 for(const linea of [recorrido,salida]){
  for(let i=1;i<linea.length;i++){
   const d=distSegmento(x,z,linea[i-1],linea[i])
   if(d<mejor)mejor=d
  }
 }
 if(poligonoPlaza?.length){
  let dentro=false
  for(let i=0,j=poligonoPlaza.length-1;i<poligonoPlaza.length;j=i++){
   const a=poligonoPlaza[i],b=poligonoPlaza[j]
   if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])dentro=!dentro
   const d=distSegmento(x,z,a,b)
   if(d<mejor)mejor=d
  }
  if(dentro)return 0
 }
 return mejor
}
