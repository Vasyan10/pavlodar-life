// Доступ к месту водителя и отказ без водительских прав с маршрутом к АвтоЦОНу.
import {tr} from './idioma.js'
import {etiquetaLugar,marcarLugar} from './lugaresJuego.js'
import {esBici,estacionBiciCercana} from './courierBici.js'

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

export function crearAccesoVehiculo({tieneLicencia,p}){
 return c=>{
  if(!c||c.avion||esBici(c)||c.deTrabajo==='examen'||tieneLicencia())return ''
  return avisoSinLicencia({conducir:true})+' '+tr('Sin licencia puedes repartir en bicicleta: {lugar}.',{lugar:etiquetaLugar(estacionBiciCercana(p).id)})
 }
}
