// Продажа автопарка в автосалоне Aster.kz и замена снятых с продажи машин в гараже.
import {AVTOPARK,CLASES_AVTOPARK,CLASE_ANTIGUOS,ERTIS_EN_VENTA,ANTIGUOS_6,avtoparkRazreshen} from './avtoparkCatalogo.js'
import {AVTOPARK_MODELOS} from './avtoparkModelos.js'

const redondear=(x,paso)=>Math.round(x/paso)*paso

// Характеристики как у машин автосалона: [vMax м/с, мощность, сцепление, аэросопротивление].
export function rendimientoPorVelocidad(kmh){
 const v=kmh/3.6
 return [Math.round(v*10)/10,Math.round((2+kmh*0.045)*10)/10,Math.round((6.5+kmh*0.017)*10)/10,0.0012]
}

export function modeloListo(id){
 const m=AVTOPARK_MODELOS[id]
 return !!(m&&typeof m.archivo==='string'&&m.archivo)
}

export function fichaAvtopark(a){
 const m=AVTOPARK_MODELOS[a.id]||{}
 const nombreSpec=typeof m.nombre === 'string' ? m.nombre.trim() : ''
 // Имя вида «04-granta» — заглушка из имени папки, берём название из каталога.
 const nombreBase=nombreSpec && !/^\d{1,2}-/.test(nombreSpec) ? nombreSpec : a.nombre
 const anio=Number.isInteger(m.anio) ? m.anio : a.anio
 const nombre=/\b(19|20)\d{2}\b/.test(nombreBase) ? nombreBase : nombreBase+' '+anio
 return {
  id:a.id,
  n:a.n,
  nombre,
  anio,
  clase:a.clase,
  motor:typeof m.motor === 'string' && m.motor ? m.motor : a.motor,
  velocidadMaxKmh:a.velocidadMaxKmh,
  precio:a.precio,
  usado:false,
  base:a.modelo,
  color:Number.isInteger(m.color) ? m.color : 0xd8d8d5,
  placaSalon:'',
  rendimiento:rendimientoPorVelocidad(a.velocidadMaxKmh),
  avtopark:true,
  autor:m.autor||'',
  fuente:m.fuente||'',
 }
}

// Все 49 продаваемых машин каталога (независимо от готовности модели), №32 сюда не входит.
export const AVTOPARK_FICHAS=AVTOPARK.map(fichaAvtopark)
export const AVTOPARK_FICHAS_POR_ID=new Map(AVTOPARK_FICHAS.map(f=>[f.id,f]))

export function avtoparkListos(){
 return AVTOPARK_FICHAS.filter(f=>modeloListo(f.id)&&avtoparkRazreshen(f.n))
}

// Первая партия пришла, если импортирована хотя бы одна новая модель.
export function hayPrimeraPartiya(){
 return avtoparkListos().length>0
}

export function clasesConЗаменой(){
 const s=new Set()
 for(const f of avtoparkListos())s.add(f.clase)
 return s
}

// 31.12 01:03 владелец: снять с продажи и с площадки все ERTIS и все 6 старых сразу,
// как только в продаже есть хотя бы одна новая машина автопарка.
export function antiguoSnyat(id){
 if(!hayPrimeraPartiya())return false
 return ERTIS_EN_VENTA.includes(id)||ANTIGUOS_6.includes(id)
}

const PUESTOS_NOVYH=[
 {x:39022.0,z:37327.7,heading:-1.57},
 {x:39022.0,z:37331.5,heading:-1.57},
 {x:39022.0,z:37341.0,heading:-1.57},
 {x:39022.0,z:37345.5,heading:-1.57},
]

// Площадка: новые машины занимают места старых (западный ряд, 6 мест) и места ERTIS (восточный ряд, 4 места).
const PUESTOS_ZAPAD=[
 {x:39010.45,z:37327.71,heading:1.5388},
 {x:39010.57,z:37331.21,heading:1.5388},
 {x:39010.68,z:37334.70,heading:1.5388},
 {x:39010.79,z:37338.20,heading:1.5388},
 {x:39010.90,z:37341.70,heading:1.5388},
 {x:39010.95,z:37345.16,heading:1.5388},
]
const PUESTOS_PLOSHCHADKI=[...PUESTOS_ZAPAD,...PUESTOS_NOVYH]

const ORDEN_POKAZA=['biznes','komfort','norm','bich','sport']
// Выставочные новые: сначала по одной из разных готовых классов (дешёвые классы видны), затем добор по цене.
export function vystavkaNovyh(){
 const listos=[...avtoparkListos()].sort((a,b)=>a.precio-b.precio)
 const elegidos=[]
 for(const c of [...CLASES_AVTOPARK].sort((a,b)=>ORDEN_POKAZA.indexOf(a.id)-ORDEN_POKAZA.indexOf(b.id))){
  const enClase=listos.filter(f=>f.clase===c.id)
  if(enClase.length)elegidos.push(enClase[0])
  if(elegidos.length===PUESTOS_PLOSHCHADKI.length)break
 }
 const dobor=[...listos].sort((a,b)=>(ORDEN_POKAZA.indexOf(a.clase)-ORDEN_POKAZA.indexOf(b.clase))||a.precio-b.precio)
 for(const f of dobor){
  if(elegidos.length===PUESTOS_PLOSHCHADKI.length)break
  if(!elegidos.includes(f))elegidos.push(f)
 }
 elegidos.sort((a,b)=>(ORDEN_POKAZA.indexOf(a.clase)-ORDEN_POKAZA.indexOf(b.clase))||a.precio-b.precio)
 return elegidos.map((f,i)=>({...f,puesto:PUESTOS_PLOSHCHADKI[i]}))
}

export function salonActual(base){
 const nuevos=vystavkaNovyh()
 const out=[]
 for(const a of base){
  if(antiguoSnyat(a.id))continue
  // Места восточного ряда занимают новые машины, если ERTIS снят.
  out.push(a)
 }
 const puestosNuevos=hayPrimeraPartiya()?nuevos:[]
 return [...out,...avtoparkListos().map(f=>{
  const d=puestosNuevos.find(x=>x.id===f.id)
  return d?{...f,puesto:d.puesto}:{...f,puesto:null}
 })]
}

// Замена купленной снятой машины: ближайшая по цене новая машина того же класса, которой у игрока ещё нет;
// если таких нет — ближайшая по цене новая машина любого класса. Денежных возвратов нет: сервер не может
// проверить заявленную клиентом сумму. null — только если новых машин нет вовсе или все уже есть у игрока
// (тогда старая машина остаётся в гараже).
export function zamenaDlya(id,precioViejo,yaEst){
 const clase=CLASE_ANTIGUOS[id]
 if(!clase||!antiguoSnyat(id))return null
 const svobodnye=avtoparkListos().filter(f=>!yaEst.has(f.id))
 let kandidaty=svobodnye.filter(f=>f.clase===clase)
 if(!kandidaty.length)kandidaty=svobodnye
 if(!kandidaty.length)return null
 let mejor=kandidaty[0]
 for(const f of kandidaty){
  const d=Math.abs(f.precio-precioViejo),dm=Math.abs(mejor.precio-precioViejo)
  if(d<dm||(d===dm&&f.precio>mejor.precio))mejor=f
 }
 return {tipo:'zamena',ficha:mejor}
}

export {CLASES_AVTOPARK}
