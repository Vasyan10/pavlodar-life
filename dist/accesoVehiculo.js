// Доступ к месту водителя и отказ без водительских прав с маршрутом к АвтоЦОНу.
import {tr} from './idioma.js'
import {etiquetaLugar,marcarLugar} from './lugaresJuego.js'
import {esBici,estacionBiciCercana} from './courierBici.js'

let ultimoAviso=''
export const esAvisoConducir=s=>!!ultimoAviso&&s===ultimoAviso

export function avisoSinLicencia({conducir=false}={}){
 const lugar=etiquetaLugar('autoczon')
 const marcado=marcarLugar('autoczon')
 if(conducir)return tr(marcado
  ?'Para conducir necesitas licencia de conducir. Rinde el examen aquí: {lugar}. Ruta marcada.'
  :'Para conducir necesitas licencia de conducir. Rinde el examen aquí: {lugar}.',{lugar})
 return tr(marcado
  ?'Para trabajar de conductor necesitas licencia de conducir. Rinde el examen aquí: {lugar}. Ruta marcada.'
  :'Para trabajar de conductor necesitas licencia de conducir. Rinde el examen aquí: {lugar}.',{lugar})
}

export function crearAccesoVehiculo({tieneLicencia,p=null}){
 return c=>{
  // Права нужны для всех машин, включая личный Grandeur из гаража.
  if(!c||c.avion||esBici(c)||c.deTrabajo==='examen'||(c.taxiNpc&&c.pasajeroNpc)||tieneLicencia())return ''
  const taxi=globalThis.__taxiNpc
   ?tr('Puedes llegar en taxi: botón «{boton}» → {destino}.',{boton:'🚕 '+tr('Taxi'),destino:tr('АвтоЦОН')})
   :tr('Sin licencia puedes repartir en bicicleta: {lugar}.',{lugar:etiquetaLugar(estacionBiciCercana(p).id)})
  ultimoAviso=avisoSinLicencia({conducir:true})+'\n'+taxi
  return ultimoAviso
 }
}
