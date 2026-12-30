// Собственная 3D-модель Hyundai Grandeur IG 2017 загружается через autosReales.js (dist/autos/grandeur2017.bin).
// Этот модуль сохранён для совместимости вызовов decorarGrandeur(q, activar) без накладных брусков.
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
 q.obj.matrixWorldNeedsUpdate=true
}
