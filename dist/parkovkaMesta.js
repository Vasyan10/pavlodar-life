// Припаркованные машины Павлодара: только внутри размеченных мест слоя парковок.
import {postroitParkovku,prepyatstviya,enPoligono,distSeg} from './parkovkaGeometriya.js'
import {cupo,registrarLote,cuposCerca,lotes} from './cupos.js'
import {PAVLODAR} from './pavlodarDatos.js'
import {PARKOVKI_PAVLODAR} from './parkovkiDatos.js'

const гараж=PARKOVKI_PAVLODAR.flatMap(l=>l.spots||[])
const СПАВН=PAVLODAR.spawn

function проекция(x,z,a,L,W,ux,uz){
 const fx=Math.sin(a),fz=-Math.cos(a)
 return L*Math.abs(fx*ux+fz*uz)+W*Math.abs(-fz*ux+fx*uz)
}
export function наложение(A,B,запас=0){
 const dx=B.x-A.x,dz=B.z-A.z
 if(dx*dx+dz*dz>(A.L+A.W+B.L+B.W+запас)**2)return false
 for(const a of [A.a,B.a])for(const [ux,uz] of [[Math.sin(a),-Math.cos(a)],[Math.cos(a),Math.sin(a)]]){
  const r=проекция(A.x,A.z,A.a,A.L,A.W,ux,uz)+проекция(B.x,B.z,B.a,B.L,B.W,ux,uz)+запас
  if(Math.abs(dx*ux+dz*uz)>=r)return false
 }
 return true
}
function вКуске(x,z,p){
 let знак=0
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length]
  const c=(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])
  if(Math.abs(c)<1e-7)continue
  const s=Math.sign(c)
  if(!знак)знак=s
  else if(s!==знак)return false
 }
 return true
}
function внутри(x,z,poly){
 if(enPoligono(x,z,poly))return true
 return poly.some((a,i)=>{const b=poly[(i+1)%poly.length];return distSeg(x,z,a[0],a[1],b[0],b[1])<.03})
}
function случайно(x,z){
 let h=Math.imul(Math.round(x*10),374761393)^Math.imul(Math.round(z*10),668265263)
 h=Math.imul(h^(h>>>13),1274126177)
 return ((h^(h>>>16))>>>0)/4294967296
}

// Место образуется двумя соседними видимыми линиями разметки.
export function местаПарковки(lot,d,линии){
 const g=postroitParkovku(lot,d)
 const L=(линии||g.linii).map(([ax,az,bx,bz])=>({
  A:[ax,az],B:[bx,bz],x:(ax+bx)/2,z:(az+bz)/2,
  l:Math.hypot(bx-ax,bz-az),u:(bx-ax)/Math.hypot(bx-ax,bz-az),v:(bz-az)/Math.hypot(bx-ax,bz-az)
 })).filter(l=>l.l>=3)
 const {obshchie,proezdy}=prepyatstviya(lot,d)
 const препятствия=[...obshchie,...proezdy]
 const свободно=(x,z)=>внутри(x,z,lot.poly)&&
  !препятствия.some(o=>x>=o.b[0]&&x<=o.b[2]&&z>=o.b[1]&&z<=o.b[3]&&вКуске(x,z,o.p))
 const out=[]
 for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){
  const p=L[i],q=L[j]
  const dot=p.u*q.u+p.v*q.v
  if(Math.abs(dot)<.985)continue
  const dx=q.x-p.x,dz=q.z-p.z
  const span=Math.hypot(dx,dz)
  if(span>6)continue
  const nx=-p.v,nz=p.u,sep=Math.abs(dx*nx+dz*nz)
  if(sep<2.2||sep>4.2)continue
  const A=dot>0?q.A:q.B,B=dot>0?q.B:q.A
  // Проекции концов на ось первой линии. Берём только общую длину двух видимых линий.
  const t=P=>(P[0]-p.A[0])*p.u+(P[1]-p.A[1])*p.v
  const qa=t(A),qb=t(B),lo=Math.max(0,Math.min(qa,qb)),hi=Math.min(p.l,Math.max(qa,qb))
  const depth=hi-lo
  if(depth<3||Math.abs(qb-qa)<1e-6)continue
  const наQ=s=>{const k=(s-qa)/(qb-qa);return [A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k]}
  const p0=[p.A[0]+p.u*lo,p.A[1]+p.v*lo],p1=[p.A[0]+p.u*hi,p.A[1]+p.v*hi]
  const q0=наQ(lo),q1=наQ(hi)
  const mid=lo+(hi-lo)/2,pm=[p.A[0]+p.u*mid,p.A[1]+p.v*mid],qm=наQ(mid)
  const x=(pm[0]+qm[0])/2,z=(pm[1]+qm[1])/2
  // Между двумя выбранными линиями не должно быть третьей.
  if(L.some((r,k)=>{
   if(k===i||k===j||Math.abs(p.u*r.u+p.v*r.v)<.985)return false
   const side=(r.x-p.x)*nx+(r.z-p.z)*nz,whole=(q.x-p.x)*nx+(q.z-p.z)*nz
   if(side/whole<=.05||side/whole>=.95)return false
   const a=t(r.A),b=t(r.B)
   return Math.min(hi,Math.max(a,b))-Math.max(lo,Math.min(a,b))>1
  }))continue
  // Поперечный сдвиг у косых мест уменьшает длину прямоугольника, вписанного вдоль разметки.
  const skew=Math.abs((qm[0]-pm[0])*p.u+(qm[1]-pm[1])*p.v)
  let a=Math.atan2(p.u,-p.v)
  // Носом к стороне, которая ближе к краю площадки.
  const край=(X,Z)=>enPoligono(X,Z,lot.poly)&&свободно(X,Z)
  const e0=[(p0[0]+q0[0])/2-p.u*1.5,(p0[1]+q0[1])/2-p.v*1.5]
  const e1=[(p1[0]+q1[0])/2+p.u*1.5,(p1[1]+q1[1])/2+p.v*1.5]
  if(край(...e0)&&!край(...e1))a+=Math.PI

  // Вписанная ширина; для косого места немного уменьшаем доступную длину.
  const width=sep
  const length=depth-Math.min(skew,depth)*Math.min(1,2/sep)
  if(length<3.2)continue
  let ok=true
  for(let s=-1;s<=1&&ok;s+=.5)for(const w of [-.8,0,.8]){
   const X=x+p.u*s*Math.max(0,length/2-.08)+nx*w*width/2
   const Z=z+p.v*s*Math.max(0,length/2-.08)+nz*w*width/2
   if(!свободно(X,Z)){ok=false;break}
  }
  if(!ok)continue
  out.push({x,z,a,length,width})
 }
 return out
}

export function закрытоДляПарковки(m){
 const rect={x:m.x,z:m.z,a:m.a,L:m.length/2,W:m.width/2}
 const [sx,sz]=СПАВН
 if(Math.hypot(m.x-sx,m.z-sz)<7)return true
 return гараж.some(g=>наложение(rect,{x:g.x,z:g.z,a:g.heading||0,L:2.4,W:1.05}))
}

const готовые=new Set()
export function зарегистрироватьПарковки(id,datos,d){
 if(!datos||готовые.has(id))return false
 готовые.add(id)
 for(const lot of datos.lots||[]){
  const key='pavlodar.parking.'+lot.id
  if(lotes.has(key))continue
  const cupos=[]
  const места=местаПарковки(lot,d)
  for(const m of места){
   const r={x:m.x,z:m.z,a:m.a,L:m.length/2-.1,W:m.width/2-.1}
   const рядом=cuposCerca(m.x,m.z,12)
   if([...рядом,...cupos].some(c=>c.pavlodar&&наложение(r,{x:c.x,z:c.z,a:c.a,L:c.length/2-.1,W:c.width/2-.1})))continue
   const закрыто=закрытоДляПарковки(m)
   const занято=!закрыто&&случайно(m.x,m.z)<.6
   const c=cupo(m.x,m.z,m.a,{ocupado:занято,reservado:!занято})
   Object.assign(c,{pavlodar:true,centrado:true,length:m.length,width:m.width})
   cupos.push(c)
  }
  // Хотя бы одно свободное место для игрока, кроме мест гаража и точки появления.
  if(cupos.length&&!cupos.some(c=>!c.ocupado&&!закрытоДляПарковки(c))){
   Object.assign(cupos[0],{ocupado:false,reservado:true,vacio:true,fuera:true})
  }
  if(cupos.length)registrarLote({id:key,quieto:true,suelo:.212,cupos})
 }
 for(const fn of [...слушатели])fn()
 return true
}

// Влезает ли конкретная машина целиком между линиями, не меняя её модель.
export function влезает(q,c){
 if(!c?.pavlodar)return true
 if(q.bus||q.real==='ambulancia'||q.sport)return false
 const sx=Math.abs(q.obj?.scale?.x||1),sz=Math.abs(q.obj?.scale?.z||1)
 const length=q.semilargo?q.semilargo*2*sz:4.5
 const width=q.semiancho?q.semiancho*2*sx:1.9
 return length<=c.length+.05&&width<=c.width-.2
}

// Служебные стоянки сохраняются.
export const служебноеМесто=c=>!!(c.modelo==='ambulancia'||c.publico||c.lote?.id?.startsWith('urgencias.'))

const слушатели=new Set()
export function приЗагрузкеМест(fn){слушатели.add(fn);return ()=>слушатели.delete(fn)}

export const защищённаяМашина=c=>!!(c.garaje||c.deGaraje||c.deGarajeAjeno||c.personalId||c.deTrabajo||c.autoPropioDueno||c.invitado)

export function местоДляГотовойМашины(c,p,свободно,радиус=100){
 const варианты=cuposCerca(p.x,p.z,радиус)
  .filter(s=>s.pavlodar&&s.ocupado&&!s.auto&&!s.reservado&&Math.hypot(s.x-p.x,s.z-p.z)>3.8)
  .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))
 for(const s of варианты){
  const проверка=c.sport?{...c,sport:false,semilargo:c.semilargo||2.2,semiancho:c.semiancho||.95}:c
  if(!влезает(проверка,s))continue
  const d=(c.centroZ||0)*(c.obj?.scale?.z||1)
  const q={x:s.x+d*Math.sin(s.a),z:s.z-d*Math.cos(s.a),a:s.a}
  if(свободно(q))return q
 }
 return null
}
