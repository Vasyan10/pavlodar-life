// Конфигурация гаража и эксклюзивной машины владельца игры.
// Расширяется под купленные машины из автосалона (поле autos в сохранении 'garaje').
import {normalizarApodo} from './cuentas.js'

// Логин владельца игры (сравнение без учёта регистра через normalizarApodo).
export const APODO_DUENO_GRANDEUR='Vasyan'

export const AUTO_DUENO={
 id:'grandeur2017',
 nombre:'Hyundai Grandeur 2017',
 motor:'3.0 L',
 color:0x0d0e11,
 placa:'697 AKJ 14',
 velocidadMaxKmh:350,
 velocidadMaxMs:97.23,
 // [vMax m/s, potencia, agarre, arrastreAero]
 rendimiento:[97.23,24,18,0.0012],
 base:'mazda3',
 escala:[1.03,0.99,1.07],
 exclusivoDueno:true,
 comprable:false,
 transferible:false,
}

export function claveVehiculoDueno(){
 return 'c/'+AUTO_DUENO.id+'/'+AUTO_DUENO.color.toString(16).padStart(6,'0')+'/'+AUTO_DUENO.placa+'/0'
}

export function esVehiculoDueno(ve){
 return typeof ve==='string'&&/(?:^|\/)grandeur2017(?:\/|$)/i.test(ve)
}

export function esApodoDueno(apodo,configApodo=APODO_DUENO_GRANDEUR){
 const a=normalizarApodo(apodo)
 const b=normalizarApodo(configApodo)
 return !!a&&!!b&&a===b
}

export function esPlacaKz(str){
 return typeof str==='string'&&/^\d{3}\s+[A-Z]{2,3}\s+\d{2}$/.test(str.trim())
}

export function ordenarParkovki(parkings,x,z){
 return [...(parkings||[])]
  .map(l=>({...l,dist:Math.hypot((l.x??0)-x,(l.z??0)-z)}))
  .sort((a,b)=>a.dist-b.dist)
}

export function elegirLugarParkovka(lot,ocupados=[]){
 const spots=lot?.spots||[]
 if(!spots.length)return {x:lot.x,z:lot.z,heading:0}
 for(const s of spots){
  const choca=ocupados.some(o=>o&&Math.hypot((o.x??0)-s.x,(o.z??0)-s.z)<3.2)
  if(!choca)return s
 }
 return spots[0]
}
