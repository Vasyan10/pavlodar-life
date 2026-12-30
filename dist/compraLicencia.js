// Único punto de compra de la licencia. Más adelante este proveedor puede cambiarse por otro del servidor:
// consultar() devuelve el estado actual y comprar() realiza un solo cobro con la entrega de la licencia.
import {arsenal} from './arsenal.js'
import {estadoAlmacen,guardarCompraLicenciaLocal} from './almacenCuenta.js'
import {leerEstadoLicencia} from './licencia.js'

export const PRECIO_LICENCIA=100000

const local={
 consultar(){
  return {
   disponible:estadoAlmacen().modo==='cuenta',
   precio:PRECIO_LICENCIA,
   saldo:arsenal.plata,
   licenciada:leerEstadoLicencia().aprobada
  }
 },
 ejecutar(cuentaId){
  const actual=estadoAlmacen()
  if(actual.modo!=='cuenta')return {ok:false,codigo:'cuenta'}
  if(actual.cuentaId!==cuentaId)return {ok:false,codigo:'bloqueado'}
  const previo=leerEstadoLicencia()
  return arsenal.cobrarGuardando(datos=>guardarCompraLicenciaLocal({
   precio:PRECIO_LICENCIA,
   arsenal:datos,
   licencia:{
    version:1,aprobada:true,teoriaAprobada:true,reintentoHasta:0,
    fecha:new Date().toISOString(),aciertosTeoria:previo.aciertosTeoria
   }
  }))
 }
}

export function crearCompraLicencia(proveedor=local){
 let enCurso=false
 return {
  consultar:()=>proveedor.consultar(),
  async comprar({confirmado=false}={}){
   if(confirmado!==true)return {ok:false,codigo:'sin_confirmar'}
   if(enCurso)return {ok:false,codigo:'en_curso'}
   enCurso=true
   try{
    const estado=proveedor.consultar()
    if(!estado.disponible)return {ok:false,codigo:'cuenta'}
    if(estado.licenciada)return {ok:false,codigo:'ya_tiene'}
    const cuentaId=estadoAlmacen().cuentaId
    const hacer=()=>proveedor.ejecutar(cuentaId)
    let locks=null
    try{locks=globalThis.navigator?.locks||null}catch{}
    return locks?.request?await locks.request('pavlodar-compra-licencia',hacer):await hacer()
   }catch{
    return {ok:false,codigo:'error'}
   }finally{enCurso=false}
  }
 }
}

export const compraLicencia=crearCompraLicencia()
