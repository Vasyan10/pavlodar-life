// Отдельный слой наземных парковок Павлодара: асфальт и разметка мест.
// При загрузке клетки площадка обрезается по текущим дорогам (d[0]) и зданиям (d[1]),
// и тротуарам (d[4]). Внутренние проезды остаются под общим асфальтом. Высота берётся из altura().
import {T} from './render.js'
import {altura} from './relieve.js'
import {postroitParkovku} from './parkovkaGeometriya.js'
import {зарегистрироватьПарковки} from './parkovkaMesta.js'

const cache=new Map(),peticiones=new Map()
let indice=null,promesaIndice=null

function cargarIndice(){
 if(indice)return Promise.resolve(indice)
 if(!promesaIndice){
  promesaIndice=fetch('pavlodar-parking/indice.json')
   .then(r=>r.ok?r.json():{cells:{}})
   .then(d=>{indice=d.cells||{};return indice})
   .catch(()=>{indice={};return indice})
 }
 return promesaIndice
}

export function prepararParkovku(id){
 if(cache.has(id)||peticiones.has(id))return
 const p=cargarIndice().then(ind=>{
  const v=ind[id]
  if(!v){cache.set(id,null);return null}
  return fetch('pavlodar-parking/'+id+'.json?v='+v)
   .then(r=>r.ok?r.json():null)
   .then(d=>{cache.set(id,d);return d})
 }).catch(()=>{cache.set(id,null);return null}).finally(()=>peticiones.delete(id))
 peticiones.set(id,p)
}

// Дороги игры лежат на 0.185 м, их разметка — на 0.201 м, тротуары — около 0.287 м.
const Y_ASFALT=0.212
const Y_RAZMETKA=0.228
const matA=new T.MeshLambertMaterial({color:0x484b4f,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
const matR=new T.MeshLambertMaterial({color:0xf4f0e4,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})

function sobrat(datos,d,g){
 const asfalt=[],razmetka=[]
 for(const lot of datos.lots||[]){
  const r=postroitParkovku(lot,d)
  asfalt.push(...r.asfalt);razmetka.push(...r.razmetka)
 }
 function mesh(polygons,y,mat,sloy){
  if(!polygons.length)return
  const ox=polygons[0][0][0],oz=polygons[0][0][1]
  const pos=[],norm=[]
  function tri(a,b,c){
   const ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),ca=Math.hypot(a[0]-c[0],a[1]-c[1])
   const m=Math.max(ab,bc,ca)
   if(m>8){
    if(m===bc){const t=a;a=b;b=c;c=t}
    else if(m===ca){const t=a;a=c;c=b;b=t}
    const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    tri(a,mid,c);tri(mid,b,c)
    return
   }
   const cr=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
   if(Math.abs(cr)<1e-8)return
   const pts=cr<0?[a,b,c]:[a,c,b]
   for(const p of pts){pos.push(p[0]-ox,altura(p[0],p[1])+y,p[1]-oz);norm.push(0,1,0)}
  }
  for(const p of polygons)for(let i=1;i<p.length-1;i++)tri(p[0],p[i],p[i+1])
  if(!pos.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.computeBoundingBox();geo.computeBoundingSphere()
  const m=new T.Mesh(geo,mat)
  m.position.set(ox,0,oz)
  m.receiveShadow=true
  m.name='Парковка · '+sloy
  m.userData.esParkovka=true
  m.userData.parkovkaSloy=sloy
  g.add(m)
 }
 mesh(asfalt,Y_ASFALT,matA,'asfalt')
 mesh(razmetka,Y_RAZMETKA,matR,'razmetka')
}

export function montirovatParkovku(t,d,n,g){
 if(cache.has(t.id)){
  const datos=cache.get(t.id)
  if(datos){
   зарегистрироватьПарковки(t.id,datos,d)
   if(n>=1)sobrat(datos,d,g)
  }
  return
 }
 prepararParkovku(t.id)
 const p=peticiones.get(t.id)
 if(p)p.then(datos=>{
  if(!datos)return
  зарегистрироватьПарковки(t.id,datos,d)
  if(n>=1&&g.parent)sobrat(datos,d,g)
 })
}
