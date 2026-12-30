// Арки зданий Павлодара: каждый проём привязан к своему зданию (полный osm id + точка проёма),
// лежит на контуре здания, проходит его насквозь и не уже дороги, которая через него идёт.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {ARCOS,ARCOS_OSM} from '../dist/arcosDatos.js'
import {arkiZdaniya,chastiBezArok,vProezdeArki,risovatNutroArok} from '../dist/arcos.js'

const dir=new URL('../dist/pavlodar/',import.meta.url)
const zdaniya=[]
for(const f of readdirSync(dir)){
 if(!f.endsWith('.bin')||f==='atlas.bin')continue
 let b=readFileSync(new URL(f,dir));if(b[0]===0x1f)b=gunzipSync(b)
 for(const p of JSON.parse(b)[1])zdaniya.push({id:p[0],ring:p[3]})
}
function vnutri(ring,x,z){
 let s=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],c=ring[j]
  if((a[1]>z)!==(c[1]>z)&&x<(c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])s=!s
 }
 return s
}
// Расстояние от точки до контура.
function doKontura(ring,x,z){
 let d=Infinity
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz||1
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2))
  d=Math.min(d,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))
 }
 return d
}
const vnutriKuskov=(kuski,x,z)=>kuski.some(k=>vnutri(k,x,z))

assert.ok(ARCOS_OSM?.data&&/ODbL/.test(ARCOS_OSM.licenziya)&&/OpenStreetMap/.test(ARCOS_OSM.avtorstvo),'нет даты выгрузки OSM или указания ODbL')
let proemov=0,podtv=0
const klyuchi=new Set()
for(const a of ARCOS){
 assert.ok(Number.isInteger(a.osm)&&a.osm>0,'плохой osm id здания')
 const base=2000000000+a.osm%100000000
 for(const q of a.p){
  proemov++
  const metka=`здание osm ${a.osm} (${a.addr}), дорога ${q.via}`
  assert.ok(['подтверждена','предположительная'].includes(q.status),'нет отметки подтверждения: '+metka)
  if(q.status==='подтверждена')podtv++
  const key=a.osm+':'+q.centrum.join(',')
  assert.ok(!klyuchi.has(key),'повтор проёма: '+metka);klyuchi.add(key)
  // Здание: игровой id от базового до базового+20, точка проёма внутри контура.
  const svoi=zdaniya.filter(z=>z.id>=base&&z.id<=base+20&&vnutri(z.ring,q.centrum[0],q.centrum[1]))
  assert.equal(svoi.length,1,`проём не на своём здании (${svoi.length}): `+metka)
  const ring=svoi[0].ring
  // Проём насквозь: оба конца оси снаружи здания, середина внутри.
  const [A,B]=q.eje
  assert.ok(!vnutri(ring,A[0],A[1])&&!vnutri(ring,B[0],B[1]),'ось проёма не выходит из здания: '+metka)
  assert.ok(vnutri(ring,(A[0]+B[0])/2,(A[1]+B[1])/2),'середина проёма вне здания: '+metka)
  // Проём лежит на здании: заметная часть прямоугольника внутри контура.
  const cx=q.poly.reduce((s,p)=>s+p[0],0)/q.poly.length,cz=q.poly.reduce((s,p)=>s+p[1],0)/q.poly.length
  let v=0,n=0
  for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
   const x=cx+(q.poly[0][0]-cx)*0+0, u=i/10, w=j/10
   const px=(1-u)*(1-w)*q.poly[0][0]+u*(1-w)*q.poly[1][0]+u*w*q.poly[2][0]+(1-u)*w*q.poly[3][0]
   const pz=(1-u)*(1-w)*q.poly[0][1]+u*(1-w)*q.poly[1][1]+u*w*q.poly[2][1]+(1-u)*w*q.poly[3][1]
   n++; if(vnutri(ring,px,pz))v++
  }
  assert.ok(v/n>=0.3,`проём вне контура здания (${(v/n).toFixed(2)}): `+metka)
  // Ширина: не уже дороги.
  const shirina=Math.min(...q.poly.map((p,i)=>{const r=q.poly[(i+1)%4];return Math.hypot(r[0]-p[0],r[1]-p[1])}))
  assert.ok(q.doroga>0,'нет ширины дороги: '+metka)
  assert.ok(shirina>=q.doroga-0.01&&q.ancho>=q.doroga-0.01,`проём уже дороги (${shirina.toFixed(2)} < ${q.doroga}): `+metka)
  // Столкновения: вдоль оси внутри здания свободно, рядом со стеной проёма — стена.
  const kuski=chastiBezArok(svoi[0].id,ring)
  assert.ok(kuski&&kuski.length>=2,'контур здания не разделён проёмом: '+metka)
  const L=Math.hypot(B[0]-A[0],B[1]-A[1]),ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L
  for(let t=0;t<=1.0001;t+=0.05){
   const x=A[0]+(B[0]-A[0])*t,z=A[1]+(B[1]-A[1])*t
   if(vnutri(ring,x,z))assert.ok(!vnutriKuskov(kuski,x,z),'столкновение внутри проёма: '+metka)
  }
  const nx=-uz,nz=ux,mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2
  for(const s of [-1,1]){
   const x=mx+s*nx*(shirina/2+0.6),z=mz+s*nz*(shirina/2+0.6)
   if(vnutri(ring,x,z)&&doKontura(ring,x,z)>0.3)assert.ok(vnutriKuskov(kuski,x,z),'стена рядом с проёмом не держит: '+metka)
  }
 }
}
// Ни одно здание не получает чужую арку: число зданий с арками.
const sArkoy=zdaniya.filter(z=>arkiZdaniya(z.id,z.ring)).length
assert.equal(sArkoy,ARCOS.length,`зданий с арками ${sArkoy}, в данных ${ARCOS.length}`)
console.log(`Pavlodar arcos: ${proemov} проёмов в ${ARCOS.length} зданиях, подтверждено OSM ${podtv}, предположительных ${proemov-podtv}`)

// Машины не должны стоять в проезде арки и на подходе: у Сатпаева 253
// предложенная при старте машина перекрывала восточный выезд 1190766161.
assert.equal(vProezdeArki(40171.5,42013.7),true,'машина у восточного выезда 1190766161 не считается проездом')
assert.equal(vProezdeArki(40172.59,42012.53),true,'точка остановки обратного прохода 1190766161 вне проезда')
assert.equal(vProezdeArki(40170.25,42011.97),true,'точка остановки прямого прохода 1190766161 вне проезда')
assert.equal(vProezdeArki(40226.13,42201.57),true,'точка остановки 1194684611 вне проезда')
assert.equal(vProezdeArki(40000,40000),false,'точка появления ошибочно считается проездом арки')
console.log('Pavlodar arcos: коридор проезда закрыт для стоящих машин')

// Потолок проёма не должен выходить за контур здания: прямоугольник проёма
// длиннее дома и раньше торчал плитой перед фасадом (Сатпаева 37 и 43).
function ploshadGrani(pts){
 let s=0
 for(let i=1;i<pts.length-1;i++)s+=Math.abs((pts[i][0]-pts[0][0])*(pts[i+1][2]-pts[0][2])-(pts[i][2]-pts[0][2])*(pts[i+1][0]-pts[0][0]))
 return s/2
}
let potolkov=0, snaruzhi=0
for(const z of zdaniya){
 const arki=arkiZdaniya(z.id,z.ring)
 if(!arki)continue
 const grani=[]
 risovatNutroArok({face(m,pts){grani.push(pts)}},[[z.id,0,0,z.ring]])
 const vysoty=arki.map(a=>a.h)
 let ploshad=0
 for(const pts of grani){
  if(!pts.every(v=>Math.abs(v[1]-pts[0][1])<1e-6))continue
  if(!vysoty.some(h=>Math.abs(pts[0][1]-h)<1e-6))continue
  potolkov++
  ploshad+=ploshadGrani(pts)
  const cx=pts.reduce((s,v)=>s+v[0],0)/pts.length, cz=pts.reduce((s,v)=>s+v[2],0)/pts.length
  for(const [x,zz] of [...pts.map(v=>[v[0],v[2]]),[cx,cz]]){
   if(!vnutri(z.ring,x,zz)&&doKontura(z.ring,x,zz)>0.03)snaruzhi++
  }
 }
 assert.ok(ploshad>1,'нет потолка проёма у здания '+z.id)
}
assert.equal(snaruzhi,0,'потолок арки выходит за контур здания: '+snaruzhi)
assert.ok(potolkov>=ARCOS.length,'потолков меньше, чем зданий с арками')
console.log(`Pavlodar arcos: потолки проёмов внутри контура, граней ${potolkov}`)

// Без копланарных дубликатов (solid уже DoubleSide), потолок треугольниками вниз,
// боковые стены — по оси проезда (Назарбаева 20 не замурована, у Сатпаева 253 / Толстого 68 / М. Жусупа 40 обе стены).
import {obrezatArki} from '../dist/arcos.js'
const proveritObeSteny=new Map([
 [169855919,2], // Назарбаева 20 (глубина < ширины)
 [359207688,6], // Сатпаева 253 (3 проёма -> 6 стен)
 [16196328,2],  // Толстого 68
 [333042366,2], // Машхура Жусупа 40
 [536024346,2], // Сатпаева 37
])
let dubli=0, stenVsego=0
for(const z of zdaniya){
 const arki=arkiZdaniya(z.id,z.ring)
 if(!arki)continue
 const grani=[]
 risovatNutroArok({face(m,pts,c){grani.push({m,pts,c})}},[[z.id,0,0,z.ring]],0x90a098)
 const seen=new Set()
 let sten=0
 for(const {pts,c} of grani){
  assert.ok(pts.length===3||pts.length===4,'грань проёма не треугольник и не четырёхугольник: '+z.id)
  const cx=(pts.reduce((s,v)=>s+v[0],0)/pts.length).toFixed(2)
  const cy=(pts.reduce((s,v)=>s+v[1],0)/pts.length).toFixed(2)
  const cz=(pts.reduce((s,v)=>s+v[2],0)/pts.length).toFixed(2)
  const key=cx+','+cy+','+cz
  if(seen.has(key))dubli++
  seen.add(key)
  const goriz=pts.every(v=>Math.abs(v[1]-pts[0][1])<1e-6)
  if(goriz){
   assert.equal(pts.length,3,'потолок должен быть треугольником для local.face: '+z.id)
   const [a,c1,c2]=pts
   const ny=(c1[2]-a[2])*(c2[0]-a[0])-(c1[0]-a[0])*(c2[2]-a[2])
   assert.ok(ny<=0,'нормаль потолка не направлена вниз: '+z.id)
  }else{
   assert.equal(pts.length,4,'боковая стена не четырёхугольник: '+z.id)
   const minY=Math.min(...pts.map(v=>v[1]))
   assert.ok(minY<0,'боковая стена не уходит ниже нуля: '+z.id)
   sten++;stenVsego++
  }
  assert.notEqual(c,0xb9b0a2,'цвет стены не взят от фасада: '+z.id)
  assert.notEqual(c,0x8f887c,'цвет потолка не взят от фасада: '+z.id)
 }
 for(const [osm,ozh] of proveritObeSteny){
  const base=2000000000+osm%100000000
  if(z.id>=base&&z.id<=base+20)assert.equal(sten,ozh,`число боковых стен у osm ${osm}: ${sten} != ${ozh}`)
 }
}
assert.equal(dubli,0,'копланарные дубликаты граней в арках: '+dubli)
// obrezatArki запоминает цвет фасада
{
 const rez=obrezatArki({face(){}},[arkiZdaniya(2036024346,zdaniya.find(z=>z.id===2036024346).ring)])
 rez.face('urbano',[[0,0,0],[0,10,0],[5,10,0],[5,0,0]],{getHex:()=>0x8899aa},[0,0,0,1,1,1,1,0])
 assert.equal(rez.cvet(),0x8899aa,'obrezatArki не запомнил цвет фасада')
}
console.log(`Pavlodar arcos: без копланарных дубликатов, боковых стен ${stenVsego}, цвет фасада подхватывается`)
