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
// Переходы через улицу Академика Сатпаева у Кривенко: только узлы OSM 14048805657 и 6623534557.
{
 
 const leerCelda=id=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 const celda=leerCelda('156_157')
 const pasos=celda[7]||[]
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
 for(const id of ['156_156','156_158'])assert.equal((leerCelda(id)[7]||[]).length,0,'лишний переход в '+id)
}
// Сатпаева от Кривенко до Естая: полуширина 7,95 м и 6 полос.
{
 const leerCelda=id=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 let n=0
 for(const id of ['156_157','156_158'])for(const v of leerCelda(id)[0])if(v[2]&&v[2].includes('Сатпаева')&&v[0]===795){assert.equal(v[7],6,'Сатпаева: ожидается 6 полос');n++}
 assert.equal(n,2,'участок Сатпаева Кривенко–Естай не расширен')
 for(const id of ['156_156','156_158'])for(const v of leerCelda(id)[0])if(v[2]&&v[2].includes('Сатпаева')&&v[0]!==795)assert.equal(v[7],4,'соседний участок Сатпаева изменился')
}
