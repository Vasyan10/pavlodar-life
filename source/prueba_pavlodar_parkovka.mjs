// Проверка отдельного слоя парковок Павлодара (dist/pavlodar-parking/).
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {postroitParkovku,enPoligono,distSeg,ploshchad,vnutrenniy,polosyTrotuarov} from '../dist/parkovkaGeometriya.js'

const base=new URL('../dist/pavlodar-parking/',import.meta.url)
const indice=JSON.parse(readFileSync(new URL('indice.json',base),'utf8'))
assert.equal(indice.version,1)
assert.ok(indice.lots.length>34&&indice.lots.length<=150,'нужно добавить площадки, всего не более 150')
for(const id of [169862099, 169862101, 171585068, 339315867, 355267625, 356710982, 390812398, 390812399, 390812400, 390854383, 397806024, 420886897, 436113607, 436114647, 532002360, 605260807, 842201402, 1175259282, 1466527144, 1466980279, 1476427773, 1505852964, 1533313035, 1533348885, 1538316838, 1538460595, 1562190053, 1562190095, 1562190180, 1562190185, 1562255744, 1563004099, 1579660095, 1594540167])
 assert.ok(indice.lots.includes(id),'потеряна прежняя площадка '+id)
assert.equal(new Set(indice.lots).size,indice.lots.length,'повторяющиеся площадки')
for(const id of [355267625,436113607,436114647,842201402,356710982,1175259282,1533313035,1538316838,1533348885])
 assert.ok(indice.lots.includes(id),'потеряна площадка первой очереди '+id)
assert.ok(!indice.lots.includes(1173381673),'площадка у City Centre в основном на тротуаре')
const source=JSON.parse(gunzipSync(readFileSync(new URL('../map-source/pavlodar_osm_parking.json.gz',import.meta.url))))
const tags=new Map(source.elements.map(e=>[e.id,e.tags||{}]))

const js=readFileSync(new URL('../dist/parkovkaPavlodar.js',import.meta.url),'utf8')
assert.match(js,/altura\(/)
const hook=readFileSync(new URL('../dist/pavlodarCiudad.js',import.meta.url),'utf8')
assert.match(hook,/prepararParkovku/)
assert.match(hook,/montirovatParkovku/)

const dir=new URL('../dist/pavlodar/',import.meta.url)
const cells=new Map()
for(const name of readdirSync(dir)){
 if(!name.endsWith('.bin')||name==='atlas.bin')continue
 cells.set(name.slice(0,-4),JSON.parse(gunzipSync(readFileSync(new URL(name,dir))).toString('utf8')))
}
const bounds=p=>[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))]
const overlaps=(a,b,m=0)=>!(a[2]+m<b[0]||b[2]+m<a[0]||a[3]+m<b[1]||b[3]+m<a[1])
const centroid=p=>{
 let a=0,x=0,z=0
 const o=p[0]
 for(let i=0;i<p.length;i++){
  const u=p[i],v=p[(i+1)%p.length]
  const c=(u[0]-o[0])*(v[1]-o[1])-(v[0]-o[0])*(u[1]-o[1])
  a+=c;x+=(u[0]+v[0]-2*o[0])*c;z+=(u[1]+v[1]-2*o[1])*c
 }
 return Math.abs(a)<1e-9?o:[o[0]+x/(3*a),o[1]+z/(3*a)]
}
const distance=(x,z,pts)=>{
 let m=Infinity
 for(let i=1;i<pts.length;i++)m=Math.min(m,distSeg(x,z,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]))
 return m
}

const lots=[]
for(const [id,hash] of Object.entries(indice.cells)){
 const raw=readFileSync(new URL(id+'.json',base))
 assert.equal(createHash('sha256').update(raw).digest('hex').slice(0,10),hash,'хэш не совпал для '+id)
 const data=JSON.parse(raw.toString('utf8'))
 const d=cells.get(id)
 assert.ok(d,'нет клетки '+id)
 for(const lot of data.lots||[]){
  assert.ok(Array.isArray(lot.poly)&&lot.poly.length>=3,'нет контура '+lot.id)
  const t=tags.get(lot.id)
  assert.equal(t?.amenity,'parking')
  assert.ok(!['street_side','lane','on_street','on_kerb','half_on_kerb','underground','multi-storey'].includes(t.parking),'не отдельная наземная площадка '+lot.id)
  const B=bounds(lot.poly)
  const roads=[],buildings=[],walks=[]
  const [ci,cj]=id.split('_').map(Number)
  for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){
   const c=cells.get(i+'_'+j)
   if(!c)continue
   for(const v of c[0]||[])if(v[3]?.length>=2&&overlaps(bounds(v[3]),B,v[0]/100+1))roads.push(v)
   for(const b of c[1]||[])if(b[3]?.length>=3&&overlaps(bounds(b[3]),B,1))buildings.push(b[3])
   for(const w of c[4]||[])if(w.length>=3&&overlaps(bounds(w),B,1))walks.push(w)
   for(const z of c[2]||[])if(z[0]===5&&z[1].length>=3&&overlaps(bounds(z[1]),B,1))walks.push(z[1])
  }
  if(lot.bordyury)for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){
   const c=cells.get(i+'_'+j)
   for(const line of c?.[4]||[])for(const w of polosyTrotuarov(line))
    if(overlaps(bounds(w),B,1))walks.push(w)
  }
  const r=postroitParkovku(lot,d)
  const area=r.asfalt.reduce((s,p)=>s+Math.abs(ploshchad(p)),0)
  assert.ok(area>=80,'мало асфальта у '+lot.id+': '+area)
  // На двух прежних площадках почти всё занято проездами и тротуарами: там нет места для полных линий.
  const bezMesta=[390812398,605260807]
  if(!bezMesta.includes(lot.id))assert.ok(r.linii.length>=3,'мало видимой разметки у '+lot.id+': '+r.linii.length)
  assert.equal(lot.rovnaya,true,'нет единой разметки у '+lot.id)
  assert.equal(r.linii.length,lot.lines.length,'разметка обрезана при загрузке '+lot.id)
  for(const l of r.linii){
   assert.ok(Math.abs(Math.hypot(l[2]-l[0],l[3]-l[1])-5)<.02,'неодинаковая глубина места '+lot.id)
   assert.ok(r.linii.some(q=>q!==l&&Math.abs(Math.hypot(l[0]-q[0],l[1]-q[1])-2.7)<.15&&Math.abs(Math.hypot(l[2]-q[2],l[3]-q[3])-2.7)<.15),'одиночная линия '+lot.id)
  }

  for(const [layer,polys] of [['асфальт',r.asfalt],['разметка',r.razmetka]]){
   for(const p of polys){
    const samples=[centroid(p),...p.slice(0,-2).map((_,i)=>centroid([p[0],p[i+1],p[i+2]]))]
    for(const [x,z] of samples){
     const onEdge=lot.poly.some((a,i)=>{const b=lot.poly[(i+1)%lot.poly.length];return distSeg(x,z,a[0],a[1],b[0],b[1])<.001})
      assert.ok(enPoligono(x,z,lot.poly)||onEdge,layer+' вне площадки '+lot.id)
     for(const b of buildings)assert.ok(!enPoligono(x,z,b),layer+' в здании '+lot.id)
     for(const w of walks){
      if(layer==='асфальт'&&roads.some(v=>v[2]==='Проезд'&&v[1]<=1&&distance(x,z,v[3])<=(v[0]/100+.2)/Math.cos(Math.PI/12)+.01))continue
      if(enPoligono(x,z,w)){
       const near=w.some((a,i)=>{const b=w[(i+1)%w.length];return distSeg(x,z,a[0],a[1],b[0],b[1])<.01});
       assert.ok(near,layer+' на тротуаре '+lot.id);
      }
     }
     for(const v of roads){
      // Названные улицы всегда остаются свободными.
      if(v[2]==='Проезд'&&layer==='асфальт')continue
      assert.ok(distance(x,z,v[3])>=v[0]/100-.01,layer+' на дороге '+v[2]+' у '+lot.id)
     }
    }
   }
  }
  lots.push(lot)
 }
}
assert.deepEqual(lots.map(l=>l.id).sort(),indice.lots.slice().sort())
assert.equal(lots.filter(l=>l.bordyury).length,lots.length,'на всех площадках должны вырезаться тротуары вдоль бордюров')
for(const l of lots)assert.ok(!['private','no'].includes(tags.get(l.id).access),'закрытая площадка '+l.id)

// Край дороги задаёт полосу тротуара, а не замыкается в многоугольник.
const curbLot={id:2,bordyury:true,poly:[[0,0],[30,0],[30,30],[0,30]],lines:[[4,0.5,4,8],[20,2,20,7]]}
const curb=postroitParkovku(curbLot,[[],[],[],[],[[[1,3],[29,3]]]])
const curbHas=(x,z)=>curb.asfalt.some(p=>enPoligono(x,z,p))
assert.ok(curbHas(10,1),'до бордюра площадка свободна')
assert.ok(!curbHas(10,4),'тротуар за бордюром вырезан')
assert.ok(curbHas(10,6),'после тротуара площадка свободна')
for(const p of curb.razmetka)for(const [x,z] of p)
 assert.ok(!(x>1&&x<29&&z>3.01&&z<5.56),'разметка на тротуаре у бордюра')

// Внутренний проезд покрывается асфальтом, но разметка на него не заходит.
const testLot={id:1,poly:[[0,0],[30,0],[30,30],[0,30]],lines:[[4,2,4,7],[4,14,4,18],[20,2,20,7],[27,20,29,25]]}
const aisle=[200,1,'Проезд',[[-5,16],[35,16]],0,null,0,2]
const street=[200,2,'улица Тестовая',[[22,-5],[22,35]],0,null,0,2]
const td=[
 [aisle,street],
 [[1,1,0,[[10,20],[14,20],[14,24],[10,24]]]],
 [],[],
 [[[1,26],[8,26],[8,29],[1,29]]]
]
assert.ok(vnutrenniy(aisle,testLot.poly))
assert.ok(!vnutrenniy(street,testLot.poly))
const test=postroitParkovku(testLot,td)
const has=(x,z)=>test.asfalt.some(p=>enPoligono(x,z,p))
assert.ok(has(15,16),'внутренний проезд без асфальта')
assert.ok(!has(22,10),'асфальт на проезжей части')
assert.ok(!has(12,22),'асфальт в здании')
assert.ok(!has(4,27),'асфальт на тротуаре')
assert.ok(test.linii.some(l=>l[0]===4&&l[1]===2))
assert.ok(!test.linii.some(l=>l[0]===4&&l[1]===14))
console.log('OK parkovka:',lots.length,'площадок,',lots.reduce((n,l)=>n+l.lines.length,0),'линий по 5 м')
