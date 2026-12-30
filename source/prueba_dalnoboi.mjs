import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {crearGrafo,calcularRuta} from '../dist/rutas.js'
import {enPavlodar} from '../dist/pavlodarMundo.js'
import {PUNTOS_GRUZ,PLATAFORMA_GRUZ,NIVEL_DALNOBOI,elegirPedidoGruz,TOPE_REIS_GRUZ,MAX_PREVIO_GRUZ} from '../dist/cargaUrbana.js'
import {RUTAS_DALNOBOI,MIN_DALNOBOI,HORARIO_DALNOBOI} from '../dist/dalnoboi.js'
import {LICENCIAS_TRABAJO as L,configLicenciaTrabajo} from '../dist/licenciasTrabajoConfig.js'

assert.equal(NIVEL_DALNOBOI.id,'semi')
assert.equal(HORARIO_DALNOBOI,84200)
assert.ok(MIN_DALNOBOI>TOPE_REIS_GRUZ)
assert.deepEqual(configLicenciaTrabajo('dalnoboi').tarifas,L.carga.tarifas)
assert.equal(L.dalnoboi.kabinet,L.carga.kabinet)

const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))).toString('utf8'))
const grafo=crearGrafo(atlas[0],enPavlodar)
const fin=p=>p.accessPath?.at(-1)??[p.x,p.z]
const largoCamino=path=>path?path.reduce((n,q,i)=>i?n+Math.hypot(q[0]-path[i-1][0],q[1]-path[i-1][1]):0,0):0
let pares=0
for(const a of PUNTOS_GRUZ){
 let propios=0
 for(const b of PUNTOS_GRUZ){
  if(a===b)continue
  const r=calcularRuta(grafo,...fin(a),...fin(b))
  assert.ok(r,a.id+' > '+b.id)
  const esperado=Math.round(r.distancia+largoCamino(a.accessPath)+largoCamino(b.accessPath))
  const guardado=RUTAS_DALNOBOI[a.id]?.[b.id]
  if(Math.abs(esperado-MIN_DALNOBOI)<=1)continue
  assert.equal(!!guardado,esperado>=MIN_DALNOBOI,a.id+' > '+b.id)
  if(guardado){
   assert.ok(Math.abs(guardado[0]-esperado)<=2,a.id+' > '+b.id)
   assert.ok(guardado[1]>=guardado[0]/13.5-.1)
   propios++;pares++
  }
 }
 assert.ok(propios>0,a.id)
}
const historia=[]
let pos=PLATAFORMA_GRUZ,suma=0,segundos=0
const vistos=new Set()
for(let i=0;i<100;i++){
 const q=elegirPedidoGruz(PUNTOS_GRUZ,pos.x,pos.z,historia,NIVEL_DALNOBOI)
 assert.ok(q)
 const r=RUTAS_DALNOBOI[q.origen.id][q.destino.id]
 assert.equal(q.ruta,r[0])
 assert.ok(q.ruta>TOPE_REIS_GRUZ)
 assert.ok(q.previo>=0&&q.previo<=MAX_PREVIO_GRUZ)
 const tiempo=r[1]+6+q.previo/12
 assert.equal(q.bruta,Math.round(84200*tiempo/3600))
 assert.ok(Number.isInteger(q.bruta))
 suma+=q.bruta;segundos+=tiempo
 vistos.add(q.destino.id)
 historia.push({origen:q.origen.id,destino:q.destino.id})
 if(historia.length>40)historia.shift()
 pos=q.destino
}
assert.ok(vistos.size>=10)
console.log('Дальнобой: '+pares+' рейсов от 5 км, средняя оплата '+Math.round(suma*3600/segundos)+' ₸/ч до аренды')
