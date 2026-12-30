// Единая проверка порогов заказов для городских грузоперевозок, уровней грузовиков и дальнобоя.
// Владелец определяется так же, как для Grandeur: подтверждение сервером + аккаунт владельца.
// Права обязательны для всех. Счётчики заказов не изменяются.
import {esApodoDueno} from './garajeConfig.js'
import {apodoCuentaActiva,leerPartida} from './almacenCuenta.js'

export const UMBRALES_TRABAJO=Object.freeze({cargaUrbana:20,largaDistancia:30})

export function duenoVerificadoTrabajo(){
 try{
  return globalThis.__garaje?.estado?.().verificadoDueno===true&&
   esApodoDueno(apodoCuentaActiva()||leerPartida('nombre')||'')
 }catch{return false}
}

export function umbralTrabajoAbierto(cantidad,umbral,licencia){
 if(licencia!==true)return false
 if(cantidad>=umbral)return true
 return duenoVerificadoTrabajo()
}

export function licenciaTrabajoNoRequerida(){return duenoVerificadoTrabajo()}
