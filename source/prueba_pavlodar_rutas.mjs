// node source/prueba_pavlodar_rutas.mjs
// Pruebas de grafo vial y cálculo de rutas sobre los datos reales de Pavlodar.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {crearGrafo,calcularRuta,progresoRuta} from '../dist/rutas.js'
import {enPavlodar,PAVLODAR} from '../dist/pavlodarMundo.js'

const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))).toString('utf8'))
const [vias,,lugares]=atlas

const tBuild0=performance.now()
const grafo=crearGrafo(vias,enPavlodar)
const tBuild=performance.now()-tBuild0
assert.ok(grafo.N>20000,'grafo demasiado pequeño: '+grafo.N)

// 1. Ruta corta en el centro (aparición -> ЦУМ)
const [sx,sz]=PAVLODAR.spawn
const tsum=lugares.find(l=>l[0]==='ЦУМ')
assert.ok(tsum,'falta ЦУМ en lugares')
const corta=calcularRuta(grafo,sx,sz,tsum[2],tsum[3])
assert.ok(corta,'debe calcular ruta al ЦУМ')
assert.ok(corta.puntos.length>=2,'la ruta debe tener al menos 2 puntos')
assert.ok(corta.distancia>=Math.hypot(tsum[2]-sx,tsum[3]-sz)*0.8,'la distancia vial no puede ser irrealmente menor')
assert.ok(corta.ms<50,'ruta corta lenta: '+corta.ms.toFixed(2)+' ms')

// 2. Varias rutas largas cruzando la ciudad (norte-sur, oeste-este, centro-periferia)
const pares=[
 ['Centro → Телецентр', sx, sz, 42225.35, 39180.46],
 ['Центр → Дачный (sur)', sx, sz, 43551.32, 44799.95],
 ['Жаңаауыл (norte) → Оңтүстік (sur)', 35538.92, 33612.34, 41424.56, 41244.7],
 ['Химқалашықтар → Өнеркәсіптік', 38741.85, 38255.88, 42018.28, 36521.44],
]
const tiempos=[]
for(const [nombre,x1,z1,x2,z2] of pares){
 const r=calcularRuta(grafo,x1,z1,x2,z2)
 assert.ok(r,'ruta no encontrada: '+nombre)
 const linea=Math.hypot(x2-x1,z2-z1)
 assert.ok(r.distancia>=linea*0.95,'distancia vial menor que recta en '+nombre)
 assert.ok(r.distancia<linea*3.5,'desvío excesivo en '+nombre)
 assert.ok(r.puntos.length>=5,'la ruta debe seguir los tramos viales: '+nombre)
 assert.ok(r.ms<80,'ruta larga lenta ('+nombre+'): '+r.ms.toFixed(2)+' ms')
 // Verificar que los segmentos de la ruta son cortos/razonables y siguen la red.
 const progInicio=progresoRuta(r,r.puntos[0][0],r.puntos[0][1])
 assert.ok(progInicio.distRuta<0.5)
 assert.ok(Math.abs(progInicio.restante-r.distancia)<5)
 tiempos.push({nombre,km:(r.distancia/1000).toFixed(2),pts:r.puntos.length,ms:Number(r.ms.toFixed(2))})
}

// 3. Destino inalcanzable fuera de la red vial: debe devolver null sin bloquearse.
const tUn0=performance.now()
const inalcanzable=calcularRuta(grafo,sx,sz,0,0)
const tUn=performance.now()-tUn0
assert.equal(inalcanzable,null,'un punto fuera de la red debe devolver null')
assert.ok(tUn<15,'el rechazo de punto inalcanzable debe ser inmediato')

// 4. Red sintética con sentido único (oneway): debe respetar dirección permitida y rodear si va en contra.
const redSentido=[
 [2,'Calle Norte',[[0,0],[100,0]],1],      // solo hacia +X
 [2,'Calle Este',[[100,0],[100,100]],1],   // solo hacia +Z
 [2,'Calle Sur',[[100,100],[0,100]],1],    // solo hacia -X
 [2,'Calle Oeste',[[0,100],[0,0]],1],      // solo hacia -Z
]
const gSentido=crearGrafo(redSentido)
const directa=calcularRuta(gSentido,5,0,95,0)
assert.ok(directa&&directa.distancia<100,'sentido permitido debe ir directo')
const rodeo=calcularRuta(gSentido,95,0,5,0)
assert.ok(rodeo&&rodeo.distancia>280,'contra sentido único debe rodear la manzana: '+rodeo?.distancia)

// 5. Isla desconectada en red sintética: devuelve null.
const redIsla=[
 [1,'A',[[0,0],[50,0]],0],
 [1,'B',[[1000,1000],[1050,1000]],0],
]
const gIsla=crearGrafo(redIsla)
assert.equal(calcularRuta(gIsla,10,0,1010,1000),null,'islas desconectadas deben devolver null')

console.log(`Pavlodar rutas: grafo ${grafo.N} nodos en ${tBuild.toFixed(1)} ms; ${tiempos.map(t=>`${t.nombre} ${t.km} km (${t.pts} pts, ${t.ms} ms)`).join(' | ')}; inalcanzable ${tUn.toFixed(2)} ms; sentido único OK`)
