// Узнаваемые детали Hyundai Grandeur 2017 (IG) поверх базового седана:
// каскадная хромированная решётка радиатора, сплошная задняя LED-полоса,
// хромированные молдинги и сдвоенный выхлоп.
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

 const W=q.semiancho||0.91
 const L=q.semilargo||2.24
 const g=new T.Group()
 g.name=NOMBRE_GRUPO

 const cromo=new T.MeshStandardMaterial({color:0xdce2e8,metalness:0.88,roughness:0.22})
 const rejillaMat=new T.MeshStandardMaterial({color:0x101216,metalness:0.35,roughness:0.6})
 const ledRojo=new T.MeshLambertMaterial({color:0xd61919,emissive:0xff281e,emissiveIntensity:0.95})
 const drlBlanco=new T.MeshLambertMaterial({color:0xf4fbff,emissive:0xd9f2ff,emissiveIntensity:0.75})

 // 1. Каскадная решётка радиатора (перед, -Z)
 const zFrente=-L+0.03
 const rejilla=new T.Mesh(new T.BoxGeometry(W*1.06,0.30,0.06),rejillaMat)
 rejilla.position.set(0,0.47,zFrente)
 g.add(rejilla)
 // Хромированная окантовка и 3 горизонтальные планки
 for(const [x,y,sx,sy] of [
  [0,0.625,W*1.12,0.028],
  [0,0.315,W*0.92,0.026],
  [-W*0.54,0.47,0.028,0.31],
  [W*0.54,0.47,0.028,0.31],
  [0,0.53,W*1.02,0.014],
  [0,0.47,W*0.98,0.014],
  [0,0.41,W*0.92,0.014],
 ]){
  const m=new T.Mesh(new T.BoxGeometry(sx,sy,0.072),cromo)
  m.position.set(x,y,zFrente-0.006)
  g.add(m)
 }
 // Узкие светодиодные ДХО под фарами
 for(const sx of [-1,1]){
  const drl=new T.Mesh(new T.BoxGeometry(0.32,0.024,0.05),drlBlanco)
  drl.position.set(sx*(W*0.66),0.63,zFrente+0.05)
  drl.rotation.y=sx*0.22
  g.add(drl)
 }

 // 2. Фирменная сплошная задняя LED-полоса Grandeur IG (+Z)
 const zAtras=L-0.02
 const barraLed=new T.Mesh(new T.BoxGeometry(W*1.62,0.052,0.055),ledRojo)
 barraLed.position.set(0,0.83,zAtras)
 g.add(barraLed)
 const molduraAtras=new T.Mesh(new T.BoxGeometry(W*1.58,0.018,0.062),cromo)
 molduraAtras.position.set(0,0.79,zAtras+0.004)
 g.add(molduraAtras)

 // 3. Сдвоенные хромированные насадки выхлопа
 for(const sx of [-1,1]){
  const tubo=new T.Mesh(new T.BoxGeometry(0.18,0.065,0.08),cromo)
  tubo.position.set(sx*(W*0.62),0.24,zAtras-0.01)
  g.add(tubo)
 }

 // 4. Хромированные боковые молдинги и подоконная линия
 for(const sx of [-1,1]){
  const xLado=sx*(W+0.006)
  const bajo=new T.Mesh(new T.BoxGeometry(0.018,0.022,L*1.06),cromo)
  bajo.position.set(xLado,0.34,0.04)
  g.add(bajo)
  const ventana=new T.Mesh(new T.BoxGeometry(0.018,0.018,L*0.92),cromo)
  ventana.position.set(xLado,0.92,0.08)
  g.add(ventana)
 }

 q.obj.add(g)
 q.obj.matrixWorldNeedsUpdate=true
}
