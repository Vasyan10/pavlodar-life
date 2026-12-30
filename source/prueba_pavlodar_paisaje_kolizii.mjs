// Коллизия повёрнутого объекта ландшафта должна совпадать с его мешем.
// Сравниваем направление длинной стороны коробки solidoSuelto с направлением локальной оси Z меша (поворот ry вокруг Y).
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const src = readFileSync(new URL('../dist/paisajePavlodar.js', import.meta.url), 'utf8')
const esp = readFileSync(new URL('../dist/espacio.js', import.meta.url), 'utf8')

const m = src.match(/const tverdoe=\(x,z,ancho,largo,giro=0\)=>tverdye\.push\(solidoSuelto\(x,z,ancho,largo,([^)]*)\)\)/)
assert.ok(m, 'не найдено определение tverdoe')
const znak = m[1].trim() === '-giro' ? -1 : m[1].trim() === 'giro' ? 1 : NaN
assert.ok(znak === 1 || znak === -1, 'непонятный знак giro: ' + m[1])

// Формула solidoSuelto из espacio.js: длинная сторона (d) идёт вдоль (-sin giro, cos giro).
assert.ok(esp.includes('u*s*ancho-v*d*largo') && esp.includes('v*s*ancho+u*d*largo'), 'формула solidoSuelto изменилась, проверьте знак')
const storonaKolizii = giro => [-Math.sin(giro), Math.cos(giro)]
// Меш: локальная ось Z после поворота ry вокруг Y идёт вдоль (sin ry, cos ry).
const storonaMesha = ry => [Math.sin(ry), Math.cos(ry)]

for (const grad of [-60, -35, -8.6, 0, 12, 40, 75]) {
 const ry = grad * Math.PI / 180
 const a = storonaMesha(ry), b = storonaKolizii(znak * ry)
 const ugol = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]))
 const otkl = Math.min(ugol, Math.PI - ugol)
 assert.ok(otkl < 1e-9, 'коллизия повёрнута не как меш при ' + grad + '°, расхождение ' + (otkl * 180 / Math.PI).toFixed(1) + '°')
}

// Все вызовы tverdoe передают тот же угол, что и меш рядом (ry или ang), без своей правки знака.
for (const call of src.matchAll(/tverdoe\(([^)]*)\)/g)) {
 const args = call[1].split(',').map(s => s.trim())
 if (args.length === 5) assert.ok(['ry', 'a.ang', 'ang', '0'].includes(args[4]), 'неожиданный угол коллизии: ' + call[0])
}
console.log('OK kolizii: поворот коллизий совпадает с мешами на диагоналях')
// Все секторы ландшафта собираются по настоящим данным; коллизии сверяются с построенными мешами.
{
 const {readdirSync}=await import('node:fs')
 const {gunzipSync}=await import('node:zlib')
 const {register}=await import('node:module')
 const {performance}=await import('node:perf_hooks')
 const T=await import('../dist/three.module.min.js')
 const names=new Set()
 for(const f of readdirSync(new URL('../dist/',import.meta.url)).filter(f=>f.endsWith('.js')&&!f.startsWith('three.'))){
  const s=readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
  for(const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*render[.]js['"]/g))
   for(const part of m[1].split(',')){const n=part.trim().split(/\s+as\s+/)[0];if(n)names.add(n)}
 }
 names.delete('T');names.delete('scene')
 const three=new URL('../dist/three.module.min.js',import.meta.url).href
 const stub='import * as T from '+JSON.stringify(three)+';\nexport {T};\nexport const scene=new T.Group();\n'+
  'const px=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:px,apply:()=>px,construct:()=>px,set:()=>true});\n'+
  [...names].map(n=>'export const '+n+'=px;').join('\n')
 const hook='export async function resolve(s,c,next){if(/render[.]js$/.test(s))return {url:"stub:kolizii-render",shortCircuit:true};return next(s,c)}\n'+
  'export async function load(u,c,next){if(u==="stub:kolizii-render")return {format:"module",shortCircuit:true,source:'+JSON.stringify(stub)+'};return next(u,c)}'
 register('data:text/javascript,'+encodeURIComponent(hook))
 globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
 globalThis.fetch=async f=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../dist/'+String(f).split('?')[0],import.meta.url),'utf8'))})
 const E=await import('../dist/espacio.js')
 const L=await import('../dist/paisajePavlodar.js')
 const dir=new URL('../dist/',import.meta.url)
 const leer=(f)=>JSON.parse(readFileSync(new URL(f,dir),'utf8'))
 const ids=Object.keys(leer('pavlodar-paisaje/indice.json').celdas)
 const game=new Map()
 const city=(id)=>{
  if(!game.has(id)){
   let d=[[],[],[],[],[],[],[],[],[]]
   try{const raw=readFileSync(new URL('pavlodar/'+id+'.bin',dir));d=JSON.parse((raw[0]===31&&raw[1]===139?gunzipSync(raw):raw).toString())}catch{}
   game.set(id,d)
  }
  return game.get(id)
 }
 for(const id of ids){
  const [i,j]=id.split('_').map(Number)
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const key=(i+a)+'_'+(j+b)
   E.registrar(key,[city(key)[0],[],[],[]])
  }
 }
 const hit=(x,z,r=0)=>E.bloqueo(x,z,r,null,false)!==0

 for(const id of ids)L.prepararPaisaje(id)
 await new Promise(r=>setTimeout(r,100))
 // Круглая коллизия проверяется отдельно от соседних объектов и снимается полностью.
 {
  const m=leer('pavlodar-paisaje/157_156.json').pobedaMemorial[0]
  const x=m.x+0,z=m.z+12
  assert.ok(!hit(x,z,.01))
  const remove=E.stolbSuelto(x,z,.19)
  assert.ok(hit(x+.18,z,.001))
  assert.ok(!hit(x+.21,z,.001))
  assert.ok(!hit(x+.16,z+.16,.001))
  remove();remove()
  assert.ok(!hit(x,z,.01))
 }

 for(const nivel of [1,2]){
  const groups=[]
  const t0=performance.now()
  for(const id of ids){
   const g=new T.Group(),scene=new T.Group()
   scene.add(g)
   const datos=leer('pavlodar-paisaje/'+id+'.json')
   L.montarPaisaje({id},city(id),nivel,g)
   groups.push({id,g,datos})
  }
  const buildMs=performance.now()-t0
  const count={tree:0,bench:0,lamp:0,bed:0,memorial:0}
  const samples=[],freeCounts={}
  for(const {id,g,datos} of groups)for(const o of g.children){
   if(!o.isInstancedMesh)continue
   const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3()
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);m.decompose(p,q,s)
    const near=(v,w)=>Math.abs(v-w)<.002
    let kind=null
    const isCyl=o.geometry.type==='CylinderGeometry'&&near(o.geometry.parameters.radiusTop,.45)&&near(o.geometry.parameters.radiusBottom,.55)
    if(isCyl){
     if(o.material.color.getHex()===0x634b38)kind='tree'
     else if(o.material.color.getHex()===0xe8e6df&&s.y>1)kind='tree'
     else if(o.material.color.getHex()===0x202328)kind='lamp'
     const radial=kind==='tree'||kind==='lamp'
     if(!radial)continue
     const radius=kind==='tree'?s.x*.5:.07
     assert.ok(hit(p.x,p.z,.01),id+': нет коллизии '+kind+' '+p.x+','+p.z)
     assert.ok(radius<=.22,id+': слишком широкий ствол или фонарь')
     const counters=freeCounts[kind]||(freeCounts[kind]=[0,0])
     counters[1]++
     if(Array.from({length:8},(_,k)=>k*Math.PI/4).some(a=>
       !hit(p.x+Math.cos(a)*(radius+.2),p.z+Math.sin(a)*(radius+.2),.01)))counters[0]++
     samples.push({kind,x:p.x,z:p.z})
    }else if(o.geometry.type==='BoxGeometry'&&o.material.color.getHex()===0x9b6b43&&near(s.x,1.8)&&near(s.z,.52)){
     kind='bench'
     const right=new T.Vector3(1,0,0).applyQuaternion(q),forward=new T.Vector3(0,0,1).applyQuaternion(q)
     for(const u of [-.8,0,.8]){
      const x=p.x+right.x*u,z=p.z+right.z*u
      assert.ok(hit(x,z,.01),id+': нет коллизии скамейки '+x+','+z)
     }
     const sides=[-1,1].filter(v=>!hit(p.x+forward.x*.5*v,p.z+forward.z*.5*v,.01))
     assert.ok(sides.length>=1,id+': скамейка занимает лишнее место '+p.x+','+p.z)
     samples.push({kind,x:p.x,z:p.z})
    }
    if(kind)count[kind]++
   }
  }

  for(const {id,datos} of groups){
   for(const cn of datos.canteros||[]){assert.ok(hit(cn.x,cn.z,.01),id+': нет коллизии клумбы');count.bed++}
   for(const m of datos.pobedaMemorial||[]){
    const c=Math.cos(m.ang),s=Math.sin(m.ang)
    for(const [u,v] of [[0,-2.5],[0,2.5],[7,0],[8,-12.8],[16,-12.8],[24,-12.8]])
     assert.ok(hit(m.x+c*u+s*v,m.z-s*u+c*v,.01),id+': нет коллизии мемориала '+u+','+v)
    for(const [u,v] of [[11,0],[16,0],[16,-10]])
     assert.ok(!hit(m.x+c*u+s*v,m.z-s*u+c*v,.28),id+': закрыт проход у мемориала '+u+','+v)
    count.memorial++
   }
  }
  for(const {id,datos} of groups){
   for(const a of datos.gorsadAttrakciony||[])assert.ok(a.type==='carousel'?hit(a.x,a.z,.01):hit(a.x+5.2,a.z+3.5,.01),id+': нет коллизии аттракциона')
   for(const f of datos.gorsadOgrada||[])assert.ok(hit(f.x,f.z,.01),id+': нет коллизии ограды Горсада')
   for(const [x,z] of datos.konstKlumby||[])assert.ok(hit(x,z,.01),id+': нет коллизии клумбы Сквера Конституции')
  }
  // Отдельное дерево может стоять внутри клумбы; подавляющее большинство стволов и фонарей обходятся вплотную.
  for(const kind of ['tree','lamp']){
   const [free,total]=freeCounts[kind]
   assert.ok(free>=total*.95,kind+': мало свободного места вокруг '+free+'/'+total)
  }
  assert.ok(count.tree>700&&count.bench>=(nivel===2?130:90)&&count.lamp>100,JSON.stringify(count))
  assert.equal(count.memorial,1)
  assert.equal(count.bed,10)

  // Центры пешеходных дорожек парков должны оставаться проходимыми.
  let pathTotal=0,pathBlocked=0
  for(const file of ['osm-centralnyy-skver.geojson','osm-park-pobedy.geojson','osm-gorsad.geojson','osm-konst.geojson']){
   const geo=JSON.parse(readFileSync(new URL('../map-source/'+file,import.meta.url),'utf8'))
   const man=leer('pavlodar/manifest.json'),P=man.projection
   const xz=([lon,lat])=>[P.offset_x+(lon-P.origin_lon)*P.meters_per_degree_lon,P.offset_z-(lat-P.origin_lat)*P.meters_per_degree_lat]
   for(const f of geo.features){
    if(f.properties.highway!=='footway'||f.geometry.type!=='LineString')continue
    const pts=f.geometry.coordinates.map(xz)
    for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
     for(let t=0;t<=l;t+=1){
      const k=l?t/l:0,x=a[0]+(b[0]-a[0])*k,z=a[1]+(b[1]-a[1])*k
      // Для новых парков проверяем дорожки внутри их границ.
      const pid={'osm-gorsad.geojson':57944007,'osm-konst.geojson':58109006}[file]
      if(pid){
       const poly=geo.features.find(q=>q.properties.osm_type==='way'&&q.properties.osm_id===pid).geometry.coordinates[0].map(xz)
       let inside=false
       for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const [xi,zi]=poly[i],[xj,zj]=poly[j]
        if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside
       }
       if(!inside)continue
      }
      pathTotal++
      if(hit(x,z,.28))pathBlocked++
     }
    }
   }
  }
  assert.ok(pathTotal>1000)
  assert.ok(pathBlocked<=pathTotal*.01,'дорожки перекрыты: '+pathBlocked+'/'+pathTotal)

  const q0=performance.now()
  for(let k=0;k<20;k++)for(const s of samples)E.bloqueo(s.x+3,s.z+3,.28,null,false)
  const queryMs=performance.now()-q0
  assert.ok(queryMs<3000,'медленные проверки коллизий: '+queryMs)

  for(const {g} of groups){
   g.parent.remove(g)
   assert.equal((g.userData.paisajeTverdye||[]).length,0,'коллизии не сняты при выгрузке сектора')
  }
  for(const s of samples)assert.ok(!hit(s.x,s.z,.01),'осталась коллизия после выгрузки: '+JSON.stringify(s))
  console.log('OK коллизии ландшафта:',{nivel,...count,дорожки:pathTotal,перекрыто:pathBlocked,
   сборкаМс:Math.round(buildMs),проверки:samples.length*20,проверкиМс:Math.round(queryMs)})
 }
}
