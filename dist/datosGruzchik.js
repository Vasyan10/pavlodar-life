// Точки грузчика из /workspace/shared/obekty.json и оплата по шкале курьера.
import {registrarLugar} from './lugaresJuego.js'
import {PAGO_REPARTO} from './courierBici.js'

export const PAGO_GRUZCHIK=Object.freeze({
 base:PAGO_REPARTO.base,
 metro:PAGO_REPARTO.metro,
 fraccion:0.2,
 redondeo:10,
 minimoCiclo:18,
 factorVelocidad:0.65,
 velocidadCarga:5.25*0.65,
 velocidadVuelta:5.25,
})
export const VELOCIDAD_CON_CAJA=1.7*PAGO_GRUZCHIK.factorVelocidad

export const MALLS_GRUZCHIK=Object.freeze([
 {id:'gruzchik-city-centre',nombre:'Грузчик · City Centre',direccion:'ул. Академика Сатпаева, 130',
  desde:{x:39884.7,z:40076.4},
  destinos:[{x:39889.3,z:40116.0,d:42},{x:39897.3,z:40115.5,d:50},{x:39905.3,z:40115.0,d:58}]},
 {id:'gruzchik-tsum',nombre:'Грузчик · ЦУМ',direccion:'ул. Академика Сатпаева, 63',
  desde:{x:40028.6,z:40186.5},
  destinos:[{x:40013.5,z:40212.7,d:42},{x:40014.0,z:40220.7,d:50},{x:40014.6,z:40228.7,d:58}]},
 {id:'gruzchik-novy-tsum',nombre:'Грузчик · Новый ЦУМ',direccion:'ул. Академика Сатпаева, 63/1',
  desde:{x:40084.2,z:40236.2},
  destinos:[{x:40082.3,z:40274.2,d:42},{x:40074.4,z:40274.7,d:50},{x:40066.4,z:40275.2,d:58}]},
 {id:'gruzchik-tulpar',nombre:'Грузчик · Тулпар',direccion:'пр. Нурсултана Назарбаева, 30',
  desde:{x:41647.9,z:40021.3},
  destinos:[{x:41675.6,z:39991.5,d:42},{x:41676.6,z:39983.6,d:50},{x:41674.6,z:39976.1,d:58}]},
 {id:'gruzchik-batyr',nombre:'Грузчик · Батыр молл',direccion:'ул. Камзина, 67/1',
  desde:{x:43318.5,z:41124.2},
  destinos:[{x:43314.5,z:41160.4,d:42},{x:43310.4,z:41164.4,d:50},{x:43302.4,z:41164.8,d:58}]},
 {id:'gruzchik-greenwich',nombre:'Грузчик · Greenwich',direccion:'ул. Камзина, 67/1',
  desde:{x:43241.0,z:40957.6},
  destinos:[{x:43243.5,z:40999.5,d:42},{x:43243.9,z:41007.5,d:50},{x:43244.4,z:41015.5,d:58}]},
])

const PALABRAS=['грузчик','работа','без прав','коробка','тц','торговый центр',
 'жүк тасушы','жұмыс','қорап','loader','job','work','box','no license']

for(const m of MALLS_GRUZCHIK){
 registrarLugar({id:m.id,nombre:m.nombre,direccion:m.direccion,color:'#f59e0b',
  palabrasClave:[...PALABRAS,m.nombre],x:m.desde.x,z:m.desde.z})
}

export function pagoCaja(distancia){
 return Math.round((PAGO_GRUZCHIK.base+PAGO_GRUZCHIK.metro*distancia)*PAGO_GRUZCHIK.fraccion/PAGO_GRUZCHIK.redondeo)*PAGO_GRUZCHIK.redondeo
}
export function cicloMinimo(distancia){
 const ida=distancia/PAGO_GRUZCHIK.velocidadCarga
 const vuelta=distancia/PAGO_GRUZCHIK.velocidadVuelta
 return Math.max(PAGO_GRUZCHIK.minimoCiclo,ida+vuelta)
}
export function mallGruzchikCercano(p){
 let mejor=MALLS_GRUZCHIK[0],d=Infinity
 for(const m of MALLS_GRUZCHIK){
  const n=Math.hypot(m.desde.x-p.x,m.desde.z-p.z)
  if(n<d){d=n;mejor=m}
 }
 return mejor
}
