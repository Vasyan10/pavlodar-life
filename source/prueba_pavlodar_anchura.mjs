// Anchura de calles del centro: nunca más estrechas que main, carriles de datos = carriles del juego,
// ningún edificio nuevo bajo la calzada, Назарбаева igual que en main (3 por sentido en la calzada principal; los enlaces conservan su anchura).
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {numeroCarriles} from '../dist/demarcacion.js'
import {pisados} from './pavlodar/anchura_base.mjs'
const dir=new URL('../dist/pavlodar/',import.meta.url)
const base=JSON.parse(gunzipSync(readFileSync(new URL('../map-source/pavlodar_width_base.json.gz',import.meta.url))))
const datos=new Map(readdirSync(dir).filter(f=>f.endsWith('.bin')&&f!=='atlas.bin').map(f=>[f.slice(0,-4),JSON.parse(gunzipSync(readFileSync(new URL(f,dir))))]))
assert.equal(datos.size,Object.keys(base.anchos).length,'conjunto de celdas')
let anchas=0,naz=0
for(const [id,d] of datos){
 const antes=base.anchos[id];assert.ok(antes,'celda nueva '+id)
 assert.equal(d[0].length,antes.length,'número de tramos en '+id)
 d[0].forEach(([w,tipo,nombre,,unico,,,n],k)=>{
  assert.ok(w>=antes[k],'calle más estrecha que en main: '+id+' '+nombre+' '+antes[k]+' -> '+w)
  if(w>antes[k])anchas++
  assert.equal(numeroCarriles(w/100,tipo),n,'carriles de datos distintos del juego: '+id+' '+nombre)
  if(/Назарбаев/i.test(nombre)){naz++;assert.equal(w,antes[k],'Назарбаева no cambia: '+id);if(w>=528)assert.equal(n,unico?3:6,'Назарбаева: tres carriles por sentido')}
 })
}
const tabla=readFileSync(new URL('../map-source/pavlodar_center_width.csv',import.meta.url),'utf8').trim().split('\n').slice(1)
assert.ok(tabla.length>0)
for(const fila of tabla){const [,,carriles,mitad]=fila.split(',');assert.equal(Number(mitad),Number(carriles)*1.76)}
const antes=new Set(base.pisados),nuevos=[...pisados(datos)].filter(b=>!antes.has(b))
assert.deepEqual(nuevos,[],'calzada sobre edificios fuera de la base')
assert.ok(anchas>0,'la tabla de anchuras no se aplicó')
console.log('Anchura Pavlodar: '+anchas+' tramos más anchos, ninguno más estrecho; carriles coherentes; '+naz+' tramos de Назарбаева sin cambios; '+antes.size+' edificios pisados ya en main, 0 nuevos')
// Переходы через улицу Академика Сатпаева у Кривенко: узлы OSM 14048805657 и 6623534557 сохранены.
{
 
 const leerCelda=id=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 const celda=leerCelda('156_157')
 const pasos=(celda[7]||[]).filter(([x,z])=>Math.hypot(x-39974.36,z-39980.6)<.3||Math.hypot(x-39975.85,z-40009.2)<.3)
 assert.equal(pasos.length,2,'на Сатпаева у Кривенко должно быть два перехода OSM')
 const osm=[[39974.4,39980.6],[39975.9,40009.2]]
 for(const [x,z] of osm)assert.ok(pasos.some(([px,pz])=>Math.hypot(px-x,pz-z)<.3),'нет перехода OSM у '+x+', '+z)
 const via=celda[0].find(v=>v[2]&&v[2].includes('Сатпаева'))
 for(const [x,z,a,w] of pasos){
  assert.ok(Math.abs(a)<=3.15,'угол перехода должен быть в радианах')
  assert.ok(w>2&&w<15,'полуширина перехода должна быть в метрах')
  assert.equal(w,via[0]/100,'полуширина перехода должна совпадать с дорогой')
  let mejor=null
  const r=via[3]
  for(let i=1;i<r.length;i++){
   const p=r[i-1],q=r[i],dx=q[0]-p[0],dz=q[1]-p[1]
   const t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz||1)))
   const dist=Math.hypot(x-p[0]-t*dx,z-p[1]-t*dz)
   if(!mejor||dist<mejor.dist)mejor={dist,ang:Math.atan2(dz,dx)}
  }
  assert.ok(mejor.dist<.2,'переход не на оси Сатпаева')
  assert.ok(Math.abs(a-mejor.ang)<=0.03,'угол перехода не вдоль оси дороги')
 }
}
// Сатпаева от Кривенко до Естая: полуширина 9,68 м и 6 полос.
{
 const leerCelda=id=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 let n=0
 for(const id of ['156_157','156_158'])for(const v of leerCelda(id)[0])if(v[2]&&v[2].includes('Сатпаева')&&v[0]===968){assert.equal(v[7],6,'Сатпаева: ожидается 6 полос');n++}
 assert.equal(n,2,'участок Сатпаева Кривенко–Естай не расширен')
 for(const id of ['156_156','156_158'])for(const v of leerCelda(id)[0])if(v[2]&&v[2].includes('Сатпаева')&&v[0]!==968)assert.equal(v[7],4,'соседний участок Сатпаева изменился')
}

// Наземные переходы OSM по всему городу (source/pavlodar/cruces.py): слой d[7] = [x, z, угол оси дороги в радианах, полуширина в метрах].
{
 const leerCelda=id=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 const osm=JSON.parse(gunzipSync(readFileSync(new URL('../map-source/pavlodar_osm_crossings.json.gz',import.meta.url))))
 const X=lon=>40000+(lon-76.9414)*68099.01528572946, Z=lat=>40000-(lat-52.2845)*111320
 const все=[]
 for(const id of datos.keys())for(const c of leerCelda(id)[7]||[])все.push({id,c})
 assert.ok(все.length>=500,'переходов по городу слишком мало: '+все.length)
 assert.ok(new Set(все.map(q=>q.id)).size>=150,'переходы должны быть по всему городу')
 for(const [x,z] of [[39974.36,39980.6],[39975.85,40009.2]])assert.ok(все.some(q=>q.c[0]===x&&q.c[1]===z),'пропал переход PR №53 у '+x+', '+z)
 const дороги=[]
 for(const [id,d] of datos)for(const v of d[0])if(v[3]&&v[3].length>1)дороги.push(v)
 const разница=(a,b)=>{let d=Math.abs(a-b)%(2*Math.PI);if(d>Math.PI)d=2*Math.PI-d;return Math.min(d,Math.PI-d)}
 let максНаКлетку=0
 const поКлеткам=new Map()
 for(const {id,c} of все){
  поКлеткам.set(id,(поКлеткам.get(id)||0)+1)
  assert.equal(c.length,4,'формат перехода '+id)
  const [x,z,a,w]=c
  assert.ok([x,z,a,w].every(Number.isFinite),'нечисловой переход '+id)
  assert.ok(Math.abs(a)<=Math.PI+1e-6,'угол перехода должен быть в радианах: '+id)
  assert.ok(w>=1.76&&w<=12,'полуширина перехода должна быть в метрах: '+id+' '+w)
  const ci=Math.floor((x+128)/256),cj=Math.floor((z+243)/256)
  assert.equal(id,ci+'_'+cj,'переход записан не в свою клетку: '+id)
  let лучший=null
  for(const v of дороги){
   const r=v[3]
   for(let i=1;i<r.length;i++){
    const p=r[i-1],q=r[i],dx=q[0]-p[0],dz=q[1]-p[1],l2=dx*dx+dz*dz
    if(!l2)continue
    const t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/l2))
    const dist=Math.hypot(x-p[0]-t*dx,z-p[1]-t*dz)
    if(dist<.3){
     // Направление оси у самой точки: между точками в 2 м до и после неё вдоль линии, как при записи.
     const вдоль=(от,шаг)=>{let ост=2,k=от-шаг,px=p[0]+t*dx,pz=p[1]+t*dz;while(true){const kk=k+шаг;if(kk<0||kk>=r.length)return [px,pz];const dd=Math.hypot(r[kk][0]-px,r[kk][1]-pz);if(dd>=ост){const f=ост/(dd||1);return [px+(r[kk][0]-px)*f,pz+(r[kk][1]-pz)*f]}ост-=dd;px=r[kk][0];pz=r[kk][1];k=kk}}
     const назад=вдоль(i-1,-1),вперёд=вдоль(i,1)
     const ang=Math.atan2(вперёд[1]-назад[1],вперёд[0]-назад[0])
     if(!лучший||(Math.abs(v[0]/100-w)<1e-9&&разница(a,ang)<разница(a,лучший.ang))||(Math.abs(лучший.w-w)>1e-9&&Math.abs(v[0]/100-w)<Math.abs(лучший.w-w)))лучший={dist,w:v[0]/100,ang}
    }
   }
  }
  assert.ok(лучший,'переход не на оси проезжей дороги: '+id+' '+x+', '+z)
  assert.equal(w,лучший.w,'полуширина перехода не совпадает с дорогой: '+id+' '+x+', '+z)
  assert.ok(разница(a,лучший.ang)<=0.03,'угол перехода не вдоль оси дороги: '+id+' '+x+', '+z)
 }
 for(const n of поКлеткам.values())максНаКлетку=Math.max(максНаКлетку,n)
 assert.ok(максНаКлетку<=40,'слишком много переходов в одной клетке: '+максНаКлетку)
 for(let i=0;i<все.length;i++)for(let j=i+1;j<все.length;j++){
  const a=все[i].c,b=все[j].c
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=5,'дубль перехода: '+a.slice(0,2)+' и '+b.slice(0,2))
 }
 const немаркированные=[]
 for(const [nid,lat,lon,t] of osm.nodes)if(t.crossing==='unmarked'||t.crossing==='no'||t['crossing:markings']==='no'||t.junction==='yes')немаркированные.push([X(lon),Z(lat),nid])
 for(const [wid,,g,t] of osm.ways)if(t.crossing==='unmarked'||t.crossing==='no'||t['crossing:markings']==='no')for(const [lat,lon] of g)немаркированные.push([X(lon),Z(lat),wid])
 for(const [x,z,nid] of немаркированные)for(const {c} of все)assert.ok(Math.hypot(c[0]-x,c[1]-z)>=2,'переход без разметки или узел перекрёстка попал в d[7]: '+nid)
 console.log('Переходы Pavlodar: '+все.length+' в '+поКлеткам.size+' клетках, все на оси дороги, без дублей и без немаркированных')
}
