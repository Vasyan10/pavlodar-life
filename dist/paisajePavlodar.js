// Отдельный ландшафтный слой Павлодара: светлая плитка и дорожки, чёрные ажурные ограждения
// с медными шарами, белые перголы с зеленью, клумбы, фонтанные чаши, кустарники, деревья и скамейки.
// Все высоты берутся из altura(x, z) (relieve.js) с разбиением длинных дорожек и оград по сегментам,
// чтобы слой автоматически лёг на будущий рельеф берега Иртыша.
// При загрузке каждой клетки проверяет пересечение с дорогами (d[0]), зданиями (d[1]) и деревьями (d[3]).
import {T,scene,renderer,tex} from './render.js'
import {altura} from './relieve.js'
import {solidoSuelto,stolbSuelto} from './espacio.js'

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
  if(!datos||g.parent!==scene)return
  construirEnGrupo(datos,d,n,g)
  renderer.shadowMap.needsUpdate=true
 })
}
