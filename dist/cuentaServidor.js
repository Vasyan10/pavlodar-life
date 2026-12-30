// Sincronización de identidad, billetera y licencia con el servidor en línea.
// Nunca envía contraseñas: usa un token secreto aleatorio por cuenta (guardado localmente
// y verificado por hash SHA-256 en el servidor). Si no hay conexión, el modo sin conexión
// sigue funcionando con el almacenamiento local.
import {
 estadoAlmacen,leerInicioCuenta,guardarInicioCuenta,respaldarParaServidor
} from './almacenCuenta.js'
import {arsenal} from './arsenal.js'
import {leerEstadoLicencia,guardarEstadoLicencia} from './licencia.js'
import {PRECIO_LICENCIA,establecerProveedorRemoto} from './compraLicencia.js'

function generarTokenSecreto(){
 const bytes=new Uint8Array(32)
 crypto.getRandomValues(bytes)
 let s=''
 for(let i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i])
 return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}

function nuevoOpId(prefijo='op'){
 if(typeof crypto?.randomUUID==='function')return prefijo+'-'+crypto.randomUUID()
 return prefijo+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
}

function leerMetaServidor(){
 const r=leerInicioCuenta('servidor')
 if(r.bloqueado)return {bloqueado:true,datos:null}
 if(!r.valor)return {bloqueado:false,datos:null}
 try{
  const d=JSON.parse(r.valor)
  if(d&&typeof d==='object'&&typeof d.token==='string'&&d.token.length>=32)return {bloqueado:false,datos:d}
 }catch{}
 return {bloqueado:false,datos:null}
}

function obtenerOCrearMeta(){
 const r=leerMetaServidor()
 if(r.bloqueado)return null
 if(r.datos)return r.datos
 const nuevo={version:1,token:generarTokenSecreto(),migrado:false,creado:new Date().toISOString()}
 const w=guardarInicioCuenta('servidor',JSON.stringify(nuevo))
 return w.ok?nuevo:null
}

export function iniciarCuentaServidor({red,alEstado}={}){
 let autenticado=false
 let precioLicencia=PRECIO_LICENCIA
 let estadoRemoto=null
 let pendienteCompra=null
 const oyentesEstado=new Set()
 if(typeof alEstado==='function')oyentesEstado.add(alEstado)

 function notificarEstado(){
  for(const fn of oyentesEstado){try{fn(estadoRemoto)}catch{}}
 }

 function aplicarEstado(est){
  if(!est||typeof est!=='object')return
  respaldarParaServidor()
  estadoRemoto=est
  if(Number.isFinite(est.precioLicencia)&&est.precioLicencia>0)precioLicencia=est.precioLicencia
  if(Number.isFinite(est.saldo)&&est.saldo>=0)arsenal.sincronizarSaldo(est.saldo)
  const localLic=leerEstadoLicencia()
  if(est.licencia&&!localLic.aprobada){
   guardarEstadoLicencia({
    ...localLic,
    aprobada:true,
    teoriaAprobada:true,
    reintentoHasta:0,
    fecha:est.licenciaFecha||localLic.fecha||new Date().toISOString(),
   })
  }else if(!est.licencia&&localLic.aprobada){
   // Si aprobó el examen sin conexión, sincronizarla al reconectar.
   red?.enviarExtra?.({t:'cuenta_licencia_examen',opId:nuevoOpId('ex')})
  }
  const meta=leerMetaServidor().datos
  if(meta&&est.migrado&&!meta.migrado){
   guardarInicioCuenta('servidor',JSON.stringify({...meta,migrado:true,migradoFecha:new Date().toISOString()}))
  }
  notificarEstado()
 }

 function autenticar(){
  autenticado=false
  if(!red?.activo||estadoAlmacen().modo!=='cuenta')return false
  const meta=obtenerOCrearMeta()
  if(!meta)return false
  const msg={t:'cuenta_auth',token:meta.token}
  if(!meta.migrado){
   const lic=leerEstadoLicencia()
   msg.migrar={saldo:arsenal.plata,licencia:!!lic.aprobada,fecha:lic.fecha||null}
  }
  return !!red.enviarExtra?.(msg)
 }

 function manejarMensaje(m){
  if(!m||typeof m.t!=='string')return false
  if(m.t==='cuenta'){
   if(m.ok&&m.estado){
    autenticado=true
    aplicarEstado(m.estado)
   }else{
    autenticado=false
   }
   return true
  }
  if(m.t==='cuenta_mov'){
   if(m.estado)aplicarEstado(m.estado)
   return true
  }
  if(m.t==='compra_licencia'){
   if(m.estado)aplicarEstado(m.estado)
   if(pendienteCompra&&(!m.opId||m.opId===pendienteCompra.opId)){
    const p=pendienteCompra
    pendienteCompra=null
    clearTimeout(p.timer)
    p.resolve(m.ok?{ok:true,precio:m.precio??precioLicencia,saldo:m.saldo??arsenal.plata}:{ok:false,codigo:m.codigo||'error'})
   }
   return true
  }
  return false
 }

 function comprarLicenciaNpc(){
  if(!autenticado||!red?.activo)return Promise.resolve({ok:false,codigo:'sin_conexion'})
  if(pendienteCompra)return Promise.resolve({ok:false,codigo:'en_curso'})
  const opId=nuevoOpId('lic')
  return new Promise(resolve=>{
   const timer=setTimeout(()=>{
    if(pendienteCompra?.opId===opId){
     pendienteCompra=null
     resolve({ok:false,codigo:'tiempo'})
    }
   },10000)
   pendienteCompra={opId,resolve,timer}
   if(!red.enviarExtra?.({t:'comprar_licencia_npc',opId})){
    clearTimeout(timer);pendienteCompra=null
    resolve({ok:false,codigo:'sin_conexion'})
   }
  })
 }

 function notificarExamen(){
  if(!autenticado||!red?.activo)return false
  return !!red.enviarExtra?.({t:'cuenta_licencia_examen',opId:nuevoOpId('ex')})
 }

 const api={
  activo:()=>autenticado&&!!red?.activo,
  precio:()=>precioLicencia,
  estado:()=>estadoRemoto,
  alEstado(fn){oyentesEstado.add(fn);return ()=>oyentesEstado.delete(fn)},
  comprarLicenciaNpc,
  notificarExamen,
  autenticar,
 }

 // Reportar ingresos y gastos del cliente al servidor mientras está en línea.
 arsenal.alMovimiento?.(({tipo,monto})=>{
  if(!autenticado||!red?.activo||!Number.isFinite(monto)||monto<=0)return
  red.enviarExtra?.({t:'cuenta_mov',opId:nuevoOpId('mov'),tipo,monto:Math.floor(monto)})
 })

 red?.alMensaje?.(manejarMensaje)
 red?.alConectar?.(()=>autenticar())
 red?.alDesconectar?.(()=>{
  autenticado=false
  if(pendienteCompra){
   const p=pendienteCompra;pendienteCompra=null
   clearTimeout(p.timer)
   p.resolve({ok:false,codigo:'sin_conexion'})
  }
 })

 establecerProveedorRemoto(api)
 return api
}
