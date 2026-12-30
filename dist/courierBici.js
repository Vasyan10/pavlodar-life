// Trabajo de mensajero en bicicleta en Pavlodar. No requiere licencia.
// Datos de las estaciones, distancias y pago actual del reparto.
import {registrarLugar} from './lugaresJuego.js'
import {leerInicioCuenta} from './almacenCuenta.js'

// Оплата велокурьера по фактическому времени заказа (маршруты 150–380 м, в среднем 265 м).
// Оценка модели: около 56 с на заказ с разгоном, остановками и паузой между заказами.
// За смену из 20 заказов с чаевыми и бонусом серии около 541 ₸ за заказ, около 35 000 ₸ в час (75% от такси).
export const PAGO_REPARTO=Object.freeze({base:234,metro:.372,multaTarde:.5,propina:47})

export const DISTANCIAS_BICI=Object.freeze({desde:[35,120],min:150,max:380,ajuste:60,tiempoBase:40,velocidad:3.5})

const PALABRAS=['курьер','велосипед','велосипеды','доставка','велокурьер','без прав',
 'жеткізуші','велосипед','жеткізу','курьер','courier','bicycle','bike','bikes','delivery','repartidor','bicicleta']

export const ESTACIONES_BICI=Object.freeze([
 {id:'bicisInicio',nombre:'Велосипеды для курьеров',direccion:'ул. Кривенко',color:'#22c55e',
  bicis:[[39991,39984,3.0637],[39992.8,39983.86,3.0637],[39994.6,39983.72,3.0637]]},
 {id:'bicisAutoczon',nombre:'Велосипеды у АвтоЦОНа',direccion:'ул. Космонавтов, 2',color:'#22c55e',
  bicis:[[40331,36655,1.5708],[40331,36656.8,1.5708]]},
])

for(const e of ESTACIONES_BICI){
 const [a,b]=[e.bicis[0],e.bicis[e.bicis.length-1]]
 registrarLugar({id:e.id,nombre:e.nombre,direccion:e.direccion,color:e.color,palabrasClave:PALABRAS,
  x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,a:a[2]})
}

export const esBici=c=>!!c?.ride&&(c.tipo==='bike'||c.tipo==='ebike')

export function estacionBiciCercana(p){
 let mejor=ESTACIONES_BICI[0],d=Infinity
 for(const e of ESTACIONES_BICI){
  const q=e.bicis[0],n=Math.hypot(q[0]-p.x,q[1]-p.z)
  if(n<d){d=n;mejor=e}
 }
 return mejor
}

// Только для показа подсказок. Работать курьером можно без водительских прав.
export function tieneLicenciaGuardada(){
 try{
  const r=leerInicioCuenta('licencia')
  const e=r.valor?JSON.parse(r.valor):null
  return !!(e&&(e.aprobada))
 }catch{return false}
}
