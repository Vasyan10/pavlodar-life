// Sincronización de identidad, billetera y licencia de conducir con el servidor (Parte 0).
// Nunca envía contraseñas: usa un token aleatorio de 32 bytes guardado en el dispositivo.
// Mantiene una cola persistente por cuenta para no perder dinero sin conexión ni al reconectar.
import {estadoAlmacen,leerInicioCuenta,guardarInicioCuenta,respaldarParaServidor} from './almacenCuenta.js'
import {arsenal} from './arsenal.js'
import {leerEstadoLicencia,guardarEstadoLicencia} from './licencia.js'

const MAX_COLA=200
const UMBRAL_INMEDIATO=10000
const UMBRAL_COALESCENCIA=50000
const RETRASO_LOTE_MS=800
const REINTENTO_RITMO_MS=3000

function bytesBase64Url(bytes){
 let bin=''
 for(const b of bytes)bin+=String.fromCharCode(b)
 return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}

function nuevoToken(){
 const b=new Uint8Array(32)
 crypto.getRandomValues(b)
 return bytesBase64Url(b)
}

function nuevoOpId(prefijo){
 const b=new Uint8Array(8)
 crypto.getRandomValues(b)
 return prefijo+'-'+Date.now().toString(36)+'-'+bytesBase64Url(b)
}

export function iniciarCuentaServidor({red,alEstado}={}){
 let autenticado=false
 let migracionEnVuelo=false
 let errorAuth=null
 let estadoRemoto=null
 let servidorSaldo=null
 let cola=[]
 const enVuelo=new Set()
 let timerEnvio=null
 let timerReintento=null
 const oyentesEstado=new Set()
 if(typeof alEstado==='function')oyentesEstado.add(alEstado)
 const comprasTrabajo=new Map()
 let horaServidor=null
 function horaDe(m){horaServidor=Number.isFinite(m.ahoraServidor)?m.ahoraServidor:null}

 async function comprarLicenciaTrabajo(trabajo,dias,opId,camion=null){
  const disponible=()=>autenticado&&!!red?.activo
  if(!disponible())return {ok:false,codigo:'sin_conexion'}
  const cuenta=estadoAlmacen().cuentaId
  // Сначала отправляем предыдущие доходы и расходы, чтобы сервер списал с актуального баланса.
  vaciarCola(true)
  for(let i=0;cola.length&&i<50;i++){
   await new Promise(r=>setTimeout(r,100))
   if(!disponible()||estadoAlmacen().cuentaId!==cuenta)return {ok:false,codigo:'sin_conexion'}
  }
  if(cola.length)return {ok:false,codigo:'pendientes'}
  return new Promise(resolve=>{
   const terminar=r=>{clearTimeout(timer);comprasTrabajo.delete(opId);resolve(r)}
   const timer=setTimeout(()=>terminar({ok:false,codigo:'tiempo'}),10000)
   comprasTrabajo.set(opId,terminar)
   if(!red.enviarExtra?.(camion?{t:'cuenta_camion',opId,camion,trabajo}:{t:'cuenta_licencia_trabajo',opId,trabajo,dias}))terminar({ok:false,codigo:'sin_conexion'})
  })
 }

 function leerMetaServidor(){
  const r=leerInicioCuenta('servidor')
  if(!r.valor)return {datos:null,bloqueado:r.bloqueado}
  try{return {datos:JSON.parse(r.valor),bloqueado:r.bloqueado}}catch{return {datos:null,bloqueado:r.bloqueado}}
 }

 function obtenerOCrearMeta(){
  if(estadoAlmacen().modo!=='cuenta')return null
  const {datos,bloqueado}=leerMetaServidor()
  if(bloqueado)return null
  if(datos&&typeof datos.token==='string'&&datos.token.length>=32)return datos
  respaldarParaServidor()
  const nueva={version:1,token:nuevoToken(),migrado:false,creado:new Date().toISOString()}
  guardarInicioCuenta('servidor',JSON.stringify(nueva))
  return nueva
 }

 function cargarCola(){
  if(estadoAlmacen().modo!=='cuenta')return []
  const r=leerInicioCuenta('colaServidor')
  if(!r.valor)return []
  try{
   const arr=JSON.parse(r.valor)
   if(!Array.isArray(arr))return []
   return arr.filter(x=>x&&typeof x.opId==='string'&&(x.tipo==='ingreso'||x.tipo==='gasto'||x.tipo==='reembolso')&&Number.isSafeInteger(x.monto)&&x.monto>0).slice(-MAX_COLA)
  }catch{return []}
 }

 function guardarCola(){
  if(estadoAlmacen().modo!=='cuenta')return
  guardarInicioCuenta('colaServidor',JSON.stringify(cola.slice(-MAX_COLA)))
 }

 function sumaPendiente(){
  let s=0
  for(const item of cola)s+=item.tipo==='gasto'?-item.monto:item.monto
  return s
 }

 function sincronizarMostrado(){
  if(servidorSaldo===null)return
  arsenal.sincronizarSaldo(Math.max(0,servidorSaldo+sumaPendiente()))
 }

 function notificarEstado(){
  for(const fn of oyentesEstado){try{fn(estadoRemoto)}catch{}}
 }

 function limpiarTimers(){
  if(timerEnvio){clearTimeout(timerEnvio);timerEnvio=null}
  if(timerReintento){clearTimeout(timerReintento);timerReintento=null}
 }

 function vaciarCola(forzar=false){
  if(timerEnvio){clearTimeout(timerEnvio);timerEnvio=null}
  if(!autenticado||!red?.activo)return
  for(const item of cola){
   if(enVuelo.has(item.opId))continue
   if(!forzar&&item.esperarHasta&&Date.now()<item.esperarHasta)continue
   enVuelo.add(item.opId)
   const ok=red.enviarExtra?.({t:'cuenta_mov',opId:item.opId,tipo:item.tipo,monto:item.monto})
   if(!ok){enVuelo.delete(item.opId);break}
  }
 }

 function programarEnvio(inmediato=false){
  if(!autenticado||!red?.activo)return
  if(inmediato||cola.length>=6){vaciarCola(true);return}
  if(timerEnvio)return
  timerEnvio=setTimeout(()=>vaciarCola(false),RETRASO_LOTE_MS)
 }

 function aplicarEstado(est){
  if(!est)return
  estadoRemoto=est
  servidorSaldo=Math.max(0,Math.floor(Number(est.saldo)||0))
  sincronizarMostrado()
  const localLic=leerEstadoLicencia()
  const revocada=Number.isSafeInteger(est.licenciaRevocada)?est.licenciaRevocada:0
  if(est.licencia){
   guardarEstadoLicencia({
    ...localLic,
    ...(revocada?{revocada}:{}),
    aprobada:true,
    fecha:est.licenciaFecha||localLic.fecha||new Date().toISOString(),
   })
  }else if(!est.licencia&&revocada!==(localLic.revocada||0)){
   guardarEstadoLicencia({...localLic,aprobada:false,fecha:null,revocada})
  }else if(!est.licencia&&localLic.aprobada){
   red?.enviarExtra?.({t:'cuenta_licencia_examen',opId:nuevoOpId('ex'),...(revocada?{revocada}:{})})
  }
  const meta=leerMetaServidor().datos
  if(meta&&est.migrado&&!meta.migrado){
   guardarInicioCuenta('servidor',JSON.stringify({...meta,migrado:true,migradoFecha:new Date().toISOString()}))
  }
  notificarEstado()
 }

 function autenticar(){
  autenticado=false
  errorAuth=null
  enVuelo.clear()
  limpiarTimers()
  if(!red?.activo||estadoAlmacen().modo!=='cuenta')return false
  const meta=obtenerOCrearMeta()
  if(!meta)return false
  cola=cargarCola()
  const msg={t:'cuenta_auth',token:meta.token}
  if(!meta.migrado){
   // Todo el saldo local previo ya entra en la migración inicial; no duplicarlo en la cola.
   cola=[]
   guardarCola()
   migracionEnVuelo=true
   const lic=leerEstadoLicencia()
   msg.migrar={saldo:arsenal.plata,licencia:!!lic.aprobada,fecha:lic.fecha||null}
  }else{
   migracionEnVuelo=false
  }
  return !!red.enviarExtra?.(msg)
 }

 function manejarMensaje(m){
  if(!m||typeof m.t!=='string')return false
  if(m.t==='cuenta'||m.t==='cuenta_mov'||m.t==='cuenta_licencia_trabajo'||m.t==='cuenta_camion')horaDe(m)
  if(m.t==='cuenta_licencia_trabajo'||m.t==='cuenta_camion'){
   if(m.estado){
    estadoRemoto=m.estado
    servidorSaldo=Math.max(0,Math.floor(Number(m.estado.saldo)||0))
    sincronizarMostrado()
    notificarEstado()
   }
   comprasTrabajo.get(m.opId)?.(m)
   return true
  }
  if(m.t==='cuenta'){
   migracionEnVuelo=false
   if(m.ok&&m.estado){
    autenticado=true
    errorAuth=null
    aplicarEstado(m.estado)
    vaciarCola(true)
   }else{
    autenticado=false
    errorAuth=m.codigo||'token_invalido'
    enVuelo.clear()
    limpiarTimers()
    notificarEstado()
   }
   return true
  }
  if(m.t==='cuenta_mov'){
   const opId=typeof m.opId==='string'?m.opId:''
   if(opId)enVuelo.delete(opId)
   if(m.ok&&opId){
    const prevLen=cola.length
    cola=cola.filter(x=>x.opId!==opId)
    if(cola.length!==prevLen)guardarCola()
   }else if(!m.ok&&opId){
    if(m.codigo==='limite_ritmo'){
     const item=cola.find(x=>x.opId===opId)
     if(item)item.esperarHasta=Date.now()+REINTENTO_RITMO_MS
     if(!timerReintento)timerReintento=setTimeout(()=>{timerReintento=null;vaciarCola(false)},REINTENTO_RITMO_MS)
    }else{
     cola=cola.filter(x=>x.opId!==opId)
     guardarCola()
    }
   }
   if(m.estado){
    aplicarEstado(m.estado)
   }
   return true
  }
  return false
 }

 function notificarExamen(){
  if(!autenticado||!red?.activo)return false
  const revocada=leerEstadoLicencia().revocada||0
  return !!red.enviarExtra?.({t:'cuenta_licencia_examen',opId:nuevoOpId('ex'),...(revocada?{revocada}:{})})
 }

 // Encolar todos los ingresos y gastos del cliente (en línea o sin conexión).
 cola=cargarCola()
 arsenal.alMovimiento?.(({tipo,monto})=>{
  if(estadoAlmacen().modo!=='cuenta')return
  const entero=Math.floor(Number(monto))
  if((tipo!=='ingreso'&&tipo!=='gasto'&&tipo!=='reembolso')||!Number.isSafeInteger(entero)||entero<=0)return
  const meta=leerMetaServidor().datos
  // Si la cuenta aún no se ha migrado ni está migrando, el movimiento ya está incluido en arsenal.plata.
  if(!meta?.migrado&&!migracionEnVuelo)return
  const ult=cola[cola.length-1]
  if(ult&&!enVuelo.has(ult.opId)&&ult.tipo===tipo&&(tipo==='gasto'||ult.monto+entero<=UMBRAL_COALESCENCIA)){
   ult.monto+=entero
  }else{
   if(cola.length>=MAX_COLA)cola.shift()
   cola.push({opId:nuevoOpId('mov'),tipo,monto:entero})
  }
  guardarCola()
  programarEnvio(entero>=UMBRAL_INMEDIATO)
 })

 if(typeof window!=='undefined'){
  window.addEventListener('pagehide',()=>vaciarCola(true))
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')vaciarCola(true)})
 }

 red?.alMensaje?.(manejarMensaje)
 red?.alConectar?.(()=>autenticar())
 red?.alDesconectar?.(()=>{
  for(const terminar of [...comprasTrabajo.values()])terminar({ok:false,codigo:'sin_conexion'})
  autenticado=false
  migracionEnVuelo=false
  enVuelo.clear()
  limpiarTimers()
  notificarEstado()
 })

 return {
  activo:()=>autenticado&&!!red?.activo,
  errorAuth:()=>errorAuth,
  pendientes:()=>cola.length,
  estado:()=>estadoRemoto,
  alEstado(fn){oyentesEstado.add(fn);return ()=>oyentesEstado.delete(fn)},
  notificarExamen,
  autenticar,
  comprarLicenciaTrabajo,
  comprarCamion:(camion,trabajo,opId)=>comprarLicenciaTrabajo(trabajo,0,opId,camion),
  horaServidor:()=>horaServidor,
  actualizarEstado(){if(autenticado&&red?.activo)return !!red.enviarExtra?.({t:'cuenta_estado'});return false},
  vaciarCola:()=>vaciarCola(true),
 }
}
