// Отдельный слой наземных парковок Павлодара: асфальт и разметка мест.
// При загрузке клетки площадка обрезается по текущим дорогам (d[0]) и зданиям (d[1]),
// чтобы не закрывать проезд. Высота берётся из altura().
import {T} from './render.js'
import {altura} from './relieve.js'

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

function distSeg(px,pz,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz
 if(l2<1e-9)return Math.hypot(px-ax,pz-az)
 const t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/l2))
 return Math.hypot(px-(ax+t*dx),pz-(az+t*dz))
}

function enPoligono(x,z,poly){
 let si=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}

function naDoroge(x,z,dorogi,zapas){
 for(const v of dorogi||[]){
  const pts=v[3]
  if(!pts||pts.length<2)continue
  const r=v[0]/100+zapas
  for(let i=1;i<pts.length;i++){
   if(distSeg(x,z,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1])<r)return true
  }
 }
 return false
}

function vZdanii(x,z,zdaniya,zapas){
 for(const b of zdaniya||[]){
  const ring=b[3]
  if(!ring||ring.length<3)continue
  if(enPoligono(x,z,ring))return true
  if(zapas>0){
   for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length]
    if(distSeg(x,z,a[0],a[1],c[0],c[1])<zapas)return true
   }
  }
 }
 return false
}

function svobodno(x,z,lot,dorogi,zdaniya){
 if(!enPoligono(x,z,lot.poly))return false
 if(naDoroge(x,z,dorogi,0.2))return false
 if(vZdanii(x,z,zdaniya,0.25))return false
 return true
}

const SHAG=0.45
const Y_ASFALT=0.045
const Y_RAZMETKA=0.062

function sobrat(datos,d,g){
 const dorogi=d?.[0]||[], zdaniya=d?.[1]||[]
 const asfalt=[], razmetka=[]
 for(const lot of datos.lots||[]){
  const xs=lot.poly.map(p=>p[0]), zs=lot.poly.map(p=>p[1])
  const x0=Math.min(...xs), x1=Math.max(...xs), z0=Math.min(...zs), z1=Math.max(...zs)
  const nx=Math.ceil((x1-x0)/SHAG), nz=Math.ceil((z1-z0)/SHAG)
  const setka=[]
  for(let i=0;i<nx;i++){
   const col=[]
   for(let j=0;j<nz;j++){
    const x=x0+(i+0.5)*SHAG, z=z0+(j+0.5)*SHAG
    col.push(svobodno(x,z,lot,dorogi,zdaniya))
   }
   setka.push(col)
  }
  // Склеиваем свободные клетки в полосы вдоль z, чтобы было меньше экземпляров.
  for(let i=0;i<nx;i++){
   let j=0
   while(j<nz){
    if(!setka[i][j]){j++;continue}
    let k=j+1
    while(k<nz&&setka[i][k])k++
    const x=x0+(i+0.5)*SHAG
    const za=z0+j*SHAG, zb=z0+k*SHAG
    const z=(za+zb)/2
    asfalt.push([x,z,SHAG+0.02,zb-za])
    j=k
   }
  }
  for(const L of lot.lines||[]){
   const [ax,az,bx,bz]=L
   let ok=true
   for(let t=0;t<=4;t++){
    const x=ax+(bx-ax)*t/4, z=az+(bz-az)*t/4
    if(!svobodno(x,z,lot,dorogi,zdaniya)){ok=false;break}
   }
   if(!ok)continue
   const len=Math.hypot(bx-ax,bz-az)
   if(len<0.6)continue
   razmetka.push([(ax+bx)/2,(az+bz)/2,len,Math.atan2(bx-ax,bz-az)])
  }
 }
 if(!asfalt.length&&!razmetka.length)return
 const geo=new T.BoxGeometry(1,1,1)
 const matA=new T.MeshLambertMaterial({color:0x4e5156,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const matR=new T.MeshLambertMaterial({color:0xe6e2d6,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
 const m=new T.Matrix4(), p=new T.Vector3(), q=new T.Quaternion(), s=new T.Vector3(), e=new T.Euler()
 if(asfalt.length){
  const im=new T.InstancedMesh(geo,matA,asfalt.length)
  asfalt.forEach((a,i)=>{
   p.set(a[0],altura(a[0],a[1])+Y_ASFALT,a[1])
   q.identity()
   s.set(a[2],0.03,a[3])
   im.setMatrixAt(i,m.compose(p,q,s))
  })
  im.instanceMatrix.needsUpdate=true
  im.computeBoundingSphere()
  im.receiveShadow=true
  im.userData.geometriaCompartida=true
  im.userData.esParkovka=true
  g.add(im)
 }
 if(razmetka.length){
  const im=new T.InstancedMesh(geo,matR,razmetka.length)
  razmetka.forEach((a,i)=>{
   p.set(a[0],altura(a[0],a[1])+Y_RAZMETKA,a[1])
   e.set(0,a[3],0)
   q.setFromEuler(e)
   s.set(0.12,0.02,a[2])
   im.setMatrixAt(i,m.compose(p,q,s))
  })
  im.instanceMatrix.needsUpdate=true
  im.computeBoundingSphere()
  im.userData.geometriaCompartida=true
  im.userData.esParkovka=true
  g.add(im)
 }
}

export function montirovatParkovku(t,d,n,g){
 if(n<1)return
 if(cache.has(t.id)){
  const datos=cache.get(t.id)
  if(datos)sobrat(datos,d,g)
  return
 }
 prepararParkovku(t.id)
 const p=peticiones.get(t.id)
 if(p)p.then(datos=>{
  if(!datos||!g.parent)return
  sobrat(datos,d,g)
 })
}
