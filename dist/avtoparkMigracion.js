// Миграция гаража при смене автопарка: снятые с продажи машины заменяются или возвращаются деньгами.
import {buscarAutoCatalogo,normalizarAutoGuardado} from './garajeConfig.js'
import {zamenaDlya,avtoparkListos} from './avtoparkVenta.js'
import {CLASE_ANTIGUOS} from './avtoparkCatalogo.js'

// Снятые с продажи машины: замена на ближайшую по цене новую того же класса, иначе возврат цены (один раз).
// Возврат копится в сохранении гаража (vozvrat) и выдаётся через выдатьВозврат, чтобы не потерять деньги.

function mashinaVmestoDeneg(summa,zanyato){
 const svobodnye=avtoparkListos().filter(f=>!zanyato.has(f.id))
 if(!svobodnye.length)return null
 let luchshaya=svobodnye[0]
 for(const f of svobodnye){
  const d=Math.abs(f.precio-summa),dm=Math.abs(luchshaya.precio-summa)
  if(d<dm||(d===dm&&f.precio>luchshaya.precio))luchshaya=f
 }
 return normalizarAutoGuardado({id:luchshaya.id,nombre:luchshaya.nombre,motor:luchshaya.motor,color:luchshaya.color,velocidadMaxKmh:luchshaya.velocidadMaxKmh,rendimiento:luchshaya.rendimiento,base:luchshaya.base})
}

export function migrarAvtopark(estado,{leer,guardar}){
 if(!estado||!Array.isArray(estado.autos))return false
 // Денежные возвраты прежней версии (#155): накопленный vozvrat плюс возвраты, уже забранные из vozvrat
 // (они записаны в журнале zamenaAvtoparka). Их сумма один раз заменяется новой машиной.
 const zhurnalDo=[...(estado.zamenaAvtoparka||[])]
 let dolg=Math.floor(estado.vozvrat||0)
 if(!estado.kompensaciyaVozvrata)for(const z of zhurnalDo){
  if(!z||typeof z!=='object')continue
  if(z.v===null&&Number(z.vozvrat)>0)dolg+=Math.floor(Number(z.vozvrat))
  else if(Number(z.raznica)>0)dolg+=Math.floor(Number(z.raznica))
 }
 const estStarye=estado.autos.some(a=>a&&CLASE_ANTIGUOS[a.id])
 if(!estStarye&&!(dolg>0))return false
 if(!estStarye){
  const novaya=mashinaVmestoDeneg(dolg,new Set(estado.autos.map(a=>a&&a.id)))
  if(!novaya)return false
  const raw0=leer()
  let respaldo0=null
  try{respaldo0=JSON.parse(raw0)?.respaldoAvtopark||null}catch{}
  estado.autos=[...estado.autos,novaya]
  estado.vozvrat=0
  estado.kompensaciyaVozvrata=true
  estado.zamenaAvtoparka=[...zhurnalDo,{iz:null,v:novaya.id,vmestoVozvrata:dolg}].slice(-40)
  if(raw0&&!respaldo0)estado.respaldoAvtopark=raw0
  guardar(estado)
  return true
 }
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
   const novaya=normalizarAutoGuardado({id:f.id,nombre:f.nombre,motor:f.motor,color:a.color??f.color,placa:a.placa,velocidadMaxKmh:f.velocidadMaxKmh,rendimiento:f.rendimiento,base:f.base,compradoEn:a.compradoEn,pokrytie:a.pokrytie})
   if(novaya){
    itog.push(novaya)
    zanyato.add(novaya.id)
    if(pribory&&pribory[a.id]&&!pribory[novaya.id]){pribory[novaya.id]=pribory[a.id];delete pribory[a.id]}
    // Денежных возвратов нет (сервер не кредитует суммы, заявленные клиентом).
    zhurnal.push({iz:a.id,v:novaya.id,raznica:0})
   }else itog.push(a)
  }
 }
 if(dolg>0&&!estado.kompensaciyaVozvrata){
  const novaya=mashinaVmestoDeneg(dolg,new Set(itog.map(a=>a&&a.id)))
  if(novaya){
   itog.push(novaya)
   estado.vozvrat=0
   estado.kompensaciyaVozvrata=true
   zhurnal.push({iz:null,v:novaya.id,vmestoVozvrata:dolg})
   izmeneno=true
  }
 }else if(dolg>0){
  estado.vozvrat=0
  izmeneno=true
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

