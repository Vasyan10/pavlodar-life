// node source/prueba_pavlodar_edificios_mapa.mjs
// Pruebas de búsqueda de celdas, caché LRU con cancelación, rótulos de dirección y búsqueda "Тульская 44".
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CELDAS,HITOS} from '../dist/pavlodarDatos.js'
import {
 celdaDe,celdasEnVista,celdasDeTramos,datosEdificio,etiquetaEdificio,
 parsearConsultaDireccion,buscarDireccionesEnCeldas,crearCacheCeldas,calleCorta
} from '../dist/edificiosMapa.js'

const hitosPorId=new Map(HITOS.map(h=>[h.id,h]))
const cargarDisco=id=>JSON.parse(gunzipSync(readFileSync(new URL(`../dist/pavlodar/${id}.bin`,import.meta.url))))

// 1. Tile lookup: Тульская 44 está en (43639, 44272) -> celda 170_173
const [ti,tj]=celdaDe(43639,44272)
assert.equal(ti+'_'+tj,'170_173')
const enVista=celdasEnVista(43639,44272,220,220,CELDAS)
assert.ok(enVista.includes('170_173'),'celdasEnVista debe incluir 170_173')
assert.equal(enVista[0],'170_173','la celda central debe priorizarse primero')

// 2. Parseo de consultas de dirección ("Тульская 44", "улица Тульская 44", "Тульская, 44")
for(const q of ['Тульская 44','улица Тульская 44','Тульская, 44','ул. Тульская, д. 44']){
 const p=parsearConsultaDireccion(q)
 assert.deepEqual(p,{calle:'тульская',numero:'44'},'falló parseo: '+q)
}
assert.equal(parsearConsultaDireccion('ЦУМ'),null,'un nombre sin número no es dirección')

// 3. Búsqueda real de Тульская 44 desde los tramos de atlas.bin (0 bytes de índice extra)
const [vias]=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))))
const tramosTul=[]
for(const [,nombre,path] of vias){
 if(nombre!=='улица Тульская')continue
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i]
  tramosTul.push({x,z,dx:u-x,dz:v-z})
 }
}
const idsTul=celdasDeTramos(tramosTul,CELDAS)
assert.ok(idsTul.includes('170_173'),'celdasDeTramos debe cubrir 170_173')
assert.ok(idsTul.length<=24,'número de celdas por calle acotado: '+idsTul.length)
const celdasTul=idsTul.map(cargarDisco)
const encontrados=buscarDireccionesEnCeldas(parsearConsultaDireccion('Тульская 44'),celdasTul,hitosPorId)
assert.equal(encontrados.length,1,'debe encontrar exactamente Тульская 44')
assert.equal(encontrados[0].calle,'улица Тульская')
assert.equal(encontrados[0].numero,'44')
assert.equal(encontrados[0].plantas,1)

// 4. Rótulos por zoom y sin números inventados
assert.equal(calleCorta('улица Тульская'),'Тульская')
assert.equal(etiquetaEdificio(encontrados[0],0.4),null,'a zoom lejano sin rótulo')
assert.deepEqual(etiquetaEdificio(encontrados[0],1.2),{texto:'44',respaldo:'',completa:false})
assert.deepEqual(etiquetaEdificio(encontrados[0],3.0),{texto:'Тульская 44',respaldo:'44',completa:true})
const sinNum=datosEdificio([1,1,0,[[0,0],[10,0],[10,10],[0,10]],[]],hitosPorId)
assert.equal(etiquetaEdificio(sinNum,4.0),null,'edificio sin número nunca inventa número')

// 5. ЦУМ conserva 4 plantas reales (no estimadas) desde HITOS
const celdaTsum=cargarDisco('156_157')
const rawTsum=celdaTsum[1].find(b=>b[5]?.[2]==='ЦУМ')
const infoTsum=datosEdificio(rawTsum,hitosPorId)
assert.equal(infoTsum.plantas,4)
assert.equal(infoTsum.plantasEstimadas,false)

// 6. Caché LRU con límite y cancelación de cargas obsoletas al desplazar
let abortadas=0
const cache=crearCacheCeldas((id,signal)=>new Promise((resolve,reject)=>{
 const tm=setTimeout(()=>resolve([[],[]]),20)
 signal?.addEventListener('abort',()=>{clearTimeout(tm);abortadas++;const e=new Error('aborted');e.name='AbortError';reject(e)})
}),{maxCeldas:3,maxConcurrent:4})
cache.pedirVista(['a','b'])
cache.pedirVista(['c','d']) // a y b salen de vista -> deben cancelarse
await new Promise(r=>setTimeout(r,50))
assert.ok(abortadas>=2,'las cargas fuera de vista deben cancelarse: '+abortadas)
await cache.asegurar(['e','f','g'])
assert.ok(cache.size<=3,'el caché debe respetar maxCeldas=3: '+cache.size)

console.log(`Edificios mapa OK: Тульская 44 hallada en ${idsTul.length} celdas (0 B índice), rótulos y caché LRU (${abortadas} canceladas) verificados`)
