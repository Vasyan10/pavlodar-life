// node source/prueba_pavlodar_direcciones.mjs
// Cobertura de direcciones exactas, variedad de edificios, hitos comerciales y traducciones.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PAVLODAR,HITOS} from '../dist/pavlodarDatos.js'
import ruso from '../dist/ruso.js'
import ingles from '../dist/ingles.js'

const counts=PAVLODAR.counts
assert.ok(counts.addresses_real>40000,'muy pocas direcciones reales: '+counts.addresses_real)
assert.equal(
 counts.addresses_real+counts.addresses_derived_street+counts.addresses_street_only+counts.addresses_missing,
 counts.buildings,'suma de cobertura de direcciones inconsistente'
)
assert.ok(HITOS.length>=20,'faltan hitos reutilizables')
const tsum=HITOS.find(h=>h.nombre==='ЦУМ')
const nuevoTsum=HITOS.find(h=>h.nombre==='Новый ЦУМ')
assert.ok(tsum&&tsum.numero==='63'&&tsum.plantas===4&&tsum.plantasEstimadas===false,'ЦУМ debe conservar 4 plantas reales y nº 63')
assert.ok(nuevoTsum&&nuevoTsum.numero==='63/1'&&nuevoTsum.plantas>=4&&nuevoTsum.plantasEstimadas===true,'Новый ЦУМ debe marcar plantas estimadas')
assert.ok(Array.isArray(tsum.acceso)&&tsum.acceso.length===3,'ЦУМ sin punto de acceso')

// Verificar Тульская 44 en su celda compilada y variedad de perfiles en la calle.
const celdaTul=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/170_173.bin',import.meta.url))))
const tul44=celdaTul[1].find(b=>b[5]&&b[5][0]==='улица Тульская'&&b[5][1]==='44')
assert.ok(tul44,'no se encontró улица Тульская, 44 en 170_173.bin')
assert.equal(tul44[1],1,'Тульская 44 tiene 1 planta real en OSM')
const perfilesTul=new Set(celdaTul[1].filter(b=>b[5]?.[0]==='улица Тульская').map(b=>b[2]))
assert.ok(perfilesTul.size>=2,'las casas de улица Тульская deben variar de perfil')

// Comprobar que el vecino más cercano al punto de calle junto a Тульская 44 es el propio nº 44.
const distPol=(ring,x,z)=>{
 let d2=Infinity
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [sx,sz]=ring[i],[tx,tz]=ring[j],dx=tx-sx,dz=tz-sz,l2=dx*dx+dz*dz
  const t=l2?Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/l2)):0
  const m=(x-sx-t*dx)**2+(z-sz-t*dz)**2
  if(m<d2)d2=m
 }
 return Math.sqrt(d2)
}
const masCercano=celdaTul[1].filter(b=>b[5]).sort((a,b)=>distPol(a[3],43639,44272)-distPol(b[3],43639,44272))[0]
assert.deepEqual(masCercano[5].slice(0,2),['улица Тульская','44'])
assert.ok(distPol(masCercano[3],43639,44272)<20,'Тульская 44 debe quedar al alcance del HUD desde la calle')

// Verificar ЦУМ en su celda con perfil comercial (3) y rótulo en fachada.
const celdaTsum=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/156_157.bin',import.meta.url))))
const bTsum=celdaTsum[1].find(b=>b[5]?.[2]==='ЦУМ')
assert.ok(bTsum&&bTsum[2]===3,'ЦУМ debe usar perfil comercial 3')
assert.ok(celdaTsum[6].some(r=>r[5]==='ЦУМ'),'ЦУМ debe tener rótulo de fachada')

// Claves de traducción para direcciones.
for(const k of ['{calle}, {numero}','{nombre} · {calle}, {numero}','{nombre} · {calle}']){
 assert.ok(ruso[k]&&ingles[k],'falta clave de dirección: '+k)
}
// ЦУМ: calle en ruso y variante kazaja de OSM.
assert.deepEqual(bTsum[5].slice(0,3),['улица Академика Сатпаева','63','ЦУМ'])
assert.equal(tsum.calle,'улица Академика Сатпаева')
assert.equal(bTsum[5][4],'Академик Сәтбаев көшесі')

const {readdirSync}=await import('node:fs')
const {createHash}=await import('node:crypto')
const {CELDAS,PARADAS}=await import('../dist/pavlodarDatos.js')
const {SERVICIOS}=await import('../dist/pavlodarServicios.js')
const leer=ruta=>readFileSync(new URL(ruta,import.meta.url))
const jsonBin=bytes=>JSON.parse(gunzipSync(bytes))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const base=JSON.parse(leer('../map-source/pavlodar_base_main.json'))
const manifiesto=JSON.parse(leer('../dist/pavlodar/manifest.json'))

// No debe perderse ninguna celda ni fragmento de carretera de main 3ff2841.
const archivos=readdirSync(new URL('../dist/pavlodar/',import.meta.url)).filter(f=>f.endsWith('.bin')&&f!=='atlas.bin').map(f=>f.slice(0,-4)).sort()
assert.equal(Object.keys(base.tiles).length,3024)
assert.deepEqual(Object.keys(CELDAS).sort(),archivos,'CELDAS no coincide con los archivos')
assert.deepEqual(Object.keys(manifiesto.cells).sort(),archivos,'el manifiesto no coincide con los archivos')
assert.deepEqual(manifiesto.cells,CELDAS)
assert.equal(PAVLODAR.counts.cells,archivos.length)
assert.ok(archivos.length>=3024)

const datos=new Map()
let fragmentos=0
const direcciones={real:0,derivada:0,calle:0,ninguna:0}
for(const id of archivos){
 const raw=leer('../dist/pavlodar/'+id+'.bin')
 const contenido=gunzipSync(raw)
 assert.equal(sha(contenido).slice(0,12),CELDAS[id],'hash de celda '+id)
 const d=JSON.parse(contenido)
 datos.set(id,d)
 fragmentos+=d[0].length
 for(const b of d[1]){
  const f=b[5]||[]
  if(f[0]&&f[1]){if(f[3]&1)direcciones.derivada++;else direcciones.real++}
  else if(f[0])direcciones.calle++
  else direcciones.ninguna++
  if(f[0]){
   assert.ok(!['Машһүр Жүсіп көшесі','Мәшһүр Жүсіп көшесі'].includes(f[0]),'variante kazaja sin unificar: '+f[0])
  }
 }
}
// Diez restos de menos de 0,3 m que dejaba el recorte antiguo: ahora el corte cae en el vértice vecino.
const RESTOS=new Set(['152_118','157_152','157_155','158_152','158_155','158_171','165_175','168_138','183_187','190_152'])
for(const [id,esperados] of Object.entries(base.tiles)){
 assert.ok(datos.has(id),'falta la celda '+id)
 assert.ok(datos.get(id)[0].length>=esperados-(RESTOS.has(id)?1:0),'pérdida de carreteras en '+id+': '+datos.get(id)[0].length+' < '+esperados)
}
assert.ok(fragmentos>=14926-RESTOS.size,'pérdida de fragmentos de carretera: '+fragmentos)

assert.deepEqual(
 [counts.addresses_real,counts.addresses_derived_street,counts.addresses_street_only,counts.addresses_missing],
 [direcciones.real,direcciones.derivada,direcciones.calle,direcciones.ninguna]
)
assert.deepEqual(
 [direcciones.real,direcciones.derivada,direcciones.calle,direcciones.ninguna],
 [45231,16,13,2757]
)

// Проспект Нурсултана Назарбаева (прежнее название Кутузова): три полосы в каждом направлении.
{
 const anchos=new Map()
 for(const d of datos.values())for(const v of d[0])if(v[2]==='проспект Нурсултана Назарбаева'){
  const k=[v[0],v[4],v[7]].join('/')
  anchos.set(k,(anchos.get(k)||0)+1)
 }
 assert.deepEqual(Object.fromEntries([...anchos].sort()),{'1056/0/6':28,'352/1/2':1,'528/1/3':98},'anchura y carriles del проспект Нурсултана Назарбаева')
}

// Дороги не должны становиться уже, чем до #6 (a5ac2de9). Точка: [x, z, полуширина в см, полосы].
{
 const anteriores=jsonBin(leer('../map-source/pavlodar_widths_before6.json.gz'))
 const distancia=(p,linea)=>{
  let mejor=Infinity
  for(let i=1;i<linea.length;i++){
   const [x,z]=linea[i-1],[X,Z]=linea[i],dx=X-x,dz=Z-z,l2=dx*dx+dz*dz
   const t=l2?Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-z)*dz)/l2)):0
   mejor=Math.min(mejor,Math.hypot(x+t*dx-p[0],z+t*dz-p[1]))
  }
  return mejor
 }
 let comprobados=0
 for(const [id,puntos] of Object.entries(anteriores)){
  const vias=datos.get(id)?.[0]||[]
  for(const p of puntos){
   const coinciden=vias.filter(v=>distancia(p,v[3])<.15)
   assert.ok(coinciden.length,'нет дороги в '+id+': '+p)
   const ancho=Math.max(...coinciden.map(v=>v[0])),carriles=Math.max(...coinciden.map(v=>v[7]))
   assert.ok(ancho>=p[2]&&carriles>=p[3],'дорога сузилась в '+id+': '+JSON.stringify({p,ancho,carriles}))
   comprobados++
  }
 }
 // 15 фрагментов, суженных в #6: Каирбаева и две безымянные односторонние дороги.
 for(const [id,x,z] of [["156_156",40017.36,39767.54],["157_156",40192.05,39757.35],["158_156",40368.73,39744.66],["180_195",46153.99,49761.19],["180_195",46151.19,49742.04],["181_194",46379.87,49593.39],["181_194",46365.77,49582.94],["181_195",46249.21,49704.63],["181_195",46231.87,49691.86],["182_192",46686.34,49147.81],["182_192",46679.01,49147.06],["182_193",46599,49293.2],["182_193",46584.3,49293.1],["182_194",46491.02,49462.76],["182_194",46482.45,49448.01]]){
  const coinciden=datos.get(id)[0].filter(v=>distancia([x,z],v[3])<.15)
  assert.ok(coinciden.some(v=>v[0]>=352&&v[7]>=2&&v[4]===1),'не восстановлен односторонний фрагмент '+id+' '+[x,z])
 }
 console.log('Ширина дорог проверена: '+comprobados+' прежних фрагментов, сужений нет')
}

// Destinos, misiones, tiendas y paradas conservados de main 3ff2841.
const huella=x=>sha(JSON.stringify(x))
assert.equal(huella(SERVICIOS),'c3c3c7eefcbbc6b57bf57b34341a9adf97e72dd813bb5c6eb73463d9532d5930','los destinos existentes han cambiado')
assert.equal(huella(PARADAS),'df2711b1de0f29da5557f3d78e2dd825302f65ac2c819ea4568b5f32d5c190b3','PARADAS existentes han cambiado')
assert.deepEqual(SERVICIOS,base.services)
assert.deepEqual(PARADAS,base.stops)
assert.deepEqual(manifiesto.places,PARADAS)
assert.equal(SERVICIOS.destinos.parque93.nombre,'Парк влюблённых')
assert.equal(SERVICIOS.destinos.torre90.calle,'улица Академика Сатпаева')

// Atlas: [tipo, nombre, trazado, sentido?]. El sentido debe coincidir con las celdas.
const atlasRaw=gunzipSync(leer('../dist/pavlodar/atlas.bin'))
assert.equal(sha(atlasRaw).slice(0,12),PAVLODAR.atlas)
assert.equal(PAVLODAR.atlas,manifiesto.atlas)
const atlasCompleto=JSON.parse(atlasRaw)
assert.equal(atlasCompleto[0].length,PAVLODAR.counts.roads)
assert.ok(atlasCompleto[0].length>=5748)

const TAM=100,rejilla=new Map()
let unicas=0
for(const entrada of atlasCompleto[0]){
 assert.ok(entrada.length===3||entrada.length===4,'formato de vía del atlas')
 const sentido=entrada[3]??0
 assert.ok([0,1,-1].includes(sentido),'sentido inválido')
 if(sentido)unicas++
 const path=entrada[2]
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[X,Z]=path[i]
  const dx=X-x,dz=Z-z,l2=dx*dx+dz*dz
  if(!l2)continue
  const seg={x,z,dx,dz,l2,sentido}
  for(let a=Math.floor(Math.min(x,X)/TAM);a<=Math.floor(Math.max(x,X)/TAM);a++)
  for(let b=Math.floor(Math.min(z,Z)/TAM);b<=Math.floor(Math.max(z,Z)/TAM);b++){
   const k=a+','+b
   if(!rejilla.has(k))rejilla.set(k,new Set())
   rejilla.get(k).add(seg)
  }
 }
}
// 224 прежние односторонние дороги и 32 добавленных односторонних съезда OSM.
assert.equal(unicas,256,'número de vías de sentido único en el atlas')
let comprobados=0
for(const [id,d] of datos){
 for(const v of d[0]){
  const path=v[3]
  // Segmento más largo, para evitar imprecisiones de redondeo.
  let mejor=-1,largo=0
  for(let i=1;i<path.length;i++){
   const l=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
   if(l>largo){largo=l;mejor=i}
  }
  if(mejor<0||largo<.1)continue
  const [x,z]=path[mejor-1],[X,Z]=path[mejor]
  const mx=(x+X)/2,mz=(z+Z)/2
  const candidatos=new Set()
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)
   for(const q of rejilla.get((Math.floor(mx/TAM)+a)+','+(Math.floor(mz/TAM)+b))||[])candidatos.add(q)
  let coincide=false,presente=false
  for(const q of candidatos){
   const t=Math.max(0,Math.min(1,((mx-q.x)*q.dx+(mz-q.z)*q.dz)/q.l2))
   if(Math.hypot(q.x+t*q.dx-mx,q.z+t*q.dz-mz)>.08)continue
   const dot=(X-x)*q.dx+(Z-z)*q.dz
   const cos=dot/(largo*Math.sqrt(q.l2))
   if(Math.abs(cos)<.98)continue
   presente=true
   if(!v[4]&&!q.sentido){coincide=true;break}
   if(v[4]&&q.sentido&&((dot>0?1:-1)===q.sentido)){coincide=true;break}
  }
  assert.ok(presente,'fragmento de carretera ausente del atlas: '+id)
  assert.ok(coincide,'sentido distinto entre atlas y celda '+id+': '+v[2])
  comprobados++
 }
}
assert.ok(comprobados>14000)

console.log('Direcciones Pavlodar: '+counts.addresses_real+' reales, '+counts.addresses_derived_street+' derivadas, Тульская 44 y ЦУМ verificados')
