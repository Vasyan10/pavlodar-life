import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const datos=new Map()
let fallar=()=>false
globalThis.localStorage={
 getItem:k=>datos.has(k)?datos.get(k):null,
 setItem(k,v){
  if(fallar(k,String(v))){const e=new Error('quota');e.name='QuotaExceededError';throw e}
  datos.set(k,String(v))
 },
 removeItem:k=>datos.delete(k),
 key:i=>[...datos.keys()][i]??null,
 get length(){return datos.size}
}
const A=await import('../dist/almacenCuenta.js')
A.activarCuenta('comprador')
A.guardarPartida('arsenal',JSON.stringify({plata:50000,armas:['punos'],balas:{},chaleco:0}))
const L=await import('../dist/licencia.js')
const {arsenal}=await import('../dist/arsenal.js')
const {compraLicencia:C,PRECIO_LICENCIA,crearCompraLicencia}=await import('../dist/compraLicencia.js')
const {tieneLicenciaGuardada}=await import('../dist/courierBici.js')
const guardado=()=>JSON.parse(A.leerPartida('arsenal'))
const saldo=n=>{arsenal.sumar(n-arsenal.plata)}

assert.equal(PRECIO_LICENCIA,100000)
assert.deepEqual(C.consultar(),{disponible:true,precio:100000,saldo:50000,licenciada:false})

// Sin confirmación o sin dinero no se cobra.
assert.equal((await C.comprar()).codigo,'sin_confirmar')
assert.equal((await C.comprar({confirmado:false})).codigo,'sin_confirmar')
assert.equal((await C.comprar({confirmado:true})).codigo,'sin_saldo')
saldo(99999)
assert.equal((await C.comprar({confirmado:true})).codigo,'sin_saldo')
assert.equal(arsenal.plata,99999)
assert.equal(L.tieneLicencia(),false)

saldo(120000)
assert.equal((await C.comprar()).codigo,'sin_confirmar')
assert.equal(guardado().plata,120000)

// Otra pestaña no puede escribir.
A.controlarEscritura(()=>false)
assert.equal((await C.comprar({confirmado:true})).codigo,'otra_pestana')
A.controlarEscritura(null)

// Fallos antes de confirmar: ni cobro ni licencia.
for(const fallo of [
 k=>k.startsWith('pavlodar.inicio.licencia.'),
 k=>k.includes('.datos.'),
 k=>k.endsWith('.ptr')
]){
 fallar=fallo
 const r=await C.comprar({confirmado:true})
 fallar=()=>false
 assert.equal(r.ok,false)
 assert.equal(arsenal.plata,120000)
 assert.equal(guardado().plata,120000)
 assert.equal(L.tieneLicencia(),false)
}

// Dos solicitudes simultáneas cobran una sola vez.
let cambios=0
arsenal.alCambiar(()=>cambios++)
const resultados=await Promise.all([C.comprar({confirmado:true}),C.comprar({confirmado:true})])
assert.equal(resultados.filter(r=>r.ok).length,1)
assert.equal(arsenal.plata,20000)
assert.equal(guardado().plata,20000)
assert.equal(cambios,1)
assert.equal(L.tieneLicencia(),true)
assert.equal(tieneLicenciaGuardada(),true)
assert.equal(C.consultar().licenciada,true)

// Con licencia no se puede volver a comprar, incluso con dinero suficiente.
saldo(150000)
assert.equal((await C.comprar({confirmado:true})).codigo,'ya_tiene')
assert.equal(guardado().plata,150000)
A.activarCuenta('comprador')
L.reiniciarMemoriaLicencia()
assert.equal(L.leerEstadoLicencia().aprobada,true)

// Licencia obtenida mediante el examen: tampoco se vende otra.
A.activarCuenta('examen')
A.guardarPartida('arsenal',JSON.stringify({plata:100000,armas:['punos']}))
L.registrarResultadoTeoria(true,20)
L.registrarResultadoPractica(true)
const directo=(precio=100000)=>A.guardarCompraLicenciaLocal({
 precio,arsenal:{plata:100000,armas:['punos'],balas:{},chaleco:0},
 licencia:{version:1,aprobada:true,teoriaAprobada:true,reintentoHasta:0,fecha:new Date().toISOString(),aciertosTeoria:0}
})
assert.equal(directo().codigo,'ya_tiene')
assert.equal(guardado().plata,100000)

// Si falla la copia final después del cobro, la licencia comprada sigue disponible.
A.activarCuenta('interrupcion')
A.guardarPartida('arsenal',JSON.stringify({plata:100000,armas:['punos']}))
assert.equal(L.tieneLicencia(),false,'Las cuentas están separadas')
L.registrarResultadoTeoria(false,2)
fallar=(k,v)=>k.startsWith('pavlodar.inicio.licencia.')&&!v.includes('compraPendiente')
assert.equal(directo().ok,true)
fallar=()=>false
assert.equal(guardado().plata,0)
assert.equal(L.tieneLicencia(),true)
assert.equal(tieneLicenciaGuardada(),true)
A.guardarPartida('nombre','prueba')
assert.equal(L.tieneLicencia(),true)
assert.equal(directo().codigo,'ya_tiene')
// Una escritura posterior, como la herramienta de prueba, reemplaza el estado pendiente.
L.guardarEstadoLicencia({...L.ESTADO_LICENCIA_DEFECTO})
assert.equal(L.tieneLicencia(),false)

// El saldo guardado también limita la compra.
A.guardarPartida('arsenal',JSON.stringify({plata:1}))
assert.equal(directo().codigo,'sin_saldo')

// El proveedor se puede sustituir por uno remoto.
let remoto=0
const futuro=crearCompraLicencia({
 consultar:()=>({disponible:true,precio:100000,saldo:100000,licenciada:false}),
 async ejecutar(){remoto++;return {ok:true,precio:100000,saldo:0}}
})
assert.equal((await futuro.comprar({confirmado:true})).ok,true)
assert.equal(remoto,1)

A.activarModoLegado()
assert.equal((await C.comprar({confirmado:true})).ok,false)

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const ui=leer('dist/autoescuela.js')
const idiomas=await Promise.all(['ruso','kazajo','ingles'].map(async n=>(await import('../dist/'+n+'.js')).default))
// Экзаменатор больше не продаёт права.
assert.doesNotMatch(ui,/compraLicencia|data-comprar-licencia|data-confirmar-compra|confirmarCompra/)
const retirados=[
 "No tienes suficiente dinero para comprar la licencia. Precio: {precio}. Tu saldo: {saldo}.",
 "Ya tienes licencia de conducir.",
 "Para comprar la licencia necesitas entrar en tu cuenta.",
 "La compra está en proceso.",
 "No se pudo completar la compra de la licencia. Revisa tu saldo y tu licencia antes de volver a intentarlo.",
 "Compraste tu licencia de conducir por {precio}. Ya puedes trabajar de taxista: {lugar}. Ruta marcada.",
 "Compraste tu licencia de conducir por {precio}. Ya puedes trabajar de taxista: {lugar}.",
 "El examen es gratuito. También puedes comprar una licencia igual sin examen por {precio}.",
 "Comprar licencia por {precio}",
 "Confirmar compra de licencia",
 "¿Pagar {precio} por tu licencia de conducir?",
 "Tu saldo: {saldo}. Después de la compra: {restante}.",
 "Confirmar y pagar"
];
for(const texto of retirados){
 assert.ok(!ui.includes(texto),texto)
 for(const d of idiomas)assert.equal(d[texto],undefined,texto)
}
// Бесплатный экзамен остаётся доступен.
assert.ok(ui.includes('data-teoria="1"'))
assert.ok(ui.includes('data-practica="1"'))
assert.ok(ui.includes("b.onclick=iniciarTeoria"))
assert.ok(ui.includes("b.onclick=iniciarPractica"))

// Ранее купленные права сохраняются после повторного входа.
A.activarCuenta('interrupcion')
L.guardarEstadoLicencia({version:1,aprobada:true,teoriaAprobada:true,reintentoHasta:0,fecha:new Date().toISOString(),aciertosTeoria:0})
A.activarCuenta('comprador')
L.reiniciarMemoriaLicencia()
assert.equal(L.tieneLicencia(),true)
assert.equal(tieneLicenciaGuardada(),true)

console.log('OK prueba_compra_licencia: бесплатный экзамен, без продажи у NPC, сохранённые права')
