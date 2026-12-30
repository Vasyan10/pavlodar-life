// Арки: сквозные проёмы в зданиях там, где дорога проходит через дом.
// Геометрия зданий не пересобирается: грани, которые рисует edificios(), обрезаются
// по объёму проёма, а внутри проёма добавляются боковые стены и потолок.
// Столкновения: контур здания заменяется частями без проёма (espacio.js).
import {ARCOS} from './arcosDatos.js'

const EPS=1e-6
const NIZ=-3
const STENA_NIZ=-0.36

function ploschady(poly){
 let s=0
 for(let i=0,j=poly.length-1;i<poly.length;j=i++)s+=poly[j][0]*poly[i][1]-poly[i][0]*poly[j][1]
 return s/2
}

// Полупространства призмы проёма: внутри, если все значения >= 0.
function prizma(poly,h,eje){
 const p=ploschady(poly)>0?poly:poly.slice().reverse()
 const pl=[]
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length]
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1
  // внутренняя нормаль слева от направления обхода против часовой (в осях x,z знак площади > 0 — по часовой на экране)
  pl.push({nx:-dz/l,nz:dx/l,ax:a[0],az:a[1]})
 }
 return {pl,h,poly:p,eje:eje||null}
}
// Привязка к зданию: полный osm id и точка проёма. Игровой id = 2e9 + osm % 1e8 (+1, +2… при совпадении),
// поэтому подходят id от базового до базового+SDVIG. Арка применяется, только если её точка лежит внутри контура здания.
const SDVIG=20
const poOstatku=new Map()
for(const a of ARCOS){
 const k=a.osm%100000000
 if(!poOstatku.has(k))poOstatku.set(k,[])
 poOstatku.get(k).push(a)
}
function kandidaty(id){
 const out=[]
 for(let s=0;s<=SDVIG;s++){const l=poOstatku.get(id-2000000000-s);if(l)out.push(...l)}
 return out
}
// Проёмы здания {id, ring}: только те, что совпали с этим зданием.

export function arkiZdaniya(id,ring){
 if(!ring||ring.length<3)return null
 const ks=kandidaty(id)
 if(!ks.length)return null
 const out=[]
 for(const a of ks)for(const q of a.p)if(vnutri(ring,q.centrum[0],q.centrum[1]))out.push(prizma(q.poly,a.h,q.eje))
 return out.length?out:null
}
export const estArka=(id,ring)=>!!arkiZdaniya(id,ring)

function znach(pl,v){return (v[0]-pl.ax)*pl.nx+(v[2]-pl.az)*pl.nz}

// Разбить многоугольник плоскостью: часть с f>=0 и часть с f<=0. Вершина: [x,y,z,u,v,...]
function razrez(poly,f){
 const vnutri=[],snaruzhi=[]
 const n=poly.length
 for(let i=0;i<n;i++){
  const a=poly[i],b=poly[(i+1)%n],fa=f(a),fb=f(b)
  if(fa>=-EPS)vnutri.push(a)
  if(fa<=EPS)snaruzhi.push(a)
  if((fa>EPS&&fb<-EPS)||(fa<-EPS&&fb>EPS)){
   const t=fa/(fa-fb)
   const m=a.map((c,k)=>c+(b[k]-c)*t)
   vnutri.push(m);snaruzhi.push(m)
  }
 }
 return [vnutri,snaruzhi]
}
const ploskiy=p=>p.length<3?true:(()=>{let s=0;for(let i=1;i<p.length-1;i++)s+=Math.abs((p[i][0]-p[0][0])*(p[i+1][2]-p[0][2])-(p[i][2]-p[0][2])*(p[i+1][0]-p[0][0]))+(Math.abs((p[i][0]-p[0][0])*(p[i+1][1]-p[0][1])-(p[i][1]-p[0][1])*(p[i+1][0]-p[0][0])))+Math.abs((p[i][1]-p[0][1])*(p[i+1][2]-p[0][2])-(p[i][2]-p[0][2])*(p[i+1][1]-p[0][1]));return s<1e-5})()

// Части грани снаружи всех призм.
function vychitat(gran,prizmy){
 let kuski=[gran]
 for(const pr of prizmy){
  const sled=[]
  const ploskosti=[...pr.pl.map(pl=>v=>znach(pl,v)),v=>v[1]-NIZ,v=>pr.h-v[1]]
  for(const k of kuski){
   let ost=k
   for(const f of ploskosti){
    if(!ost||ost.length<3){ost=null;break}
    const [inn,out]=razrez(ost,f)
    if(out.length>=3&&!ploskiy(out))sled.push(out)
    ost=inn
   }
   // ost целиком внутри призмы: выбрасываем
  }
  kuski=sled
 }
 return kuski
}

function cvetHex(c){
 if(typeof c==='number'&&Number.isFinite(c))return c&0xffffff
 if(c&&typeof c.getHex==='function')return c.getHex()&0xffffff
 return null
}
function ottenok(hex,k){
 const r=Math.min(255,Math.max(0,Math.round(((hex>>16)&255)*k)))
 const g=Math.min(255,Math.max(0,Math.round(((hex>>8)&255)*k)))
 const b=Math.min(255,Math.max(0,Math.round((hex&255)*k)))
 return (r<<16)|(g<<8)|b
}

export function obrezatArki(b,spisok){
 const prizmy=[]
 for(const pr of spisok)for(const q of pr)prizmy.push(q)
 if(!prizmy.length)return b
 const maxH=prizmy.reduce((m,pr)=>Math.max(m,pr.h),0)
 const face=b.face
 let cvetFasada=null
 const obolochka=Object.create(b)
 obolochka.cvet=()=>cvetFasada
 obolochka.face=function(m,p,c,uv,norms){
  // быстрый отсев по высоте и габаритам
  let minY=Infinity,maxY=-Infinity,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const v of p){minY=Math.min(minY,v[1]);maxY=Math.max(maxY,v[1]);x0=Math.min(x0,v[0]);x1=Math.max(x1,v[0]);z0=Math.min(z0,v[2]);z1=Math.max(z1,v[2])}
  // Запомнить основной цвет фасада дома для внутренней отделки арки.
  if(cvetFasada===null&&m==='urbano'&&maxY-minY>2.5&&minY<maxH){
   const h=cvetHex(c)
   if(h!==null)cvetFasada=h
  }
  const blizkie=minY<maxH+0.1?prizmy.filter(pr=>{
   let a=Infinity,b2=-Infinity,c0=Infinity,c1=-Infinity
   for(const q of pr.poly){a=Math.min(a,q[0]);b2=Math.max(b2,q[0]);c0=Math.min(c0,q[1]);c1=Math.max(c1,q[1])}
   return !(x1<a||x0>b2||z1<c0||z0>c1)
  }):[]
  if(!blizkie.length||maxY<NIZ){face.call(b,m,p,c,uv,norms);return}
  const u=uv||[0,0,1,0,1,1,0,1]
  const gran=p.map((v,i)=>{
   const q=[v[0],v[1],v[2],u[i*2]??0,u[i*2+1]??0]
   if(norms){const nn=norms[i];q.push(nn.x??nn[0],nn.y??nn[1],nn.z??nn[2])}
   return q
  })
  const kuski=vychitat(gran,blizkie)
  for(const k of kuski){
   // веер треугольников
   for(let i=1;i<k.length-1;i++){
    const tri=[k[0],k[i],k[i+1]]
    if(ploskiy(tri))continue
    const pts=tri.map(v=>[v[0],v[1],v[2]])
    const tuv=tri.flatMap(v=>[v[3],v[4]])
    const tn=norms?tri.map(v=>[v[5],v[6],v[7]]):null
    face.call(b,m,pts,c,tuv,tn)
   }
  }
 }
 return obolochka
}

export function arkiDlya(predios){
 const s=[]
 for(const pr of predios){const a=arkiZdaniya(pr[0],pr[3]);if(a)s.push(a)}
 return s
}

// --- столкновения ---
function vnutri(poly,x,z){
 let si=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}
function triangulyaciya(ring){
 // ушная триангуляция простого многоугольника
 const pts=ring.map(p=>[p[0],p[1]])
 if(ploschady(pts)<0)pts.reverse()
 const idx=pts.map((_,i)=>i),tri=[]
 let guard=0
 while(idx.length>3&&guard++<10000){
  let uspeh=false
  for(let i=0;i<idx.length;i++){
   const ia=idx[(i+idx.length-1)%idx.length],ib=idx[i],ic=idx[(i+1)%idx.length]
   const a=pts[ia],b=pts[ib],c=pts[ic]
   const cr=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
   if(cr<=1e-9)continue
   let est=false
   for(const k of idx){
    if(k===ia||k===ib||k===ic)continue
    const p=pts[k]
    const s1=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
    const s2=(c[0]-b[0])*(p[1]-b[1])-(c[1]-b[1])*(p[0]-b[0])
    const s3=(a[0]-c[0])*(p[1]-c[1])-(a[1]-c[1])*(p[0]-c[0])
    if(s1>=-1e-9&&s2>=-1e-9&&s3>=-1e-9){est=true;break}
   }
   if(est)continue
   tri.push([a,b,c]);idx.splice(i,1);uspeh=true;break
  }
  if(!uspeh)break
 }
 if(idx.length===3)tri.push(idx.map(i=>pts[i]))
 return tri
}
function razrez2(poly,f){
 const inn=[],out=[]
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b)
  if(fa>=-EPS)inn.push(a)
  if(fa<=EPS)out.push(a)
  if((fa>EPS&&fb<-EPS)||(fa<-EPS&&fb>EPS)){
   const t=fa/(fa-fb);const m=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
   inn.push(m);out.push(m)
  }
 }
 return [inn,out]
}
function ploshad2(p){return Math.abs(ploschady(p))}

// Части контура здания без проёмов. null — если у здания нет арок.
export function chastiBezArok(id,ring){
 if(!ring||ring.length<3)return null
 const pr=arkiZdaniya(id,ring)
 if(!pr)return null
 let kuski=triangulyaciya(ring)
 for(const q of pr){
  const sled=[]
  for(const k of kuski){
   let ost=k
   for(const pl of q.pl){
    if(ost.length<3)break
    const f=v=>(v[0]-pl.ax)*pl.nx+(v[1]-pl.az)*pl.nz
    const [inn,out]=razrez2(ost,f)
    if(out.length>=3&&ploshad2(out)>.02)sled.push(out)
    ost=inn
   }
  }
  kuski=sled
 }
 return kuski.map(k=>k.map(p=>[Math.round(p[0]*100)/100,Math.round(p[1]*100)/100]))
}

// --- внутренние стены и потолок проёма ---
function peresecheniya(ring,a,b){
 const ts=[0,1]
 const dx=b[0]-a[0],dz=b[1]-a[1]
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const c=ring[j],d=ring[i]
  const ex=d[0]-c[0],ez=d[1]-c[1]
  const den=dx*ez-dz*ex
  if(Math.abs(den)<1e-12)continue
  const t=((c[0]-a[0])*ez-(c[1]-a[1])*ex)/den
  const u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/den
  if(t>0&&t<1&&u>=0&&u<=1)ts.push(t)
 }
 return ts.sort((x,y)=>x-y)
}
// Отрезки [a,b], лежащие внутри контура.
function vnutriOtrezki(ring,a,b){
 const ts=peresecheniya(ring,a,b),out=[]
 for(let i=0;i<ts.length-1;i++){
  const t0=ts[i],t1=ts[i+1]
  if(t1-t0<1e-4)continue
  const tm=(t0+t1)/2,x=a[0]+(b[0]-a[0])*tm,z=a[1]+(b[1]-a[1])*tm
  if(vnutri(ring,x,z))out.push([[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0],[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1]])
 }
 return out
}

// Индексы двух боковых стен прямоугольника проёма (пара противоположных сторон,
// наиболее сонаправленных с осью проезда eje, а не «две самые длинные стороны»).
function dlinaVnutri(ring,a,b){
 let s=0
 for(const [p,q] of vnutriOtrezki(ring,a,b))s+=Math.hypot(q[0]-p[0],q[1]-p[1])
 return s
}
function bokovyeStorony(poly,ring,eje){
 if(poly.length!==4)return poly.map((_,i)=>i)
 const v0=dlinaVnutri(ring,poly[0],poly[1])+dlinaVnutri(ring,poly[2],poly[3])
 const v1=dlinaVnutri(ring,poly[1],poly[2])+dlinaVnutri(ring,poly[3],poly[0])
 if(v0<0.1&&v1>=0.1)return [1,3]
 if(v1<0.1&&v0>=0.1)return [0,2]
 if(eje&&eje.length===2){
  const edx=eje[1][0]-eje[0][0],edz=eje[1][1]-eje[0][1],el=Math.hypot(edx,edz)||1
  const score=idx=>{
   const a=poly[idx],b=poly[(idx+1)%4],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1
   return Math.abs((dx*edx+dz*edz)/(l*el))
  }
  const s0=(score(0)+score(2))*0.5,s1=(score(1)+score(3))*0.5
  return s0>=s1?[0,2]:[1,3]
 }
 return v0>=v1?[0,2]:[1,3]
}

// Пересечение контура здания с призмой проёма (и без других проёмов того же дома).
function potolokVnutri(ring,poly,spisok){
 const svoya=spisok.find(q=>q.poly===poly)
 let kuski=triangulyaciya(ring)
 const obrezat=(kuski,ploskosti)=>{
  const sled=[]
  for(const k of kuski){
   let ost=k
   for(const f of ploskosti){
    if(!ost||ost.length<3){ost=null;break}
    const [inn]=razrez2(ost,f)
    ost=inn
   }
   if(ost&&ost.length>=3&&ploshad2(ost)>.02)sled.push(ost)
  }
  return sled
 }
 if(svoya)kuski=obrezat(kuski,svoya.pl.map(pl=>v=>(v[0]-pl.ax)*pl.nx+(v[1]-pl.az)*pl.nz))
 // если в доме несколько проёмов, их потолки не должны перекрываться
 for(const q of spisok){
  if(q.poly===poly)continue
  const sled=[]
  for(const k of kuski){
   let ost=k
   for(const pl of q.pl){
    if(!ost||ost.length<3){ost=null;break}
    const f=v=>(v[0]-pl.ax)*pl.nx+(v[1]-pl.az)*pl.nz
    const [inn,out]=razrez2(ost,f)
    if(out.length>=3&&ploshad2(out)>.02)sled.push(out)
    ost=inn
   }
  }
  kuski=sled
 }
 return kuski
}

export function risovatNutroArok(b,predios,cvet=null){
 const base=cvetHex(cvet)
 const cvetSteny=base!==null?ottenok(base,0.84):0xb9b0a2
 const cvetPotolka=base!==null?ottenok(base,0.70):0x8f887c
 for(const pr of predios){
  const spisok=arkiZdaniya(pr[0],pr[3])
  if(!spisok)continue
  const ring=pr[3]
  for(const {poly,h,pl,eje} of spisok){
   // Боковые стены: одна грань на отрезок с нормалью внутрь проёма (solid уже DoubleSide,
   // поэтому вторая совпадающая грань давала z-fighting).
   for(const idx of bokovyeStorony(poly,ring,eje)){
    const s=poly[idx],e=poly[(idx+1)%poly.length],n=pl[idx]
    for(const [A,B] of vnutriOtrezki(ring,s,e)){
     const dx=B[0]-A[0],dz=B[1]-A[1]
     // нормаль грани [A_niz, A_h, B_h, B_niz]: (h-niz)*(dz, 0, -dx)
     const vnutr=dz*n.nx-dx*n.nz>=0
     const quad=vnutr
      ?[[A[0],STENA_NIZ,A[1]],[A[0],h,A[1]],[B[0],h,B[1]],[B[0],STENA_NIZ,B[1]]]
      :[[B[0],STENA_NIZ,B[1]],[B[0],h,B[1]],[A[0],h,A[1]],[A[0],STENA_NIZ,A[1]]]
     b.face('solid',quad,cvetSteny)
    }
   }
   // Потолок: только часть проёма внутри контура здания, веером треугольников
   // с нормалью строго вниз (совместимо с local.face и без копланарного z-fighting).
   for(const kusok of potolokVnutri(ring,poly,spisok)){
    for(let i=1;i<kusok.length-1;i++){
     const p0=kusok[0],p1=kusok[i],p2=kusok[i+1]
     const a=[p0[0],h,p0[1]],c1=[p1[0],h,p1[1]],c2=[p2[0],h,p2[1]]
     // y-компонента нормали (c1-a)x(c2-a): (c1.z-a.z)*(c2.x-a.x) - (c1.x-a.x)*(c2.z-a.z)
     const ny=(c1[2]-a[2])*(c2[0]-a[0])-(c1[0]-a[0])*(c2[2]-a[2])
     const tri=ny<=0?[a,c1,c2]:[a,c2,c1]
     if(!ploskiy(tri))b.face('solid',tri,cvetPotolka)
    }
   }
  }
 }
}

// Коридор проезда: сам проём и подходы по его оси. Стоящая машина здесь
// перекрывает вход в арку (Сатпаева 253, восточный выезд 1190766161).
const PROEZDY=[]
for(const b of ARCOS)for(const q of b.p){
 const [A,B]=q.eje,L=Math.hypot(B[0]-A[0],B[1]-A[1])||1
 PROEZDY.push({ax:A[0],az:A[1],ux:(B[0]-A[0])/L,uz:(B[1]-A[1])/L,L,pol:(q.ancho||8)/2})
}
export function vProezdeArki(x,z,vperedi=12,sboku=2.4){
 for(const c of PROEZDY){
  const dx=x-c.ax,dz=z-c.az
  const vdol=dx*c.ux+dz*c.uz
  if(vdol<-vperedi||vdol>c.L+vperedi)continue
  const pop=Math.abs(-dx*c.uz+dz*c.ux)
  if(pop<c.pol+sboku)return true
 }
 return false
}
