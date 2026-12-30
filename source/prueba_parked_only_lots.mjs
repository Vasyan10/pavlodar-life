import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import vm from 'node:vm'
import {зарегистрироватьПарковки,закрытоДляПарковки,влезает,служебноеМесто,наложение,местоДляГотовойМашины} from '../dist/parkovkaMesta.js'
import {enPoligono,postroitParkovku} from '../dist/parkovkaGeometriya.js'
import {cupo,registrarLote,cuposCerca,lotes,ocuparCupo,dejarCupo,reponer,reponerTodo} from '../dist/cupos.js'
import {sinParqueoAutodromo} from '../dist/zonaAutodromo.js'
import {PAVLODAR} from '../dist/pavlodarDatos.js'
import {PARKOVKI_PAVLODAR} from '../dist/parkovkiDatos.js'

const leer=f=>readFileSync(new URL('../dist/'+f,import.meta.url))
const indice=JSON.parse(leer('pavlodar-parking/indice.json'))
const cells=new Map()
for(const id of Object.keys(indice.cells)){
 const d=JSON.parse(gunzipSync(leer('pavlodar/'+id+'.bin')));d.id=id
 cells.set(id,d)
 зарегистрироватьПарковки(id,JSON.parse(leer('pavlodar-parking/'+id+'.json')),d)
}
let total=0
for(const id of cells.keys())for(const lot of JSON.parse(leer('pavlodar-parking/'+id+'.json')).lots){
 const l=lotes.get('pavlodar.parking.'+lot.id)
 if(!l)continue
 const lines=postroitParkovku(lot,cells.get(id)).linii
 assert.ok(l.cupos.some(c=>!c.ocupado),'нет свободных мест: '+lot.id)
 for(const c of l.cupos){
  total++
  assert.ok(enPoligono(c.x,c.z,lot.poly),'машина вне парковки')
  const [sx,sz]=PAVLODAR.spawn
  if(c.ocupado){
   assert.ok(Math.hypot(c.x-sx,c.z-sz)>=7,'занята точка появления')
   assert.ok(!закрытоДляПарковки(c))
   for(const g of PARKOVKI_PAVLODAR.flatMap(p=>p.spots))
    assert.ok(!наложение({x:c.x,z:c.z,a:c.a,L:2,W:.9},{x:g.x,z:g.z,a:g.heading||0,L:2,W:.9}),'занято место гаража')
  }else assert.ok(c.reservado)
  assert.ok(lines.some(([ax,az,bx,bz])=>{
   const len=Math.hypot(bx-ax,bz-az)
   return Math.abs(Math.sin(c.a-(Math.atan2((bx-ax)/len,-(bz-az)/len))))<.03 &&
    Math.abs(Math.hypot(c.x-(ax+bx)/2,c.z-(az+bz)/2))<6
  }),'машина не вдоль разметки')
 }
}
assert.ok(total>500)

const carros=[]
const crear=n=>carros.length?carros:Array.from({length:n},()=>{
 const q={obj:{visible:false},x:1e5,z:1e5,a:0,salud:100,real:'logan2',semilargo:2.18,semiancho:.97,centroZ:.03}
 carros.push(q);return q
})
const personal=cupo(PAVLODAR.spawn[0],PAVLODAR.spawn[1]+20,0)
registrarLote({id:'legacy-test',quieto:true,cupos:[personal,cupo(PAVLODAR.spawn[0]+3,PAVLODAR.spawn[1]+20,0,{modelo:'logan2'})]})
const ctx={
 esPavlodar:true,влезает,служебноеМесто,
 cierre:{revision:0,dentro:()=>false},sinParqueoAutodromo,R:{parqueados:164},
 cars:carros,traffic:[],ubicarAuto:(q,x,z,a)=>Object.assign(q,{x,z,a}),revestirAuto(){},
 registrarLote(){},cuposCerca,ocuparCupo,dejarCupo,reponer,reponerTodo,
 patio93:[],bloqueo:()=>0,calleCercana:()=>[-1.5],carrilParalelo(){},vProezdeArki:()=>false,
 streetX:()=>0,vado16:()=>false,vado17:()=>false,invasionTM:()=>false,offsetPuente:()=>0,hueco94:()=>false
}
const src=leer('parqueados.js').toString()
const body=src.split('\n').filter(l=>!l.startsWith('import ')).join('\n').replaceAll('export ','')
vm.createContext(ctx)
vm.runInContext(body+'\nglobalThis.api={parqueados,estacionados};',ctx)

const p={x:PAVLODAR.spawn[0],z:PAVLODAR.spawn[1],a:PAVLODAR.spawn[2]}
const sistema=ctx.api.parqueados(crear,false)
const servicio=carros[74],own=carros[75]
Object.assign(servicio,{x:p.x+30,z:p.z,deTrabajo:'examen'});servicio.obj.visible=true
Object.assign(own,{x:p.x+35,z:p.z,deGaraje:true});own.obj.visible=true
const datos=[...cells.values()]
sistema.actualizar(p,1,datos)
const visibles=carros.filter(q=>q.obj.visible&&q!==servicio&&q!==own)
assert.ok(visibles.length>=5,'припаркованные машины должны остаться: '+visibles.length)
assert.ok(servicio.obj.visible&&servicio.x===p.x+30)
assert.ok(own.obj.visible&&own.x===p.x+35)
const все=[...lotes.values()].flatMap(l=>l.cupos).filter(c=>c.pavlodar)
for(const q of visibles){
 const c=все.find(c=>c.auto===q)
 assert.ok(c,'машина вне размеченного места')
 assert.ok(c.ocupado&&!c.reservado)
 const cx=q.x-q.centroZ*Math.sin(q.a),cz=q.z+q.centroZ*Math.cos(q.a)
 assert.ok(Math.hypot(cx-c.x,cz-c.z)<1e-6)
 assert.equal(q.a,c.a)
 assert.ok(влезает(q,c))
}
assert.equal(ctx.api.estacionados(datos,p.x,p.z,120).length,0)
const offered=carros.find(q=>!q.obj.visible)
const spot=местоДляГотовойМашины(offered,p,()=>true)
if(spot)assert.ok(все.some(c=>c.ocupado&&!c.reservado&&Math.hypot(c.x-spot.x,c.z-spot.z)<.2))
console.log('Павлодар: припаркованные машины только в размеченных местах',total,visibles.length)
