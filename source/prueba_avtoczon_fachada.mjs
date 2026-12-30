// Проверка модели фасада АвтоЦОНа (ул. Космонавтов, 2, OSM 2021439832) и парковки.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import vm from 'node:vm'

const leer=ruta=>readFileSync(new URL(ruta,import.meta.url),'utf8')
const strip=s=>s.replace(/^import .*\n/gm,'').replace(/^export \{[^}]*\}.*$/gm,'').replace(/\bexport (?=(?:async )?(?:function|const|class)\b)/g,'')

const textos=[]
const document={createElement(tipo){
 assert.equal(tipo,'canvas')
 const c={width:0,height:0}
 const g={fillStyle:'',font:'',textAlign:'',textBaseline:'',fillRect(){},fillText(t){textos.push(t)}}
 c.getContext=()=>g;return c
}}
class CanvasTexture{constructor(c){this.image=c}}
class MeshPhongMaterial{constructor(o){Object.assign(this,o)}}
const T={
 Vector2:class{constructor(x,y){this.x=x;this.y=y}},
 ShapeUtils:{triangulateShape:p=>p.slice(2).map((_,i)=>[0,i+1,i+2])},
 CanvasTexture,MeshPhongMaterial,SRGBColorSpace:'srgb'
}
const mats={}
const ctx=vm.createContext({console,document,T,mats,altura:()=>0,instanciarAutos(){},autoReal(){}})
vm.runInContext(strip(leer('../dist/clinicasPiezas.js')),ctx,{filename:'clinicasPiezas.js'})
const {ID_AVTOCZON,dibujarAvtoczon}=vm.runInContext(
 strip(leer('../dist/avtoczonFachada.js'))+'\n;({ID_AVTOCZON,dibujarAvtoczon})',
 ctx,{filename:'avtoczonFachada.js'}
)

const tile=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/157_144.bin',import.meta.url))))
const predio=tile[1].find(p=>p[0]===ID_AVTOCZON)
assert.ok(predio,'Контур АвтоЦОНа 2021439832 должен быть в клетке 157_144')
const ring=predio[3]

const contar=nivel=>{
 const caras=[],rotulos=[]
 const b={
  face(mat,pts,c,uv){
   caras.push({mat,pts,c,uv})
   if(mat==='avtoczonRotulo')rotulos.push({pts,uv})
  },
  rod(mat,c,a,e){caras.push({mat,pts:[a,e]})}
 }
 assert.equal(dibujarAvtoczon(b,ID_AVTOCZON,ring,nivel),true)
 return {n:caras.length,rotulos}
}

const n2=contar(2),n1=contar(1),n0=contar(0)
assert.ok(n2.n>n1.n&&n1.n>=n0.n,'Число граней должно убывать: '+n2.n+' > '+n1.n+' >= '+n0.n)
assert.ok(n2.rotulos.length>=2,'Должны быть главная и северная вывески')
assert.ok(mats.avtoczonRotulo,'Должен создаться материал вывески')
assert.ok(textos.some(t=>t.includes('АвтоЦОН')),'На вывеске должен быть текст АвтоЦОН')

let hayEste=false
for(const r of n2.rotulos){
 const [A,B,C]=r.pts
 const ab=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],ac=[C[0]-A[0],C[1]-A[1],C[2]-A[2]]
 const nx=ab[1]*ac[2]-ab[2]*ac[1]
 if(nx>0.5)hayEste=true
 assert.ok(r.uv[2]>r.uv[0],'Вывеска не должна быть отзеркалена по U')
}
assert.ok(hayEste,'Главная вывеска АвтоЦОНа должна быть обращена на восток к ул. Космонавтов')
assert.equal(dibujarAvtoczon({face(){},box(){},rod(){}},123456,ring,2),false)

const edif=leer('../dist/edificios.js')
assert.ok(edif.includes("import {dibujarAvtoczon} from './avtoczonFachada.js'"))
assert.ok(edif.includes('dibujarAvtoczon(b,id,ring,nivel)'))

console.log('АвтоЦОН фасад OK: LOD2='+n2.n+' LOD1='+n1.n+' LOD0='+n0.n+' вывесок='+n2.rotulos.length)
