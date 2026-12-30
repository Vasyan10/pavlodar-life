// Отдельный ландшафтный слой Павлодара: светлая плитка и дорожки, чёрные ажурные ограждения
// с медными шарами, белые перголы с зеленью, клумбы, фонтанные чаши, кустарники, деревья и скамейки.
// Все высоты берутся из altura(x, z) (relieve.js) с разбиением длинных дорожек и оград по сегментам,
// чтобы слой автоматически лёг на будущий рельеф берега Иртыша.
// При загрузке каждой клетки проверяет пересечение с дорогами (d[0]), зданиями (d[1]) и деревьями (d[3]).
import {T,scene,renderer,tex} from './render.js'
import {altura} from './relieve.js'
import {solidoSuelto,stolbSuelto} from './espacio.js'
import {ochistitSloyCentra,vershinyGazonovCentra} from './centrZelen.js'

const cache=new Map(),peticiones=new Map()
let indice=null,promesaIndice=null

function cargarIndice(){
 if(indice)return Promise.resolve(indice)
 if(!promesaIndice){
  promesaIndice=fetch('pavlodar-paisaje/indice.json')
   .then(r=>r.ok?r.json():{celdas:{}})
   .then(d=>{indice=d.celdas||{};return indice})
   .catch(()=>{indice={};return indice})
 }
 return promesaIndice
}

export function prepararPaisaje(id){
 if(cache.has(id)||peticiones.has(id))return
 const p=cargarIndice().then(ind=>{
  const v=ind[id]
  if(!v){cache.set(id,null);return null}
  return fetch('pavlodar-paisaje/'+id+'.json?v='+v)
   .then(r=>r.ok?r.json():null)
   .then(d=>{cache.set(id,d);return d})
 }).catch(()=>{cache.set(id,null);return null}).finally(()=>peticiones.delete(id))
 peticiones.set(id,p)
}

// --- Проверка пересечений при загрузке сектора ---
function distSeg2(px,pz,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz
 if(l2<1e-9)return (px-ax)**2+(pz-az)**2
 const t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/l2))
 return (px-(ax+t*dx))**2+(pz-(az+t*dz))**2
}

function enPoligono(x,z,poly){
 let si=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}

function enVia(x,z,margen,vias){
 if(!vias)return false
 for(let i=0;i<vias.length;i++){
  const v=vias[i],r=v[3],lim=v[0]/100+margen,lim2=lim*lim
  for(let k=1;k<r.length;k++){
   if(distSeg2(x,z,r[k-1][0],r[k-1][1],r[k][0],r[k][1])<lim2)return true
  }
 }
 return false
}

function enEdificio(x,z,margen,predios){
 if(!predios)return false
 const m2=margen*margen
 for(let i=0;i<predios.length;i++){
  const r=predios[i][3]
  if(!r||r.length<3)continue
  if(enPoligono(x,z,r))return true
  if(margen>0){
   for(let k=0,j=r.length-1;k<r.length;j=k++){
    if(distSeg2(x,z,r[j][0],r[j][1],r[k][0],r[k][1])<m2)return true
   }
  }
 }
 return false
}

function cercaArbol(x,z,radio,arboles){
 if(!arboles)return false
 const r2=radio*radio
 for(let i=0;i<arboles.length;i++){
  const a=arboles[i],dx=x-a[0],dz=z-a[1]
  if(dx*dx+dz*dz<r2)return true
 }
 return false
}

const ottenkiDerevev=[0x8fa27d,0xa9b38c,0x748e70,0xb4b28a,0x91aa98,0x9bb078,0x819477,0xa6ad75].map(c=>new T.Color(c))
function sluchayDereva(x,z){
 const v=Math.sin(Math.round(x*10)*12.9898+Math.round(z*10)*78.233)*43758.5453
 return v-Math.floor(v)
}
// Общие кроны из того же атласа листвы, что и деревья игры.
// Размеры единичные: от -0.5 до 0.5 по каждой оси.
function kronaListvy(forma='list'){
 const pos=[],norm=[],uv=[],colors=[],indices=[]
 const atlas=forma==='hvoya'?[[520,514,152,152]]:[[4,4,504,504],[516,4,504,504],[4,516,504,504]]
 function list(c,U,W,t,tip=1,shade=1){
  const [tx,ty,tw,th]=atlas[t%atlas.length]
  const a=tx/1024,b=(tx+tw)/1024,low=1-(ty+th)/1024,high=1-ty/1024
  const start=pos.length/3
  for(const [i,j,u,v] of [[-1,-1,a,low],[1,-1,b,low],[1,1,b,high],[-1,1,a,high]]){
   const f=j>0?tip:1
   const p=[c[0]+U[0]*i*f+W[0]*j,c[1]+U[1]*i*f+W[1]*j,c[2]+U[2]*i*f+W[2]*j]
   pos.push(...p)
   const n=new T.Vector3(p[0]*.9,.68+p[1]*.5,p[2]*.9).normalize()
   norm.push(n.x,n.y,n.z);uv.push(u,v)
   const k=shade*(.76+.24*Math.max(0,Math.min(1,p[1]+.5)))
   colors.push(k,k,k)
  }
  indices.push(start,start+1,start+2,start,start+2,start+3)
 }
 function cluster(x,y,z,rx,ry,rz,ang,t,tip=1,shade=1){
  const c=Math.cos(ang),s=Math.sin(ang)
  list([x,y,z],[c*rx,0,s*rz],[-s*rx*.22,ry,c*rz*.22],t,tip,shade)
  list([x,y,z],[-s*rx,0,c*rz],[c*rx*.72,ry*.68,s*rz*.72],t+1,tip,shade)
 }
 if(forma==='list'){
  for(let i=0;i<5;i++){
   const a=i*2*Math.PI/5+.25,rx=i%2?.27:.25
   cluster(Math.cos(a)*.23,-.13+(i%3)*.055,Math.sin(a)*.23,rx,.30,.25,a+.4,i,1,.92+(i%2)*.08)
  }
  for(let i=0;i<3;i++){
   const a=i*2*Math.PI/3+.8
   cluster(Math.cos(a)*.13,.18,Math.sin(a)*.13,.25,.25,.25,a,i+1)
  }
  // Наклонная листва закрывает крону и при взгляде сверху.
  list([0,.31,0],[.34,0,0],[0,.10,.34],2)
  list([-.12,.02,.08],[.32,.08,0],[0,.10,-.31],0,1,.9)
  list([.13,.04,-.08],[0,0,.30],[-.30,.12,0],1,1,.94)
 }else{
  // Тополь: широкая нижняя часть постепенно сходится к острой вершине.
  const levels=forma==='hvoya'
   ?[[-.28,.48,.24],[-.02,.35,.23],[.22,.22,.20],[.38,.10,.12]]
   :[[-.36,.25,.16],[-.19,.46,.21],[0,.50,.21],[.18,.38,.19],[.33,.23,.16],[.43,.09,.09]]
  levels.forEach(([y,r,ry],i)=>{
   const shift=Math.sin(i*2.1+(forma==='hvoya'?1:0))*.025
   cluster(shift,y,-shift*.6,r,ry,r,i*1.17,i,i===levels.length-1?.08:.82,.94+(i%2)*.06)
  })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeBoundingSphere()
 return g
}

// Высоты как у деревьев самой игры.
function vysotaDereva(h,tipo){
 const v=4.6+Math.max(0,h-5.5)*.62
 return Math.min(tipo===1?13:12,v)
}

// --- Общие лёгкие геометрии и материалы ---
let res=null
function recursos(){
 if(res)return res
 const mat=(color,extra={})=>new T.MeshLambertMaterial({color,...extra})
 const planoMat=(color)=>new T.MeshLambertMaterial({color,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 res={
  geo:{
   box:new T.BoxGeometry(1,1,1),
   cyl:new T.CylinderGeometry(0.45,0.55,1,6),
   esfera:new T.SphereGeometry(0.5,7,5),
   copa:new T.IcosahedronGeometry(0.5,1),
   listva:kronaListvy(),
   alamo:kronaListvy('topol'),
   hvoya:kronaListvy('hvoya'),
  },
  mat:{
   piedra:mat(0xcbc5b9),
   piedraOscura:mat(0x6e6a63),
   crema:mat(0xe9e1cf),
   bordilloRojo:mat(0x8e4a47),
   madera:mat(0x9b6b43),
   hierro:mat(0x202328),
   cobre:mat(0xc07a3b),
   losetaClara:planoMat(0xd6d1c6),
   bordeLoseta:planoMat(0xb6aea0),
   caminoPlaya:planoMat(0x7c8288),
   terracota:planoMat(0xa55c47),
   losaBeige:planoMat(0xd9ccb2),
   tierra:mat(0x564332),
   agua:new T.MeshLambertMaterial({color:0x4aa3d8}),
   tronco:mat(0x634b38),
   listva:new T.MeshLambertMaterial({color:0xffffff,map:tex.arbolado||null,vertexColors:true,alphaTest:.34,side:T.DoubleSide}),
   hoja0:mat(0x4b7d3b),
   hoja1:mat(0x3a6a30),
   hoja2:mat(0x5d8d46),
   hiedra:mat(0x3f742f),
   shar:mat(0xf4f1e6),
   figura:mat(0xf2f2f0),
   hvoya:mat(0x2f5d34),
   pobelka:mat(0xe8e6df),
   flor0:mat(0x7f48b8), // фиолетовые петунии (фото 08)
   flor1:mat(0xe8b62c),
   flor2:mat(0xd9483b),
   flor3:mat(0xf2efe6),
   gazonSkvera:planoMat(0x719443),
   ploshchadSkvera:planoMat(0xcbbfb5),
   vodaSkvera:mat(0x4aa3d8,{side:T.DoubleSide}),
   siluet:mat(0x29292c,{side:T.DoubleSide}),
   kontur:new T.MeshBasicMaterial({color:0xffdfaa,side:T.DoubleSide}),
  }
 }
 if(!res.mat.listva.userData.gotovo){
  res.mat.listva.userData.gotovo=true
  res.mat.listva.onBeforeCompile=sh=>{
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
  }
  res.mat.listva.customProgramCacheKey=()=> 'paisaje-listva'
 }
 return res
}

const _m=new T.Matrix4(),_p=new T.Vector3(),_q=new T.Quaternion(),_s=new T.Vector3(),_e=new T.Euler(0,0,0,'YXZ')
function mat4(x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){
 _p.set(x,y,z);_e.set(rx,ry,rz,'YXZ');_q.setFromEuler(_e);_s.set(sx,sy,sz)
 return _m.compose(_p,_q,_s).clone()
}

// Плоский силуэт танцующей пары с тёплым контуром; общий для всех экземпляров.
function geometriyaPary(){
 if(res.geo.para)return
 const loops=[[[-0.21,2.82],[-0.14,2.79],[-0.16,2.71],[-0.03,2.29],[0.1,2.08],[0.12,2.17],[0.07,2.22],[0.06,2.34],[0.08,2.4],[0.2,2.48],[0.34,2.4],[0.4,2.04],[0.52,1.97],[0.94,2.29],[1.0,2.27],[0.98,2.21],[0.56,1.85],[0.31,1.95],[0.32,1.84],[0.27,1.68],[0.4,1.35],[0.67,1.19],[0.57,1.12],[0.65,1.05],[0.86,0.58],[0.98,0.5],[1.0,0.44],[0.94,0.42],[0.8,0.51],[0.51,1.01],[0.3,1.16],[0.19,1.19],[0.07,0.71],[0.02,0.09],[-0.01,0.06],[-0.18,0.07],[-0.16,0.13],[-0.07,0.14],[0.0,1.11],[-0.06,1.09],[-0.29,1.22],[-0.02,1.39],[0.1,1.64],[0.05,1.76],[-0.02,1.66],[-0.32,1.63],[-0.35,1.58],[-0.37,1.36],[-0.31,1.27],[-0.31,0.62],[-0.36,0.15],[-0.27,0.14],[-0.24,0.06],[-0.27,0.03],[-0.45,0.04],[-0.49,0.08],[-0.47,0.7],[-0.53,1.05],[-0.64,0.65],[-1.03,0.08],[-1.19,0.04],[-1.22,0.12],[-1.11,0.17],[-0.8,0.72],[-0.69,1.31],[-0.75,1.79],[-0.82,1.72],[-0.86,1.46],[-0.74,1.31],[-0.75,1.24],[-0.82,1.24],[-0.97,1.4],[-0.95,1.78],[-0.72,2.13],[-0.59,2.13],[-0.59,2.21],[-0.67,2.32],[-0.64,2.49],[-0.58,2.55],[-0.49,2.56],[-0.4,2.49],[-0.36,2.4],[-0.31,2.72]],[[-0.21,2.58],[-0.28,2.09],[-0.32,2.01],[-0.29,1.92],[-0.32,1.73],[-0.07,1.77],[0.03,1.95],[-0.13,2.23]]]
 const shape=new T.Shape(loops[0].map(([x,y])=>new T.Vector2(x,y)))
 for(const h of loops.slice(1))shape.holes.push(new T.Path(h.map(([x,y])=>new T.Vector2(x,y))))
 const flat=new T.ShapeGeometry(shape).toNonIndexed()
 const src=flat.attributes.position,front=[],light=[]
 for(const side of [-1,1]){
  for(let i=0;i<src.count;i+=3){
   const ids=side>0?[i,i+1,i+2]:[i,i+2,i+1]
   for(const j of ids)front.push(src.getX(j),src.getY(j),side*.035)
  }
 }
 for(const loop of loops)for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)
  if(L<1e-6)continue
  const ux=dx/L,uy=dy/L,w=.027
  const q=[
   [a[0]-ux*.012-uy*w,a[1]-uy*.012+ux*w],
   [a[0]-ux*.012+uy*w,a[1]-uy*.012-ux*w],
   [b[0]+ux*.012+uy*w,b[1]+uy*.012-ux*w],
   [b[0]+ux*.012-uy*w,b[1]+uy*.012+ux*w]]
  for(const side of [-1,1])for(const j of [0,1,2,0,2,3])light.push(q[j][0],q[j][1],side*.047)
  const A=[a[0],a[1],-.035],B=[b[0],b[1],-.035],C=[b[0],b[1],.035],D=[a[0],a[1],.035]
  for(const v of [A,B,C,A,C,D])front.push(...v)
 }
 flat.dispose()
 const make=v=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();g.computeBoundingSphere();return g}
 res.geo.para=make(front);res.geo.konturPary=make(light)
}

// Центр арки — середина фактического покрытия игры; стойки выносятся за оба края.
function centrArki(a,zony){
 if(!zony)return a
 const nx=Math.cos(a.ang),nz=-Math.sin(a.ang),ux=Math.sin(a.ang),uz=Math.cos(a.ang)
 const local=zony.filter(zn=>{
  if(zn[0]!==5||!zn[1]?.length)return false
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const p of zn[1]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
  return a.x>=x0-10&&a.x<=x1+10&&a.z>=z0-10&&a.z<=z1+10
 })
 const paved=(o,f=0)=>naDorozhkeIgry(a.x+nx*o+ux*f,a.z+nz*o+uz*f,local)
 let start=0
 if(!paved(0)){
  let found=false
  for(let k=1;k<=20&&!found;k++)for(const sg of [-1,1])if(!found&&paved(sg*k*.1)){start=sg*k*.1;found=true}
  if(!found)return a
 }
 let lo=Infinity,hi=-Infinity
 for(const f of [-.2,0,.2]){
  let l=start,h=start
  if(!paved(start,f))continue
  while(l>-10&&paved(l-.05,f))l-=.05
  while(h<10&&paved(h+.05,f))h+=.05
  lo=Math.min(lo,l);hi=Math.max(hi,h)
 }
 if(!Number.isFinite(lo)||!Number.isFinite(hi))return a
 const mid=(lo+hi)/2
 return {...a,x:a.x+nx*mid,z:a.z+nz*mid,w:Math.max(a.w,hi-lo+.8)}
}

function crearInst(geo,material,lista,castShadow,receiveShadow,g){
 if(!lista.length)return
 const im=new T.InstancedMesh(geo,material,lista.length)
 for(let i=0;i<lista.length;i++){
  im.setMatrixAt(i,lista[i])
  if(res&&material===res.mat.listva){
   const e=lista[i].elements,v=sluchayDereva(e[12],e[14])
   im.setColorAt(i,ottenkiDerevev[Math.floor(v*ottenkiDerevev.length)])
  }
 }
 if(im.instanceColor)im.instanceColor.needsUpdate=true
 im.instanceMatrix.needsUpdate=true
 im.computeBoundingSphere()
 im.castShadow=castShadow
 im.receiveShadow=receiveShadow
 im.matrixAutoUpdate=false
 im.updateMatrix()
 im.userData.geometriaCompartida=true
 im.userData.esPaisaje=true
 g.add(im)
}

// Дорожка уже нарисована игрой (зоны типа 5 — буферы пешеходных дорожек): свою плитку поверх не кладём.
function naDorozhkeIgry(x,z,zony){
 if(!zony)return false
 for(const zn of zony){if(zn[0]===5&&enPoligono(x,z,zn[1]))return true}
 return false
}

// d[4] — края проезжей части; тротуар идёт на 2,57 м в сторону (−v, u), как в ciudad.js.
function trotuaryPobedy(d){
 const out=[]
 for(const line of d?.[4]||[]){
  if(!Array.isArray(line))continue
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
   if(l<.02)continue
   const nx=-dz/l,nz=dx/l
   out.push([[a[0]-nx*.1,a[1]-nz*.1],[b[0]-nx*.1,b[1]-nz*.1],
             [b[0]+nx*2.7,b[1]+nz*2.7],[a[0]+nx*2.7,a[1]+nz*2.7]])
  }
 }
 return out
}


function construirEnGrupo(datos,d,n,g){
 if(!datos||n<1||g.userData.paisajePostroen)return
 g.userData.paisajePostroen=true
 datos=ochistitSloyCentra(datos,d)
 // Коллизии: стволы, скамейки, фонари, ограждения, колонны пергол и чаши фонтанов. Снимаются вместе с сектором (событие 'removed').
 const tverdye=[]
 // solidoSuelto поворачивает длинную сторону на -giro относительно поворота меша (ry вокруг Y), поэтому знак обратный.
 const tverdoe=(x,z,ancho,largo,giro=0)=>tverdye.push(solidoSuelto(x,z,ancho,largo,-giro))
 const krugloe=(x,z,radio)=>tverdye.push(stolbSuelto(x,z,radio))
 const R=recursos()
 const vias=d?.[0],predios=d?.[1],arbolesBase=d?.[3],zony=d?.[2]
 const libre=(x,z,mVia,mEd)=>!enVia(x,z,mVia,vias)&&!enEdificio(x,z,mEd,predios)
 const fino=n===2

 const bPiedra=[],bPiedraOsc=[],bCrema=[],bBordilloRojo=[],bMadera=[],bHierro=[],bCobre=[]
 const bLoseta=[],bBordeLoseta=[],bPlaya=[],bTerracota=[],bLosa=[],bTierra=[],bAgua=[]
 const bHiedra=[],bTronco=[],bCopa0=[],bCopa1=[],bAlamo=[]
 const bEsfCobre=[],bArb0=[],bArb1=[],bArb2=[]
 const bFlor=[[],[],[],[]]

 // 1. Дорожки и светлая плитка (разбиваем на сегменты ~5 м и привязываем к altura() с наклоном)
 for(const s of datos.senderos||[]){
  const pts=s.pts
  for(let i=1;i<pts.length;i++){
   const [x0,z0]=pts[i-1],[x1,z1]=pts[i]
   const dx=x1-x0,dz=z1-z0,total=Math.hypot(dx,dz)
   if(total<0.5)continue
   const nSub=Math.max(1,Math.ceil(total/5.0))
   const ry=Math.atan2(dx,dz),nx=dz/total,nz=-dx/total
   const esPlaya=s.tipo==='playa'
   for(let k=0;k<nSub;k++){
    const t0=k/nSub,t1=(k+1)/nSub
    const ax=x0+dx*t0,az=z0+dz*t0,bx=x0+dx*t1,bz=z0+dz*t1
    const mx=(ax+bx)*0.5,mz=(az+bz)*0.5
    if(!libre(mx,mz,0.3,0.4)||naDorozhkeIgry(mx,mz,zony))continue
    const ya=altura(ax,az),yb=altura(bx,bz),ym=(ya+yb)*0.5
    const segLen=total/nSub,rx=-Math.atan2(yb-ya,segLen),l3=Math.hypot(segLen,yb-ya)
    if(esPlaya){
     bPlaya.push(mat4(mx,ym+0.016,mz,s.w,0.032,l3+0.04,ry,rx))
    }else{
     bLoseta.push(mat4(mx,ym+0.016,mz,s.w,0.032,l3+0.04,ry,rx))
     if(fino){
      const off=s.w*0.5+0.18
      bBordeLoseta.push(mat4(mx+nx*off,altura(mx+nx*off,mz+nz*off)+0.02,mz+nz*off,0.32,0.04,l3+0.04,ry,rx))
      bBordeLoseta.push(mat4(mx-nx*off,altura(mx-nx*off,mz-nz*off)+0.02,mz-nz*off,0.32,0.04,l3+0.04,ry,rx))
     }
    }
   }
  }
 }

 // 2. Чёрное ажурное ограждение с медными шарами (фото 03, 04, 09, 13), по сегментам ~3 м с altura()
 for(const bar of datos.barandas||[]){
  const pts=bar.pts
  for(let i=1;i<pts.length;i++){
   const [x0,z0]=pts[i-1],[x1,z1]=pts[i]
   const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz)
   if(len<1)continue
   const ry=Math.atan2(dx,dz),nSec=Math.max(1,Math.round(len/3.0)),secLen=len/nSec
   for(let k=0;k<=nSec;k++){
    const px=x0+dx*(k/nSec),pz=z0+dz*(k/nSec)
    if(!libre(px,pz,0.6,0.5))continue
    const py=altura(px,pz)
    bHierro.push(mat4(px,py+0.52,pz,0.22,1.04,0.22,ry))
    bPiedraOsc.push(mat4(px,py+0.10,pz,0.30,0.20,0.30,ry))
    bEsfCobre.push(mat4(px,py+1.15,pz,0.26,0.26,0.26))
    if(k<nSec){
     const ax=px,az=pz,bx=x0+dx*((k+1)/nSec),bz=z0+dz*((k+1)/nSec)
     const mx=(ax+bx)*0.5,mz=(az+bz)*0.5
     if(!libre(mx,mz,0.6,0.5))continue
     const ya=py,yb=altura(bx,bz),ym=(ya+yb)*0.5
     const rx=-Math.atan2(yb-ya,secLen),l3=Math.hypot(secLen,yb-ya)
     bHierro.push(mat4(mx,ym+0.92,mz,0.06,0.07,l3,ry,rx))
     bHierro.push(mat4(mx,ym+0.18,mz,0.06,0.06,l3,ry,rx))
     // Медный ромб-медальон в центре пролёта (фото 04)
     bCobre.push(mat4(mx,ym+0.55,mz,0.07,0.34,0.34,ry,rx+Math.PI*0.25,0))
     tverdoe(mx,mz,0.36,secLen+0.2,ry)
     if(fino){
      for(const f of [-0.34,-0.17,0.17,0.34]){
       const qx=mx+dx*(f/nSec),qz=mz+dz*(f/nSec),qy=altura(qx,qz)
       bHierro.push(mat4(qx,qy+0.55,qz,0.035,0.72,0.035,ry))
      }
     }
    }
   }
  }
 }

 // 3. Белые перголы с вьющейся зеленью (фото 09 / 03-photo-2-pergola.jpg)
 for(const pg of datos.pergolas||[]){
  const dx=pg.x1-pg.x0,dz=pg.z1-pg.z0,len=Math.hypot(dx,dz)
  if(len<2)continue
  const ux=dx/len,uz=dz/len,nx=uz,nz=-ux,ry=Math.atan2(dx,dz)
  const w=pg.w||4.2,vanos=pg.vanos||Math.max(2,Math.round(len/6))
  const mx=(pg.x0+pg.x1)*0.5,mz=(pg.z0+pg.z1)*0.5
  if(!libre(mx,mz,0.8,0.8))continue
  for(let k=0;k<vanos;k++){
   const t0=k/vanos,t1=(k+1)/vanos
   const ax=pg.x0+dx*t0,az=pg.z0+dz*t0,bx=pg.x0+dx*t1,bz=pg.z0+dz*t1
   const vx=(ax+bx)*0.5,vz=(az+bz)*0.5
   const ya=altura(ax,az),yb=altura(bx,bz),ym=(ya+yb)*0.5
   const vLen=len/vanos,rx=-Math.atan2(yb-ya,vLen),l3=Math.hypot(vLen,yb-ya)
   bLosa.push(mat4(vx,ym+0.019,vz,w+1.2,0.036,l3+0.1,ry,rx))
   if(fino){
    bTerracota.push(mat4(vx+nx*(w*0.5+0.8),ym+0.022,vz+nz*(w*0.5+0.8),0.44,0.04,l3+0.1,ry,rx))
    bTerracota.push(mat4(vx-nx*(w*0.5+0.8),ym+0.022,vz-nz*(w*0.5+0.8),0.44,0.04,l3+0.1,ry,rx))
   }
   for(const sg of [-1,1]){
    bCrema.push(mat4(vx+nx*(w*0.5)*sg,ym+3.22,vz+nz*(w*0.5)*sg,0.22,0.24,l3+0.2,ry,rx))
   }
   if(fino){
    for(const t of [0.25,0.5,0.75]){
     const rxp=ax+(bx-ax)*t,rzp=az+(bz-az)*t,ryp=altura(rxp,rzp)
     bCrema.push(mat4(rxp,ryp+3.44,rzp,w+0.9,0.10,0.10,ry))
    }
    bHiedra.push(mat4(vx+nx*(w*0.42),ym+3.52,vz+nz*(w*0.42),1.2,0.32,2.2,ry))
   }
  }
  for(let k=0;k<=vanos;k++){
   const f=k/vanos,cx=pg.x0+dx*f,cz=pg.z0+dz*f
   if(!libre(cx,cz,0.6,0.6))continue
   const cy=altura(cx,cz)
   bCrema.push(mat4(cx,cy+3.42,cz,w+1.1,0.18,0.20,ry))
   for(const sg of [-1,1]){
    const px=cx+nx*(w*0.5)*sg,pz=cz+nz*(w*0.5)*sg,py=altura(px,pz)
    bCrema.push(mat4(px,py+1.55,pz,0.44,3.10,0.44,ry))
    tverdoe(px,pz,0.62,0.62,ry)
    bPiedra.push(mat4(px,py+0.16,pz,0.60,0.32,0.60,ry))
    bPiedra.push(mat4(px,py+3.06,pz,0.58,0.16,0.58,ry))
    bHiedra.push(mat4(px,py+1.55,pz,0.66,2.7,0.66,ry+k*0.6))
   }
  }
 }

 // 4. Четыре прямоугольные фонтанные чаши центральной оси (карта 2ГИС)
 for(const fn of datos.fuentes||[]){
  if(!libre(fn.x,fn.z,0.8,0.8))continue
  const fy=altura(fn.x,fn.z),w=fn.w,l=fn.l,t=0.40,h=0.42
  bPiedra.push(mat4(fn.x,fy+h*0.5,fn.z-l*0.5,w+t,h,t))
  bPiedra.push(mat4(fn.x,fy+h*0.5,fn.z+l*0.5,w+t,h,t))
  bPiedra.push(mat4(fn.x-w*0.5,fy+h*0.5,fn.z,t,h,l-t))
  bPiedra.push(mat4(fn.x+w*0.5,fy+h*0.5,fn.z,t,h,l-t))
  bAgua.push(mat4(fn.x,fy+0.28,fn.z,w-t,0.06,l-t))
  if(fino)bCrema.push(mat4(fn.x,fy+0.36,fn.z,0.55,0.52,0.55))
  tverdoe(fn.x,fn.z,w+t,l+t,0)
 }

 // 5. Вытянутые клумбы с бордовым каменным бордюром и петуниями (фото 08)
 for(const cn of datos.canteros||[]){
  if(!libre(cn.x,cn.z,0.8,0.8))continue
  const cy=altura(cn.x,cn.z),w=cn.w,l=cn.l,ang=cn.ang||0,c=Math.cos(ang),s=Math.sin(ang)
  const t=0.28,h=0.24
  bBordilloRojo.push(mat4(cn.x-s*(l*0.5),cy+h*0.5,cn.z+c*(l*0.5),w+t,h,t,ang))
  bBordilloRojo.push(mat4(cn.x+s*(l*0.5),cy+h*0.5,cn.z-c*(l*0.5),w+t,h,t,ang))
  bBordilloRojo.push(mat4(cn.x+c*(w*0.5),cy+h*0.5,cn.z+s*(w*0.5),t,h,l-t,ang))
  bBordilloRojo.push(mat4(cn.x-c*(w*0.5),cy+h*0.5,cn.z-s*(w*0.5),t,h,l-t,ang))
  bTierra.push(mat4(cn.x,cy+0.12,cn.z,w-t,0.08,l-t,ang))
  tverdoe(cn.x,cn.z,w+t,l+t,ang)
  if(fino){
   const nx=Math.max(2,Math.floor((w-0.8)/1.4)),nz=Math.max(2,Math.floor((l-0.8)/1.35))
   const pal=cn.paleta?[0,3,0,1]:[0,0,3,2]
   for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
    const lx=(ix/(nx-1||1)-0.5)*(w-0.9),lz=(iz/(nz-1||1)-0.5)*(l-0.9)
    const fx=cn.x+c*lx-s*lz,fz=cn.z+s*lx+c*lz,fy=altura(fx,fz)
    const col=pal[(ix+iz)%pal.length]
    bArb2.push(mat4(fx,fy+0.22,fz,0.55,0.24,0.55,ix*1.3+iz))
    bFlor[col].push(mat4(fx,fy+0.36,fz,0.34,0.22,0.34,ix*0.7+iz*1.1))
   }
  }
 }

 // Газоны центральных дворов, обрезанные по текущим дорогам, тротуарам и зданиям.
 if(datos.centrGazony?.length){
  const {pos,ox,oz}=vershinyGazonovCentra(datos.centrGazony,d,altura)
  if(pos.length){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   const norm=new Float32Array(pos.length)
   for(let i=1;i<norm.length;i+=3)norm[i]=1
   geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
   geo.computeBoundingSphere()
   const mesh=new T.Mesh(geo,R.mat.gazonSkvera)
   mesh.position.set(ox,0,oz);mesh.receiveShadow=n>0
   mesh.matrixAutoUpdate=false;mesh.updateMatrix()
   mesh.name='centr-gazon';mesh.userData.esPaisaje=true
   g.add(mesh)
  }
 }

 // 6. Кустарники (проверка дорог, зданий и существующих деревьев)
 if(fino){
  for(const [x,z,r,h,tono] of datos.arbustos||[]){
   if(!libre(x,z,1.2,0.8)||cercaArbol(x,z,1.6,arbolesBase))continue
   const y=altura(x,z)
   const dst=tono===0?bArb0:tono===1?bArb1:bArb2
   dst.push(mat4(x,y+h*0.42,z,r*1.85,h,r*1.85,x*0.7+z*0.3))
  }
 }

 // 7. Деревья (тополя и лиственные, без дублирования существующих d[3] в радиусе 5.5 м)
 for(let [x,z,h,tipo] of datos.arboles||[]){
  if(!libre(x,z,2.4,2.2)||cercaArbol(x,z,5.5,arbolesBase))continue
  const y=altura(x,z)
  h=vysotaDereva(h,tipo)
  if(tipo===1){
   bTronco.push(mat4(x,y+h*0.24,z,0.42,h*0.48,0.42))
   bAlamo.push(mat4(x,y+h*.57,z,h*.32,h*.86,h*.32,x+z))
  }else{
   bTronco.push(mat4(x,y+h*.30,z,.32,h*.60,.32))
   const rad=h*(.64+.12*sluchayDereva(z,x))
   bCopa0.push(mat4(x,y+h*.65,z,rad,h*.70,rad*.94,sluchayDereva(x,z)*6.283))
  }
 }

 // 8. Скамейки вдоль променадов
 if(fino){
  for(const [x,z,ang] of datos.bancas||[]){
   if(!libre(x,z,1.0,0.8)||cercaArbol(x,z,1.4,arbolesBase))continue
   const y=altura(x,z),c=Math.cos(ang),s=Math.sin(ang)
   bMadera.push(mat4(x,y+0.44,z,1.8,0.08,0.52,ang))
   tverdoe(x,z,1.8,.52,ang)
   bMadera.push(mat4(x-s*0.24,y+0.76,z-c*0.24,1.8,0.36,0.07,ang,-0.18,0))
   bHierro.push(mat4(x+c*0.72,y+0.22,z-s*0.72,0.08,0.44,0.48,ang))
   bHierro.push(mat4(x-c*0.72,y+0.22,z+s*0.72,0.08,0.44,0.48,ang))
  }
 }


 // 9. Парк влюблённых: фонари, арки-сердца, скульптура пары, сосны и ели. Дорожки парка рисует игра.
 const bStolb=[],bShar=[],bArka=[],bHvoya=[],bPobelka=[]
 for(const [x,z] of datos.fonari||[]){
  if(!libre(x,z,0.8,0.6))continue
  const y=altura(x,z)
  bStolb.push(mat4(x,y+1.7,z,0.12,3.4,0.12))
  krugloe(x,z,.07)
  bShar.push(mat4(x,y+3.55,z,0.46,0.46,0.46))
 }
 for(const ishodnaya of datos.arki||[]){
  const a=centrArki(ishodnaya,zony)
  const y=altura(a.x,a.z),nx=Math.cos(a.ang),nz=-Math.sin(a.ang),hw=a.w*.5
  if(![-1,1].every(sg=>libre(a.x+nx*hw*sg,a.z+nz*hw*sg,.3,.3)))continue
  for(const sg of [-1,1]){
   const px=a.x+nx*hw*sg,pz=a.z+nz*hw*sg
   bArka.push(mat4(px,altura(px,pz)+1.6,pz,.12,3.2,.12,a.ang))
   tverdoe(px,pz,.3,.3,a.ang)
  }
  // верх арки в форме сердца: две плавные дуги от стоек к середине
  const bez=(t,P0,P1,P2,P3)=>{const u=1-t;return [0,1].map(j=>u*u*u*P0[j]+3*u*u*t*P1[j]+3*u*t*t*P2[j]+t*t*t*P3[j])}
  for(const sg of [-1,1]){
   const N=12
   let prev=[hw,3.2]
   for(let k=1;k<=N;k++){
    const q=bez(k/N,[hw,3.2],[hw*1.55,6.6],[hw*.25,6.1],[0,4.8])
    const x0=prev[0]*sg,y0=prev[1],x1=q[0]*sg,y1=q[1]
    const mx=(x0+x1)/2,my=(y0+y1)/2
    const dx=x1-x0,dy=y1-y0
    bArka.push(mat4(a.x+nx*mx,y+my,a.z+nz*mx,Math.hypot(dx,dy)+.06,.13,.13,a.ang,0,Math.atan2(dy,dx)))
    prev=q
   }
  }
 }
 const bPara=[],bKonturPary=[]
 for(const [x,z,ang] of datos.skulptury||[]){
  const c=Math.cos(ang),s=Math.sin(ang)
  if(![-1.2,0,1.2].every(u=>libre(x+c*u,z-s*u,.6,.6)))continue
  geometriyaPary()
  const y=altura(x,z)
  bPiedraOsc.push(mat4(x,y+.08,z,2.65,.16,.65,ang))
  bPara.push(mat4(x,y+.13,z,1,1,1,ang))
  bKonturPary.push(mat4(x,y+.13,z,1,1,1,ang))
  tverdoe(x,z,2.65,.65,ang)
 }
 if(bPara.length){
  crearInst(R.geo.para,R.mat.siluet,bPara,fino,n>0,g)
  crearInst(R.geo.konturPary,R.mat.kontur,bKonturPary,false,false,g)
 }
 for(let [x,z,h,tipo] of datos.derevyaPark||[]){
  if(!libre(x,z,1.6,1.4)||cercaArbol(x,z,4.5,arbolesBase))continue
  const y=altura(x,z)
  h=vysotaDereva(h,tipo)
  if(tipo===2){
   bTronco.push(mat4(x,y+h*0.12,z,0.32,h*0.24,0.32))
   bPobelka.push(mat4(x,y+0.45,z,0.4,0.9,0.4))
   bHvoya.push(mat4(x,y+h*0.36,z,h*0.42,h*0.42,h*0.42))
   bHvoya.push(mat4(x,y+h*0.62,z,h*0.32,h*0.40,h*0.32))
   bHvoya.push(mat4(x,y+h*0.86,z,h*0.20,h*0.34,h*0.20))
  }else{
   bTronco.push(mat4(x,y+h*.30,z,.32,h*.60,.32))
   const rad=h*(.64+.12*sluchayDereva(z,x))
   bCopa0.push(mat4(x,y+h*.65,z,rad,h*.70,rad*.94,sluchayDereva(x,z)*6.283))
  }
 }

 // 10. Центральный сквер. Покрытие вырезается при загрузке по дорогам, зданиям и дорожкам игры.
 const parki=[]
 if(datos.skverPokrov?.length)parki.push(datos)
 if(datos.pobedaPokrov?.length){
  const q={}
  for(const k of Object.keys(datos))if(k.startsWith('pobeda'))q['skver'+k.slice(6)]=datos[k]
  q.esPobeda=true
  parki.push(q)
 }
 for(const prefix of ['gorsad','konst']){
  if(!Object.keys(datos).some(k=>k.startsWith(prefix)&&datos[k]?.length))continue
  const q={skverPokrov:[]}
  for(const k of ['Pokrov','Derevya','Fonari','Skameyki'])if(datos[prefix+k])q['skver'+k]=datos[prefix+k]
  q.esPobeda=true;q.nuevoPark=prefix
  parki.push(q)
 }
 for(const park of parki){
  const pokrov=park.skverPokrov
  let ax=Infinity,az=Infinity,bx=-Infinity,bz=-Infinity
  for(const [x,z,w,l] of pokrov){ax=Math.min(ax,x-w/2);az=Math.min(az,z-l/2);bx=Math.max(bx,x+w/2);bz=Math.max(bz,z+l/2)}
  const obst=[]
  const dobavit=(pts,tipo,lim=0)=>{
   if(!pts||pts.length<2)return
   let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
   for(const p of pts){x0=Math.min(x0,p[0]);z0=Math.min(z0,p[1]);x1=Math.max(x1,p[0]);z1=Math.max(z1,p[1])}
   x0-=lim;z0-=lim;x1+=lim;z1+=lim
   if(x1<ax||x0>bx||z1<az||z0>bz)return
   obst.push({pts,tipo,lim,x0,z0,x1,z1})
  }
  for(const zn of zony||[])if(zn[0]>=3)dobavit(zn[1],'poly')
  for(const b of predios||[])dobavit(b[3],'poly')
  for(const v of vias||[]){
   const r=v[3],lim=v[0]/100+.1
   if(r)for(let k=1;k<r.length;k++)dobavit([r[k-1],r[k]],'via',lim)
  }
  for(const f of park.skverFontan||[])dobavit(f.pts,'poly')
  if(park.esPobeda)for(const q of trotuaryPobedy(d))dobavit(q,'poly')

  const segRect=(a,b,x0,z0,x1,z1)=>{
   let t0=0,t1=1
   const dx=b[0]-a[0],dz=b[1]-a[1]
   for(let i=0;i<4;i++){
    const p=i===0?-dx:i===1?dx:i===2?-dz:dz
    const q=i===0?a[0]-x0:i===1?x1-a[0]:i===2?a[1]-z0:z1-a[1]
    if(Math.abs(p)<1e-12){if(q<0)return false;continue}
    const t=q/p
    if(p<0){if(t>t1)return false;if(t>t0)t0=t}
    else{if(t<t0)return false;if(t<t1)t1=t}
   }
   return true
  }
  const toDlya=(x0,z0,x1,z1,lista)=>{
   const out=[]
   for(const o of lista){
    if(o.x1<x0||o.x0>x1||o.z1<z0||o.z0>z1)continue
    if(o.tipo==='via'){
     out.push(o);continue
    }
    const p=o.pts
    let hit=enPoligono((x0+x1)/2,(z0+z1)/2,p)
    for(let i=0,j=p.length-1;i<p.length&&!hit;j=i++)hit=segRect(p[j],p[i],x0,z0,x1,z1)
    if(hit)out.push(o)
   }
   return out
  }
  // Пространственная сетка ускоряет поиск препятствий для каждого прямоугольника.
  const setka=new Map(),SH=8
  obst.forEach((o,id)=>{
   for(let i=Math.floor(Math.max(o.x0,ax)/SH);i<=Math.floor(Math.min(o.x1,bx)/SH);i++)
    for(let j=Math.floor(Math.max(o.z0,az)/SH);j<=Math.floor(Math.min(o.z1,bz)/SH);j++){
     const k=i+','+j
     if(!setka.has(k))setka.set(k,[])
     setka.get(k).push(id)
    }
  })

  const ox=(ax+bx)/2,oz=(az+bz)/2
  const poverhnosti=park.esPobeda?[[],[],[]]:[[],[]]
  const zanyato=(o,x,z)=>o.tipo==='via'
   ?distSeg2(x,z,o.pts[0][0],o.pts[0][1],o.pts[1][0],o.pts[1][1])<o.lim*o.lim
   :enPoligono(x,z,o.pts)
  const vydat=(x0,z0,x1,z1,kind)=>{
   const v=poverhnosti[kind],h=kind?.174:.168
   const p=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]]
   for(const i of [0,1,2,0,2,3])v.push(p[i][0]-ox,altura(p[i][0],p[i][1])+h,p[i][1]-oz)
  }
  const rezat=(x0,z0,x1,z1,kind,lista)=>{
   const bl=toDlya(x0,z0,x1,z1,lista)
   if(!bl.length){vydat(x0,z0,x1,z1,kind);return}
   const w=x1-x0,l=z1-z0,mx=(x0+x1)/2,mz=(z0+z1)/2
   const corners=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]]
   // Один полигон полностью закрывает прямоугольник.
   for(const o of bl)if(o.tipo==='poly'&&corners.every(c=>enPoligono(c[0],c[1],o.pts))){
    let edge=false
    for(let i=0,j=o.pts.length-1;i<o.pts.length&&!edge;j=i++)edge=segRect(o.pts[j],o.pts[i],x0,z0,x1,z1)
    if(!edge)return
   }
   if(Math.max(w,l)<=.5){
    if(!bl.some(o=>zanyato(o,mx,mz)))vydat(x0,z0,x1,z1,kind)
    return
   }
   if(w>=l){rezat(x0,z0,mx,z1,kind,bl);rezat(mx,z0,x1,z1,kind,bl)}
   else{rezat(x0,z0,x1,mz,kind,bl);rezat(x0,mz,x1,z1,kind,bl)}
  }
  for(const [x,z,w,l,kind] of pokrov){
   // Траву этих парков уже рисует сама игра; оставляем только площадки и мощёные участки.
   if(kind===0)continue
   const ids=new Set()
   for(let i=Math.floor((x-w/2)/SH);i<=Math.floor((x+w/2)/SH);i++)
    for(let j=Math.floor((z-l/2)/SH);j<=Math.floor((z+l/2)/SH);j++)
     for(const id of setka.get(i+','+j)||[])ids.add(id)
   rezat(x-w/2,z-l/2,x+w/2,z+l/2,kind,[...ids].map(id=>obst[id]))
  }
  poverhnosti.forEach((v,kind)=>{
   if(!v.length)return
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
   const norm=new Float32Array(v.length)
   for(let i=1;i<norm.length;i+=3)norm[i]=1
   geo.setAttribute('normal',new T.BufferAttribute(norm,3))
   geo.computeBoundingSphere()
   const material=park.esPobeda?[R.mat.gazonSkvera,R.mat.terracota,R.mat.ploshchadSkvera][kind]:(kind?R.mat.ploshchadSkvera:R.mat.gazonSkvera)
   const mesh=new T.Mesh(geo,material)
   mesh.position.set(ox,0,oz)
   mesh.receiveShadow=n>0
   mesh.matrixAutoUpdate=false;mesh.updateMatrix()
   mesh.name=park.nuevoPark?park.nuevoPark+'-gazon':park.esPobeda?(kind?'pobeda-ploshchad':'pobeda-gazon'):(kind?'skver-ploshchad':'skver-gazon')
   mesh.userData.esPaisaje=true
   g.add(mesh)
  })

  const trotuary=park.esPobeda?trotuaryPobedy(d):[]
  const naTrotuare=(x,z)=>trotuary.some(q=>enPoligono(x,z,q))
  const ochistit=(x,z,r,mVia=1,mEd=.8)=>{
   if(r<=0)return libre(x,z,mVia,mEd)&&!naDorozhkeIgry(x,z,zony)&&!naTrotuare(x,z)
   const pts=[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]]
   return pts.every(([a,b])=>libre(a,b,mVia,mEd)&&!naDorozhkeIgry(a,b,zony)&&!naTrotuare(a,b))
  }
  const st=[],sh=[]
  for(let [x,z,h,tipo] of park.skverDerevya||[]){
   if(!ochistit(x,z,.6,2.4,2.2)||cercaArbol(x,z,5.5,arbolesBase))continue
   const y=altura(x,z)
   h=vysotaDereva(h,tipo)
   if(tipo===2){
    bTronco.push(mat4(x,y+h*.15,z,.34,h*.30,.34))
    bHvoya.push(mat4(x,y+h*.36,z,h*.38,h*.42,h*.38))
    bHvoya.push(mat4(x,y+h*.62,z,h*.29,h*.40,h*.29))
    bHvoya.push(mat4(x,y+h*.86,z,h*.18,h*.34,h*.18))
   }else if(tipo===1){
    bTronco.push(mat4(x,y+h*.25,z,.40,h*.50,.40))
    bAlamo.push(mat4(x,y+h*.57,z,h*.32,h*.86,h*.32,x+z))
   }else if(park.nuevoPark&&tipo===4){
    bTronco.push(mat4(x,y+h*.30,z,.32,h*.60,.32))
    bPobelka.push(mat4(x,y+.55,z,.43,1.1,.43))
    const rad=h*(.64+.12*sluchayDereva(z,x))
    bCopa0.push(mat4(x,y+h*.65,z,rad,h*.70,rad*.94,sluchayDereva(x,z)*6.283))
   }else if(park.nuevoPark&&tipo===5){
    bTronco.push(mat4(x,y+h*.15,z,.34,h*.30,.34))
    bPobelka.push(mat4(x,y+.55,z,.40,1.1,.40))
    bHvoya.push(mat4(x,y+h*.36,z,h*.38,h*.42,h*.38))
    bHvoya.push(mat4(x,y+h*.62,z,h*.29,h*.40,h*.29))
    bHvoya.push(mat4(x,y+h*.86,z,h*.18,h*.34,h*.18))
   }else if(park.esPobeda&&tipo===3){
    bPobelka.push(mat4(x,y+h*.30,z,.34,h*.60,.34))
    krugloe(x,z,.17)
    const rad=h*.56
    bCopa1.push(mat4(x,y+h*.66,z,rad,h*.68,rad,x*.5))
    bHierro.push(mat4(x,y+1.3,z,.29,.07,.29))
   }else{
    bTronco.push(mat4(x,y+h*.30,z,.32,h*.60,.32))
    const rad=h*(.64+.12*sluchayDereva(z,x))
    bCopa0.push(mat4(x,y+h*.65,z,rad,h*.70,rad*.94,sluchayDereva(x,z)*6.283))
   }
  }
  // Типовые фонари и скамейки: на аэрофото 2021 года их вид неразличим.
  for(const [x,z] of park.skverFonari||[]){
   if(!ochistit(x,z,.25,.8,.6)||cercaArbol(x,z,1,arbolesBase))continue
   const y=altura(x,z)
   st.push(mat4(x,y+2.1,z,.13,4.2,.13))
   sh.push(mat4(x,y+4.35,z,.48,.50,.48))
   krugloe(x,z,.07)
  }
  for(const [x,z,ang] of park.skverSkameyki||[]){
   const c=Math.cos(ang),s=Math.sin(ang)
   if(!ochistit(x,z,0,1,.8)||cercaArbol(x,z,1.4,arbolesBase))continue
   if(![-.9,.9].every(u=>[-.28,.28].every(v=>ochistit(x+c*u+s*v,z-s*u+c*v,0,1,.8))))continue
   const y=altura(x,z)
   bMadera.push(mat4(x,y+.44,z,1.8,.08,.52,ang))
   tverdoe(x,z,1.8,.52,ang)
   bMadera.push(mat4(x-s*.24,y+.76,z-c*.24,1.8,.36,.07,ang,-.18,0))
   for(const u of [-.72,.72])bHierro.push(mat4(x+c*u,y+.22,z-s*u,.08,.44,.48,ang))
  }
  for(const [x,z] of park.skverKlumby||[]){
   if(!ochistit(x,z,.45,.8,.8))continue
   const y=altura(x,z)
   bTierra.push(mat4(x,y+.18,z,1,.06,1))
   bFlor[2].push(mat4(x,y+.34,z,.65,.30,.65))
  }
  crearInst(R.geo.cyl,R.mat.hierro,st,false,n>0,g)
  crearInst(R.geo.esfera,R.mat.shar,sh,false,false,g)

  for(const f of park.skverFontan||[]){
   const p=f.pts
   if(!libre(f.x,f.z,.8,.8))continue
   let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
   const shape=new T.Shape()
   for(let i=0;i<p.length-1;i++){
    const [x,z]=p[i]
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)
    if(i)shape.lineTo(x-f.x,-(z-f.z));else shape.moveTo(x-f.x,-(z-f.z))
    const [x2,z2]=p[i+1],dx=x2-x,dz=z2-z,L=Math.hypot(dx,dz)
    if(L<.05)continue
    const mx=(x+x2)/2,mz=(z+z2)/2,ry=Math.atan2(dx,dz)
    if(!libre(mx,mz,.4,.4))continue
    bBordilloRojo.push(mat4(mx,altura(mx,mz)+.38,mz,.45,.62,L+.12,ry))
   }
   const y=altura(f.x,f.z)
   const wg=new T.ShapeGeometry(shape)
   wg.rotateX(-Math.PI/2)
   const pos=wg.attributes.position
   for(let i=0;i<pos.count;i++)pos.setY(i,altura(pos.getX(i)+f.x,pos.getZ(i)+f.z)+.53)
   pos.needsUpdate=true
   wg.computeVertexNormals();wg.computeBoundingSphere()
   const water=new T.Mesh(wg,R.mat.vodaSkvera)
   water.position.set(f.x,0,f.z);water.name='skver-fontan'
   water.matrixAutoUpdate=false;water.updateMatrix();water.userData.esPaisaje=true
   g.add(water)

   // Упрощённые ярусы в центре чаши; весь фонтан остаётся внутри контура OSM.
   for(const [rad,h,yy] of [[5.0,.45,.68],[3.2,.35,1.35],[1.7,.3,1.95]]){
    bBordilloRojo.push(mat4(f.x,y+yy,f.z,rad*1.35,h,rad*.85))
    bAgua.push(mat4(f.x,y+yy+h/2+.015,f.z,rad*1.35-.45,.04,rad*.85-.45))
   }
   bBordilloRojo.push(mat4(f.x,y+1.65,f.z,.7,2.3,.7))

   // Коллизии только внутри чаши фонтана, площадка вокруг остаётся проходимой.
   for(let z=z0;z<z1;z+=1){
    const zm=Math.min(z+.5,z1)
    let start=null
    const flush=(end)=>{
     if(start!==null){
      const cx=(start+end)/2
      const depth=Math.min(1,z1-z);if(libre(cx,zm,.4,.4))tverdoe(cx,zm,end-start,depth,0)
      start=null
     }
    }
    for(let x=x0;x<x1;x+=.5){
     const xe=Math.min(x+.5,x1),ze=Math.min(z+1,z1)
     const ok=[[x,z],[xe,z],[x,ze],[xe,ze],[(x+xe)/2,zm]].every(q=>enPoligono(q[0],q[1],p))
     if(ok&&start===null)start=x
     if(!ok)flush(x)
    }
    flush(x1)
   }
  }
 }

 // 11. Парк Победы: Обелиск Славы и Вечный огонь по фото.
 // Упрощённая модель; размеры приблизительны. Без выдуманных надписей.
 for(const m of datos.pobedaMemorial||[]){
  if(g.children.some(o=>o.name==='pobeda-obelisk'))continue
  const c=Math.cos(m.ang),s=Math.sin(m.ang)
  const pt=(u,v)=>[m.x+c*u+s*v,m.z-s*u+c*v]
  const memorialTrotuary=trotuaryPobedy(d)
  const free=(u0,u1,v0,v1,requirePath=true)=>{
   for(let u=u0;u<=u1+.001;u+=Math.max(.5,(u1-u0)/Math.ceil((u1-u0)/1))){
    for(let v=v0;v<=v1+.001;v+=Math.max(.5,(v1-v0)/Math.ceil((v1-v0)/1))){
     const [x,z]=pt(u,v)
     if(!libre(x,z,.5,.5)||cercaArbol(x,z,.8,arbolesBase))return false
     if(requirePath&&naDorozhkeIgry(x,z,zony))return false
     if(memorialTrotuary.some(q=>enPoligono(x,z,q)))return false
    }
   }
   return true
  }
  if(!free(-5,5,-6,6))continue
  R.mat.pobedaBeton??=new T.MeshLambertMaterial({color:0xb8b5aa})
  R.mat.pobedaGranit??=new T.MeshLambertMaterial({color:0x70473d})
  R.mat.pobedaGranitSvetlyy??=new T.MeshLambertMaterial({color:0x8b766c})
  R.mat.pobedaBronza??=new T.MeshLambertMaterial({color:0xa88b55})
  R.mat.pobedaPlamya??=new T.MeshBasicMaterial({color:0xffa52e})
  R.mat.pobedaPlamyaYadro??=new T.MeshBasicMaterial({color:0xffe28a})
  const parts=new Map()
  const tri=(name,a,b,c0,inside)=>{
   const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2]
   const vx=c0[0]-a[0],vy=c0[1]-a[1],vz=c0[2]-a[2]
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
   const mx=(a[0]+b[0]+c0[0])/3-inside[0],my=(a[1]+b[1]+c0[1])/3-inside[1],mz=(a[2]+b[2]+c0[2])/3-inside[2]
   if(!parts.has(name))parts.set(name,[])
   const out=parts.get(name)
   if(nx*mx+ny*my+nz*mz<0)out.push(a,c0,b)
   else out.push(a,b,c0)
  }
  const solid=(name,bottom,top)=>{
   const all=[...bottom,...top]
   const center=[0,1,2].map(k=>all.reduce((sum,p)=>sum+p[k],0)/all.length)
   const n0=bottom.length
   for(let i=1;i<n0-1;i++){tri(name,bottom[0],bottom[i],bottom[i+1],center);tri(name,top[0],top[i],top[i+1],center)}
   for(let i=0;i<n0;i++){
    const j=(i+1)%n0
    tri(name,bottom[i],bottom[j],top[j],center)
    tri(name,bottom[i],top[j],top[i],center)
   }
  }
  // Объём между двумя прямоугольниками; y — относительно основания.
  const blok=(name,u,v,y,du,dv,h,tu=du,tv=dv,shiftU=0,shiftV=0)=>{
   const ring=(a,b,yy,w,l)=>[[a-w/2,yy,b-l/2],[a+w/2,yy,b-l/2],[a+w/2,yy,b+l/2],[a-w/2,yy,b+l/2]]
   solid(name,ring(u,v,y,du,dv),ring(u+shiftU,v+shiftV,y+h,tu,tv))
  }
  const ang=m.ang
  const collision=(u,v,du,dv)=>{const [x,z]=pt(u,v);tverdoe(x,z,du,dv,ang)}

  // Две низкие ступени и главный коричневый гранитный постамент.
  blok('pobedaGranit',0,0,.12,9.6,11.2,.22)
  blok('pobedaGranit',0,0,.34,8.8,10.4,.18)
  blok('pobedaGranit',0,0,.52,6.8,8.6,.72)
  blok('pobedaGranitSvetlyy',0,0,1.24,6.9,8.7,.10)
  collision(0,0,9.6,11.2)

  // Два высоких сужающихся бетонных пилона с узким просветом.
  for(const side of [-1,1]){
   const h=side<0?31.5:31.0
   blok('pobedaBeton',0,side*2.55,1.34,2.25,3.75,h,.40,.20,0,-side*1.60)
  }
  // Низкая бронзовая плита между пилонами и Вечным огнём.
  blok('pobedaBronza',3.0,0,1.34,.65,4.6,.30,.40,4.3)

  // Вечный огонь на оси перед восточной стороной обелиска.
  if(free(5.2,8.8,-1.8,1.8)){
   const fu=7.0
   blok('pobedaGranitSvetlyy',fu,0,.12,3.0,3.0,.28)
   const ring=(r,y)=>Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5,rr=i%2?r*.43:r
    return [fu+Math.cos(a)*rr,y,Math.sin(a)*rr]
   })
   const outer=ring(1.40,.40),inner=ring(1.36,.54),ridge=ring(.30,.86)
   for(let i=0;i<10;i++){
    const j=(i+1)%10

    // Каждый сектор звезды выпуклый; отдельные грани ориентируем по нормали.
    const up=(a,b,d)=>tri('pobedaBronza',a,b,d,[(a[0]+b[0]+d[0])/3,-10,(a[2]+b[2]+d[2])/3])
    up(inner[i],inner[j],ridge[j]);up(inner[i],ridge[j],ridge[i])


    const inward=[fu,.47,0]
    tri('pobedaBronza',outer[i],outer[j],inner[j],inward)
    tri('pobedaBronza',outer[i],inner[j],inner[i],inward)
   }
   const bowl=(name,y0,y1,r0,r1,off=0)=>{
    const rr=(r,y,o)=>Array.from({length:8},(_,i)=>[fu+o+Math.cos(i*Math.PI/4)*r,y,Math.sin(i*Math.PI/4)*r])
    solid(name,rr(r0,y0,0),rr(r1,y1,off))
   }
   bowl('hierro',.80,.96,.40,.43)
   bowl('pobedaPlamya',.94,1.48,.29,.15,.04)
   bowl('pobedaPlamya',1.48,1.95,.15,.01,-.04)
   bowl('pobedaPlamyaYadro',.96,1.48,.17,.015,0)
   collision(fu,0,3,3)
  }

  // Ряд низких гранитных стел вдоль северной стороны мемориальной площади.
  if(free(7,25,-13.6,-12.0)){
   blok('pobedaGranit',16,-12.8,.12,18,1.5,.18)
   const heights=[2.25,1.85,1.45,1.25,1.08,.96,.86,.76]
   for(let i=0;i<heights.length;i++){
    const u=8.1+i*2.05,h=heights[i]
    blok('pobedaGranit',u,-12.8,.30,1.9,.85,h,i===0?1.35:.85,.65)
    if(i<2||i===4||i===6){
     const cy=.30+h*.48,r=i===0?.43:.25
     for(let k=0;k<10;k++){
      const a0=Math.PI/2+k*Math.PI/5,a1=Math.PI/2+(k+1)*Math.PI/5
      const r0=k%2?r*.42:r,r1=(k+1)%2?r*.42:r
      const point=(rad,ang,out=0)=>{
       const yy=cy+Math.sin(ang)*rad
       return [u+Math.cos(ang)*rad,yy,-12.8+.425+.018]
      }
      const A=[u,cy,-12.8+.443],B=point(r0,a0),C=point(r1,a1)
      tri('pobedaBronza',A,B,C,[u,cy,-13.5])
     }
    }
   }
   collision(16,-12.8,18,1.5)
  }

  for(const [name,verts] of parts){
   const pos=[]
   for(const [u,y,v] of verts){
    const [x,z]=pt(u,v)
    pos.push(x-m.x,altura(x,z)+y,z-m.z)
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   geo.computeVertexNormals();geo.computeBoundingSphere()
   const mesh=new T.Mesh(geo,R.mat[name])
   mesh.position.set(m.x,0,m.z)
   mesh.name=name==='pobedaBeton'?'pobeda-obelisk':'pobeda-'+(name.startsWith('pobeda')?name.slice(6).toLowerCase():name)
   mesh.castShadow=n>0&&!name.includes('Plamya')
   mesh.receiveShadow=n>0
   mesh.matrixAutoUpdate=false;mesh.updateMatrix()
   mesh.userData.esPaisaje=true
   g.add(mesh)
  }
 }

 // 12. Горсад: колесо обозрения, карусель и ограды; Сквер Конституции: вытянутые клумбы.
 {
  const grupos=new Map()
  const colores={pink:0xe5a6b4,blue:0x65b8d8,green:0x267b65,steel:0x315c9e,yellow:0xe4c34e,red:0xb94c45,cream:0xe9dfc5,dark:0x34383b}
  const usar=(color,forma,m)=>{const key=color+'|'+forma;if(!grupos.has(key))grupos.set(key,[]);grupos.get(key).push(m)}
  const lado=(datos.gorsadAttrakciony||datos.gorsadOgrada||datos.konstKlumby)?trotuaryPobedy(d):[]
  const ok=(x,z)=>libre(x,z,.4,.4)&&!naDorozhkeIgry(x,z,zony)&&!lado.some(q=>enPoligono(x,z,q))
  const balk=(color,A,B,w=.16)=>{
   const a=new T.Vector3(...A),b=new T.Vector3(...B),v=b.clone().sub(a),len=v.length()
   if(len<.001)return
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
   usar(color,'box',new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),q,new T.Vector3(w,len,w)))
  }
  for(const a of datos.gorsadAttrakciony||[]){
   let valid=ok(a.x,a.z)
   for(let k=0;k<12;k++){const t=k*Math.PI/6;if(!ok(a.x+Math.cos(t)*(a.rad-1),a.z+Math.sin(t)*(a.rad-1)))valid=false}
   if(!valid)continue
   const {x,z}=a,y=altura(x,z)
   if(a.type==='wheel'){
    const cy=y+10.5,rad=8.7,N=16
    const ring=(k,side)=>[x+Math.cos(k*2*Math.PI/N)*rad,cy+Math.sin(k*2*Math.PI/N)*rad,z+side*1.3]
    for(let k=0;k<N;k++){
     for(const side of [-1,1]){balk('yellow',ring(k,side),ring(k+1,side),.18);balk('green',[x,cy,z+side*1.3],ring(k,side),.12)}
     const p=ring(k,0)
     usar(k%3===0?'green':k%3===1?'yellow':'red','box',mat4(p[0],p[1]-.85,p[2],1.05,1.15,1.1))
    }
    for(const side of [-1,1])for(const dir of [-1,1]){
     const base=[x+dir*5.2,y,z+side*3.5]
     balk('steel',[x,cy,z+side*1.5],base,.48)
     krugloe(base[0],base[2],.38)
    }
    balk('dark',[x,cy,z-1.8],[x,cy,z+1.8],.8)
    usar('cream','cyl',mat4(x,y+.2,z,8,.4,5))
   }else if(a.type==='carousel'){
    usar('cream','cyl',mat4(x,y+.25,z,6.4,.5,6.4))
    usar('green','cyl',mat4(x,y+1.8,z,.65,3.4,.65))
    usar('yellow','cyl',mat4(x,y+3.5,z,6.8,.3,6.8))
    for(let k=0;k<8;k++){
     const t=k*Math.PI/4,px=x+Math.cos(t)*2.6,pz=z+Math.sin(t)*2.6
     balk('green',[x,y+3.4,z],[px,y+3.4,pz],.14)
     usar(k%2?'blue':'red','box',mat4(px,y+1.4,pz,.65,.7,.75,-t))
     balk('pink',[x+Math.cos(t)*3.2,y+3.6,z+Math.sin(t)*3.2],[x,y+4.4,z],.65)
    }
    krugloe(x,z,3.1)
   }
  }
  for(const f of datos.gorsadOgrada||[]){
   if(!ok(f.x1,f.z1)||!ok(f.x,f.z)||!ok(f.x2,f.z2))continue
   const y1=altura(f.x1,f.z1),y2=altura(f.x2,f.z2)
   balk(f.color,[f.x1,y1,f.z1],[f.x1,y1+1.25,f.z1],.10)
   balk(f.color,[f.x1,y1+1.05,f.z1],[f.x2,y2+1.05,f.z2],.07)
   balk(f.color,[f.x1,y1+.18,f.z1],[f.x2,y2+.18,f.z2],.06)
   for(const t of [.25,.5,.75]){const x=f.x1+(f.x2-f.x1)*t,z=f.z1+(f.z2-f.z1)*t,y=y1+(y2-y1)*t;balk(f.color,[x,y+.15,z],[x,y+1.05+Math.sin(t*Math.PI)*.18,z],.045)}
   const dx=f.x2-f.x1,dz=f.z2-f.z1,ry=Math.atan2(dx,dz)
   const dlina=Math.hypot(dx,dz);tverdoe(f.x,f.z,.12,dlina,ry)
  }
  for(const [x,z,ang] of datos.konstKlumby||[]){
   const c=Math.cos(ang),s=Math.sin(ang)
   if(![-1.5,0,1.5].every(u=>[-.5,.5].every(v=>ok(x+c*u+s*v,z-s*u+c*v)))||cercaArbol(x,z,1.2,arbolesBase))continue
   const y=altura(x,z)
   usar('cream','box',mat4(x,y+.12,z,3.2,.24,1.3,ang))
   bTierra.push(mat4(x,y+.25,z,3.0,.04,1.1,ang))
   for(const u of [-1,0,1])bFlor[u===0?1:2].push(mat4(x+c*u,y+.35,z-s*u,.65,.27,.65,ang))
   tverdoe(x,z,3.2,1.3,ang)
  }
  for(const [key,list] of grupos){
   const [color,forma]=key.split('|'),mk='gorsad_'+color
   R.mat[mk]??=new T.MeshLambertMaterial({color:colores[color]})
   crearInst(R.geo[forma],R.mat[mk],list,fino,n>0,g)
   g.children[g.children.length-1].name='gorsad-'+color
  }
 }
 crearInst(R.geo.cyl,R.mat.hierro,bStolb,false,n>0,g)
 crearInst(R.geo.esfera,R.mat.shar,bShar,false,false,g)
 crearInst(R.geo.box,R.mat.hierro,bArka,false,n>0,g)
 crearInst(R.geo.hvoya,R.mat.listva,bHvoya,fino,n>0,g)
 crearInst(R.geo.cyl,R.mat.pobelka,bPobelka,false,false,g)

 // Лёгкие InstancedMesh (прямые дети g для штатной очистки liberarPavlodar)
 crearInst(R.geo.box,R.mat.losetaClara,bLoseta,false,n>0,g)
 crearInst(R.geo.box,R.mat.bordeLoseta,bBordeLoseta,false,n>0,g)
 crearInst(R.geo.box,R.mat.caminoPlaya,bPlaya,false,n>0,g)
 crearInst(R.geo.box,R.mat.terracota,bTerracota,false,n>0,g)
 crearInst(R.geo.box,R.mat.losaBeige,bLosa,false,n>0,g)
 crearInst(R.geo.box,R.mat.piedra,bPiedra,fino,n>0,g)
 crearInst(R.geo.box,R.mat.piedraOscura,bPiedraOsc,fino,n>0,g)
 crearInst(R.geo.box,R.mat.bordilloRojo,bBordilloRojo,fino,n>0,g)
 crearInst(R.geo.box,R.mat.crema,bCrema,fino,n>0,g)
 crearInst(R.geo.box,R.mat.madera,bMadera,fino,n>0,g)
 crearInst(R.geo.box,R.mat.hierro,bHierro,fino,n>0,g)
 crearInst(R.geo.box,R.mat.cobre,bCobre,false,n>0,g)
 crearInst(R.geo.esfera,R.mat.cobre,bEsfCobre,false,n>0,g)
 crearInst(R.geo.box,R.mat.tierra,bTierra,false,n>0,g)
 crearInst(R.geo.box,R.mat.agua,bAgua,false,n>0,g)
 crearInst(R.geo.copa,R.mat.hiedra,bHiedra,fino,n>0,g)
 crearInst(R.geo.cyl,R.mat.tronco,bTronco,fino,n>0,g)
 crearInst(R.geo.listva,R.mat.listva,bCopa0,fino,n>0,g)
 crearInst(R.geo.listva,R.mat.listva,bCopa1,fino,n>0,g)
 crearInst(R.geo.alamo,R.mat.listva,bAlamo,fino,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja0,bArb0,false,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja1,bArb1,false,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja2,bArb2,false,n>0,g)
 crearInst(R.geo.copa,R.mat.flor0,bFlor[0],false,false,g)
 crearInst(R.geo.copa,R.mat.flor1,bFlor[1],false,false,g)
 crearInst(R.geo.copa,R.mat.flor2,bFlor[2],false,false,g)
 crearInst(R.geo.copa,R.mat.flor3,bFlor[3],false,false,g)
 if(datos.avtodrom)stroitAvtodrom(datos,d,n,g,R,tverdoe,krugloe)
 // Коллизия только по стволу, без кроны: те же круги, что у деревьев игры.
 for(const m of bTronco){
  const e=m.elements
  krugloe(e[12],e[14],Math.hypot(e[0],e[2])*.5)
 }
 g.userData.paisajeTverdye=tverdye
 if(tverdye.length)g.addEventListener('removed',()=>snyatTverdye(g))
}

function snyatTverdye(g){for(const f of g.userData.paisajeTverdye||[])f();g.userData.paisajeTverdye=[]}

export function montarPaisaje(t,d,n,g){
 if(n<1)return
 if(cache.has(t.id)){
  construirEnGrupo(cache.get(t.id),d,n,g)
  return
 }
 prepararPaisaje(t.id)
 const p=peticiones.get(t.id)
 if(p)p.then(datos=>{
  if((!datos&&t.id!=='157_144')||g.parent!==scene)return
  construirEnGrupo(datos||{avtodrom:true},d,n,g)
  renderer.shadowMap.needsUpdate=true
 })
}

// --- АвтоЦОН и автодром (ул. Космонавтов, 2): ограждение по контуру автодрома с проёмом у входа,
// конусы, дорожные знаки, освещение и зелень вне проездов. Координаты из /workspace/shared/autoescuela.json.
// Дорожки, разметку, вход и машины делает World Builder (autoescuelaLugar.js), здесь их нет.
export const AVTODROM_KONTUR=[[40352.49,36854.04],[40349.51,36727.55],[40309.9,36728.68],[40259.61,36728.86],[40261.4,36854.81]]
export const AVTODROM_MARSHRUT=[[40306.64,36849.69],[40326.73,36849.31],[40347.43,36848.93],[40345.81,36790.34],[40344.32,36737.14],[40343.63,36734.9],[40341.9,36732.82],[40324.76,36732.82],[40320.75,36732.82],[40321.31,36752.57],[40324.76,36752.54],[40335,36752.44],[40335.28,36790.48],[40326.52,36790.59],[40325.16,36790.61],[40305.51,36790.87],[40265.65,36791.4],[40265.55,36779.92],[40265.41,36765.96],[40268.01,36762.26],[40271.15,36762.4],[40273.57,36763.68],[40280.84,36764.83],[40284.54,36762.55],[40286.97,36758.71],[40287.11,36753.57],[40285.68,36749.73],[40286.25,36745.88],[40289.39,36742.89],[40292.38,36742.32],[40297.09,36743.47],[40304.76,36752.02],[40305.22,36776.07],[40305.51,36790.87],[40306.35,36834.89],[40306.64,36849.69]]
const AVTODROM_PROEZDY=[{"w":1.76,"pts":[[40324.76,36732.82],[40320.75,36732.82],[40315.24,36732.82],[40312.19,36732.82],[40304.39,36732.82],[40270.84,36732.82],[40266,36735.07],[40265.14,36738.87],[40265.41,36765.96]]},{"w":3.52,"pts":[[40306.64,36849.69],[40306.35,36834.89],[40305.91,36812.11],[40305.61,36796.72],[40305.51,36790.87],[40305.4,36785.77],[40305.22,36776.07],[40304.76,36752.02],[40304.39,36732.82]]},{"w":3.52,"pts":[[40265.65,36791.4],[40299.51,36790.96],[40305.51,36790.87],[40310.77,36790.8],[40313.48,36790.76],[40325.16,36790.61],[40326.52,36790.59]]},{"w":3.52,"pts":[[40275.14,36835.18],[40306.35,36834.89]]},{"w":3.52,"pts":[[40325.16,36790.61],[40326.52,36841.39]]},{"w":1.76,"pts":[[40320.75,36732.82],[40321.31,36752.57],[40324.76,36752.54]]},{"w":1.76,"pts":[[40312.19,36732.82],[40312.91,36760.55],[40315.24,36760.55],[40323.88,36760.55],[40324.76,36781.24]]},{"w":1.76,"pts":[[40265.41,36765.96],[40268.01,36762.26],[40271.15,36762.4],[40273.57,36763.68],[40280.84,36764.83],[40284.54,36762.55],[40286.97,36758.71],[40287.11,36753.57],[40285.68,36749.73],[40286.25,36745.88],[40289.39,36742.89],[40292.38,36742.32],[40297.09,36743.47],[40304.76,36752.02]]},{"w":1.76,"pts":[[40265.55,36779.92],[40269.86,36775.65],[40273.29,36775.94],[40276.99,36777.79],[40279.98,36780.21],[40283.83,36781.06],[40287.26,36780.07],[40289.25,36777.93],[40290.67,36773.66],[40290.39,36769.82],[40291.39,36766.68],[40295.09,36765.82],[40297.51,36766.53],[40301.22,36769.24],[40305.22,36776.07]]},{"w":3.52,"pts":[[40265.41,36765.96],[40265.55,36779.92],[40265.65,36791.4],[40265.79,36804.85],[40266.18,36844.27],[40269.29,36848.41],[40273.09,36850.31],[40306.64,36849.69],[40313.48,36849.56],[40326.73,36849.31]]},{"w":3.52,"pts":[[40305.91,36812.11],[40275.71,36812.11]]},{"w":3.52,"pts":[[40287.26,36804.85],[40265.79,36804.85]]},{"w":1.76,"pts":[[40347.43,36848.93],[40345.81,36790.34],[40344.32,36737.14],[40343.63,36734.9],[40341.9,36732.82],[40324.76,36732.82],[40320.75,36732.82],[40315.24,36732.82]]},{"w":3.52,"pts":[[40313.48,36790.76],[40325.16,36790.61],[40326.52,36790.59],[40335.28,36790.48],[40345.81,36790.34]]},{"w":3.52,"pts":[[40325.16,36790.61],[40326.52,36841.39],[40326.73,36849.31]]},{"w":1.76,"pts":[[40320.75,36732.82],[40321.31,36752.57],[40324.76,36752.54],[40335,36752.44],[40335.28,36790.48]]},{"w":1.76,"pts":[[40315.24,36760.55],[40323.88,36760.55],[40324.76,36781.24],[40325.16,36790.61]]},{"w":3.52,"pts":[[40313.48,36849.56],[40326.73,36849.31],[40347.43,36848.93]]}]
const AVTODROM_LOT=[[40281,36831.6],[40297,36831.6],[40297,36838.4],[40281,36838.4]]
const AVTODROM_VYEZD=[[40297,36835],[40306.35,36834.89],[40306.64,36849.69]]
// Проём в северном ограждении напротив пешеходного прохода от АвтоЦОНа (указатели World Builder стоят около x 40316–40330).
const AVTODROM_PROEM=[40311.5,40323.8]
const AVTODROM_START=[40311.5,40321.5]
// Занятые места World Builder (PR #111): /workspace/shared/avtoczon-zona.json, источник dist/autoescuelaLugar.js.
const ZONA111_KRUGI=[[40325.35,36650.25,5.8],[40323.95,36642.65,1.85],[40327.78,36650.2,2.9],[40324,36661,2.05],[40330.5,36695,2.05],[40316,36725,2.35],[40279.2,36841,2.45],[40316.5,36849.5,4.8],[40327.6,36655.25,0.2],[40323.2,36655.25,0.2],[40327.6,36645.25,0.2],[40323.2,36645.25,0.2],[40323.95,36642.65,1.66],[40325.08,36662.11,0.14],[40322.89,36659.92,0.14],[40332.05,36695.02,0.14],[40328.95,36695.02,0.14],[40317.85,36725.02,0.14],[40314.15,36725.02,0.14],[40280.56,36842.39,0.14],[40277.81,36839.64,0.14],[40316.5,36844.95,0.23],[40316.5,36854.05,0.23],[40325,36650.2,4],[40331,36655,1.2],[40331,36656.8,1.2],[40386.84,36634.03,3],[40383.89,36634.07,2],[40284,36835,3.2],[40287.2,36835,3.2],[40290.4,36835,3.2],[40293.6,36835,3.2]]
const ZONA111_KONUSY=[[40281.5,36832.1],[40281.5,36837.9],[40314.58,36846.19],[40314.7,36852.89],[40334.67,36845.81],[40334.79,36852.51],[40344.41,36841.01],[40343.91,36823.02],[40343.41,36805.02],[40344.51,36844.51],[40350.01,36840.86],[40349.51,36822.86],[40349.01,36804.87],[40350.19,36847.35],[40345.98,36851.76],[40350.1,36844.35],[40342.98,36851.81],[40342.79,36782.42],[40342.28,36764.43],[40341.78,36746.44],[40348.38,36782.26],[40347.88,36764.27],[40347.38,36746.28],[40340.61,36735.65],[40344.92,36732.07],[40346.65,36735.2],[40333.9,36735.62],[40337.4,36735.62],[40333.9,36730.02],[40340.4,36730.02],[40337.4,36730.02],[40323.78,36740.74],[40323.68,36737.24],[40318.18,36740.9],[40317.99,36734.4],[40322.25,36730.02],[40318.08,36737.4],[40323.98,36747.99],[40322.83,36755.36],[40318.47,36751.15],[40318.38,36748.15],[40337.86,36760.42],[40337.99,36778.42],[40337.81,36753.92],[40333.47,36749.65],[40337.83,36756.92],[40330.47,36749.68],[40332.26,36760.46],[40332.39,36778.46],[40332.23,36756.96],[40333.82,36793.3],[40338.07,36788.96],[40330.94,36793.33],[40338.05,36785.96],[40330.86,36787.74],[40317.21,36794.07],[40317.12,36787.37],[40297.56,36794.33],[40279.56,36794.57],[40297.47,36787.63],[40279.47,36787.87],[40262.84,36789.92],[40267.19,36794.18],[40262.81,36786.92],[40270.19,36794.14],[40268.41,36786.88],[40262.67,36771.95],[40268.27,36771.89],[40263.98,36763.12],[40262.63,36767.49],[40268.56,36766.34],[40269.63,36759.53],[40273.67,36760.56],[40280.65,36761.66],[40277.64,36761.49],[40283.59,36766.43],[40278.92,36767.36],[40282.98,36759.79],[40287.71,36762.78],[40284.21,36757.13],[40289.81,36757.29],[40283.96,36753.14],[40289.21,36751.19],[40283.13,36747.84],[40288.73,36748.22],[40285.41,36742.82],[40290.34,36739.86],[40291.39,36745.36],[40294.5,36739.96],[40300.18,36742.72],[40302.18,36744.95],[40296.01,36746.46],[40298.01,36748.69],[40307.71,36759.96],[40307.59,36753.47],[40305.84,36749.03],[40307.65,36756.47],[40302.11,36760.07],[40301.99,36753.57],[40302.05,36756.57],[40308.18,36784.01],[40302.58,36784.12],[40309.01,36798.8],[40309.36,36816.8],[40302.31,36798.93],[40302.66,36816.93],[40309.86,36842.82],[40303.16,36842.95]]
const ZONA111_PUTI=[{"r":1.5,"pts":[[40325,36650.2],[40325.4,36656.5],[40327,36660],[40327,36724],[40314,36729],[40314,36829],[40298,36829],[40296,36831.6],[40296,36833]]},{"r":1.5,"pts":[[40383.89,36634.07],[40330,36650.2],[40325,36650.2]]},{"r":1.5,"pts":[[40331,36655.9],[40340,36655.9]]},{"r":6,"pts":[[40306.64,36849.69],[40326.73,36849.31],[40347.43,36848.93],[40345.81,36790.34],[40344.32,36737.14],[40343.63,36734.9],[40341.9,36732.82],[40324.76,36732.82],[40320.75,36732.82],[40321.31,36752.57],[40324.76,36752.54],[40335,36752.44],[40335.28,36790.48],[40326.52,36790.59],[40325.16,36790.61],[40305.51,36790.87],[40265.65,36791.4],[40265.55,36779.92],[40265.41,36765.96],[40268.01,36762.26],[40271.15,36762.4],[40273.57,36763.68],[40280.84,36764.83],[40284.54,36762.55],[40286.97,36758.71],[40287.11,36753.57],[40285.68,36749.73],[40286.25,36745.88],[40289.39,36742.89],[40292.38,36742.32],[40297.09,36743.47],[40304.76,36752.02],[40305.22,36776.07],[40305.51,36790.87],[40306.35,36834.89],[40306.64,36849.69]]},{"r":3,"pts":[[40297,36835],[40306.35,36834.89],[40306.64,36849.69]]},{"r":2.2,"pts":[[40284,36835],[40306.35,36834.89]]},{"r":2.2,"pts":[[40287.2,36835],[40306.35,36834.89]]},{"r":2.2,"pts":[[40290.4,36835],[40306.35,36834.89]]},{"r":2.2,"pts":[[40293.6,36835],[40306.35,36834.89]]}].map(p=>({...p,x0:Math.min(...p.pts.map(q=>q[0]))-p.r,x1:Math.max(...p.pts.map(q=>q[0]))+p.r,z0:Math.min(...p.pts.map(q=>q[1]))-p.r,z1:Math.max(...p.pts.map(q=>q[1]))+p.r}))
function zanyato111(x,z,r=0){
 for(const [px,pz,pr] of ZONA111_KRUGI)if(Math.hypot(px-x,pz-z)<pr+r)return true
 for(const [px,pz] of ZONA111_KONUSY)if(Math.hypot(px-x,pz-z)<.6+r)return true
 for(const p of ZONA111_PUTI){
  if(x<p.x0-r||x>p.x1+r||z<p.z0-r||z>p.z1+r)continue
  if(avtodromDoLinii(x,z,p.pts)<=p.r+r)return true
 }
 // Учебная площадка (areas, training-lot). Внутри контура автодрома: проезды и разметка свободны, это проверяют коридоры.
 const lot=[...AVTODROM_LOT,AVTODROM_LOT[0]]
 if(enPoligono(x,z,AVTODROM_LOT)||avtodromDoLinii(x,z,lot)<=r)return true
 // Обзор указателей у входа в АвтоЦОН со стороны востока (улица Космонавтов).
 if(x>=40322.5-r&&x<=40386+r&&z>=36644-r&&z<=36656.5+r)return true
 return false
}
const AVTODROM_ZAPAS=1.0 // запас от края проезда до твёрдого объекта, м

function avtodromDoLinii(x,z,pts){
 let m=Infinity
 for(let i=1;i<pts.length;i++)m=Math.min(m,distSeg2(x,z,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]))
 return Math.sqrt(m)
}
// Расстояние от точки до края ближайшего проезда автодрома (отрицательное — на проезде).
export function avtodromZapas(x,z){
 let m=Infinity
 for(const r of AVTODROM_PROEZDY)m=Math.min(m,avtodromDoLinii(x,z,r.pts)-r.w/2)
 m=Math.min(m,avtodromDoLinii(x,z,AVTODROM_MARSHRUT)-1.75)
 m=Math.min(m,avtodromDoLinii(x,z,AVTODROM_VYEZD)-2.0)
 if(x>AVTODROM_LOT[0][0]-1&&x<AVTODROM_LOT[1][0]+1&&z>AVTODROM_LOT[0][1]-1&&z<AVTODROM_LOT[2][1]+1)m=-1
 return m
}

// Щиты дорожных знаков с символами. Рисуются без canvas, общая текстура на тип знака.
function znakMaterial(tip){
 const N=64,data=new Uint8Array(N*N*4)
 // Цифры 2 и 0, сетка 5×7.
 const cifry={2:['01110','10001','00001','00010','00100','01000','11111'],0:['01110','10001','10001','10001','10001','10001','01110']}
 const treug=(u,v,k)=>{
  // Треугольник вершиной вниз: верхняя сторона v=1.
  const top=k,bottom=-k*.95,half=.98*k
  if(v>top||v<bottom)return false
  const w=half*(v-bottom)/(top-bottom)
  return Math.abs(u)<=w
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const u=(i+.5)/N*2-1,v=(j+.5)/N*2-1
  let c=null
  if(tip==='krug'){
   const r=Math.hypot(u,v)
   if(r<=.98)c=r>.74?[210,38,44]:[244,244,240]
   if(c){
    const row=Math.floor((.46-v)/.92*7)
    for(const [d,x0] of [[2,-.52],[0,.06]]){
     const col=Math.floor((u-x0)/.46*5)
     if(row>=0&&row<7&&col>=0&&col<5&&cifry[d][row][col]==='1')c=[25,25,25]
    }
   }
  }else if(tip==='treug'){
   if(treug(u,v-.02,.98))c=[210,38,44]
   // Внутренний треугольник меньше и смещён к центру.
   const inner=(u2,v2)=>{
    const top=.68,bottom=-.55,half=.62
    if(v2>top||v2<bottom)return false
    return Math.abs(u2)<=half*(v2-bottom)/(top-bottom)
   }
   if(c&&inner(u,v))c=[244,244,240]
  }else{
   if(Math.abs(u)<=.96&&Math.abs(v)<=.96)c=[29,95,191]
   if(Math.abs(v-.12)<=.72&&(v-.12)<=.68-.0){
    // Белый треугольник вершиной вверх.
    const top=.70,bottom=-.70
    if(v<=top&&v>=bottom&&Math.abs(u)<=.76*(top-v)/(top-bottom))c=[244,244,240]
   }
   const seg=(x1,y1,x2,y2,w)=>{
    const dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((u-x1)*dx+(v-y1)*dy)/(dx*dx+dy*dy)))
    return Math.hypot(u-x1-dx*t,v-y1-dy*t)<=w
   }
   if(Math.hypot(u,v-.34)<.12||seg(0,.18,-.03,-.17,.09)||seg(-.03,-.17,.20,-.50,.08)||seg(-.03,-.17,-.24,-.50,.08)||
      seg(0,.12,.23,-.06,.065)||seg(0,.12,-.23,.00,.065))c=[25,25,25]
   if(Math.abs(v+.60)<.07&&Math.abs(u)<.68&&(Math.floor((u+.68)/.17)%2===0))c=[25,25,25]
  }
  const k=(j*N+i)*4
  if(c){data[k]=c[0];data[k+1]=c[1];data[k+2]=c[2];data[k+3]=255}
 }
 const texZ=new T.DataTexture(data,N,N,T.RGBAFormat)
 texZ.colorSpace=T.SRGBColorSpace
 texZ.magFilter=T.LinearFilter
 texZ.minFilter=T.LinearFilter
 texZ.needsUpdate=true
 return new T.MeshLambertMaterial({map:texZ,alphaTest:.5,transparent:false,side:T.DoubleSide})
}

function stroitAvtodrom(dannye,d,n,g,R,tverdoe,krugloe){
 const fino=n===2
 const vias=[],predios=[],derevya=[]
 for(const c of dannye.sosedi||[]){if(c?.[0])vias.push(...c[0]);if(c?.[1])predios.push(...c[1]);if(c?.[3])derevya.push(...c[3])}
 if(d?.[0])vias.push(...d[0]);if(d?.[1])predios.push(...d[1]);if(d?.[3])derevya.push(...d[3])
 const gorod=(x,z,mv,me)=>!enVia(x,z,mv,vias)&&!enEdificio(x,z,me,predios)
 const chisto=(x,z,r,zapas=AVTODROM_ZAPAS)=>avtodromZapas(x,z)>=zapas+r&&gorod(x,z,r+.3,r+.3)
 const B={stolb:[],setka:[],relsa:[],fonar:[],lampa:[],znakStolb:[],znakBelyy:[],znakKrasnyy:[],znakSiniy:[],
  konus:[],polosa:[],podstavka:[],gazon:[],kust:[],stvol:[],krona:[]}
 const postavleno={ograda:0,fonari:0,znaki:0,konusy:0,kust:[],derevya:[],tverdye:[]}
 const kontur=AVTODROM_KONTUR,cx=40306,cz=36791
 const vnutr=(x,z,s)=>{const dx=cx-x,dz=cz-z,l=Math.hypot(dx,dz)||1;return [x+dx/l*s,z+dz/l*s]}

 // 1. Сетчатое ограждение вокруг автодрома. Стороны, попавшие в коридоры #111, сдвигаем наружу целиком.
 const naruzhu=(i)=>{
  const a=kontur[i],b=kontur[(i+1)%kontur.length],len=Math.hypot(b[0]-a[0],b[1]-a[1])
  let nx=-(b[1]-a[1])/len,nz=(b[0]-a[0])/len
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
  if((mx-cx)*nx+(mz-cz)*nz<0){nx=-nx;nz=-nz}
  return [nx,nz]
 }
 const vProemeBase=(x0,x1,a,b)=>{
  const sever=Math.abs(b[1]-a[1])<3&&Math.max(a[1],b[1])<36734
  const yug=Math.abs(b[1]-a[1])<3&&Math.min(a[1],b[1])>36850
  const pr=sever?AVTODROM_PROEM:yug?AVTODROM_START:null
  return !!pr&&Math.max(x0,x1)>pr[0]&&Math.min(x0,x1)<pr[1]
 }
 const sdvigi=[]
 const nado=(i)=>{
  const a=kontur[i],b=kontur[(i+1)%kontur.length],[nx,nz]=naruzhu(i)
  for(let o=0;o<=10;o+=.25){
   let ok=true
   for(let k=0;k<=60&&ok;k++){
    const x=a[0]+(b[0]-a[0])*k/60+nx*o,z=a[1]+(b[1]-a[1])*k/60+nz*o
    if(vProemeBase(x,x,a,b))continue
    for(const p of ZONA111_PUTI){
     if(p.r>=2.2){
      if(avtodromDoLinii(x,z,p.pts)<=p.r+.3){ok=false;break}
     }
    }
   }
   if(ok)return o
  }
  return 0
 }
 kontur.forEach((_,i)=>{sdvigi[i]=nado(i)})
 if(sdvigi.length===5){const o=Math.max(sdvigi[1],sdvigi[2]);sdvigi[1]=o;sdvigi[2]=o}
 const ugol=(i)=>{
  const j=(i+kontur.length-1)%kontur.length,n1=naruzhu(j),n2=naruzhu(i)
  const a=kontur[j],p=kontur[i]
  const c1=(p[0])*n1[0]+p[1]*n1[1]+sdvigi[j]
  const c2=p[0]*n2[0]+p[1]*n2[1]+sdvigi[i]
  const det=n1[0]*n2[1]-n1[1]*n2[0]
  if(Math.abs(det)<1e-6)return [p[0]+n2[0]*sdvigi[i],p[1]+n2[1]*sdvigi[i]]
  return [(c1*n2[1]-n1[1]*c2)/det,(n1[0]*c2-c1*n2[0])/det]
 }
 const ograda=kontur.map((_,i)=>ugol(i))
 postavleno.sdvigi=sdvigi
 for(let i=0;i<ograda.length;i++){
  const a=ograda[i],b=ograda[(i+1)%ograda.length]
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ry=Math.atan2(dx,dz)
  const nSec=Math.max(1,Math.round(len/3)),sec=len/nSec
  const tochka=k=>[a[0]+dx*k/nSec,a[1]+dz*k/nSec]
  const proem=k=>{const p=tochka(k),q=tochka(k+1);return vProemeBase(p[0],q[0],a,b)}
  for(let k=0;k<nSec;k++){
   if(proem(k))continue
   const p0=tochka(k),p1=tochka(k+1)
   // Если сдвинутая секция всё ещё пересекает коридор, пробуем отодвинуть её дальше наружу.
   const [nx,nz]=naruzhu(i)
   let vybor=null
   for(const o of [0,.5,1,1.5,2]){
    const q0=[p0[0]+nx*o,p0[1]+nz*o],q1=[p1[0]+nx*o,p1[1]+nz*o]
    let ok=true
    for(let j=0;j<=8&&ok;j++){
     const x=q0[0]+(q1[0]-q0[0])*j/8,z=q0[1]+(q1[1]-q0[1])*j/8
     if(!chisto(x,z,.2)||zanyato111(x,z,.25))ok=false
    }
    if(ok){vybor=[q0,q1];break}
   }
   if(!vybor)continue
   const [u,v]=vybor
   const mx=(u[0]+v[0])/2,mz=(u[1]+v[1])/2
   const y0=altura(u[0],u[1]),y1=altura(v[0],v[1]),ym=(y0+y1)/2
   const rx=-Math.atan2(y1-y0,sec),l3=Math.hypot(sec,y1-y0)
   B.setka.push(mat4(mx,ym+1.0,mz,.03,1.7,l3,ry,rx))
   B.relsa.push(mat4(mx,ym+1.9,mz,.06,.06,l3,ry,rx))
   tverdoe(mx,mz,.12,sec-.05,ry)
   postavleno.tverdye.push({tip:'ograda',x:mx,z:mz,r:.1,x1:u[0],z1:u[1],x2:v[0],z2:v[1]})
   postavleno.ograda++
   for(const [q,vorota] of [[u,k>0&&proem(k-1)],[v,k<nSec-1&&proem(k+1)]]){
    if(!vorota&&q===v&&k<nSec-1)continue
    if(B.stolb.some(m=>Math.hypot(m.elements[12]-q[0],m.elements[14]-q[1])<.2))continue
    const y=altura(q[0],q[1]),h=vorota?2.3:2.0
    B.stolb.push(mat4(q[0],y+h/2,q[1],vorota?.16:.1,h,vorota?.16:.1,ry))
   }
  }
 }

 // 2. Освещение: фонари с внутренней стороны ограждения.
 const fonari=[]
 for(let i=0;i<kontur.length;i++){
  const a=kontur[i],b=kontur[(i+1)%kontur.length]
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),cnt=Math.max(1,Math.round(len/24))
  for(let k=0;k<=cnt;k++){
   const t=k===0?.06:k===cnt?.94:k/cnt
   const bx=a[0]+(b[0]-a[0])*t,bz=a[1]+(b[1]-a[1])*t,[nx,nz]=naruzhu(i)
   const p=[1.3].map(v=>vnutr(bx,bz,v)).concat([1,1.5,2,2.5,3,3.5,4].map(v=>[bx+nx*(sdvigi[i]+v),bz+nz*(sdvigi[i]+v)]))
    .find(q=>chisto(q[0],q[1],.3)&&!zanyato111(q[0],q[1],.55)&&!cercaArbol(q[0],q[1],1.5,derevya))
   if(!p)continue
   if(p[1]<36732&&p[0]>AVTODROM_PROEM[0]-3&&p[0]<AVTODROM_PROEM[1]+3)continue
   if(fonari.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<9))continue
   fonari.push(p)
  }
 }
 // у здания АвтоЦОНа, в стороне от входа и пешеходных дорожек
 for(const p of [[40330.5,36670.5],[40340,36700]])if(chisto(p[0],p[1],.3)&&!naDorozhkeIgry(p[0],p[1],d?.[2])&&!zanyato111(p[0],p[1],.3))fonari.push(p)
 for(const [x,z] of fonari){
  const y=altura(x,z)
  B.fonar.push(mat4(x,y+3.0,z,.16,6.0,.16))
  B.lampa.push(mat4(x,y+6.05,z,.7,.22,.7))
  krugloe(x,z,.12)
  postavleno.tverdye.push({tip:'fonar',x,z,r:.12})
  postavleno.fonari++
 }

 // 3. Дорожные знаки у края проездов, со стороны, где больше места; щит над высотой машины не мешает, стойка вне проезда.
 const znak=(x,z,h,tip)=>{
  const M=AVTODROM_MARSHRUT
  let best=null
  for(let i=1;i<M.length;i++){
   const a=M[i-1],b=M[i],vx=b[0]-a[0],vz=b[1]-a[1],l=Math.hypot(vx,vz)
   if(l<.5)continue
   const t=Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/(l*l)))
   const dd=Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t)
   if(!best||dd<best.dd)best={dd,nx:-vz/l,nz:vx/l,px:a[0]+vx*t,pz:a[1]+vz*t}
  }
  let vybor=null
  const ogradaSeg=postavleno.tverdye.filter(o=>o.tip==='ograda')
  const dalekoOtOgrady=(px,pz)=>ogradaSeg.every(o=>Math.sqrt(distSeg2(px,pz,o.x1,o.z1,o.x2,o.z2))>=.8)
  search:
  for(const along of [0,3,-3,6,-6,9,-9,12,-12])for(const off of [6.7,7,7.4,7.8,8.3,9,9.8,10.6,12,14])for(const s of [1,-1]){
   const px=best.px+best.nx*off*s-best.nz*along,pz=best.pz+best.nz*off*s+best.nx*along
   if(!chisto(px,pz,.25,1.2)||zanyato111(px,pz,.65)||naDorozhkeIgry(px,pz,d?.[2]))continue
   if(!dalekoOtOgrady(px,pz))continue
   if(fonari.some(q=>Math.hypot(q[0]-px,q[1]-pz)<1.5))continue
   if(postavleno.tverdye.some(o=>o.tip==='znak'&&Math.hypot(o.x-px,o.z-pz)<4))continue
   vybor=[px,pz];break search
  }
  if(!vybor)return
  const [px,pz]=vybor,y=altura(px,pz)
  // лицевая сторона щита смотрит навстречу движению: heading h
  const ry=-h
  B.znakStolb.push(mat4(px,y+1.02,pz,.08,2.04,.08))
  const list=B['simvol_'+tip]||(B['simvol_'+tip]=[])
  list.push(mat4(px,y+2.45,pz,.9,.9,1,ry))
  krugloe(px,pz,.07)
  postavleno.tverdye.push({tip:'znak',x:px,z:pz,r:.07,simvol:tip==='krug'?'20':tip==='treug'?'уступите дорогу':'пешеходный переход'})
  postavleno.znaki++
 }
 znak(40333,36844,0,'krug')          // ограничение скорости, восточный проезд на север
 znak(40336,36760,Math.PI,'treug')   // уступите дорогу, выезд с поворотов под 90°
 znak(40312,36790.8,-Math.PI/2,'siniy') // пешеходный переход у перекрёстка
 znak(40265.6,36772,0,'siniy')       // пешеходный переход, западный проезд
 znak(40280,36750,Math.PI/2,'krug')  // ограничение скорости, змейка

 // 4. Конусы: все конусы автодрома уже ставит World Builder в PR #111 (108 шт.), свои не добавляем.

 // 5. Газон и зелень: внутри автодрома только там, где до края проезда не меньше запаса; плюс полоса и двор у АвтоЦОНа.
 const gazonOk=(x,z,r)=>chisto(x,z,r,.8)&&!naDorozhkeIgry(x,z,d?.[2])&&!zanyato111(x,z,r)
 for(let x=40262;x<=40351;x+=2)for(let z=36730;z<=36853;z+=2){
  if(!enPoligono(x,z,kontur))continue
  if(![[-1,-1],[1,-1],[1,1],[-1,1]].every(([u,v])=>enPoligono(x+u,z+v,kontur)))continue
  if(!gazonOk(x,z,1.45))continue
  B.gazon.push(mat4(x,altura(x,z)+.012,z,2,1,2))
 }
 const polosy=[
  [[40259.6,36720.0],[40309.9,36720.0],[40309.9,36727.6],[40259.6,36727.8]],
  [[40262,36692],[40310,36692],[40310,36718],[40262,36718]],
  [[40326,36680],[40344,36680],[40344,36718],[40326,36718]],
 ]
 for(const pl of polosy){
  const xs=pl.map(p=>p[0]),zs=pl.map(p=>p[1])
  for(let x=Math.min(...xs)+1;x<Math.max(...xs);x+=2)for(let z=Math.min(...zs)+1;z<Math.max(...zs);z+=2){
   if(!enPoligono(x,z,pl))continue
   if(x>AVTODROM_PROEM[0]-2&&x<AVTODROM_PROEM[1]+2&&z>36710)continue // проход к проёму
   if(![[-1,-1],[1,-1],[1,1],[-1,1]].every(([u,v])=>enPoligono(x+u,z+v,pl)))continue
   if(!gazonOk(x,z,1.45))continue
   B.gazon.push(mat4(x,altura(x,z)+.012,z,2,1,2))
  }
 }
 const kusty=[]
 for(let i=0;i<kontur.length;i++){
  const a=kontur[i],b=kontur[(i+1)%kontur.length],len=Math.hypot(b[0]-a[0],b[1]-a[1])
  for(let s=3;s<len-2;s+=4.5){
   const t=s/len,bx=a[0]+(b[0]-a[0])*t,bz=a[1]+(b[1]-a[1])*t,[nx,nz]=naruzhu(i)
   const p=[vnutr(bx,bz,1.6)].concat([1.2,1.7,2.2,2.7,3.2].map(v=>[bx+nx*(sdvigi[i]+v),bz+nz*(sdvigi[i]+v)]))
    .find(q=>chisto(q[0],q[1],.9,.8)&&!cercaArbol(q[0],q[1],2,derevya)&&!zanyato111(q[0],q[1],.9)&&!fonari.some(f=>Math.hypot(f[0]-q[0],f[1]-q[1])<1.5))
   if(!p)continue
   if(p[1]<36733&&p[0]>AVTODROM_PROEM[0]-3&&p[0]<AVTODROM_PROEM[1]+3)continue
   kusty.push(p)
  }
 }
 for(let x=40264;x<40309;x+=5)for(const z of [36723.8]){
  if(x>AVTODROM_PROEM[0]-3&&x<AVTODROM_PROEM[1]+3)continue
  if(chisto(x,z,.9,.8)&&!cercaArbol(x,z,2.5,derevya)&&!zanyato111(x,z,.9))kusty.push([x,z])
 }
 for(const p of [[40270,36700],[40280,36700],[40290,36700],[40300,36700],[40270,36710],[40290,36710],[40300,36710],[40330,36690],[40340,36690],[40330,36706],[40340,36706]])
  if(chisto(p[0],p[1],.9,.8)&&!naDorozhkeIgry(p[0],p[1],d?.[2])&&!cercaArbol(p[0],p[1],2.5,derevya)&&!zanyato111(p[0],p[1],.9))kusty.push(p)
 for(let i=kusty.length-1;i>=0;i--){const q=kusty[i];if(postavleno.tverdye.some(o=>o.tip==='znak'&&Math.hypot(o.x-q[0],o.z-q[1])<1.5))kusty.splice(i,1)}
 kusty.forEach(([x,z],i)=>{
  const y=altura(x,z),s=1.3+(i%3)*.2
  B.kust.push(mat4(x,y+.55,z,s,1.1,s))
  postavleno.kust.push([x,z])
 })
 const derevyaNov=[]
 for(const p of [[40256.5,36740],[40257,36840],[40354.5,36740],[40357,36840],[40266,36702],[40286,36706],[40304,36702],[40336,36698],[40330,36714]]){
  const [x,z]=p
  if(!chisto(x,z,1.0,.8)||cercaArbol(x,z,5.5,derevya)||naDorozhkeIgry(x,z,d?.[2])||zanyato111(x,z,2.2))continue
  if(fonari.some(q=>Math.hypot(q[0]-x,q[1]-z)<2))continue
  if(derevyaNov.some(q=>Math.hypot(q[0]-x,q[1]-z)<6))continue
  if(!enPoligono(x,z,kontur)&&z>36728&&z<36855)continue
  derevyaNov.push(p)
 }
 for(const [x,z] of derevyaNov){
  const y=altura(x,z)
  B.stvol.push(mat4(x,y+1.6,z,.36,3.2,.36))
  B.krona.push(mat4(x,y+4.6,z,4.2,4.6,4.2))
  krugloe(x,z,.25)
  postavleno.tverdye.push({tip:'derevo',x,z,r:.25})
  postavleno.derevya.push([x,z])
 }

 const dob=(geo,mat,list,name,shadow=false)=>{
  if(!list.length)return
  crearInst(geo,mat,list,shadow&&fino,n>0,g)
  g.children[g.children.length-1].name='avtodrom-'+name
 }
 const M=R.mat
 M.avSetka??=new T.MeshLambertMaterial({color:0x6f7d72,transparent:true,opacity:.55,side:T.DoubleSide})
 M.avStolb??=new T.MeshLambertMaterial({color:0x4d5650})
 M.avLampa??=new T.MeshBasicMaterial({color:0xfff1c4})
 M.avBelyy??=new T.MeshLambertMaterial({color:0xf4f4f0})
 M.avKrasnyy??=new T.MeshLambertMaterial({color:0xd2262c})
 M.avSiniy??=new T.MeshLambertMaterial({color:0x1d5fbf})
 M.avKonus??=new T.MeshLambertMaterial({color:0xf06412})
 M.avPodstavka??=new T.MeshLambertMaterial({color:0x2a2a2a})
 M.avGazon??=new T.MeshLambertMaterial({color:0x6f9444,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 R.geo.avKonus??=new T.ConeGeometry(.5,1,8)
 R.geo.avPloskiy??=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 R.geo.avCyl??=new T.CylinderGeometry(.5,.5,1,8)
 dob(R.geo.box,M.avStolb,B.stolb,'stolby',true)
 dob(R.geo.box,M.avSetka,B.setka,'setka')
 dob(R.geo.box,M.avStolb,B.relsa,'relsy')
 dob(R.geo.avCyl,M.hierro,B.fonar,'fonari',true)
 dob(R.geo.box,M.avLampa,B.lampa,'lampy')
 dob(R.geo.avCyl,M.avStolb,B.znakStolb,'znaki-stolby')
 R.geo.avZnak??=new T.PlaneGeometry(1,1)
 for(const tip of ['krug','treug','siniy']){
  M['avZnak_'+tip]??=znakMaterial(tip)
  dob(R.geo.avZnak,M['avZnak_'+tip],B['simvol_'+tip]||[],'znak-'+tip)
 }
 dob(R.geo.box,M.avPodstavka,B.podstavka,'konusy-podstavki')
 dob(R.geo.avKonus,M.avKonus,B.konus,'konusy')
 dob(R.geo.avCyl,M.avBelyy,B.polosa,'konusy-polosy')
 dob(R.geo.avPloskiy,M.avGazon,B.gazon,'gazon')
 dob(R.geo.copa,M.hoja1,B.kust,'kusty')
 dob(R.geo.cyl,M.tronco,B.stvol,'stvoly',true)
 dob(R.geo.listva,M.listva,B.krona,'krony',true)
 g.userData.avtodrom=postavleno
}
