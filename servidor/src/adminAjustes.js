// Настройки админ-панели. Журнал отсюда не отключается.
import {EMPRESAS} from './empresas.js'

const CLAVE='admin:ajustes'
const ПО_УМОЛЧАНИЮ={confirmarDinero:true,confirmarBloqueo:true,aprobarLideres:false,uvedomleniya:true}

export async function leerAjustes(mesa){
 const v=await mesa.economia.almacen.get(CLAVE)
 const src=v&&typeof v==='object'?v:{}
 return {
  confirmarDinero:src.confirmarDinero!==false,
  confirmarBloqueo:src.confirmarBloqueo!==false,
  aprobarLideres:src.aprobarLideres===true,
  uvedomleniya:src.uvedomleniya!==false
 }
}

export async function manejarAjustes(mesa,m,todos){
 const fallo=codigo=>({ok:false,codigo})
 if(m.op==='ajustes_estado')return {ok:true,ajustes:await leerAjustes(mesa)}
 if(m.op==='ajustes_guardar'){
  const a=m.ajustes
  if(!a||typeof a!=='object')return fallo('accion_invalida')
  for(const k of ['confirmarDinero','confirmarBloqueo','aprobarLideres','uvedomleniya']){
   if(typeof a[k]!=='boolean')return fallo('accion_invalida')
  }
  const ajustes={
   confirmarDinero:a.confirmarDinero,
   confirmarBloqueo:a.confirmarBloqueo,
   aprobarLideres:a.aprobarLideres,
   uvedomleniya:a.uvedomleniya
  }
  await mesa.economia.almacen.put(CLAVE,ajustes)
  const mandar=(d,txt)=>mesa.mandar(d,txt),buscar=w=>mesa.recordar(w)
  for(const empresa of Object.keys(EMPRESAS)){
   await mesa.empresas.fijarAprobacion(empresa,ajustes.aprobarLideres,todos,mandar,buscar)
  }
  return {ok:true,ajustes}
 }
 return fallo('accion_invalida')
}

export const OPS_AJUSTES=new Set(['ajustes_estado','ajustes_guardar'])
