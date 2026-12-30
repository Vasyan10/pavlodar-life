// Жилые дома Павлодара, первая партия: выбор типа устойчив, совпадает с этажностью, исключения соблюдены.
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
const schet={1:0,4:0,5:0,9:0}
for(const p of predios){
 const tip=tipDoma(p),plantas=Math.round(p[1])
 assert.equal(tipDoma(p),tip,'выбор типа должен быть устойчивым')
 assert.equal(tipDoma(JSON.parse(JSON.stringify(p))),tip,'выбор типа не зависит от порядка обхода')
 if(!tip)continue
 schet[tip]++
 if(tip===1)assert.equal(plantas,5)
 if(tip===4||tip===5)assert.equal(plantas,9)
 if(tip===9)assert.equal(plantas,1)
 if(tip===5)assert.ok((p[5]?.[0]||'').includes('Назарбаева'),'тип 5 только вдоль Назарбаева')
 assert.ok(!osobye.has(p[0]),'HITOS не перекрашивается: '+p[0])
 assert.ok(!sArkoy(p[0]),'здание с аркой не перекрашивается: '+p[0])
 assert.ok([0,1,5].includes(p[2]),'профиль '+p[2])
}
// Дома другой этажности остаются как есть.
for(const p of predios)if(![1,5,9].includes(Math.round(p[1])))assert.equal(tipDoma(p),0)
for(const id of [2071587381,2035572061]){const p=predios.find(q=>q[0]===id);assert.ok(p,'нет дома '+id);assert.equal(tipDoma(p),5,'подтверждённый дом типа 5: '+id)}
const naz=predios.filter(p=>Math.round(p[1])===9&&(p[5]?.[0]||'').includes('Назарбаева')).map(tipDoma).filter(Boolean)
assert.ok(naz.includes(4)&&naz.includes(5),'на Назарбаева должны быть и тип 4, и тип 5')
for(const t of [1,4,5,9])assert.ok(schet[t]>0,'нет домов типа '+t)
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
   kuski.push({col:col16,u0:uv[0],u1:uv[6]})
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
