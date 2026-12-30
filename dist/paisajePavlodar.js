// Отдельный ландшафтный слой Павлодара: светлая плитка и дорожки, чёрные ажурные ограждения
// с медными шарами, белые перголы с зеленью, клумбы, фонтанные чаши, кустарники, деревья и скамейки.
// Все высоты берутся из altura(x, z) (relieve.js) с разбиением длинных дорожек и оград по сегментам,
// чтобы слой автоматически лёг на будущий рельеф берега Иртыша.
// При загрузке каждой клетки проверяет пересечение с дорогами (d[0]), зданиями (d[1]) и деревьями (d[3]).
import {T,scene,renderer} from './render.js'
import {altura} from './relieve.js'
import {solidoSuelto} from './espacio.js'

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
   alamo:new T.CylinderGeometry(0.34,0.5,1,7),
   hvoya:new T.ConeGeometry(0.5,1,7),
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
  }
 }
 return res
}

const _m=new T.Matrix4(),_p=new T.Vector3(),_q=new T.Quaternion(),_s=new T.Vector3(),_e=new T.Euler(0,0,0,'YXZ')
function mat4(x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){
 _p.set(x,y,z);_e.set(rx,ry,rz,'YXZ');_q.setFromEuler(_e);_s.set(sx,sy,sz)
 return _m.compose(_p,_q,_s).clone()
}

function crearInst(geo,material,lista,castShadow,receiveShadow,g){
 if(!lista.length)return
 const im=new T.InstancedMesh(geo,material,lista.length)
 for(let i=0;i<lista.length;i++)im.setMatrixAt(i,lista[i])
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

function construirEnGrupo(datos,d,n,g){
 if(!datos||n<1||g.userData.paisajePostroen)return
 g.userData.paisajePostroen=true
 // Коллизии: ограждения, колонны пергол и чаши фонтанов. Снимаются вместе с сектором (событие 'removed').
 const tverdye=[]
 // solidoSuelto поворачивает длинную сторону на -giro относительно поворота меша (ry вокруг Y), поэтому знак обратный.
 const tverdoe=(x,z,ancho,largo,giro=0)=>tverdye.push(solidoSuelto(x,z,ancho,largo,-giro))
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
 for(const [x,z,h,tipo] of datos.arboles||[]){
  if(!libre(x,z,2.4,2.2)||cercaArbol(x,z,5.5,arbolesBase))continue
  const y=altura(x,z)
  if(tipo===1){
   bTronco.push(mat4(x,y+h*0.24,z,0.42,h*0.48,0.42))
   bAlamo.push(mat4(x,y+h*0.60,z,h*0.34,h*0.80,h*0.34,x+z))
  }else{
   bTronco.push(mat4(x,y+h*0.25,z,0.38,h*0.50,0.38))
   const rad=h*0.56
   bCopa0.push(mat4(x,y+h*0.62,z,rad,rad*0.76,rad,x*0.5))
   if(fino)bCopa1.push(mat4(x+0.35,y+h*0.78,z-0.25,rad*0.72,rad*0.62,rad*0.72,z*0.5))
  }
 }

 // 8. Скамейки вдоль променадов
 if(fino){
  for(const [x,z,ang] of datos.bancas||[]){
   if(!libre(x,z,1.0,0.8)||cercaArbol(x,z,1.4,arbolesBase))continue
   const y=altura(x,z),c=Math.cos(ang),s=Math.sin(ang)
   bMadera.push(mat4(x,y+0.44,z,1.8,0.08,0.52,ang))
   bMadera.push(mat4(x-s*0.24,y+0.76,z-c*0.24,1.8,0.36,0.07,ang,-0.18,0))
   bHierro.push(mat4(x+c*0.72,y+0.22,z-s*0.72,0.08,0.44,0.48,ang))
   bHierro.push(mat4(x-c*0.72,y+0.22,z+s*0.72,0.08,0.44,0.48,ang))
  }
 }


 // 9. Парк влюблённых: фонари, арки-сердца, скульптура пары, сосны и ели. Дорожки парка рисует игра.
 const bStolb=[],bShar=[],bArka=[],bFigura=[],bHvoya=[],bPobelka=[]
 for(const [x,z] of datos.fonari||[]){
  if(!libre(x,z,0.8,0.6))continue
  const y=altura(x,z)
  bStolb.push(mat4(x,y+1.7,z,0.12,3.4,0.12))
  bShar.push(mat4(x,y+3.55,z,0.46,0.46,0.46))
 }
 for(const a of datos.arki||[]){
  const y=altura(a.x,a.z),nx=Math.cos(a.ang),nz=-Math.sin(a.ang),hw=a.w*0.5
  for(const sg of [-1,1]){
   const px=a.x+nx*hw*sg,pz=a.z+nz*hw*sg
   bArka.push(mat4(px,altura(px,pz)+1.6,pz,0.12,3.2,0.12,a.ang))
   tverdoe(px,pz,0.3,0.3,a.ang)
  }
  // верх арки в форме сердца: две плавные дуги от стоек к середине
  const bez=(t,P0,P1,P2,P3)=>{const u=1-t;return [0,1].map(j=>u*u*u*P0[j]+3*u*u*t*P1[j]+3*u*t*t*P2[j]+t*t*t*P3[j])}
  for(const sg of [-1,1]){
   const N=12
   let prev=[hw,3.2]
   for(let k=1;k<=N;k++){
    const q=bez(k/N,[hw,3.2],[hw*1.55,6.6],[hw*0.25,6.1],[0,4.8])
    const x0=prev[0]*sg,y0=prev[1],x1=q[0]*sg,y1=q[1]
    const mx=(x0+x1)/2,my=(y0+y1)/2
    let dx=x1-x0,dy=y1-y0
    bArka.push(mat4(a.x+nx*mx,y+my,a.z+nz*mx,Math.hypot(dx,dy)+0.06,0.13,0.13,a.ang,0,Math.atan2(dy,dx)))
    prev=q
   }
  }
 }
 for(const [x,z,ang] of datos.skulptury||[]){
  const y=altura(x,z)
  bPiedra.push(mat4(x,y+0.15,z,2.2,0.3,1.4,ang))
  bFigura.push(mat4(x-0.35,y+1.15,z,0.42,1.7,0.36,ang))
  bFigura.push(mat4(x+0.35,y+1.1,z,0.46,1.6,0.38,ang))
  tverdoe(x,z,2.2,1.4,ang)
 }
 for(const [x,z,h,tipo] of datos.derevyaPark||[]){
  if(!libre(x,z,1.6,1.4)||cercaArbol(x,z,4.5,arbolesBase))continue
  const y=altura(x,z)
  if(tipo===2){
   bTronco.push(mat4(x,y+h*0.12,z,0.32,h*0.24,0.32))
   bPobelka.push(mat4(x,y+0.45,z,0.4,0.9,0.4))
   bHvoya.push(mat4(x,y+h*0.36,z,h*0.42,h*0.42,h*0.42))
   bHvoya.push(mat4(x,y+h*0.62,z,h*0.32,h*0.40,h*0.32))
   bHvoya.push(mat4(x,y+h*0.86,z,h*0.20,h*0.34,h*0.20))
  }else{
   bTronco.push(mat4(x,y+h*0.25,z,0.38,h*0.50,0.38))
   const rad=h*0.56
   bCopa0.push(mat4(x,y+h*0.62,z,rad,rad*0.76,rad,x*0.5))
  }
 }
 crearInst(R.geo.cyl,R.mat.hierro,bStolb,false,n>0,g)
 crearInst(R.geo.esfera,R.mat.shar,bShar,false,false,g)
 crearInst(R.geo.box,R.mat.hierro,bArka,false,n>0,g)
 crearInst(R.geo.box,R.mat.figura,bFigura,false,n>0,g)
 crearInst(R.geo.hvoya,R.mat.hvoya,bHvoya,fino,n>0,g)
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
 crearInst(R.geo.copa,R.mat.hoja0,bCopa0,fino,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja1,bCopa1,fino,n>0,g)
 crearInst(R.geo.alamo,R.mat.hoja1,bAlamo,fino,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja0,bArb0,false,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja1,bArb1,false,n>0,g)
 crearInst(R.geo.copa,R.mat.hoja2,bArb2,false,n>0,g)
 crearInst(R.geo.copa,R.mat.flor0,bFlor[0],false,false,g)
 crearInst(R.geo.copa,R.mat.flor1,bFlor[1],false,false,g)
 crearInst(R.geo.copa,R.mat.flor2,bFlor[2],false,false,g)
 crearInst(R.geo.copa,R.mat.flor3,bFlor[3],false,false,g)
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
