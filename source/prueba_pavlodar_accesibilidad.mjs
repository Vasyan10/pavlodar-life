// node source/prueba_pavlodar_accesibilidad.mjs
// 16 записей мест, к которым раньше нельзя было приехать: съезды *_link отсутствовали,
// а у кольцевых проездов GeoPackage потерял въезд с улицы.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {crearGrafo,calcularRuta} from '../dist/rutas.js'
import {enPavlodar,PAVLODAR} from '../dist/pavlodarMundo.js'

const [vias,,lugares]=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))))
const grafo=crearGrafo(vias,enPavlodar)
const [sx,sz]=PAVLODAR.spawn
const osm=JSON.parse(readFileSync(new URL('../map-source/pavlodar_osm_road_geometry.json',import.meta.url)))
const restauradas=new Map(osm.elements.map(e=>[e.id,e]))

const lugaresPrueba=[
 ['Invitro',41617.41,42297.29,563283776],
 ['Городская Поликлиника 1',41613.93,42295.11,563283776],
 ['Павлодар облыстық онкологиялық диспансері',44319.54,38728.11,1211782695],
 ['Жас дарын',39906.61,40279.59,1583823225],
 ['МПС ДП Павлодарской области',41245.68,37309.7,null],
 ['Депо',41002.76,37311.52,null],
 ['Дом студентов №2',40730.62,38569.42,1214017596],
 ['Двин',41102.75,37637.13,null],
 ['Двин',41071.22,37629.1,null],
 ['Двин',41190.44,37653.1,null],
 ['Hotel Dvin',41190.44,37653.1,null],
 ['Шашлычная №1',41241.36,37655.18,null],
 ['Ваш Магазин',41088.76,37431.92,null],
 ['Ваш Магазин',41088.76,37431.92,null],
 ['АО "КазТрансОйл" Павлодарское нефтепроводное управление',36551.08,33277.6,null],
 ['КПП БПО АО "КазТрансОййл"',36566.87,33321.13,null],
]
assert.equal(lugaresPrueba.length,16)

const pr=PAVLODAR.projection
const proyectar=p=>[
 Math.round((pr.offset_x+(p.lon-pr.origin_lon)*pr.meters_per_degree_lon)*100)/100,
 Math.round((pr.offset_z-(p.lat-pr.origin_lat)*pr.meters_per_degree_lat)*100)/100
]
// При обрезке по границе города компилятор может разделить линию в месте замыкания кольца.
for(const [id,e] of restauradas){
 const puntos=e.geometry.map(proyectar)
 for(let i=1;i<puntos.length;i++){
  const ok=vias.some(v=>!v[3]&&v[2].some((p,j)=>j>0&&mismo(v[2][j-1],puntos[i-1])&&mismo(p,puntos[i])))
  assert.ok(ok,'не восстановлен проезд OSM '+id+', отрезок '+i)
 }
}
function mismo(a,b){return Math.abs(a[0]-b[0])<=.011&&Math.abs(a[1]-b[1])<=.011}

// Съезды сохраняют геометрию и направление из OSM.
for(const e of osm.links){
 const esperado=JSON.stringify(e.geometry.map(proyectar))
 assert.ok(vias.some(v=>JSON.stringify(v[2])===esperado&&(v[3]||0)===e.direction),'нет съезда OSM '+e.id+' с правильным направлением')
}

const revisadas=[]
for(const [nombre,x,z] of lugaresPrueba){
 const encontrados=lugares.filter(l=>l[0]===nombre&&Math.abs(l[2]-x)<.02&&Math.abs(l[3]-z)<.02)
 const esperados=lugaresPrueba.filter(l=>l[0]===nombre&&l[1]===x&&l[2]===z).length
 assert.equal(encontrados.length,esperados,'место отсутствует или изменилось: '+nombre)
 const ida=calcularRuta(grafo,sx,sz,x,z)
 const vuelta=calcularRuta(grafo,x,z,sx,sz)
 assert.ok(ida,'нет маршрута на машине к '+nombre)
 assert.ok(vuelta,'нет маршрута на машине от '+nombre)
 for(const [desde,hasta] of [[[sx,sz],[x,z]],[[x,z],[sx,sz]]]){
  assert.ok(calcularRuta(grafo,...desde,...hasta,{pie:true}),'нет пешего маршрута: '+nombre)
 }
 // Маршрут должен идти только по существующим дорогам и в разрешённую сторону.
 for(const r of [ida,vuelta])for(let i=1;i<r.puntos.length;i++){
  assert.ok(revisarTramo(r.puntos[i-1],r.puntos[i]),'маршрут вне дорог или против движения: '+nombre+' '+JSON.stringify([r.puntos[i-1],r.puntos[i]]))
 }
 revisadas.push(nombre+' '+Math.round(ida.distancia)+' м')
}

function revisarTramo(a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
 const n=Math.max(1,Math.ceil(l/2))
 for(let i=0;i<n;i++){
  const t=(i+.5)/n,mx=a[0]+dx*t,mz=a[1]+dz*t
  let ok=false
  for(let ci=-1;ci<=1&&!ok;ci++)for(let cj=-1;cj<=1&&!ok;cj++)
  for(const k of grafo.rejilla.get((Math.floor(mx/160)+ci)+','+(Math.floor(mz/160)+cj))||[]){
   const s=grafo.segmentos[k]
   const u=Math.max(0,Math.min(1,((mx-s.x1)*s.dx+(mz-s.z1)*s.dz)/s.l2))
   if(Math.hypot(s.x1+u*s.dx-mx,s.z1+u*s.dz-mz)>.6)continue
   if(!s.sentido||Math.sign(dx*s.dx+dz*s.dz)===s.sentido){ok=true;break}
  }
  if(!ok)return false
 }
 return true
}
console.log('Pavlodar: доступны все 16 записей мест на машине и пешком, в обе стороны; '+revisadas.length+' проверено')
