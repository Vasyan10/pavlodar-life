// Миграция гаража при смене автопарка: снятые с продажи машины заменяются или возвращаются деньгами.
import {buscarAutoCatalogo,normalizarAutoGuardado} from './garajeConfig.js'
import {zamenaDlya} from './avtoparkVenta.js'
import {CLASE_ANTIGUOS} from './avtoparkCatalogo.js'

// Снятые с продажи машины: замена на ближайшую по цене новую того же класса, иначе возврат цены (один раз).
// Возврат копится в сохранении гаража (vozvrat) и выдаётся через выдатьВозврат, чтобы не потерять деньги.
export function migrarAvtopark(estado,{leer,guardar}){
 if(!estado||!Array.isArray(estado.autos)||!estado.autos.length)return false
 if(!estado.autos.some(a=>a&&CLASE_ANTIGUOS[a.id]))return false
 const raw=leer()
 let respaldo=null
 try{respaldo=JSON.parse(raw)?.respaldoAvtopark||null}catch{}
 if(raw&&!respaldo)respaldo=raw
 const zanyato=new Set(estado.autos.map(a=>a.id))
 const itog=[]
 const zhurnal=[...(estado.zamenaAvtoparka||[])]
 let izmeneno=false
 let pribory=null
 try{const o=JSON.parse(raw);if(o&&o.pribory&&typeof o.pribory==='object')pribory=o.pribory}catch{}
 for(const a of estado.autos){
  if(!a||!CLASE_ANTIGUOS[a.id]){itog.push(a);continue}
  const staraya=buscarAutoCatalogo(a.id)
  const cena=staraya?.precio||0
  const r=zamenaDlya(a.id,cena,zanyato)
  if(!r){itog.push(a);continue}
  izmeneno=true
  zanyato.delete(a.id)
  if(r.tipo==='zamena'){
   const f=r.ficha
   const novaya=normalizarAutoGuardado({id:f.id,nombre:f.nombre,motor:f.motor,color:a.color??f.color,placa:a.placa,velocidadMaxKmh:f.velocidadMaxKmh,rendimiento:f.rendimiento,base:f.base,compradoEn:a.compradoEn})
   if(novaya){
    itog.push(novaya)
    zanyato.add(novaya.id)
    if(pribory&&pribory[a.id]&&!pribory[novaya.id]){pribory[novaya.id]=pribory[a.id];delete pribory[a.id]}
    // Замена дешевле старой: разницу возвращаем деньгами, чтобы стоимость не пропала.
    const raznica=Math.max(0,cena-f.precio)
    if(raznica>0)estado.vozvrat=(estado.vozvrat||0)+raznica
    zhurnal.push({iz:a.id,v:novaya.id,raznica})
   }else itog.push(a)
  }else{
   estado.vozvrat=(estado.vozvrat||0)+(r.suma||cena)
   zhurnal.push({iz:a.id,v:null,vozvrat:r.suma||cena})
  }
 }
 if(!izmeneno)return false
 estado.autos=itog
 estado.zamenaAvtoparka=zhurnal.slice(-40)
 if(respaldo)estado.respaldoAvtopark=respaldo
 guardar(estado)
 if(pribory){
  try{const o=JSON.parse(leer()||'{}');o.pribory=pribory;guardar.raw?.(JSON.stringify(o))}catch{}
 }
 return true
}

