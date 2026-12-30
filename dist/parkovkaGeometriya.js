// Геометрия парковок: точное вырезание выпуклыми контурами препятствий.
export function distSeg(px,pz,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz
 if(l2<1e-9)return Math.hypot(px-ax,pz-az)
 const t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/l2))
 return Math.hypot(px-(ax+t*dx),pz-(az+t*dz))
}
export function enPoligono(x,z,poly){
 let si=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
export function ploshchad(p){
 if(!p||p.length<3)return 0
 let s=0
 const o=p[0]
 for(let i=1;i<p.length-1;i++)s+=cross(o,p[i],p[i+1])
 return s/2
}
function box(p){
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
 for(const a of p){if(a[0]<x0)x0=a[0];if(a[1]<z0)z0=a[1];if(a[0]>x1)x1=a[0];if(a[1]>z1)z1=a[1]}
 return [x0,z0,x1,z1]
}
const peresek=(a,b,m=0)=>!(a[2]+m<b[0]||b[2]+m<a[0]||a[3]+m<b[1]||b[3]+m<a[1])

function ochistit(poly){
 const p=[]
 for(const a of poly||[]){
  const l=p[p.length-1]
  if(!l||Math.hypot(a[0]-l[0],a[1]-l[1])>1e-6)p.push([a[0],a[1]])
 }
 if(p.length>1&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<1e-6)p.pop()
 return p
}

export function triangulyaciya(poly){
 const p=ochistit(poly)
 if(p.length<3)return []
 if(ploshchad(p)<0)p.reverse()
 const out=[]
 let guard=0
 while(p.length>3&&guard++<5000){
  let found=false
  for(let i=0;i<p.length;i++){
   const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length]
   const cr=cross(a,b,c)
   if(Math.abs(cr)<1e-8){
    // Убираем только коллинеарную точку, лежащую между соседними.
    if((b[0]-a[0])*(b[0]-c[0])+(b[1]-a[1])*(b[1]-c[1])<=0){
     p.splice(i,1);found=true;break
    }
    continue
   }
   if(cr<0)continue
   let inside=false
   for(let j=0;j<p.length;j++){
    if(j===i||j===(i+1)%p.length||j===(i+p.length-1)%p.length)continue
    const q=p[j]
    if(cross(a,b,q)>=-1e-9&&cross(b,c,q)>=-1e-9&&cross(c,a,q)>=-1e-9){inside=true;break}
   }
   if(inside)continue
   out.push([a,b,c]);p.splice(i,1);found=true;break
  }
  if(!found)break
 }
 if(p.length===3&&Math.abs(ploshchad(p))>1e-8)out.push(p.slice())
 return out
}

function obolochka(points){
 const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 if(p.length<3)return p
 const lo=[],up=[]
 for(const q of p){
  while(lo.length>=2&&cross(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop()
  lo.push(q)
 }
 for(let i=p.length-1;i>=0;i--){
  const q=p[i]
  while(up.length>=2&&cross(up[up.length-2],up[up.length-1],q)<=0)up.pop()
  up.push(q)
 }
 lo.pop();up.pop()
 return lo.concat(up)
}

function kapsula(a,b,r){
 const N=12,R=r/Math.cos(Math.PI/N),pts=[]
 for(const c of [a,b])for(let i=0;i<N;i++){
  const t=i*2*Math.PI/N
  pts.push([c[0]+R*Math.cos(t),c[1]+R*Math.sin(t)])
 }
 return obolochka(pts)
}

// Внутренний проезд площадки: «Проезд», осевая которого проходит внутри контура.
export function vnutrenniy(v,poly){
 if(v[2]!=='Проезд'||v[1]>1||(v[6]||0)!==0)return false
 const pts=v[3]||[]
 let inside=0
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
  const n=Math.max(1,Math.ceil(l/1))
  for(let k=0;k<n;k++){
   const t=(k+.5)/n
   if(enPoligono(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,poly))inside+=l/n
  }
 }
 return inside>=3
}

function split(poly,a,b){
 const inside=[],outside=[]
 if(!poly.length)return [inside,outside]
 const len=Math.hypot(b[0]-a[0],b[1]-a[1])||1
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length]
  const dp=cross(a,b,p)/len,dq=cross(a,b,q)/len
  if(dp>=0)inside.push(p);else outside.push(p)
  if((dp>=0)!==(dq>=0)){
   const t=dp/(dp-dq)
   const m=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
   inside.push(m);outside.push(m)
  }
 }
 return [inside,outside]
}

function wrapping(p){
 return {p,b:box(p)}
}
// Разложение произвольного контура на выпуклые трапеции (правило чётности).
function razlozhit(p,B){
 if(p.length<3)return []
 let convex=true,sign=0,total=0
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length]
  const cr=cross(a,b,c)
  if(Math.abs(cr)>1e-7){
   const s=Math.sign(cr)
   if(sign&&s!==sign){convex=false;break}
   sign=s
  }
 }
 if(convex){
  const area=ploshchad(p)
  // Проверяем, что все вершины лежат по одну сторону каждой стороны.
  const q=area<0?p.slice().reverse():p
  outer:for(let i=0;i<q.length;i++)for(let j=0;j<q.length;j++){
   if(cross(q[i],q[(i+1)%q.length],q[j])<-1e-6){convex=false;break outer}
  }
  if(convex&&Math.abs(area)>1e-7)return [q]
 }
 // Самопересечения контуров тротуаров: добавляем разрезы в точках пересечения.
 const extraCuts=[]
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length]
  const rx=b[0]-a[0],rz=b[1]-a[1]
  for(let j=i+2;j<p.length;j++){
   if(i===0&&j===p.length-1)continue
   const c=p[j],e=p[(j+1)%p.length]
   const sx=e[0]-c[0],sz=e[1]-c[1],den=rx*sz-rz*sx
   if(Math.abs(den)<1e-10)continue
   const t=((c[0]-a[0])*sz-(c[1]-a[1])*sx)/den
   const u=((c[0]-a[0])*rz-(c[1]-a[1])*rx)/den
   if(t>0&&t<1&&u>0&&u<1)extraCuts.push(a[1]+t*rz)
  }
 }
 const cuts=[B[1]-1,...p.map(a=>a[1]),...extraCuts,B[3]+1]
  .filter(z=>z>=B[1]-1&&z<=B[3]+1).sort((a,b)=>a-b)
  .filter((z,i,a)=>i===0||z-a[i-1]>1e-7);
 const out=[]
 for(let k=1;k<cuts.length;k++){
  const z0=cuts[k-1],z1=cuts[k],zm=(z0+z1)/2
  const edges=[]
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length]
   if((a[1]>zm)!==(b[1]>zm)){
    const x=z=>a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1])
    edges.push({m:x(zm),x0:x(z0),x1:x(z1),i})
   }
  }
  edges.sort((a,b)=>a.m-b.m)
  for(let i=0;i+1<edges.length;i+=2){
   const l=edges[i],r=edges[i+1]
   const q=ochistit([[l.x0,z0],[r.x0,z0],[r.x1,z1],[l.x1,z1]])
   if(q.length<3)continue
   const b=box(q)
   if(!peresek(b,B))continue
   // Ограничиваем длинные трапеции окрестностью площадки.
   let clipped=q
   const x0=B[0]-1,x1=B[2]+1
   clipped=split(clipped,[x0,0],[x0,-1])[0]
   clipped=split(clipped,[x1,-1],[x1,0])[0]
   if(clipped.length>=3&&Math.abs(ploshchad(clipped))>1e-7){
    if(ploshchad(clipped)<0)clipped.reverse()
    out.push(clipped)
   }
  }
 }
 // Склеиваем соседние трапеции, если они образуют выпуклый контур.
 const merged=[]
 for(const q of out){
  let joined=false
  for(let j=merged.length-1;j>=Math.max(0,merged.length-8);j--){
   const h=obolochka([...merged[j],...q])
   const a=Math.abs(ploshchad(merged[j]))+Math.abs(ploshchad(q))
   if(Math.abs(Math.abs(ploshchad(h))-a)<1e-5){
    merged[j]=h;joined=true;break
   }
  }
  if(!joined)merged.push(q)
 }
 return merged
}

function ubrat(pieces,cut){
 const cb=cut.b,c=cut.p,out=[]
 for(const piece of pieces){
  if(!peresek(piece.b,cb)){out.push(piece);continue}
  let rest=piece.p
  const fragments=[]
  for(let i=0;i<c.length&&rest.length>=3;i++){
   const [inn,outp]=split(rest,c[i],c[(i+1)%c.length])
   if(outp.length>=3&&Math.abs(ploshchad(outp))>1e-7)fragments.push(outp)
   rest=inn
  }
  if(rest.length<3||Math.abs(ploshchad(rest))<=1e-7){out.push(piece);continue}
  for(const f of fragments)out.push(wrapping(f))
 }
 return out
}

function uprostit(pts){
 if(pts.length<3)return pts
 const out=[pts[0]]
 for(let i=1;i<pts.length-1;i++){
  const a=out.at(-1),b=pts[i],c=pts[i+1]
  const l=Math.hypot(c[0]-a[0],c[1]-a[1])
  if(l>1e-6&&Math.abs(cross(a,c,b))/l<.03&&(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])>=0)continue
  out.push(b)
 }
 out.push(pts.at(-1))
 return out
}

export function polosyTrotuarov(line){
 const pts=uprostit(line||[]),out=[]
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  if(l<.02)continue
  const nx=-dz/l*2.57,nz=dx/l*2.57
  out.push([a,b,[b[0]+nx,b[1]+nz],[a[0]+nx,a[1]+nz]])
 }
 return out
}

export function prepyatstviya(lot,d){
 const B=box(lot.poly),extra=lot.extra||{}
 const dorogi=[...(d?.[0]||[]),...(extra.roads||[])]
 const zdaniya=[...(d?.[1]||[]).map(b=>b[3]),...(extra.buildings||[])]
 const trotuary=[...(d?.[4]||[]),...(extra.walks||[])]
 for(const z of d?.[2]||[])if(z[0]===5)trotuary.push(z[1])
 for(const z of extra.pavers||[])trotuary.push(z)
 const obshchie=[],proezdy=[],seen=new Set()

 const add=(arr,p)=>{
  if(!p||p.length<3||Math.abs(ploshchad(p))<1e-7)return
  const b=box(p)
  if(peresek(b,B))arr.push({p,b})
 }
 const dorogiB=dorogi.filter(v=>v[3]?.length>=2&&peresek(box(v[3]),B,v[0]/100+1))
 // Проезды разрезаны границами клеток: присоединяем короткие продолжения внутреннего проезда.
 const vnutrennie=new Set(dorogiB.filter(v=>vnutrenniy(v,lot.poly)))
 const blizko=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.5
 for(const v of dorogiB){
  if(v[2]!=='Проезд'||v[1]>1||(v[6]||0)!==0||vnutrennie.has(v))continue
  for(const w of [...vnutrennie]){
   const svyaz=[v[3][0],v[3].at(-1)].some(a=>
    [w[3][0],w[3].at(-1)].some(b=>blizko(a,b)) &&
    (enPoligono(a[0],a[1],lot.poly)||lot.poly.some((p,i)=>{
      const q=lot.poly[(i+1)%lot.poly.length]
      return distSeg(a[0],a[1],p[0],p[1],q[0],q[1])<1
    })))
   if(svyaz){vnutrennie.add(v);break}
  }
 }
 for(const v of dorogiB){
  if((v[6]||0)!==0)continue
  const key=JSON.stringify([v[0],v[1],v[2],v[3]])
  if(seen.has(key))continue
  seen.add(key)
  const arr=vnutrennie.has(v)?proezdy:obshchie
  const pts=uprostit(v[3]),r=v[0]/100+.2
  for(let i=1;i<pts.length;i++){
   if(peresek(box([pts[i-1],pts[i]]),B,r))add(arr,kapsula(pts[i-1],pts[i],r))
  }
 }

 function poligony(list,zapas,isklyuchitProezdy=false){
  const unique=new Set()
  for(const raw of list){
   if(!raw||raw.length<3||!peresek(box(raw),B,zapas))continue
   const key=JSON.stringify(raw)
   if(unique.has(key))continue
   unique.add(key)
   const dobavit=t=>{
    if(!isklyuchitProezdy){add(obshchie,t);return}
    // Данные d[4] иногда занимают весь квартал, включая внутренний проезд площадки.
    // В пределах самого внутреннего проезда кладём общий асфальт.
    let parts=[wrapping(t)]
    for(const c of proezdy)parts=ubrat(parts,c)
    for(const part of parts)add(obshchie,part.p)
   }
   const p=ochistit(raw)
   for(const t of razlozhit(p,B))dobavit(t)
   if(zapas>0)for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length]
    if(peresek(box([a,b]),B,zapas))add(obshchie,kapsula(a,b,zapas))
   }
  }
 }
 function vZdanii(){poligony(zdaniya,.2)}
 vZdanii()
 poligony(trotuary,0,true)
 // Вторая очередь: d[4] — края дороги, тротуар шириной 2,57 м идёт в сторону (−dz, dx).
 if(lot.bordyury){
  const polosy=[]
  for(const line of [...(d?.[4]||[]),...(extra.curbs||[])])
   polosy.push(...polosyTrotuarov(line))
  poligony(polosy,0,true)
 }
 return {obshchie,proezdy}
}

export function postroitParkovku(lot,d){
 const {obshchie,proezdy}=prepyatstviya(lot,d)
 let asfalt=triangulyaciya(lot.poly).map(wrapping)
 for(const c of obshchie)asfalt=ubrat(asfalt,c)
 const ochagi=[...obshchie,...proezdy]
 function zanyato(x,z){
  for(const c of ochagi){
   const b=c.b
   if(x<b[0]||x>b[2]||z<b[1]||z>b[3])continue
   let si=true
   for(let i=0;i<c.p.length;i++)if(cross(c.p[i],c.p[(i+1)%c.p.length], [x,z])<0){si=false;break}
   if(si)return true
  }
  return false
 }
 const razmetka=[],linii=[]
 const W=.20
 for(const L of lot.lines||[]){
  const [ax,az,bx,bz]=L,len=Math.hypot(bx-ax,bz-az)
  if(len<.6)continue
  const ux=(bx-ax)/len,uz=(bz-az)/len,nx=-uz,nz=ux
  const free=s=>{
   const x=ax+ux*s,z=az+uz*s
   for(const o of [0]){
    const X=x+nx*o,Z=z+nz*o
    if(!enPoligono(X,Z,lot.poly)||zanyato(X,Z))return false
   }
   return true
  }
  const n=Math.ceil(len/.2)
  let best=[0,0],start=null
  for(let i=0;i<=n+1;i++){
   const s=Math.min(len,i*len/n)
   const ok=i<=n&&free(s)
   if(ok&&start===null)start=s
   if(!ok&&start!==null){
    const end=Math.min(len,(i-1)*len/n)
    if(end-start>best[1]-best[0])best=[start,end]
    start=null
   }
  }
  let [s0,s1]=best
  // Ровная разметка: только целое место, без обрезанных отрезков.
  if(lot.rovnaya&&(s0>1e-6||s1<len-1e-6))continue
  if(s1-s0<3)continue
  const A=[ax+ux*s0,az+uz*s0],B=[ax+ux*s1,az+uz*s1]
  const rect=[
   [A[0]-nx*W/2,A[1]-nz*W/2],
   [B[0]-nx*W/2,B[1]-nz*W/2],
   [B[0]+nx*W/2,B[1]+nz*W/2],
   [A[0]+nx*W/2,A[1]+nz*W/2]
  ]
  let pieces=[wrapping(rect)]
  for(const c of ochagi)pieces=ubrat(pieces,c)
  if(lot.rovnaya){
   const vidimo=pieces.reduce((sum,p)=>sum+Math.abs(ploshchad(p.p)),0)
   if(Math.abs(vidimo-len*W)>.02)continue
   const ugol=[[A[0]-nx*W/2,A[1]-nz*W/2],[A[0]+nx*W/2,A[1]+nz*W/2],
               [B[0]+nx*W/2,B[1]+nz*W/2],[B[0]-nx*W/2,B[1]-nz*W/2]]
   if(!ugol.every(([x,z])=>enPoligono(x,z,lot.poly)))continue
  }
  razmetka.push(...pieces)
  linii.push([A[0],A[1],B[0],B[1]])
 }
 return {asfalt:asfalt.map(a=>a.p),razmetka:razmetka.map(a=>a.p),linii}
}
