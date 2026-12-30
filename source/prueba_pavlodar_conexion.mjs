// node source/prueba_pavlodar_conexion.mjs
// Связность дорог Павлодара: участки карты должны стыковаться так же, как исходные дороги.
// Узлы строятся по тому же правилу, что и в dist/transito.js: точки совпадают с точностью 0,1 м.
// Эталон: dist/pavlodar/atlas.bin, где те же дороги лежат неразрезанными.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const DOLYA_MIN=.95   // доля узлов в крупнейшем фрагменте сети
const dir=new URL('../dist/pavlodar/',import.meta.url)
const leer=f=>JSON.parse(gunzipSync(readFileSync(new URL(f,dir))))
const clave=p=>Math.round(p[0]*10)+','+Math.round(p[1]*10)

export function red(caminos){
 const nodos=new Map()
 const nodo=(p,nombre)=>{
  const k=clave(p)
  if(!nodos.has(k))nodos.set(k,{p,nombre,vecinos:new Set()})
  return k
 }
 for(const [nombre,r] of caminos)for(let i=1;i<r.length;i++){
  const a=nodo(r[i-1],nombre),b=nodo(r[i],nombre)
  if(a!==b){nodos.get(a).vecinos.add(b);nodos.get(b).vecinos.add(a)}
 }
 return nodos
}
export function fragmentos(nodos){
 const vistos=new Set(),tam=[]
 for(const k of nodos.keys()){
  if(vistos.has(k))continue
  const pila=[k];let n=0
  vistos.add(k)
  while(pila.length){
   n++
   for(const v of nodos.get(pila.pop()).vecinos)if(!vistos.has(v)){vistos.add(v);pila.push(v)}
  }
  tam.push(n)
 }
 tam.sort((a,b)=>b-a)
 return {cuantos:tam.length,mayor:tam[0]/nodos.size}
}
// Концы дорог, которых нет в неразрезанной сети: дорога обрывается только из-за нарезки.
export function cortes(nodos,entera){
 const extremos=new Set()
 for(const [k,n] of entera)if(n.vecinos.size<2)extremos.add(k)
 return [...nodos].filter(([k,n])=>n.vecinos.size===1&&!extremos.has(k)).map(([,n])=>n)
}

const celdas=[]
for(const f of readdirSync(dir))if(/^-?\d+_-?\d+\.bin$/.test(f))for(const v of leer(f)[0])celdas.push([v[2],v[3]])
const entera=red(leer('atlas.bin')[0].map(v=>[v[1],v[2]])),partida=red(celdas)
const e=fragmentos(entera),c=fragmentos(partida),rotos=cortes(partida,entera)

assert.ok(e.mayor>=DOLYA_MIN,`эталон atlas.bin сам разорван: ${(e.mayor*100).toFixed(1)}%`)
const porCalle=new Map()
for(const n of rotos)porCalle.set(n.nombre,(porCalle.get(n.nombre)??0)+1)
const peores=[...porCalle].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([n,k])=>`${n}: ${k}`).join('; ')
console.log(`Атлас: ${e.cuantos} фрагментов, крупнейший ${(e.mayor*100).toFixed(1)}%`)
console.log(`Участки: ${c.cuantos} фрагментов, крупнейший ${(c.mayor*100).toFixed(1)}%, ложных обрывов ${rotos.length}`)
assert.ok(c.mayor>=DOLYA_MIN&&rotos.length===0,
 `Дороги разорваны на стыках участков: крупнейший фрагмент ${(c.mayor*100).toFixed(1)}% (нужно не меньше ${DOLYA_MIN*100}%), ложных обрывов ${rotos.length} (нужно 0). ${peores}`)
console.log('Pavlodar: дороги участков связаны без разрывов')
