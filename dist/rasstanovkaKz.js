// Расстановка дорожных знаков Павлодара по данным дорог. Только режим Павлодара.
// Знаки считаются при загрузке ячейки из записей дорог: [полуширина в см, тип, название,
// линия, одностороннее, ...]. Готовых координат нет, поэтому при расширении дорог
// знаки сдвинутся вместе с краем проезжей части.

import {haySemaforo} from './semaforosDatos.js'
import {crearMovilidad} from './movilidad.js'

const SPAWN=[39999.0,39987.2]
const clave=(x,z)=>Math.round(x*10)+'_'+Math.round(z*10)
export const enSectorKz=(x,z)=>Math.abs(x-256*Math.round(x/256))<=125&&Math.abs(z+115-256*Math.round((z+115)/256))<=125

function dentro(p,x,z){
 let ok=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [X,Z]=p[i],[a,b]=p[j]
  if((Z>z)!==(b>z)&&x<X+(a-X)*(z-Z)/(b-Z))ok=!ok
 }
 return ok
}

export function grafoKz(vias){
 const tramos=[],vistos=new Set(),nodos=new Map()
 for(const via of vias){
  const [cm,tipo,nombre,linea,unico,subterraneo,nivelRuta=0]=via
  for(let i=1;i<linea.length;i++){
   const a=linea[i-1],b=linea[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
   if(l<.05)continue
   const ka=clave(...a),kb=clave(...b)
   const k=[ka,kb].sort().join('|')+'|'+nombre+'|'+tipo+'|'+cm
   if(vistos.has(k))continue
   vistos.add(k)
   const s={a,b,ka,kb,l,cm,r:cm/100,tipo,nombre,unico:!!unico,subterraneo,nivelRuta,u:(b[0]-a[0])/l,v:(b[1]-a[1])/l}
   tramos.push(s)
   for(const [kk,p] of [[ka,a],[kb,b]]){
    if(!nodos.has(kk))nodos.set(kk,{k:kk,x:p[0],z:p[1],inc:[]})
    nodos.get(kk).inc.push(s)
   }
  }
 }
 return {tramos,nodos}
}

// Подъезды: конец дороги у узла, по которому транспорт может приехать.
// (u,v) смотрит от узла вдоль подъезда.
function podjezdy(n){
 const out=[]
 for(const s of n.inc){
  const desdeA=s.ka===n.k
  if(s.unico&&desdeA)continue
  out.push({s,u:desdeA?s.u:-s.u,v:desdeA?s.v:-s.v})
 }
 return out
}

// Светофоры определяет та же функция, что и для трафика: отдельный экземпляр
// movilidad.js применяет своё условие и спрашивает haySemaforo из semaforosDatos.js.
let proverkaSvetoforov=null
export function svetoforKz(n,reguliruet=haySemaforo){
 const node={x:n.x,z:n.z,entradas:[],salidas:[]}
 for(const s of n.inc){
  const add=(incoming,far,u,v,sentido)=>{
   const end={x:far[0],z:far[1]}
   const t={a:incoming?end:node,b:incoming?node:end,u,v,l:s.l,ancho:s.r,tipo:s.tipo,nombre:s.nombre,sentido,subterraneo:s.subterraneo,nivelRuta:s.nivelRuta,unico:s.unico}
   ;(incoming?node.entradas:node.salidas).push(t)
  }
  if(s.ka===n.k){
   add(false,s.b,s.u,s.v,1)
   if(!s.unico)add(true,s.b,-s.u,-s.v,-1)
  }
  if(s.kb===n.k){
   add(true,s.a,s.u,s.v,1)
   if(!s.unico)add(false,s.a,-s.u,-s.v,-1)
  }
 }
 proverkaSvetoforov??=crearMovilidad([],[])
 const m=proverkaSvetoforov
 m.reconstruir(new Map([[n.k,node]]),reguliruet)
 m.avanzar(node,0)
 return m.cruces.some(c=>c.x===n.x&&c.z===n.z)
}

// Подъезды, которые уступают по правилу transito.js: тип дороги меньше наибольшего
// типа дорог узла. При равных типах транспорт решает по порядку появления, знака нет.
export function ustupayushchieKz(grafo,reguliruet=haySemaforo){
 const out=[]
 for(const n of grafo.nodos.values()){
  if(n.inc.length<3)continue
  const mayor=Math.max(...n.inc.map(s=>s.tipo))
  if(svetoforKz(n,reguliruet))continue
  for(const p of podjezdy(n))if(p.s.tipo<mayor)out.push({n,s:p.s,u:p.u,v:p.v})
 }
 return out
}

// Кольцевые развязки: односторонние отрезки на замкнутом круге одностороннего
// движения с периметром до 200 м.
const keshKolets=new WeakMap()
function koltsevye(grafo){
 if(!keshKolets.has(grafo))keshKolets.set(grafo,iskatKoltsevye(grafo))
 return keshKolets.get(grafo)
}
function iskatKoltsevye(grafo){
 const out=new Map()
 for(const s of grafo.tramos)if(s.unico){
  if(!out.has(s.ka))out.set(s.ka,[])
  out.get(s.ka).push(s)
 }
 const ring=new Set()
 for(const s0 of grafo.tramos){
  if(!s0.unico)continue
  const dist=new Map([[s0.kb,0]]),q=[s0.kb]
  let ok=false
  while(q.length&&!ok){
   const k=q.shift(),d=dist.get(k)
   if(d>200)continue
   for(const t of out.get(k)||[]){
    const dd=d+t.l
    if(t.kb===s0.ka){if(dd+s0.l<=200)ok=true;continue}
    if(!dist.has(t.kb)){dist.set(t.kb,dd);q.push(t.kb)}
   }
  }
  if(ok)ring.add(s0)
 }
 return ring
}

// Половина дороги с разделительной: рядом (до 65 м вбок) встречная односторонняя
// дорога с тем же названием.
function razdelennaya(s,grafo){
 const mx=(s.a[0]+s.b[0])/2,mz=(s.a[1]+s.b[1])/2
 for(const t of grafo.tramos){
  if(t===s||!t.unico||t.nombre!==s.nombre)continue
  if(s.u*t.u+s.v*t.v>-.8)continue
  const tx=(t.a[0]+t.b[0])/2,tz=(t.a[1]+t.b[1])/2
  if(Math.abs(tx-mx)>80||Math.abs(tz-mz)>80)continue
  const lat=Math.abs((tx-mx)*s.v-(tz-mz)*s.u),lon=Math.abs((tx-mx)*s.u+(tz-mz)*s.v)
  if(lat<65&&lat>1&&lon<(s.l+t.l)/2+5)return true
 }
 return false
}

// Начала односторонних участков. Знак 5.5 ставится на выходящей из узла
// односторонней дороге, если узел — настоящий перекрёсток (три и более конца дорог)
// или одностороннее движение здесь начинается. На промежуточных точках той же
// улицы знак не повторяется. Кольца и половины разделённых дорог пропускаются.
export function nachalaOdnostoronnihKz(grafo){
 const ring=koltsevye(grafo),out=[]
 for(const n of grafo.nodos.values()){
  for(const s of n.inc){
   if(!s.unico||s.ka!==n.k)continue
   const vhod=n.inc.some(t=>t!==s&&t.unico&&t.kb===n.k&&t.nombre===s.nombre)
   if(n.inc.length<3&&vhod)continue
   if(ring.has(s)||razdelennaya(s,grafo))continue
   out.push({n,s,u:s.u,v:s.v})
  }
 }
 return out
}

// Концы односторонних участков для 3.1 «Въезд запрещён». Знак стоит в конце
// участка и перед каждым настоящим перекрёстком, на участке, который в этот узел
// входит. (u,v) — направление водителя, пытающегося въехать против движения.
export function kontsyOdnostoronnihKz(grafo){
 const ring=koltsevye(grafo),out=[]
 for(const n of grafo.nodos.values()){
  for(const s of n.inc){
   if(!s.unico||s.kb!==n.k)continue
   const dalee=n.inc.some(t=>t!==s&&t.unico&&t.ka===n.k&&t.nombre===s.nombre)
   if(n.inc.length<3&&dalee)continue
   // Другая дорога должна приводить транспорт к узлу: двусторонняя или
   // односторонняя, заканчивающаяся здесь. На промежуточном узле выезды со
   // служебных проездов («Проезд») не считаются перекрёстком. В настоящем конце
   // одностороннего участка знак остаётся и тогда, когда сюда ведёт только «Проезд».
   const podjezd=n.inc.some(t=>t!==s&&(!t.unico||t.kb===n.k)&&(!dalee||t.nombre!=='Проезд'))
   if(!podjezd)continue
   if(ring.has(s)||razdelennaya(s,grafo))continue
   out.push({n,s,u:-s.u,v:-s.v})
  }
 }
 return out
}

function naProezzhey(grafo,x,z,zapas){
 for(const s of grafo.tramos){
  const t=Math.max(0,Math.min(s.l,(x-s.a[0])*s.u+(z-s.a[1])*s.v))
  const dx=x-s.a[0]-t*s.u,dz=z-s.a[1]-t*s.v
  if(dx*dx+dz*dz<(s.r+zapas)**2)return true
 }
 return false
}

const vladelec=(x,z)=>Math.round(x/256)+'_'+Math.round((z+115)/256)
export function rasstanovkaKz(vias,predios=[],zony=[],id,reguliruet=haySemaforo){
 const grafo=grafoKz(vias)
 const zdaniya=predios.map(p=>Array.isArray(p)&&Array.isArray(p[3])?p[3]:p).filter(p=>Array.isArray(p)&&Array.isArray(p[0]))
 const tropy=zony.filter(z=>Array.isArray(z)&&z[0]===5).map(z=>z[1])
 const godno=(x,z)=>{
  if(!enSectorKz(x,z))return false
  if(id&&vladelec(x,z)!==id)return false
  if(naProezzhey(grafo,x,z,.35))return false
  if((x-SPAWN[0])**2+(z-SPAWN[1])**2<3.5**2)return false
  for(const p of zdaniya)if(dentro(p,x,z))return false
  for(const p of tropy)if(dentro(p,x,z))return false
  return true
 }
 const znaki=[],zanyato=[]
 // fx,fz — куда смотрит лицевая сторона. Право водителя: для 2.4 он едет к узлу,
 // правая сторона (v,-u) от направления (u,v) подъезда; для 5.5 он едет от узла,
 // правая сторона (-v,u) направления движения.
 const postavit=(tip,p,rx,rz,vdol,poperek)=>{
  const {n,s}=p,u=p.u,v=p.v,mesta=[]
  for(const e of vdol)for(const o of poperek){
   const x=n.x+u*e+rx*(s.r+o),z=n.z+v*e+rz*(s.r+o)
   if(!godno(x,z))continue
   if(zanyato.some(q=>(q[0]-x)**2+(q[1]-z)**2<2.5**2))continue
   if(mesta.some(q=>(q[0]-x)**2+(q[1]-z)**2<.04))continue
   mesta.push([x,z])
  }
  if(!mesta.length)return false
  zanyato.push(mesta[0])
  znaki.push({tip,x:mesta[0][0],z:mesta[0][1],fx:tip==='ceder'?u:-u,fz:tip==='ceder'?v:-v,ux:u,uz:v,
   nudo:[n.x,n.z],tipoDorogi:s.tipo,nombre:s.nombre,mesta})
  return true
 }
 // Выезд из двора или с безымянного служебного проезда: по ПДД водитель,
 // выезжающий с прилегающей территории, уступает и без знака. Такие проезды
 // в данных называются «Проезд» (highway=service без имени).
 for(const p of ustupayushchieKz(grafo,reguliruet)){
  if(p.s.nombre==='Проезд')continue
  const poperek=Math.max(...p.n.inc.filter(t=>t!==p.s).map(t=>t.r))
  postavit('ceder',p,p.v,-p.u,[poperek+2.4,poperek+4,poperek+5.8,poperek+7.5,poperek+9.5],[.55,.9,1.3,1.8])
 }
 for(const p of nachalaOdnostoronnihKz(grafo)){
  const poperek=Math.max(0,...p.n.inc.filter(t=>t!==p.s).map(t=>t.r))
  postavit('odna',p,-p.v,p.u,[poperek+2.5,poperek+4.5,poperek+6.5,Math.max(2.5,Math.min(p.s.l*.5,poperek+9))],[.55,.9,1.3,1.8])
 }
 // 3.1 ставится последним, чтобы не сдвигать 2.4 и 5.5. Водитель, въезжающий
 // против движения, тоже едет от узла по (u,v): его правая сторона (-v,u),
 // а лицевая сторона смотрит к узлу.
 for(const p of kontsyOdnostoronnihKz(grafo)){
  const poperek=Math.max(0,...p.n.inc.filter(t=>t!==p.s).map(t=>t.r))
  postavit('zapret',p,-p.v,p.u,[poperek+2.5,poperek+4.5,poperek+6.5,Math.max(2.5,Math.min(p.s.l*.5,poperek+9))],[.55,.9,1.3,1.8])
 }
 return znaki
}
