import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import vm from 'node:vm'
import {sinParqueoAutodromo,enAutodromo} from '../dist/zonaAutodromo.js'
import {RUTA_EXAMEN,PLAZAS_EXAMEN} from '../dist/datosAutoescuela.js'
import {cupo,registrarLote,cuposCerca} from '../dist/cupos.js'

const leer=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
const datos=['157_144','158_144','157_143','158_143'].map(id=>JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url)))))

for(const [x,z] of [[40347.6,36841.1],[40336.9,36732.9],[40322.3,36737.9],[40335.8,36766.2]])
 assert.ok(sinParqueoAutodromo(x,z))
for(const [x,z] of RUTA_EXAMEN.recorrido)assert.ok(sinParqueoAutodromo(x,z))
for(const c of PLAZAS_EXAMEN)assert.ok(sinParqueoAutodromo(c.x,c.z))
assert.ok(sinParqueoAutodromo(40352.8,36849),'запас у края маршрута')
assert.equal(sinParqueoAutodromo(40389,36800),false,'улица Космонавтов')
assert.equal(sinParqueoAutodromo(40331,36655),false,'курьерские велосипеды')

const fuera=cupo(40389,36800,0)
const lote=registrarLote({id:'prueba-autodromo',cupos:[cupo(40322.3,36737.9,0),fuera]})
assert.deepEqual(lote.cupos,[fuera])
assert.deepEqual(cuposCerca(40322.3,36737.9,5),[])

// Запуск настоящего распределителя припаркованных машин с подставными зависимостями.
const src=leer('parqueados.js')
const imports=[...src.matchAll(/^import .*? from '.*?';?\s*$/gm)]
const nombres=imports.flatMap(m=>m[0].replace(/^import\s*/,'').split(' from ')[0].replace(/[{}]/g,'').split(',').map(s=>s.trim().split(/\s+as\s+/).pop()).filter(Boolean))
const carros=[]
const crear=n=>carros.length?carros:Array.from({length:n},()=>{
 const q={obj:{visible:false},x:1e5,z:1e5,salud:100,real:'logan2'};carros.push(q);return q
})
const ctx={
 esPavlodar:false,влезает:()=>true,служебноеМесто:()=>false,
 cierre:{revision:0,dentro:()=>false},sinParqueoAutodromo,R:{parqueados:164},
 cars:carros,traffic:[],ubicarAuto:(q,x,z,a)=>Object.assign(q,{x,z,a}),revestirAuto(){},
 registrarLote(){},cuposCerca,ocuparCupo(){},dejarCupo(){},reponer(){},reponerTodo(){},
 patio93:[],bloqueo:()=>0,calleCercana:()=>[-1.5],carrilParalelo(){},vProezdeArki:()=>false,
 streetX:()=>0,vado16:()=>false,vado17:()=>false,invasionTM:()=>false,offsetPuente:()=>0,hueco94:()=>false
}
for(const n of nombres)assert.ok(n in ctx,'нет зависимости '+n)
vm.createContext(ctx)
vm.runInContext(src.replace(/^import .*? from '.*?';?\s*$/gm,'').replace(/\bexport /g,'')+'\nglobalThis.api={parqueados,estacionados};',ctx)

// И соседняя улица, где автоматическая парковка должна остаться.
const calle=[700,0,'Проезд',[[40365,36740],[40365,36845]],0,undefined,undefined]
const entrada=[...datos,[[calle]]]
registrarLote({id:'prueba-fuera',cupos:[cupo(40368,36760,0)]});
const p={x:40360,z:36752,a:0}
const sistema=ctx.api.parqueados(crear,false)
sistema.actualizar(p,1,entrada)
const visibles=carros.filter(q=>q.obj.visible)
assert.ok(visibles.length>0,'машины вне автодрома остаются')
for(const q of visibles)assert.ok(!sinParqueoAutodromo(q.x,q.z),'машина на автодроме: '+q.x+','+q.z)
assert.equal(ctx.api.estacionados(entrada,40305,36790,120).filter(([x,z])=>sinParqueoAutodromo(x,z)).length,0)

// Учебная машина и машина игрока из гаража не удаляются.
const examen=carros.find(q=>!q.obj.visible),garaje=carros.find(q=>!q.obj.visible&&q!==examen)
Object.assign(examen,{x:40284,z:36835,deTrabajo:'examen'});examen.obj.visible=true
Object.assign(garaje,{x:40300,z:36820,deGaraje:true,garaje:true});garaje.obj.visible=true
sistema.actualizar({x:40295,z:36825,a:0},1,entrada)
assert.ok(examen.obj.visible&&examen.x===40284)
assert.ok(garaje.obj.visible&&garaje.x===40300)
assert.doesNotMatch(leer('autoescuela.js')+leer('garaje.js')+leer('courierBici.js'),/sinParqueoAutodromo/)
console.log('Автодром: автоматические припаркованные машины не появляются',visibles.length)
