// Жилые дома Павлодара: первая партия типов (Analitik, tipy-domov.md).
// 1 — 5 этажей, светлый кирпич или серая панель; 4 — 9 этажей, серо-бежевая панель;
// 5 — 9 этажей, красно-коричневый с кремовым, только вдоль проспекта Назарбаева;
// 9 — частный одноэтажный дом: белый кирпич, тёмный сруб или дощатая обшивка.
// Тип и оттенок постоянны и зависят только от номера здания. В основном меняется
// цвет стен существующей системы фасадов; тип 5 дополнительно режет стеновые грани
// на вертикальные полосы в той же плоскости.
// Не трогаем торговые центры, HITOS (школы, больницы, достопримечательности),
// дома у появления (их рисует pavlodarSpawn.js раньше), здания с арками.
import {HITOS} from './pavlodarDatos.js'
import {ARCOS} from './arcosDatos.js'

const OSOBYE=new Set(HITOS.map(h=>h.id))
const NAZARBAYEVA='Назарбаева'
// Все здания с арками из arcosDatos.js исключены целиком (по остатку osm id, с запасом на сдвиг игрового id).
const ARKI=new Set(ARCOS.map(a=>a.osm%100000000))
const sArkoy=id=>{const o=(id-2000000000)%100000000;return ARKI.has(o)}
const TIP5_PODTVERZHDEN=new Set([2071587381,2035572061]) // проспект Назарбаева, 46 и 99

// [цвет, множитель] — оттенки по фото: светлый кирпич, серая панель, серо-бежевая
// панель, кремовая основа типа 5, белый силикатный кирпич, тёмное бревно, коричневый сайдинг (образец — фронтон o09; полностью обшитый дом — допущение).
const TIP1=[[0xd9c3a0,1],[0xd2cfc6,1],[0xc4c1b8,1]]
const TIP4=[[0xc9c1b0,1],[0xbfb8a8,1],[0xd0c8b8,1]]
const TIP5=[[0xe4d6b6,1],[0xdfd0ae,1]]
const TIP9=[[0xe3e1d8,1],[0x3b2a20,1],[0x8a6a4a,1]]

const hash=id=>{let h=Math.imul(id|0,0x9e3779b1)>>>0;h^=h>>>15;h=Math.imul(h,0x85ebca6b)>>>0;return (h^(h>>>13))>>>0}

// predio: [id, этажей, профиль, контур, фасады, адрес?]
export function tipDoma(predio){
 if(!predio||predio.length<4)return 0
 const [id,pisos,perfil,ring]=predio
 if(!Number.isFinite(id)||!ring||ring.length<3)return 0
 const plantas=Math.round(pisos)
 let tip=0
 if(plantas===5&&(perfil===0||perfil===1))tip=1
 else if(plantas===9&&(perfil===0||perfil===1)){
  const ulica=predio[5]?.[0]||''
  // Подтверждены Назарбаева 46 и 99; остальные девятиэтажки проспекта — вперемешку 5 и 4.
  tip=TIP5_PODTVERZHDEN.has(id)||ulica.includes(NAZARBAYEVA)&&((hash(id)>>>2)&1)===1?5:4
 }else if(plantas===1&&perfil===5)tip=9
 if(!tip)return 0
 if(OSOBYE.has(id))return 0
 if(sArkoy(id))return 0
 return tip
}

const cvet=new Map()
// Возвращает цвет 0xRRGGBB для своего типа или null.
export function cvetDoma(predio){
 const tip=tipDoma(predio)
 if(!tip)return null
 const id=predio[0]
 let c=cvet.get(id)
 if(!c){
  const h=hash(id)
  const spisok=tip===1?TIP1:tip===4?TIP4:tip===5?TIP5:TIP9
  const [hex,k]=spisok[(h>>>8)%spisok.length]
  const m=k*(.96+((h>>>20)&7)*.01)
  const f=n=>Math.max(0,Math.min(255,Math.round(n*m)))
  c=f(hex>>16)<<16|f(hex>>8&255)<<8|f(hex&255)
  cvet.set(id,c)
 }
 return c
}

// Тип 5: красно-коричневые вертикальные полосы, верхний пояс и первый этаж
// поверх кремовой стены. Стеновые грани цвета стены режутся по полосам,
// UV интерполируются, поэтому окна остаются на месте. Куски лежат в плоскости
// стены, выносов нет — z-fighting с соседними слоями не появляется.
const KRASNYY=0x8a4636
const lerp=(a,b,t)=>a+(b-a)*t

export function polosyTip5(b,cvetSteny,alto,paso,serie=0,estilo=0){
 const face=b.face
 const krasnyy=cvetSteny.clone().setHex(KRASNYY)
 const poyasNiz=alto-Math.min(1.7,paso*.55)
 const pervyyVerh=.16+paso*.98
 b.face=function(m,p,c,uv,norms){
  if(m!=='urbano'||c!==cvetSteny||norms||!Array.isArray(p)||p.length!==4||!uv||uv.length<8)return face.call(b,m,p,c,uv,norms)
  const A=p[0],B=p[1],C=p[2],D=p[3]
  const vert=(q,r)=>Math.hypot(q[0]-r[0],q[2]-r[2])<.02
  if(!vert(A,B)||!vert(D,C)||B[1]<A[1]||C[1]<D[1])return face.call(b,m,p,c,uv,norms)
  const L=Math.hypot(D[0]-A[0],D[2]-A[2])
  const hL=B[1]-A[1]
  if(L<.3||Math.min(hL,C[1]-D[1])<.6)return face.call(b,m,p,c,uv,norms)
  // Горизонтальная координата сетки окон: одна единица UV — один пролёт (bay).
  const ua=uv[0],ue=uv[6]
  const naBay=Math.abs(ue-ua)/L
  if(naBay<.12||naBay>.6)return face.call(b,m,p,c,uv,norms)
  const P=(t,v)=>{
   const nx=lerp(A[0],B[0],v),ny=lerp(A[1],B[1],v),nz=lerp(A[2],B[2],v)
   const ex=lerp(D[0],C[0],v),ey=lerp(D[1],C[1],v),ez=lerp(D[2],C[2],v)
   return [lerp(nx,ex,t),lerp(ny,ey,t),lerp(nz,ez,t)]
  }
  const W=(t,v)=>{
   const nu=lerp(uv[0],uv[2],v),nv=lerp(uv[1],uv[3],v)
   const eu=lerp(uv[6],uv[4],v),ev=lerp(uv[7],uv[5],v)
   return [lerp(nu,eu,t),lerp(nv,ev,t)]
  }
  const dolya=y=>(y-A[1])/(hL||1)
  const gorizont=[0]
  for(const y of [pervyyVerh,poyasNiz]){const v=dolya(y);if(v>.04&&v<.96)gorizont.push(v)}
  gorizont.push(1)
  // Разрезы только по границам пролётов: целые значения UV.
  const lo=Math.min(ua,ue),hi=Math.max(ua,ue)
  const grani=[0]
  for(let g=Math.ceil(lo+1e-4);g<hi-1e-4;g++){const t=(g-ua)/(ue-ua);if(t>1e-3&&t<1-1e-3)grani.push(t)}
  grani.push(1);grani.sort((a,e)=>a-e)
  for(let k=0;k+1<gorizont.length;k++){
   const v0=gorizont[k],v1=gorizont[k+1]
   if(v1-v0<1e-3)continue
   const ySer=(lerp(A[1],B[1],(v0+v1)/2)+lerp(D[1],C[1],(v0+v1)/2))/2
   const poyas=ySer>poyasNiz||ySer<pervyyVerh&&A[1]<1.2
   for(let i=0;i+1<grani.length;i++){
    const t0=grani[i],t1=grani[i+1]
    if(t1-t0<1e-3)continue
    const um=ua+(ue-ua)*(t0+t1)*.5
    const bay=Math.floor(um)
    // Каждый 3-й целый пролёт красно-коричневый, и только пролёт без балкона.
    // Балкон там, где (bahia+12+estilo)%3===0; bahia = bay − смещение UV фасада.
    let rel=bay-serie*1024, dvor=0
    if(rel>=8192){dvor=1;rel-=16384}
    const modo=Math.floor(rel/256)
    const bahia=bay-(dvor?16384:0)-serie*1024-modo*256-128
    const balkon=(((bahia+estilo)%3)+3)%3===0
    const polosa=!balkon&&(((bahia+estilo)%3)+3)%3===1
    const cvet=poyas||polosa?krasnyy:c
    const a=W(t0,v0),bb=W(t0,v1),cc=W(t1,v1),d=W(t1,v0)
    face.call(b,m,[P(t0,v0),P(t0,v1),P(t1,v1),P(t1,v0)],cvet,[...a,...bb,...cc,...d])
   }
  }
 }
 return ()=>{b.face=face}
}

// Вариант типа 9: 0 белый кирпич, 1 тёмный сруб, 2 коричневый сайдинг (допущение).
export function variantDoma(predio){
 if(tipDoma(predio)!==9)return -1
 return (hash(predio[0])>>>8)%3
}

const SINYY=0x3f6f9e
const lisoDom=[0,-1,0,-1,0,-1,0,-1]
const vnutri=(r,x,z)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}

// Тип 9 вблизи: синяя отделка карниза сруба.
export function detalDoma9(b,ring,alto,variant){
 if(variant!==1)return
 const n=ring.length
 if(n<3)return
 for(let i=0;i<n;i++){
  const a=ring[i],e=ring[(i+1)%n],L=Math.hypot(e[0]-a[0],e[1]-a[1])
  if(L<2)continue
  const u=(e[0]-a[0])/L,v=(e[1]-a[1])/L
  let nx=v,nz=-u
  if(vnutri(ring,(a[0]+e[0])/2+nx*.3,(a[1]+e[1])/2+nz*.3)){nx=-nx;nz=-nz}
  const d=.07
  const Q=(t,y)=>[a[0]+u*t+nx*d,y,a[1]+v*t+nz*d]
  b.face('urbano',[Q(0,alto-.42),Q(0,alto-.12),Q(L,alto-.12),Q(L,alto-.42)],SINYY,lisoDom)
 }
}
