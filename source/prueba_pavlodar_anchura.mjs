// Anchura de calles del centro: nunca más estrechas que main, carriles de datos = carriles del juego,
// ningún edificio nuevo bajo la calzada, Назарбаева igual que en main (3 por sentido en la calzada principal; los enlaces conservan su anchura).
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {numeroCarriles} from '../dist/demarcacion.js'
import {pisados} from './pavlodar/anchura_base.mjs'
const dir=new URL('../dist/pavlodar/',import.meta.url)
const base=JSON.parse(gunzipSync(readFileSync(new URL('../map-source/pavlodar_width_base.json.gz',import.meta.url))))
const datos=new Map(readdirSync(dir).filter(f=>f.endsWith('.bin')&&f!=='atlas.bin').map(f=>[f.slice(0,-4),JSON.parse(gunzipSync(readFileSync(new URL(f,dir))))]))
assert.equal(datos.size,Object.keys(base.anchos).length,'conjunto de celdas')
let anchas=0,naz=0
for(const [id,d] of datos){
 const antes=base.anchos[id];assert.ok(antes,'celda nueva '+id)
 assert.equal(d[0].length,antes.length,'número de tramos en '+id)
 d[0].forEach(([w,tipo,nombre,,unico,,,n],k)=>{
  assert.ok(w>=antes[k],'calle más estrecha que en main: '+id+' '+nombre+' '+antes[k]+' -> '+w)
  if(w>antes[k])anchas++
  assert.equal(numeroCarriles(w/100,tipo),n,'carriles de datos distintos del juego: '+id+' '+nombre)
  if(/Назарбаев/i.test(nombre)){naz++;assert.equal(w,antes[k],'Назарбаева no cambia: '+id);if(w>=528)assert.equal(n,unico?3:6,'Назарбаева: tres carriles por sentido')}
 })
}
const tabla=readFileSync(new URL('../map-source/pavlodar_center_width.csv',import.meta.url),'utf8').trim().split('\n').slice(1)
assert.ok(tabla.length>0)
for(const fila of tabla){const [,,carriles,mitad]=fila.split(',');assert.equal(Number(mitad),Number(carriles)*1.76)}
const antes=new Set(base.pisados),nuevos=[...pisados(datos)].filter(b=>!antes.has(b))
assert.deepEqual(nuevos,[],'calzada sobre edificios fuera de la base')
assert.ok(anchas>0,'la tabla de anchuras no se aplicó')
console.log('Anchura Pavlodar: '+anchas+' tramos más anchos, ninguno más estrecho; carriles coherentes; '+naz+' tramos de Назарбаева sin cambios; '+antes.size+' edificios pisados ya en main, 0 nuevos')
