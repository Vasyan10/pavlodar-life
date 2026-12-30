// Горсад и Сквер Конституции: объекты внутри парков, вне дорог, дорожек, зданий и парковок.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {enPoligono,distSeg} from '../dist/parkovkaGeometriya.js'

const url=p=>new URL('../'+p,import.meta.url)
const json=p=>JSON.parse(readFileSync(url(p),'utf8'))
const P=json('dist/pavlodar/manifest.json').projection
const xz=([lon,lat])=>[P.offset_x+(lon-P.origin_lon)*P.meters_per_degree_lon,P.offset_z-(lat-P.origin_lat)*P.meters_per_degree_lat]
const cells=new Map()
for(const f of readdirSync(url('dist/pavlodar-paisaje/'))){
 if(f.endsWith('.json')&&f!=='indice.json')cells.set(f.slice(0,-5),json('dist/pavlodar-paisaje/'+f))
}
const cache=new Map()
function game(id){
 if(!cache.has(id)){
  const p=url('dist/pavlodar/'+id+'.bin')
  cache.set(id,existsSync(p)?JSON.parse(gunzipSync(readFileSync(p)).toString()):null)
 }
 return cache.get(id)
}
const distance=(x,z,pts)=>{let m=Infinity;for(let i=1;i<pts.length;i++)m=Math.min(m,distSeg(x,z,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]));return m}

for(const [prefix,pid] of [['gorsad',57944007],['konst',58109006]]){
 const geo=json('map-source/osm-'+prefix+'.geojson')
 const ring=f=>f.geometry.coordinates[0].map(xz)
 const park=ring(geo.features.find(f=>f.properties.osm_type==='way'&&f.properties.osm_id===pid))
 const forbidden=geo.features.filter(f=>f.geometry.type==='Polygon'&&(
  f.properties.exclude||f.properties.building||f.properties.amenity==='parking'||
  f.properties.landuse==='construction'||['pitch','playground','fitness_station'].includes(f.properties.leisure))).map(ring)
 if(prefix==='gorsad'){
  assert.ok(geo.features.some(f=>f.properties.osm_id===842201398),'нет участка аквапарка')
  assert.ok(geo.features.some(f=>f.properties.exclude==='aquapark_parking_approx'),'нет защитной зоны парковки аквапарка')
 }
 const counts={}
 for(const [id,d] of cells){
  for(const [key,list] of Object.entries(d)){
   if(!key.startsWith(prefix))continue
   counts[key]=(counts[key]||0)+list.length
   for(const o of list){
    const x=Array.isArray(o)?o[0]:o.x,z=Array.isArray(o)?o[1]:o.z
    const points=[[x,z]]
    if(key.endsWith('Ograda'))points.push([o.x1,o.z1],[o.x2,o.z2])
    if(key.endsWith('Pokrov'))for(const a of [-1,1])for(const b of [-1,1])points.push([x+a*o[2]/2,z+b*o[3]/2])
    if(key.endsWith('Attrakciony'))for(let k=0;k<12;k++)points.push([x+Math.cos(k*Math.PI/6)*o.rad,z+Math.sin(k*Math.PI/6)*o.rad])
    assert.equal(Math.floor(x/256+.5)+'_'+Math.floor((z+115)/256+.5),id,key+': неверная клетка')
    const [ci,cj]=id.split('_').map(Number)
    for(const [px,pz] of points){
     const where=key+' '+px+','+pz
     assert.ok(enPoligono(px,pz,park),where+': вне парка')
     assert.ok(!forbidden.some(p=>enPoligono(px,pz,p)),where+': аквапарк, парковка, здание или площадка')
     for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){
      const g=game(i+'_'+j);if(!g)continue
      for(const b of g[1]||[])if(b[3]?.length>=3)assert.ok(!enPoligono(px,pz,b[3]),where+': в здании')
      for(const zn of g[2]||[])if(zn[0]>=3)assert.ok(!enPoligono(px,pz,zn[1]),where+': на покрытии игры')
      for(const v of g[0]||[])if(v[3]?.length>=2)assert.ok(distance(px,pz,v[3])>=v[0]/100-.01,where+': на дороге')
      if(key.endsWith('Derevya'))for(const t of g[3]||[])assert.ok(Math.hypot(px-t[0],pz-t[1])>=5.9,where+': дублирует дерево')
     }
    }
   }
  }
 }
 for(const k of ['Derevya','Skameyki','Fonari','Pokrov'])assert.ok(counts[prefix+k]>5,prefix+': мало '+k)
 if(prefix==='gorsad')assert.equal(counts.gorsadAttrakciony,2)
 else assert.ok(counts.konstKlumby>=10)
 console.log('OK '+prefix,counts)
}
