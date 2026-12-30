// Продажа автопарка в автосалоне Aster.kz и замена снятых с продажи машин в гараже.
import {AVTOPARK,CLASES_AVTOPARK,CLASE_ANTIGUOS,ERTIS_EN_VENTA,ANTIGUOS_6} from './avtoparkCatalogo.js'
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
 const nombreBase=typeof m.nombre === 'string' && m.nombre.trim() ? m.nombre.trim() : a.nombre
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
 return AVTOPARK_FICHAS.filter(f=>modeloListo(f.id))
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

// Старые 6 снимаются, когда в их классе есть готовая новая машина. ERTIS — с первой партией.
export function antiguoSnyat(id){
 if(!hayPrimeraPartiya())return false
 if(ERTIS_EN_VENTA.includes(id))return true
 if(ANTIGUOS_6.includes(id))return clasesConЗаменой().has(CLASE_ANTIGUOS[id])
 return false
}

const PUESTOS_NOVYH=[
 {x:39022.0,z:37327.7,heading:-1.57},
 {x:39022.0,z:37331.5,heading:-1.57},
 {x:39022.0,z:37341.0,heading:-1.57},
 {x:39022.0,z:37345.5,heading:-1.57},
]

// До 4 выставочных новых машин: по одной из разных готовых классов, затем добор по цене.
export function vystavkaNovyh(){
 const listos=[...avtoparkListos()].sort((a,b)=>a.precio-b.precio)
 const elegidos=[]
 for(const c of CLASES_AVTOPARK){
  const enClase=listos.filter(f=>f.clase===c.id)
  if(enClase.length)elegidos.push(enClase[Math.floor((enClase.length-1)/2)])
  if(elegidos.length===4)break
 }
 for(const f of listos){
  if(elegidos.length===4)break
  if(!elegidos.includes(f))elegidos.push(f)
 }
 return elegidos.map((f,i)=>({...f,puesto:PUESTOS_NOVYH[i]}))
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

// Замена купленной снятой машины. Возвращает {tipo:'zamena',ficha} | {tipo:'vozvrat',suma} | null.
export function zamenaDlya(id,precioViejo,yaEst){
 const clase=CLASE_ANTIGUOS[id]
 if(!clase||!antiguoSnyat(id))return null
 const candidatos=avtoparkListos().filter(f=>f.clase===clase&&!yaEst.has(f.id))
 if(!candidatos.length){
  const hayClase=avtoparkListos().some(f=>f.clase===clase)
  // Класс ещё без замены: старая машина остаётся, если её сняли только вместе с ERTIS? ERTIS снимается сразу.
  // Если в классе есть готовые, но все уже есть у игрока — возврат. Если готовых нет — возврат (для ERTIS).
  if(ERTIS_EN_VENTA.includes(id)||hayClase)return {tipo:'vozvrat',suma:precioViejo}
  return null
 }
 let mejor=candidatos[0]
 for(const f of candidatos){
  const d=Math.abs(f.precio-precioViejo),dm=Math.abs(mejor.precio-precioViejo)
  if(d<dm||(d===dm&&f.precio>mejor.precio))mejor=f
 }
 return {tipo:'zamena',ficha:mejor}
}

export {CLASES_AVTOPARK}
