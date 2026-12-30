// Жилые дома Павлодара, первая и вторая партии: выбор типа устойчив, совпадает с этажностью, исключения соблюдены.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {tipDoma} from '../dist/casasPavlodar.js'
import {HITOS} from '../dist/pavlodarDatos.js'
import {ARCOS} from '../dist/arcosDatos.js'
const ARKI=new Set(ARCOS.map(a=>a.osm%100000000))
const sArkoy=id=>{const o=(id-2000000000)%100000000;return ARKI.has(o)}

const dir=new URL('../dist/pavlodar/',import.meta.url)
const predios=[]
for(const f of readdirSync(dir)){
 if(!f.endsWith('.bin')||f.startsWith('arcos'))continue
 let d;try{d=JSON.parse(gunzipSync(readFileSync(new URL(f,dir))))}catch{continue}
 if(Array.isArray(d)&&Array.isArray(d[1]))for(const p of d[1])if(p?.[3]?.length>=3)predios.push(p)
}
const osobye=new Set(HITOS.map(h=>h.id))
const schet={1:0,2:0,3:0,4:0,5:0,6:0,7:0,9:0}
for(const p of predios){
 const tip=tipDoma(p),plantas=Math.round(p[1])
 assert.equal(tipDoma(p),tip,'выбор типа должен быть устойчивым')
 assert.equal(tipDoma(JSON.parse(JSON.stringify(p))),tip,'выбор типа не зависит от порядка обхода')
 if(!tip)continue
 schet[tip]++
 if(tip===1||tip===2||tip===3)assert.equal(plantas,5)
 if(tip===6)assert.ok(plantas===9||plantas===10,'тип 6 только 9–10 этажей')
 if(tip===7)assert.equal(plantas,12)
 if(tip===4||tip===5)assert.equal(plantas,9)
 if(tip===9)assert.equal(plantas,1)
 if(tip===5)assert.ok((p[5]?.[0]||'').includes('Назарбаева'),'тип 5 только вдоль Назарбаева')
 assert.ok(!osobye.has(p[0]),'HITOS не перекрашивается: '+p[0])
 assert.ok(!sArkoy(p[0]),'здание с аркой не перекрашивается: '+p[0])
 assert.ok([0,1,5].includes(p[2]),'профиль '+p[2])
}
// Дома другой этажности остаются как есть.
for(const p of predios)if(![1,5,9,10,12].includes(Math.round(p[1])))assert.equal(tipDoma(p),0)
// Тип 8 отложен: шестиэтажки без типа.
for(const p of predios)if([6,7,8,11].includes(Math.round(p[1])))assert.equal(tipDoma(p),0)
for(const id of [2071587381,2035572061]){const p=predios.find(q=>q[0]===id);assert.ok(p,'нет дома '+id);assert.equal(tipDoma(p),5,'подтверждённый дом типа 5: '+id)}
const naz=predios.filter(p=>Math.round(p[1])===9&&(p[5]?.[0]||'').includes('Назарбаева')).map(tipDoma).filter(Boolean)
assert.ok(naz.includes(4)&&naz.includes(5),'на Назарбаева должны быть и тип 4, и тип 5')
for(const t of [1,2,3,4,5,6,7,9])assert.ok(schet[t]>0,'нет домов типа '+t)
// Тип 2 и 3 — группой в одном квартале улицы Лермонтова; тип 3 — вариант типа 2.
const gruppa=predios.filter(p=>[2,3].includes(tipDoma(p)))
for(const p of gruppa)assert.ok((p[5]?.[0]||'').includes('Лермонтова'),'тип 2/3 вне Лермонтова: '+p[0])
const centr=gruppa.find(p=>p[0]===2039717785);assert.ok(centr,'нет Лермонтова 110');assert.equal(tipDoma(centr),2,'Лермонтова 110 — тип 2')
const cc=r=>{const x=r.reduce((s,v)=>s+v[0],0)/r.length,z=r.reduce((s,v)=>s+v[1],0)/r.length;return [x,z]}
for(const p of gruppa){const [x,z]=cc(p[3]),[x0,z0]=cc(centr[3]);assert.ok(Math.hypot(x-x0,z-z0)<320,'тип 2/3 далеко от группы: '+p[0])}
for(const id of [2030287654,2030287652]){const p=predios.find(q=>q[0]===id);assert.ok(p,'нет дома '+id);assert.equal(tipDoma(p),6,'дом типа 6 у пересечения Чокина и Павлова: '+id)}
// Смесь: рядом с новыми типами остаются прежние.
assert.ok(schet[1]>schet[2]+schet[3]&&schet[4]>0)
const desyat=predios.filter(p=>Math.round(p[1])===10&&[0,1].includes(p[2])).map(tipDoma)
assert.ok(desyat.includes(0)&&desyat.includes(6),'10 этажей: часть тип 6, часть без типа')
const dvenad=predios.filter(p=>Math.round(p[1])===12&&[0,1].includes(p[2])).map(tipDoma)
assert.ok(dvenad.includes(0)&&dvenad.includes(7),'12 этажей: часть тип 7, часть без типа')
// Пример: пятиэтажка получает тип 1, торговый центр — нет.
assert.equal(tipDoma([2033043091,4,3,[[0,0],[1,0],[1,1]]]),0)
console.log('Типы домов Павлодара:',JSON.stringify(schet),'из',predios.length,'зданий')

// Тип 5: полосы идут по сетке окон (одна единица UV — один пролёт), целыми пролётами,
// каждый третий пролёт, и не попадают на пролёты с балконами.
{
 const mk=()=>{const c={width:4,height:4,style:{},addEventListener(){},removeEventListener(){}};const g=new Proxy({canvas:c,measureText:t=>({width:String(t).length*6})},{get(t,k){return k in t?t[k]:()=>{}}});c.getContext=k=>String(k).includes('webgl')?gl:g;return c}
 const gl=new Proxy({getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),getExtension:()=>null,getParameter:()=>'',getContextAttributes:()=>({}),createTexture:()=>({}),createBuffer:()=>({})},{get(t,k){if(k in t)return t[k];if(typeof k==='string'&&k===k.toUpperCase())return 1;return ()=>null}})
 globalThis.document??={createElement:mk,createElementNS:mk,querySelector:mk,addEventListener(){},body:{appendChild(){}}}
 globalThis.window??=globalThis
 globalThis.innerWidth??=1280;globalThis.innerHeight??=720;globalThis.devicePixelRatio??=1;globalThis.addEventListener??=()=>{}
 globalThis.location??={href:'http://localhost/',search:''}
 const {edificios,aspectoEdificio}=await import('../dist/edificios.js')
 const {mats}=await import('../dist/render.js')
 for(const k of ['brick','clay','cement'])mats[k]??={map:{}};mats.sonda??={}
 let vsego=0
 for(const [c,id] of [['163_162',2071587381],['164_163',2035572061]]){
  const d=JSON.parse(gunzipSync(readFileSync(new URL(c+'.bin',dir))))
  const p=d[1].find(q=>q[0]===id);assert.ok(p)
  const {estilo,serie}=aspectoEdificio(id,p[2],p[1])
  const r=p[3],cx=r.reduce((s,v)=>s+v[0],0)/r.length,cz=r.reduce((s,v)=>s+v[1],0)/r.length
  const kuski=[]
  const b={g:{userData:{}},face(m,q,col,uv){
   if(m!=='urbano'||!Array.isArray(q)||q.length!==4||!uv)return
   const col16=typeof col==="object"&&col.getHexString?parseInt(col.getHexString(),16):col
   if(Math.min(...q.map(v=>Math.hypot(v[0]-cx,v[2]-cz)))>70)return
   const y0=Math.min(...q.map(v=>v[1])),y1=Math.max(...q.map(v=>v[1]))
   if(y0<2.5||y1>32||y1-y0<8){return}
   kuski.push({v:uv[1],col:col16,u0:uv[0],u1:uv[6]})
  },box(){},rod(){}}
  edificios(b,d[1],2,[],d,null)
  for(const k of kuski){
   const lo=Math.min(k.u0,k.u1),hi=Math.max(k.u0,k.u1)
   if(hi-lo>1.001)continue
   // Кусок не пересекает границу пролёта.
   assert.ok(Math.floor(lo+1e-3)===Math.floor(hi-1e-3)||Math.abs(hi-Math.round(hi))<1e-3,'полоса режет пролёт: '+k.u0+' '+k.u1)
   if(k.col!==0x8a4636)continue
   const bay=Math.floor((lo+hi)/2)
   let rel=bay-serie*1024,dvor=0
   if(rel>=8192){dvor=1;rel-=16384}
   const modo=Math.floor(rel/256)
   const bahia=bay-(dvor?16384:0)-serie*1024-modo*256-128
   assert.notEqual(((bahia+estilo)%3+3)%3,0,'красная полоса на пролёте с балконом, дом '+id)
   vsego++
  }
 }
 assert.ok(vsego>5,'нет красных полос типа 5')
 console.log('Полосы типа 5 по сетке окон, красных кусков:',vsego)
}

// Раскрой новых типов и типа 5: куски по целым пролётам; горизонтальные разрезы только
// по линиям этажей (.16+k·шаг), у цоколя типа 3 или выше окон верхнего этажа.
{
 const {cvetDoma}=await import('../dist/casasPavlodar.js')
 const {edificios}=await import('../dist/edificios.js')
 const {mats,T}=await import('../dist/render.js')
 for(const k of ['brick','clay','cement'])mats[k]??={map:{}};mats.sonda??={}
 const obrazcy={2:['162_154',2039717785],3:['162_153',2055234844],6:['166_164',2030287654],7:['163_163',2035572084],5:['163_162',2071587381]}
 for(const [tip,c,id] of Object.entries(obrazcy).map(([t,v])=>[+t,...v])){
  const d=JSON.parse(gunzipSync(readFileSync(new URL(c+'.bin',dir))))
  const p=d[1].find(q=>q[0]===id);assert.equal(tipDoma(p),tip,'образец типа '+tip)
  const baza=new T.Color(cvetDoma(p,2)).getHexString()
  const r=p[3],cx=r.reduce((s,v)=>s+v[0],0)/r.length,cz=r.reduce((s,v)=>s+v[1],0)/r.length
  const kuski=[]
  const b={g:{userData:{}},face(m,q,col,uv){
   if(m!=='urbano'||!Array.isArray(q)||q.length!==4||!uv)return
   if(Math.min(...q.map(v=>Math.hypot(v[0]-cx,v[2]-cz)))>45)return
   const A=q[0],B=q[1],D=q[3]
   if(Math.hypot(A[0]-B[0],A[2]-B[2])>.02||B[1]-A[1]<.3)return
   kuski.push({v:uv[1],col:col&&col.getHexString?col.getHexString():col,u0:uv[0],u1:uv[6],y0:Math.min(A[1],D[1]),y1:B[1]})
  },box(){},rod(){}}
  edificios(b,d[1],2,[],d,null)
  // Стена: куски с оконной сеткой (UV около 12000+).
  const stena=kuski.filter(k=>Math.min(k.u0,k.u1)>1000&&k.y1>2)
  assert.ok(stena.length>10,'нет стен типа '+tip)
  const palitra={2:[baza,'e3bf3c','1f5a3c','3a3d40'],3:[baza,'e3bf3c','3f7350','a8322a','6e3a2c'],6:[baza,'7d3b30','c99a8c'],7:[baza,'a8503c','e8e4dc'],5:[baza,'8a4636','dbcdaf']}[tip]
  const svoi=stena.filter(k=>palitra.includes(k.col))
  const verh=Math.max(...svoi.map(k=>k.y1))
  let drobnyh=0
  for(const k of svoi){
   const lo=Math.min(k.u0,k.u1),hi=Math.max(k.u0,k.u1)
   if(hi-lo>1.001)continue
   if(!(Math.floor(lo+1e-3)===Math.floor(hi-1e-3)||Math.abs(hi-Math.round(hi))<1e-3))drobnyh++
  }
  assert.equal(drobnyh,0,'тип '+tip+': разрез внутри пролёта')
  if(tip===5){
   // Красный верхний пояс не опускается ниже alto−.27−.12·шаг.
   const krasnye=svoi.filter(k=>k.col==='8a4636'&&k.y0>verh-4)
   assert.ok(krasnye.length>0,'нет верхнего пояса типа 5')
   for(const k of krasnye)assert.ok(k.y0>=verh-.27-.12*3.14-.05||k.y1<=verh-4,'верхний пояс типа 5 режет окна: '+k.y0)
  }else{
   const cveta=new Set(svoi.map(k=>k.col))
   assert.ok(cveta.size>=2,'тип '+tip+': фасад не раскрашен '+[...cveta])
   const shag=(verh-.16-.27)/Math.round(p[1])
   let ploho=0
   for(const k of svoi)for(const y of [k.y0,k.y1]){
    if(y<1||Math.abs(y-verh)<.01)continue
    const kk=(y-.16)/shag
    const liniya=Math.abs(kk-Math.round(kk))<.03
    const cokol=tip===3&&Math.abs(y-(.16+.2*shag))<.05
    const kray=[2,6,7].includes(tip)&&y>=verh-.27-.08*shag-.05
    const vhod=Math.abs(y-2.69)<.01 // существующий разрез над входом, был и до правки
    if(!(liniya||cokol||kray||vhod))ploho++
   }
   assert.equal(ploho,0,'тип '+tip+': горизонтальный разрез не по линии этажа')
  }
  console.log('Тип '+tip+': кусков стены',svoi.length,'верх',verh.toFixed(2),'база',baza)
 }
}

// Исправления по проверке Analitik: белый верх типа 7, сплошные вертикали типа 3,
// красный парапет типов 6 и 7 выше окон. Проверяется обобщённый раскрой одной стены.
{
 const {raskroyFasad}=await import('../dist/casasPavlodar.js')
 const {T}=await import('../dist/render.js')
 const paso=3.14
 const stena=(tip,plantas,n,shirina=4)=>{
  const alto=.16+paso*plantas+.27,L=n*shirina,color=new T.Color(0xe6e5df)
  const out=[]
  const b={face(m,q,c,uv){out.push({q,c:c.getHexString(),u0:uv[0],u1:uv[6],y0:q[0][1],y1:q[1][1]})}}
  const base=new T.Color(0xe6e5df)
  const ring=[[0,0],[L,0],[L,-12],[0,-12]]
  const snyat=raskroyFasad(b,base,alto,paso,0,0,tip,ring)
  b.face('urbano',[[0,-.361,0],[0,alto,0],[L,alto,0],[L,-.361,0]],base,[128,10000,128,10000+plantas,128+n,10000+plantas,128+n,10000])
  snyat()
  return {out,alto}
 }
 for(const plantas of [9,10,12])for(const tip of plantas===12?[7]:[6]){
  const {out,alto}=stena(tip,plantas,12)
  const par=alto-.27-.08*paso,krasnyy=tip===6?'7d3b30':'a8503c'
  assert.ok(par>.16+(plantas-1+.894)*paso,'парапет выше окон')
  const verh=out.filter(k=>Math.abs(k.q[1][1]-alto)<1e-6)
  assert.equal(verh.length,12)
  for(const k of verh){assert.ok(Math.abs(k.y0-par)<1e-6,'парапет типа '+tip+' на '+plantas+' этажах');assert.equal(k.c,krasnyy)}
 }
 for(const n of [3,4,6,12,20]){
  const {out,alto}=stena(7,12,n)
  let kirpich=0,vsego=0
  for(const k of out){
   if(k.y1<=.16+3*paso+.01)continue
   if(k.y0>=alto-.27-.08*paso-.01)continue
   const sh=k.q[3][0]-k.q[0][0]
   vsego+=sh
   if(k.c==='a8503c'){
    kirpich+=sh
    const bay=Math.floor((k.u0+k.u1)/2)-128
    assert.ok(n>=8||bay===3,'тип 7: на короткой стене углы не кирпичные')
   }
  }
  assert.ok(kirpich/vsego<.4,'тип 7: верх преимущественно белый, пролётов '+n)
 }
 {
  const {out}=stena(3,5,16)
  const stolbcy=new Map()
  for(const k of out){
   if(k.y0>=.16+paso-.01){
    if(!stolbcy.has(k.u0))stolbcy.set(k.u0,new Set())
    stolbcy.get(k.u0).add(k.c)
   }else if(k.y0>=.16+.2*paso-.01)assert.equal(k.c,'a8322a','тип 3: красные магазины внизу')
  }
  const cveta=new Set()
  for(const [u,set] of stolbcy){assert.equal(set.size,1,'тип 3: вертикаль сплошная, пролёт '+u);for(const c of set)cveta.add(c)}
  for(const c of ['e6e5df','e3bf3c','3f7350'])assert.ok(cveta.has(c),'тип 3: нет цвета '+c)
  const torec=stena(3,5,3,4).out.filter(k=>k.y0>=.16+paso-.01)
  const belyy=torec.filter(k=>k.c==='e6e5df').reduce((s,k)=>s+k.q[3][0]-k.q[0][0],0)
  const ves=torec.reduce((s,k)=>s+k.q[3][0]-k.q[0][0],0)
  assert.ok(belyy/ves>.5,'тип 3: торец преимущественно белый')
  assert.ok(torec.some(k=>k.c==='e3bf3c'),'тип 3: жёлтые вертикали на торце')
  assert.ok(torec.every(k=>k.c==='e6e5df'||k.c==='e3bf3c'))
  const dva=stena(2,5,16).out.filter(k=>k.y0>=.16+paso-.01&&k.y1<.16+5*paso-.08*paso)
  const po=new Map()
  for(const k of dva){if(!po.has(k.u0))po.set(k.u0,new Set());po.get(k.u0).add(k.c)}
  assert.ok([...po.values()].some(set=>set.has('e3bf3c')&&set.has('1f5a3c')),'тип 2: сохранены чередующиеся вставки')
 }
}

// Тип 7 вдали: светлый тёплый тон, близкий к среднему цвету ближнего фасада.
{
 const {cvetDoma}=await import('../dist/casasPavlodar.js')
 const {T}=await import('../dist/render.js')
 let n=0
 for(const p of predios){
  if(tipDoma(p)!==7)continue
  const c=cvetDoma(p),kr=c>>16,ze=c>>8&255,si=c&255
  assert.ok(kr>=190&&ze>=175&&si>=165&&kr>=ze&&ze>=si,'тип 7: светлый дальний цвет, дом '+p[0]+' '+new T.Color(c).getHexString())
  const blizko=cvetDoma(p,2)
  assert.ok((blizko>>16)<200&&(blizko&255)<100,'тип 7: вблизи прежний кирпичный базовый цвет')
  n++
 }
 assert.ok(n>0)
}
