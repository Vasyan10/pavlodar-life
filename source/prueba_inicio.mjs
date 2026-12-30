// Saldo inicial y primera misión de Pavlodar: una vez por cuenta.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const datos=new Map()
let fallar=null
globalThis.localStorage={
 getItem(k){return datos.has(k)?datos.get(k):null},
 setItem(k,v){if(fallar&&k.startsWith(fallar)){const e=new Error('quota');e.name='QuotaExceededError';throw e}datos.set(k,String(v))},
 removeItem(k){datos.delete(k)},
 key(i){return [...datos.keys()][i]??null},
 get length(){return datos.size}
}
const A=await import('../dist/almacenCuenta.js')
const I=await import('../dist/inicio.js')
const {crearServicioCuentas}=await import('../dist/cuentas.js')
const defaultExport=async f=>(await import(f)).default

let n=0
async function recargar(){return (await import('../dist/arsenal.js?recarga='+(++n))).arsenal}
const saldo=()=>JSON.parse(A.leerPartida('arsenal')||'{}').plata??0

assert.equal(I.SALDO_INICIAL,50000)
assert.deepEqual([I.ENTRADA_AUTOCZON.x,I.ENTRADA_AUTOCZON.z],[40325.0,36650.2])
assert.equal(I.MISION_INICIAL.pasos[0].lugar,I.ENTRADA_AUTOCZON)
assert.equal(I.MISION_INICIAL.siguiente,'examen-autoczon')
assert.equal(I.inicioHabilitado({pavlodar:true,prueba:false,modo:'cuenta'}),true)
assert.equal(I.inicioHabilitado({pavlodar:false,prueba:false,modo:'cuenta'}),false)
assert.equal(I.inicioHabilitado({pavlodar:true,prueba:true,modo:'cuenta'}),false)
assert.equal(I.inicioHabilitado({pavlodar:true,prueba:false,modo:'legado'}),false)

const sesion=new Map()
const ss={getItem:k=>sesion.get(k)??null,setItem:(k,v)=>sesion.set(k,String(v)),removeItem:k=>sesion.delete(k)}
const servicio=crearServicioCuentas({local:globalThis.localStorage,sesion:ss,iteraciones:1000,esperar:async()=>{}})
const claveUsuario=['Prueba','12345'].join('')
const reg=await servicio.registrar({apodo:'Jugador1',nombre:'Иван',apellido:'Петров',clave:claveUsuario,recordar:true})
assert.equal(reg.ok,true)
const id1=reg.perfil.id

// Cuenta nueva: exactamente 50 000, no acumulado.
let w=await recargar()
assert.equal(w.plata,0)
assert.equal(w.darSaldoInicial().concedido,true)
assert.equal(w.plata,50000)
assert.equal(saldo(),50000)
assert.equal(w.darSaldoInicial().concedido,false)
w=await recargar();w.darSaldoInicial();assert.equal(w.plata,50000)

// Gastar hasta cero, cerrar sesión y volver a entrar.
assert.equal(w.pagar(50000),true)
assert.equal(I.progresoInicial().paso,'llegar')
assert.equal(I.completarLlegadaInicial(),true)
await servicio.cerrarSesion()
assert.equal(I.otorgarSaldoInicial().ok,false)
assert.equal(I.progresoInicial(),null)
const login=await servicio.iniciarSesion({apodo:'Jugador1',clave:claveUsuario})
assert.equal(login.ok,true)
w=await recargar();w.darSaldoInicial()
assert.equal(w.plata,0)
assert.equal(I.progresoInicial().paso,'examen-autoczon')

// Otra cuenta independiente; una pestaña sin permiso no escribe.
A.activarCuenta('bloqueada')
A.controlarEscritura(()=>false)
assert.equal(I.otorgarSaldoInicial().codigo,'otra_pestana')
assert.equal(A.leerInicioCuenta('saldo').valor,null)
assert.equal(I.completarLlegadaInicial(),false)
A.controlarEscritura(null)
w=await recargar();w.darSaldoInicial();assert.equal(w.plata,50000)
assert.equal(I.progresoInicial().paso,'llegar')

// Cuentas existentes: completar hasta 50 000 una sola vez, conservando objetos y respaldo.
A.activarCuenta('pobre')
const viejo=JSON.stringify({plata:12000,armas:['punos','model10'],balas:{'.38':6},chaleco:40})
A.guardarPartida('arsenal',viejo)
w=await recargar();w.darSaldoInicial()
assert.equal(w.plata,50000)
assert.equal(w.tiene('model10'),true)
assert.equal(w.chaleco,40)
assert.equal(A.leerInicioCuenta('respaldo').valor,viejo)
w.pagar(50000)
w=await recargar();w.darSaldoInicial();assert.equal(w.plata,0)

A.activarCuenta('rica')
A.guardarPartida('arsenal',JSON.stringify({plata:80000,armas:['punos'],balas:{},chaleco:0}))
w=await recargar();w.darSaldoInicial()
assert.equal(w.plata,80000)
w.pagar(70000)
w=await recargar();w.darSaldoInicial();assert.equal(w.plata,10000)

// Datos anteriores de misiones.
A.activarCuenta('antigua')
A.guardarPartida('misiones',JSON.stringify({hechas:[],plata:60000}))
w=await recargar();w.darSaldoInicial()
assert.equal(w.plata,60000)

// Fallo al escribir la marca: no cambia el saldo mostrado y se puede reintentar.
A.activarCuenta('fallo')
w=await recargar()
fallar='pavlodar.inicio.saldo.'
assert.equal(w.darSaldoInicial().ok,false)
assert.equal(w.plata,0)
assert.equal(saldo(),0)
fallar=null
assert.equal(w.darSaldoInicial().concedido,true)
assert.equal(w.plata,50000)

// Guardado dañado: no se sobrescribe.
A.activarCuenta('danada')
A.guardarPartida('arsenal','{roto')
assert.equal(I.otorgarSaldoInicial().ok,false)
assert.equal(A.leerPartida('arsenal'),'{roto')

A.activarCuenta(id1)
w=await recargar();w.darSaldoInicial();assert.equal(w.plata,0)

// Modo legado (?prueba, Bogotá): el módulo no concede nada.
A.activarModoLegado()
assert.equal(I.otorgarSaldoInicial().ok,false)

const textos=['Ve al АвтоЦОН','АвтоЦОН',...I.MISION_INICIAL.pasos.map(p=>p.texto),
 'Llegaste al АвтоЦОН. El examen estará disponible pronto. Mientras tanto, trabaja de repartidor (K en moto o bicicleta) o de taxista: {lugar}. Ruta marcada.','Saldo inicial: {plata}']
for(const f of ['ruso','kazajo','ingles']){
 const d=await defaultExport('../dist/'+f+'.js')
 for(const k of textos)assert.ok(d[k]?.trim(),f+': falta '+k)
}
assert.equal((await defaultExport('../dist/ruso.js'))['Ve al АвтоЦОН'],'Поезжай в АвтоЦОН')
const juego=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.ok(juego.includes("prueba:opciones.has('prueba')"))
console.log('Inicio en Pavlodar: saldo único, cuentas existentes y misión al АвтоЦОН verificados')
