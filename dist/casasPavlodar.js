// Жилые дома Павлодара: первая партия типов (Analitik, tipy-domov.md).
// 1 — 5 этажей, светлый кирпич или серая панель; 4 — 9 этажей, серо-бежевая панель;
// 5 — 9 этажей, красно-коричневый с кремовым, только вдоль проспекта Назарбаева;
// 9 — частный одноэтажный дом: белый кирпич, тёмный сруб или дощатая обшивка.
// Вторая партия: 2 — 5 этажей после ремонта, белые панели с жёлтыми и тёмно-зелёными
// вставками (группа на улице Лермонтова); 3 — вариант типа 2 с красными магазинами
// на первом этаже; 6 — 9–10 этажей, белый с красно-коричневыми вертикалями;
// 7 — 12 этажей, новый, кирпично-красный с белым верхом. Тип 8 отложен.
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
// Базовый цвет для дальних уровней: преобладающий цвет фасада типа.
const TIP2=[[0xe6e5df,1],[0xe2e2dd,1]]
const TIP6=[[0xe9e7e1,1],[0xe4e3de,1]]
const TIP7BLIZKO=[[0xa8503c,1],[0xa14a38,1]] // прежний базовый цвет типа 7 вблизи: остальные грани и откосы
const TIP7=[[0xd6c3b8,1],[0xd2bfb4,1]] // вдали: средний тон белого верха и кирпичного низа

const hash=id=>{let h=Math.imul(id|0,0x9e3779b1)>>>0;h^=h>>>15;h=Math.imul(h,0x85ebca6b)>>>0;return (h^(h>>>13))>>>0}

// predio: [id, этажей, профиль, контур, фасады, адрес?]
// Группа типа 2/3: квартал пятиэтажек улицы Лермонтова у дома 110 (в статье inform.kz
// упомянут дом № 110, номер на фото не подтверждён). Допущение: состав группы.
const LERMONTOVA_GRUPPA=new Set([2039717785,2055234844,2033041072,2039717783,2055234843,2033041071,2033041070,2033041069,2039717782,2090830921])
const TIP2_PODTVERZHDEN=2039717785 // улица Лермонтова, 110
// Тип 6: две девятиэтажки микрорайона Сарыарка на пересечении Чокина и Павлова (pavon.kz, 2018).
// Сопоставление с конкретными контурами OSM — допущение.
const TIP6_PODTVERZHDEN=new Set([2030287654,2030287652]) // Чокина 157/2 и Павлова 96/6

// predio: [id, этажей, профиль, контур, фасады, адрес?]
export function tipDoma(predio){
 if(!predio||predio.length<4)return 0
 const [id,pisos,perfil,ring]=predio
 if(!Number.isFinite(id)||!ring||ring.length<3)return 0
 const plantas=Math.round(pisos)
 const zhiloy=perfil===0||perfil===1
 const h=hash(id)
 let tip=0
 if(plantas===5&&zhiloy){
  if(LERMONTOVA_GRUPPA.has(id)){
   // В группе часть домов — тип 3 (с магазинами внизу), остальные — тип 2.
   tip=id!==TIP2_PODTVERZHDEN&&(h>>>6)%3===0?3:2
  }else tip=1
 }else if(plantas===9&&zhiloy){
  const ulica=predio[5]?.[0]||''
  // Подтверждены Назарбаева 46 и 99; остальные девятиэтажки проспекта — вперемешку 5 и 4.
  if(TIP5_PODTVERZHDEN.has(id))tip=5
  else if(TIP6_PODTVERZHDEN.has(id))tip=6
  else if(ulica.includes(NAZARBAYEVA))tip=((h>>>2)&1)===1?5:4
  else tip=(h>>>9)%4===0?6:4
 }else if(plantas===10&&zhiloy)tip=(h>>>9)%2===0?6:0
 else if(plantas===12&&zhiloy)tip=(h>>>9)%2===0?7:0
 else if(plantas===1&&perfil===5)tip=9
 if(!tip)return 0
 if(OSOBYE.has(id))return 0
 if(sArkoy(id))return 0
 return tip
}

const cvet=new Map()
// Возвращает цвет 0xRRGGBB для своего типа или null.
export function cvetDoma(predio,nivel=0){
 const tip=tipDoma(predio)
 if(!tip)return null
 const id=predio[0]
 if(tip===7&&nivel===2)return ottenok(id,TIP7BLIZKO)
 let c=cvet.get(id)
 if(!c){
  const spisok=tip===1?TIP1:tip===2||tip===3?TIP2:tip===4?TIP4:tip===5?TIP5:tip===6?TIP6:tip===7?TIP7:TIP9
  c=ottenok(id,spisok)
  cvet.set(id,c)
 }
 return c
}
function ottenok(id,spisok){
 const h=hash(id)
 const [hex,k]=spisok[(h>>>8)%spisok.length]
 const m=k*(.96+((h>>>20)&7)*.01)
 const f=n=>Math.max(0,Math.min(255,Math.round(n*m)))
 return f(hex>>16)<<16|f(hex>>8&255)<<8|f(hex&255)
}

// Раскрой стен жилых домов: красно-коричневые полосы типа 5 и рисунок типов 2, 3, 6, 7.
// Стеновые грани цвета стены режутся по границам целых оконных пролётов (одна
// единица UV — один пролёт) и по линиям этажей, UV интерполируются, поэтому окна
// остаются на месте. Горизонтальные разрезы не проходят по окнам: они идут по
// линиям этажей или выше окон верхнего этажа. Куски лежат в плоскости стены,
// выносов нет — z-fighting с соседними слоями не появляется. Только ближний LOD;
// вдали остаётся базовый цвет типа.
const KRASNYY=0x8a4636
const lerp=(a,b,t)=>a+(b-a)*t
const NIZ=.16 // bajo в edificios.js: низ первого этажа

// Цвет ячейки (пролёт, этаж) или null — оставить цвет стены.
function risunokTipa(tip,cvet){
 const k=hex=>cvet.clone().setHex(hex)
 if(tip===5){
  const krasnyy=k(KRASNYY)
  return (q,verh)=>verh||q.pervyy||!q.balkon&&q.m3===1?krasnyy:null
 }
 if(tip===2){
  const zheltyy=k(0xe3bf3c),zelenyy=k(0x1f5a3c),krysha=k(0x3a3d40)
  return q=>{
   if(q.etazh===0)return null
   if(q.verhPolosa)return krysha
   // Вертикальные полосы вставок через пролёт: жёлтые и тёмно-зелёные прямоугольники чередуются по этажам.
   if(q.balkon||q.bahia%2===0)return null
   return (q.bahia+q.etazh)%2===0?zheltyy:zelenyy
  }
 }
 if(tip===3){
  const zheltyy=k(0xe3bf3c),zelenyy=k(0x3f7350),magazin=k(0xa8322a),cokol=k(0x6e3a2c)
  return q=>{
   if(q.etazh===0)return q.vysota<.2*q.paso?cokol:magazin
   // Торец преимущественно белый; на длинном фасаде сплошные белые, жёлтые и зелёные вертикали.
   if(!q.dlinnaya)return q.indeks%3===1?zheltyy:null
   const m=q.indeks%8
   if(m===1||m===2||m===5)return zheltyy
   if(m===7)return zelenyy
   return null
  }
 }
 if(tip===6){
  const krasnyy=k(0x7d3b30),rozovyy=k(0xc99a8c)
  return q=>{
   if(q.verhPolosa||q.etazh<=2)return krasnyy
   if(q.balkon)return null
   if(q.m3===1)return krasnyy
   if(q.etazh===3)return rozovyy
   return null
  }
 }
 if(tip===7){
  const kirpich=k(0xa8503c),belyy=k(0xe8e4dc)
  return q=>{
   if(q.verhPolosa)return kirpich
   if(q.etazh<=2)return kirpich
   // Верх преимущественно белый: одна кирпичная полоса на шесть пролётов, углы кирпичные только на длинных стенах.
   if(q.dlinnaya&&q.kray)return kirpich
   if(q.indeks%6===3)return kirpich
   return belyy
  }
 }
 return null
}

export function raskroyFasad(b,cvetSteny,alto,paso,serie=0,estilo=0,tip=5,ring=null){
 const kraska=risunokTipa(tip,cvetSteny)
 if(!kraska)return null
 const face=b.face
 const plantas=Math.max(1,Math.round((alto-NIZ-.27)/paso))
 // Верхний пояс типа 5 — над окнами верхнего этажа (раньше начинался посередине 9-го этажа и резал окна).
 const poyasNiz=alto-.27-.12*paso
 const parapet=alto-.27-.08*paso // на высоте 0.92 верхнего этажа; окна жилых домов заканчиваются не выше 0.863
 const storony=ring&&(tip===3||tip===7)?ring.map((a,i)=>{const e=ring[(i+1)%ring.length];return {a,e,L:Math.hypot(e[0]-a[0],e[1]-a[1])}}):[]
 const liniya=k=>NIZ+k*paso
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
  const yNiz=(A[1]+D[1])/2,yVerh=(B[1]+C[1])/2
  const dolya=y=>(y-yNiz)/((yVerh-yNiz)||1)
  const gorizont=[0]
  const razrez=y=>{const v=dolya(y);if(v>.02&&v<.98)gorizont.push(v)}
  if(tip===5){
   razrez(NIZ+paso*.98)
   razrez(poyasNiz)
  }else{
   // Режем только там, где цвет меняется по высоте.
   if(tip===2)for(let k=1;k<plantas;k++)razrez(liniya(k))
   else for(const k of tip===3?[1]:tip===6?[3,4]:[3])if(k<plantas)razrez(liniya(k))
   if(tip===3)razrez(NIZ+.2*paso) // красно-коричневый цоколь под магазинами
   if(tip===2)razrez(parapet) // тёмный край плоской крыши
   if(tip===6||tip===7){
    // Парапет узкий относительно высоких стен, поэтому порог задан в метрах.
    if(parapet-yNiz>.1&&yVerh-parapet>.1)gorizont.push(dolya(parapet))
   }
  }
  gorizont.push(1);gorizont.sort((a,e)=>a-e)
  // Разрезы только по границам пролётов: целые значения UV.
  const lo=Math.min(ua,ue),hi=Math.max(ua,ue)
  const grani=[0]
  for(let g=Math.ceil(lo+1e-4);g<hi-1e-4;g++){const t=(g-ua)/(ue-ua);if(t>1e-3&&t<1-1e-3)grani.push(t)}
  grani.push(1);grani.sort((a,e)=>a-e)
  // Определяем всю стену контура: отдельная грань может быть её частью.
  let stena=null
  for(const w of storony){
   if(w.L<.3)continue
   const ux=(w.e[0]-w.a[0])/w.L,uz=(w.e[1]-w.a[1])/w.L
   const na=q=>Math.abs((q[0]-w.a[0])*uz-(q[2]-w.a[1])*ux)<.08&&(q[0]-w.a[0])*ux+(q[2]-w.a[1])*uz>-.08&&(q[0]-w.a[0])*ux+(q[2]-w.a[1])*uz<w.L+.08
   const mz0=P(.5,1)
   if(na(mz0)&&na(P(0,1))&&na(P(1,1))){stena=w;break}
  }
  const dlinaSteny=stena?stena.L:L
  const dlinnaya=dlinaSteny>=20&&Math.abs(ue-ua)*(dlinaSteny/L)>=7.5
  const pervyyVerh=NIZ+paso*.98
  for(let k=0;k+1<gorizont.length;k++){
   const v0=gorizont[k],v1=gorizont[k+1]
   if(v1-v0<1e-3)continue
   const ySer=yNiz+(yVerh-yNiz)*(v0+v1)*.5
   const etazh=Math.max(0,Math.min(plantas-1,Math.floor((ySer-NIZ)/paso)))
   const verh=ySer>poyasNiz
   const verhPolosa=ySer>alto-.27-.08*paso
   const pervyy=ySer<pervyyVerh&&A[1]<1.2
   for(let i=0;i+1<grani.length;i++){
    const t0=grani[i],t1=grani[i+1]
    if(t1-t0<1e-3)continue
    const um=ua+(ue-ua)*(t0+t1)*.5
    const bay=Math.floor(um)
    // Балкон там, где (bahia+estilo)%3===0; bahia = bay − смещение UV фасада.
    let rel=bay-serie*1024, dvor=0
    if(rel>=8192){dvor=1;rel-=16384}
    const modo=Math.floor(rel/256)
    const bahia=bay-(dvor?16384:0)-serie*1024-modo*256-128
    const m3=((bahia+estilo)%3+3)%3
    let kray=i===0||i+2===grani.length
    let indeks=Math.floor(Math.abs(um-lo))
    if(stena){
     const q0=P(t0,1),q1=P(t1,1)
     const toEnd=(q,e)=>Math.hypot(q[0]-e[0],q[2]-e[1])
     const shirina=L/Math.abs(ue-ua)
     kray=toEnd(q0,stena.a)<shirina*.1||toEnd(q1,stena.a)<shirina*.1||toEnd(q0,stena.e)<shirina*.1||toEnd(q1,stena.e)<shirina*.1
     const q=P((t0+t1)*.5,1)
     indeks=Math.max(0,Math.round(toEnd(q,stena.a)/shirina-.5))
    }
    const cvet=kraska({bahia,m3,balkon:m3===0,etazh,verh,verhPolosa,pervyy,kray,dlinnaya,indeks,paso,vysota:ySer-NIZ},verh)||c
    const a=W(t0,v0),bb=W(t0,v1),cc=W(t1,v1),d=W(t1,v0)
    face.call(b,m,[P(t0,v0),P(t0,v1),P(t1,v1),P(t1,v0)],cvet,[...a,...bb,...cc,...d])
   }
  }
 }
 return ()=>{b.face=face}
}

export function polosyTip5(b,cvetSteny,alto,paso,serie=0,estilo=0){
 return raskroyFasad(b,cvetSteny,alto,paso,serie,estilo,5)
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
