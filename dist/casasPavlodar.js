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
const TIP9=[[0xe3e1d8,1],[0x5a4334,1],[0x9a8a70,1]]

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
const KRASNYY=0x8a4636, PORYADOK=6.2, SHIRINA=2.1
const lerp=(a,b,t)=>a+(b-a)*t

export function polosyTip5(b,cvetSteny,alto,paso){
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
  const hL=B[1]-A[1],hR=C[1]-D[1]
  if(L<.3||Math.min(hL,hR)<.6)return face.call(b,m,p,c,uv,norms)
  const ux=(D[0]-A[0])/L,uz=(D[2]-A[2])/L
  const s0=A[0]*ux+A[2]*uz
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
  // Доли высоты: низ первого этажа и низ верхнего пояса, если они внутри грани.
  const dolya=y=>{
   const yl=lerp(A[1],B[1],0),yr=lerp(D[1],C[1],0)
   // приближение по левому краю; стены вертикальные, края почти параллельны
   return (y-A[1])/(hL||1)
  }
  const gorizont=[0]
  for(const y of [pervyyVerh,poyasNiz]){const v=dolya(y);if(v>.04&&v<.96)gorizont.push(v)}
  gorizont.push(1)
  const grani=[0]
  for(let s=Math.floor(s0/PORYADOK)*PORYADOK;s<s0+L+PORYADOK;s+=PORYADOK)
   for(const g of [s,s+SHIRINA]){const t=(g-s0)/L;if(t>1e-3&&t<1-1e-3)grani.push(t)}
  grani.push(1);grani.sort((a,e)=>a-e)
  for(let k=0;k+1<gorizont.length;k++){
   const v0=gorizont[k],v1=gorizont[k+1]
   if(v1-v0<1e-3)continue
   const ySer=(lerp(A[1],B[1],(v0+v1)/2)+lerp(D[1],C[1],(v0+v1)/2))/2
   const poyas=ySer>poyasNiz||ySer<pervyyVerh&&A[1]<1.2
   for(let i=0;i+1<grani.length;i++){
    const t0=grani[i],t1=grani[i+1]
    if(t1-t0<1e-3)continue
    const sm=s0+(t0+t1)*.5*L
    const f=((sm%PORYADOK)+PORYADOK)%PORYADOK
    const cvet=poyas||f<SHIRINA?krasnyy:c
    const a=W(t0,v0),bb=W(t0,v1),cc=W(t1,v1),d=W(t1,v0)
    face.call(b,m,[P(t0,v0),P(t0,v1),P(t1,v1),P(t1,v0)],cvet,[...a,...bb,...cc,...d])
   }
  }
 }
 return ()=>{b.face=face}
}
