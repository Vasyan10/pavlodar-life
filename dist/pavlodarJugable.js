// Los identificadores de la partida se conservan; los accesos pertenecen a Pavlodar.
import {esPavlodar} from './pavlodarMundo.js'
export {esPavlodar}
import {SERVICIOS} from './pavlodarServicios.js'
import {tr} from './idioma.js'
export function adaptarMisiones(lugares,misiones){
 if(!esPavlodar)return
 Object.assign(lugares,SERVICIOS.destinos)
 const nombres=['Серик','Алина','Айгуль','Доктор Ерлан','Дана','Арман','Бабушка Валентина','Тимур','Руслан','Инспектор Марат']
 const frases=[
  tr('Conoce Pavlodar: camina hasta {lugar} y vuelve a disfrutar de la ciudad.',{lugar:lugares.parque93.nombre}),
  tr('Necesito llevar un recado a {lugar}. Consigue un carro y salimos.',{lugar:lugares.virrey.nombre}),
  tr('Este almuerzo tiene que llegar caliente a {lugar}. Conduce con cuidado.',{lugar:lugares.torre90.nombre}),
  tr('Entrega estos documentos en {lugar}. Te esperan en la entrada.',{lugar:lugares.calle100.nombre}),
  tr('Vamos de compras a {lugar}. Busca un carro y sigue la ruta.',{lugar:lugares.unilago.nombre}),
  tr('Lleva este café a {lugar}. Sin golpes, por favor.',{lugar:lugares.oficina93.nombre}),
  tr('Acompáñame a {lugar}. Conduce despacio, no tenemos prisa.',{lugar:lugares.calle100.nombre}),
  tr('Recorre cuatro lugares de Pavlodar siguiendo los marcadores. Respeta los cruces.'),
  tr('Entrega tres paquetes en Pavlodar. Puedes elegir el orden de las paradas.'),
  tr('Sigue al vehículo marcado por las calles de Pavlodar. Mantén la distancia.')
 ]
 misiones.forEach((m,i)=>{
  Object.assign(m.personaje,SERVICIOS.misiones[i],{nombre:nombres[i]})
  m.frase=frases[i]
  if(m.id==='piques')m.titulo=tr('Ruta de Pavlodar')
  if(m.id==='norte')m.titulo=tr('Compras en Pavlodar')
  if(m.limite)m.limite=m.id==='piques'?900:600
  for(const s of m.pasos){
   if(s.lugar){s.texto=tr('Llega a {lugar}',{lugar:lugares[s.lugar].nombre});if(s.limite)s.limite=420}
   if(s.tipo==='varios')s.texto=tr('Entrega los tres paquetes en Pavlodar')
  }
 })
}
export function reubicarLocales(lista,tipo){
 if(!esPavlodar)return
 const nombres=tipo==='armerias'?['Арман','Олег','Данияр','Сергей','Тимур','Ержан','Виктор','Марат','Руслан']:['Алексей','Болат','Денис','Илья','Нурлан','Павел','Евгений','Азамат','Андрей']
 lista.forEach((q,i)=>Object.assign(q,SERVICIOS[tipo][i],{nombre:nombres[i]}))
}
export function adaptarTiendas(lista){
 if(!esPavlodar)return
 lista.forEach((q,i)=>{
  const s=SERVICIOS.ropa[i];Object.assign(q.vendedor,s,{nombre:['Алия','Максим','Дина'][i]})
  q.nombre=tr('Ropa de Pavlodar')+' · '+(i+1);q.lugar=s.calle
  q.lema=tr('Ropa para pasear y trabajar en Pavlodar.')
 })
}
export function adaptarCasas(lista){
 if(!esPavlodar)return
 lista.forEach((q,i)=>{
  const s=SERVICIOS.casas[i]
  Object.assign(q.portero,s,{nombre:['Ермек','Василий','Аскар'][i]})
  q.nombre=q.corto=tr('Vivienda en Pavlodar')+' · '+(i+1);q.lugar=s.calle
  q.nota=tr('Vivienda con garaje junto a una calle de Pavlodar.')
  const [x,z,a]=s.via;Object.assign(q.garaje,{x,z,a})
 })
}
export const hospitalesPavlodar=SERVICIOS.hospitales.map(q=>[q.nombre,q.x,q.z,q.via])
