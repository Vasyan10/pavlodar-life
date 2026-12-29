// Datos completos y frontera del nuevo mundo, sin navegador ni WebGL.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PAVLODAR,enPavlodar,interiorPavlodar} from '../dist/pavlodarMundo.js'
import {CELDAS} from '../dist/pavlodarDatos.js'
assert.equal(enPavlodar(PAVLODAR.spawn[0],PAVLODAR.spawn[1]),true,'aparición fuera de la ciudad')
assert.equal(interiorPavlodar(PAVLODAR.spawn[0],PAVLODAR.spawn[1],.45),true)
assert.equal(enPavlodar(0,0),false,'el mapa anterior no debe pertenecer a Pavlodar')
assert.equal(enPavlodar(PAVLODAR.bounds[0]-1,PAVLODAR.spawn[1]),false)
assert.equal(enPavlodar(PAVLODAR.bounds[2]+1,PAVLODAR.spawn[1]),false)
assert.equal(enPavlodar(PAVLODAR.spawn[0],PAVLODAR.bounds[1]-1),false)
assert.equal(enPavlodar(PAVLODAR.spawn[0],PAVLODAR.bounds[3]+1),false)
let edificios=0,carreteras=0,arboles=0
const ancho=PAVLODAR.bounds
for(const id of Object.keys(CELDAS)){
 const d=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 assert.equal(d[9].source,'OSM')
 for(const [id,pisos,perfil,r] of d[1]){
  edificios++;assert.ok(id>=2000000000);assert.ok(pisos>=1&&pisos<=40);assert.ok(perfil>=0&&perfil<8);assert.ok(r.length>=3)
  for(const [x,z] of r)assert.ok(x>=ancho[0]-.02&&x<=ancho[2]+.02&&z>=ancho[1]-.02&&z<=ancho[3]+.02,'huella fuera del recorte')
 }
 for(const [w,,,r] of d[0]){carreteras++;assert.ok(w>=176&&w<=1200);assert.ok(r.length>=2)}
 arboles+=d[3].length
}
assert.equal(edificios,PAVLODAR.counts.buildings)
assert.equal(Object.keys(CELDAS).length,PAVLODAR.counts.cells)
assert.ok(carreteras>4000);assert.ok(arboles>500)
const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))))
assert.ok(atlas[0].length>4000);assert.ok(atlas[2].length>500)
assert.ok(atlas[0].some(v=>/Сатпа|Сәтба/i.test(v[1])),'нет улицы из примера пользователя')
console.log('Pavlodar: '+edificios+' huellas, '+Object.keys(CELDAS).length+' celdas, '+atlas[0].length+' vías, frontera y aparición correctas')
