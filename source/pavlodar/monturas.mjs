// Места для мотоциклов и велосипедов: тротуар у дороги, лицом к проезжей части.
// node source/pavlodar/monturas.mjs [ещё одна папка dist, где места тоже должны быть свободны]
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PAVLODAR} from '../../dist/pavlodarDatos.js'
import {SERVICIOS} from '../../dist/pavlodarServicios.js'
const {hypot,atan2,round,floor}=Math
const PASO=2.6
export function lector(dist){
 const cache=new Map()
 return (i,j)=>{
  const id=i+'_'+j
  if(!cache.has(id)){
   const f=new URL('pavlodar/'+id+'.bin',dist)
   cache.set(id,existsSync(f)?JSON.parse(gunzipSync(readFileSync(f))):null)
  }
  return cache.get(id)
 }
}
const lejos=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
 return hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
const dentro=(r,x,z)=>{
 let si=false
 for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])si=!si
 return si
}
export function cerca(celda,x,z){
 const i=floor((x+128)/256),j=floor((z+243)/256),d=[]
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const c=celda(a,b);if(c)d.push(c)}
 return d
}
const accesos=[...Object.values(SERVICIOS.destinos),...SERVICIOS.misiones,...SERVICIOS.armerias,...SERVICIOS.talleres,...SERVICIOS.ropa,...SERVICIOS.casas]
// Возвращает причину, по которой место занято, или пустую строку.
export function estorbo(celda,x,z){
 const datos=cerca(celda,x,z)
 if(!datos.some(d=>d[0].length))return 'нет данных карты'
 for(const d of datos){
  for(const [,,,r] of d[1]){
   if(dentro(r,x,z))return 'внутри здания'
   for(let k=0;k<r.length;k++)if(lejos(x,z,r[k],r[(k+1)%r.length])<1.5)return 'вплотную к зданию'
  }
  for(const [w,,,r] of d[0])for(let k=1;k<r.length;k++)if(lejos(x,z,r[k-1],r[k])<w/100+1.3)return 'на проезжей части'
  for(const [t,r] of d[2])if(t===3&&dentro(r,x,z))return 'в воде'
  for(const [a,b] of d[3])if(hypot(x-a,z-b)<1.3)return 'в дереве'
 }
 if(accesos.some(q=>hypot(x-q.x,z-q.z)<3))return 'на месте персонажа'
 return ''
}
function hilera(celdas,x,z,n,minimo,ocupados,mira){
 const vias=[]
 for(const d of cerca(celdas[0],x,z))for(const [w,,,r,,,nivel] of d[0])if(!nivel)for(let k=1;k<r.length;k++){
  const l=hypot(r[k][0]-r[k-1][0],r[k][1]-r[k-1][1])
  if(l>n*PASO+4)vias.push([w/100,r[k-1],r[k],l])
 }
 let mejor=null
 for(const [mitad,a,b,l] of vias)for(const lado of [1,-1]){
  const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,s=mitad+1.75
  for(let t=2;t+(n-1)*PASO<l-2;t++){
   const q=Array.from({length:n},(_,k)=>[a[0]+u*(t+k*PASO)-lado*v*s,a[1]+v*(t+k*PASO)+lado*u*s])
   const d=hypot(q[0][0]-x,q[0][1]-z)
   // У места появления ряд должен быть перед глазами игрока.
   if(mira!=null&&q.some(([a,b])=>(a-x)*Math.sin(mira)-(b-z)*Math.cos(mira)<hypot(a-x,b-z)*.75))continue
   if(d<minimo||mejor&&d>=mejor.d||q.some(([x,z])=>ocupados.some(o=>hypot(x-o[0],z-o[1])<PASO)||celdas.some(c=>estorbo(c,x,z))))continue
   // Вперёд = (sin a, -cos a); направляем к дороге.
   const giro=atan2(lado*v,lado*u)
   mejor={d,q:q.map(([x,z])=>[round(x*100)/100,round(z*100)/100,round(giro*1e4)/1e4])}
  }
 }
 if(!mejor)throw Error('Нет свободного места у '+x+', '+z)
 return mejor
}
if(process.argv[1]===new URL(import.meta.url).pathname){
 const celdas=[new URL('../../dist/',import.meta.url),...process.argv.slice(2).map(p=>new URL('file://'+p.replace(/\/?$/,'/')))].map(lector)
 const D=SERVICIOS.destinos,[x,z,mira]=PAVLODAR.spawn
 const puntos=[]
 // Номера моделей из rides.js (0–2 велосипеды, остальные мотоциклы), чтобы в каждой группе было из чего выбрать.
 for(const [nombre,a,b,ids,giro] of [['место появления',x,z,[0,3,9],mira],['место появления из Pull Request №6',39999,39987.2,[4,1,7],-1.649],[D.torre90.nombre,D.torre90.x,D.torre90.z,[2,8]],[D.parque93.nombre,D.parque93.x,D.parque93.z,[5,6]]]){
  const {d,q}=hilera(celdas,a,b,ids.length,5,puntos,giro)
  console.log(nombre+': '+ids.length+' шт., '+d.toFixed(1)+' м',JSON.stringify(q));q.forEach((r,i)=>{puntos[ids[i]]=r})
 }
 writeFileSync(new URL('../../dist/monturasPavlodar.js',import.meta.url),'// Создано source/pavlodar/monturas.mjs по карте OpenStreetMap. [x, z, направление]\nexport const MONTURAS='+JSON.stringify(puntos)+'\n')
}
