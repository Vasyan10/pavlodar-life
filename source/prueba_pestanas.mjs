// node source/prueba_pestanas.mjs
// Una cuenta, una pestaña: bloqueo, cambio de pestaña, recarga, cierre y respaldo sin Web Locks.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {crearBloqueo,claveMarca} from '../dist/bloqueoPestana.js'
import {activarCuenta,activarModoLegado,congelarCuenta,controlarEscritura,leerPartida,guardarPartida} from '../dist/almacenCuenta.js'

function memoria(){
 const m=new Map()
 return {
  m,
  getItem:k=>m.has(k)?m.get(k):null,
  setItem:(k,v)=>{m.set(k,String(v))},
  removeItem:k=>{m.delete(k)},
 }
}
const ls=memoria()
const esperar=ms=>new Promise(r=>setTimeout(r,ms))
let abiertos=[]
function pestana({id='A',locks=navigator.locks,respaldo=false,almacen=ls}={}){
 const canal=respaldo?new BroadcastChannel('prueba-pestanas-'+processId):null
 const p={perdidas:0}
 p.b=crearBloqueo({id,almacen,locks:respaldo?null:locks,canal,intervalo:100000,esperaRespaldo:40,alPerder:()=>{p.perdidas++;congelarCuenta()}})
 p.cerrar=()=>{p.b.liberar({definitivo:true});p.b.cerrarCanal()}
 abiertos.push(p)
 return p
}
const processId=process.pid
async function limpiar(){for(const p of abiertos)p.cerrar();abiertos=[];controlarEscritura(null);await esperar(20)}

try{
 // Web Locks: la segunda pestaña no entra; otra cuenta sí.
 let a1=pestana(),a2=pestana(),b=pestana({id:'B'})
 assert.equal(await a1.b.adquirir(),true)
 activarCuenta('A','Uno',ls)
 controlarEscritura(()=>a1.b.puedeEscribir())
 guardarPartida('arsenal',JSON.stringify({plata:119000}),ls)
 guardarPartida('ropero',JSON.stringify({pintas:['hombre17'],puesta:'hombre17'}),ls)
 assert.equal(await a2.b.adquirir(),false)
 assert.equal(a2.b.puedeEscribir(),false)
 assert.equal(await b.b.adquirir(),true,'otra cuenta juega en otra pestaña')
 assert.equal(b.b.puedeEscribir(),true)

 // La segunda toma la cuenta. La primera no puede escribir, aunque no haya recibido el aviso.
 const formato=()=>[...ls.m.keys()].filter(k=>k.startsWith('pavlodar.cuenta.')).sort()
 const antes=JSON.stringify([...ls.m].filter(([k])=>k.startsWith('pavlodar.cuenta.')))
 // Simular que otra pestaña cambió la marca y que el aviso aún no llegó.
 const marca=ls.getItem(claveMarca('A'))
 ls.setItem(claveMarca('A'),'otra')
 assert.equal(guardarPartida('arsenal',JSON.stringify({plata:121000}),ls).ok,false)
 assert.equal(a1.perdidas,1)
 assert.equal(a1.b.estado,'perdida')
 ls.setItem(claveMarca('A'),marca)
 assert.equal(await a2.b.adquirir({forzar:true}),true)
 assert.equal(guardarPartida('ropero','{}',ls).ok,false)
 assert.equal(JSON.stringify([...ls.m].filter(([k])=>k.startsWith('pavlodar.cuenta.'))),antes)
 assert.equal(b.b.puedeEscribir(),true,'tomar A no afecta a B')
 assert.equal(await a1.b.adquirir({forzar:true}),false,'la pestaña que perdió debe recargarse')

 activarCuenta('A','Uno',ls)
 controlarEscritura(()=>a2.b.puedeEscribir())
 assert.equal(JSON.parse(leerPartida('arsenal',ls)).plata,119000)
 assert.deepEqual(JSON.parse(leerPartida('ropero',ls)).pintas,['hombre17'])
 assert.equal(guardarPartida('arsenal',JSON.stringify({plata:101000}),ls).ok,true)
 assert.deepEqual(formato(),['pavlodar.cuenta.A.datos.0','pavlodar.cuenta.A.datos.1','pavlodar.cuenta.A.ptr'])
 await limpiar()

 // Recarga o cierre: al soltar, la siguiente pestaña entra sola.
 a1=pestana()
 assert.equal(await a1.b.adquirir(),true)
 a1.b.liberar()
 await esperar(10)
 a2=pestana()
 assert.equal(await a2.b.adquirir({esperarMs:200}),true)
 await limpiar()

 // Dos pestañas abren a la vez: sólo una obtiene la cuenta.
 const varias=[pestana(),pestana(),pestana()]
 const rs=await Promise.all(varias.map(p=>p.b.adquirir()))
 assert.equal(rs.filter(r=>r===true).length,1)
 // Dos cambios simultáneos: al final sólo una pestaña puede guardar.
 const otras=varias.filter((_,i)=>rs[i]!==true)
 await Promise.all(otras.map(p=>p.b.adquirir({forzar:true})))
 await esperar(10)
 assert.equal(varias.filter(p=>p.b.puedeEscribir()).length,1)
 await limpiar()

 // La toma avisa por Web Locks a la pestaña anterior.
 const x=pestana(),y=pestana()
 assert.equal(await x.b.adquirir(),true)
 assert.equal(await y.b.adquirir({forzar:true}),true)
 await esperar(20)
 assert.equal(x.perdidas,1,'Web Locks avisa a la pestaña anterior')
 await limpiar()

 // Esperar a que se libere termina sin resultado si la otra sigue abierta.
 const w1=pestana(),w2=pestana()
 assert.equal(await w1.b.adquirir(),true)
 assert.equal(await w2.b.adquirir({esperarMs:30}),false)
 assert.equal(w1.b.puedeEscribir(),true)
 await limpiar()

 // Sin espacio para la marca no se empieza a jugar y no queda bloqueado.
 const llena=memoria()
 let fallar=true
 const original=llena.setItem
 llena.setItem=(k,v)=>{if(fallar&&k===claveMarca('A'))throw Object.assign(new Error('Quota'),{name:'QuotaExceededError'});original(k,v)}
 const q1=pestana({almacen:llena})
 assert.deepEqual(await q1.b.adquirir(),{error:'cuota'})
 fallar=false
 await esperar(10)
 assert.equal(await q1.b.adquirir(),true)
 await limpiar()

 // Respaldo sin Web Locks.
 const f1=pestana({respaldo:true}),f2=pestana({respaldo:true}),f3=pestana({id:'B',respaldo:true})
 assert.equal(await f1.b.adquirir(),true)
 assert.equal(await f2.b.adquirir(),false)
 assert.equal(await f3.b.adquirir(),true)
 assert.equal(await f2.b.adquirir({forzar:true}),true)
 assert.equal(f1.b.puedeEscribir(),false)
 f2.cerrar()
 const f4=pestana({respaldo:true})
 assert.equal(await f4.b.adquirir(),true,'tras cerrar, el respaldo deja entrar')
 await limpiar()

 // ?prueba y ?mapa=bogota siguen guardando en las claves anteriores sin bloqueo.
 activarModoLegado()
 assert.equal(guardarPartida('arsenal','legado',ls).ok,true)
 assert.equal(ls.getItem('bogotown.arsenal'),'legado')
 const pantalla=readFileSync(new URL('../dist/pantallaCuenta.js',import.meta.url),'utf8')
 assert.ok(pantalla.indexOf("activarModoLegado()")<pantalla.indexOf('prepararBloqueo()'))
 assert.equal(pantalla.split('await esperarPestana(').length-1,2,'entrada automática y manual esperan el bloqueo')
 for(const [f,jugar] of [['ruso','Играть здесь'],['ingles','Play here'],['kazajo','Осында ойнау']]){
  const d=(await import('../dist/'+f+'.js')).default
  assert.equal(d['Jugar aquí'],jugar)
  assert.ok(d['La cuenta ya está abierta en otra pestaña'])
 }
 console.log('prueba_pestanas OK: una pestaña por cuenta, cambio, recarga, cierre y respaldo')
}finally{
 await limpiar()
}
