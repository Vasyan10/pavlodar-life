// Модель Hyundai Grandeur IG 2017 загружается через autosReales.js (dist/autos/grandeur2017.bin).
// Применяет масштаб и глянцевое лаковое покрытие (clearcoat-блик) для чёрного кузова Grandeur,
// корректно восстанавливая параметры при возврате машины в пул.
import {AUTO_DUENO} from './garajeConfig.js'

const NOMBRE_GRUPO='detallesGrandeur'

export function quitarDetallesGrandeur(q){
 if(!q?.obj)return
 const prev=q.obj.getObjectByName(NOMBRE_GRUPO)
 if(prev){
  q.obj.remove(prev)
  prev.traverse(n=>{
   if(n.isMesh){
    n.geometry?.dispose?.()
    if(Array.isArray(n.material))n.material.forEach(m=>m?.dispose?.())
    else n.material?.dispose?.()
   }
  })
 }
 if(q.pintura&&q.pinturaOriginal){
  q.pintura.reflectivity=q.pinturaOriginal.reflectivity
  q.pintura.specular?.setHex?.(q.pinturaOriginal.specular)
  q.pintura.shininess=q.pinturaOriginal.shininess
  q.pintura.needsUpdate=true
  q.pinturaOriginal=null
 }
 if(q.escalaOriginal){
  q.obj.scale.set(...q.escalaOriginal)
  q.escalaOriginal=null
 }else{
  q.obj.scale.set(1,1,1)
 }
}

export function aplicarDetallesGrandeur(T,q){
 if(!T||!q?.obj)return
 quitarDetallesGrandeur(q)
 q.escalaOriginal=[q.obj.scale.x,q.obj.scale.y,q.obj.scale.z]
 q.obj.scale.set(...AUTO_DUENO.escala)
 if(q.pintura){
  q.pinturaOriginal={
   reflectivity:q.pintura.reflectivity,
   specular:q.pintura.specular?.getHex?.()??0x303134,
   shininess:q.pintura.shininess,
  }
  q.pintura.reflectivity=.11
  q.pintura.specular?.setHex?.(0x8894a6)
  q.pintura.shininess=210
  q.pintura.needsUpdate=true
 }
 q.obj.matrixWorldNeedsUpdate=true
}
