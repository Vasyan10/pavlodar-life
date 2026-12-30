// Pruebas de identidad, billetera y licencia en el servidor (Parte 0).
import assert from 'node:assert/strict'
import {Mesa} from '../servidor/src/plaza.js'
import {
 crearAlmacenMemoria,hashToken,
 SALDO_INICIAL,MAX_SALDO_MIGRACION,
 MAX_INGRESO_EVENTO,VENTANA_INGRESO_MS,
} from '../servidor/src/economia.js'

function crearSocket(){
 const recibidos=[]
 let adjunto=null
 return {
  recibidos,
  cerrado:false,
  send(t){recibidos.push(JSON.parse(t))},
  close(){this.cerrado=true},
  serializeAttachment(v){adjunto=structuredClone(v)},
  deserializeAttachment(){return adjunto?structuredClone(adjunto):null},
 }
}

let t=1_700_000_000_000
const ahora=()=>t
const almacen=crearAlmacenMemoria()
const mesa=new Mesa(ahora,null,{almacen})

const ws1=crearSocket(),ws2=crearSocket()
const todos=[ws1,ws2]
mesa.sumar(ws1,[ws1])
mesa.sumar(ws2,todos)

// 1. Cliente antiguo (sin cuenta_auth) sigue funcionando normalmente.
mesa.recibir(ws2,JSON.stringify({t:'entrar',nombre:'Viejo'}),todos)
mesa.recibir(ws2,JSON.stringify({t:'p',d:[10,20,0,0,0,0,0,0,0,0,0],q:1}),todos)
assert.ok(ws1.recibidos.some(m=>m.t==='entrar'&&m.nombre==='Viejo'))

// 2. Autenticación por token secreto (hash SHA-256 en servidor, sin contraseña).
const token1='A'.repeat(43)
const tokenMalo='B'.repeat(43)
mesa.recibir(ws1,JSON.stringify({t:'entrar',nombre:'Damir'}),todos)
mesa.recibir(ws1,JSON.stringify({t:'cuenta_auth',token:'corto'}),todos)
await mesa.esperar()
assert.equal(ws1.recibidos.at(-1).ok,false)
assert.equal(ws1.recibidos.at(-1).codigo,'token_invalido')

// Migración única con saldo por encima del tope -> acotado a MAX_SALDO_MIGRACION.
mesa.recibir(ws1,JSON.stringify({t:'cuenta_auth',token:token1,migrar:{saldo:9_999_999,licencia:false}}),todos)
await mesa.esperar()
let resp=ws1.recibidos.at(-1)
assert.equal(resp.t,'cuenta')
assert.equal(resp.ok,true)
assert.equal(resp.estado.saldo,MAX_SALDO_MIGRACION)
assert.equal(resp.estado.licencia,false)
assert.equal(resp.estado.migrado,true)

// El token en claro nunca se guarda en el almacenamiento del servidor.
const rawCuenta=await almacen.get('cta:damir')
assert.equal(rawCuenta.tokenHash,await hashToken(token1))
assert.equal(JSON.stringify(rawCuenta).includes(token1),false)

// Token incorrecto es rechazado.
const wsIntruso=crearSocket()
mesa.sumar(wsIntruso,[ws1,ws2,wsIntruso])
mesa.recibir(wsIntruso,JSON.stringify({t:'entrar',nombre:'Damir'}),[ws1,ws2,wsIntruso])
mesa.recibir(wsIntruso,JSON.stringify({t:'cuenta_auth',token:tokenMalo}),[ws1,ws2,wsIntruso])
await mesa.esperar()
assert.equal(wsIntruso.recibidos.at(-1).ok,false)
assert.equal(wsIntruso.recibidos.at(-1).codigo,'token_invalido')

// Segunda migración ignorada (sólo una vez).
mesa.recibir(ws1,JSON.stringify({t:'cuenta_auth',token:token1,migrar:{saldo:500000,licencia:true}}),todos)
await mesa.esperar()
assert.equal(ws1.recibidos.at(-1).estado.licencia,false)

// 3. No existe compra de licencia a NPC en el servidor.
const prevLen=ws1.recibidos.length
mesa.recibir(ws1,JSON.stringify({t:'comprar_licencia_npc',opId:'npc-1'}),todos)
await mesa.esperar()
assert.equal(ws1.recibidos.length,prevLen)
assert.equal((await almacen.get('cta:damir')).licencia,false)

// 4. Licencia por examen en el servidor (idempotente).
mesa.recibir(ws1,JSON.stringify({t:'cuenta_licencia_examen',opId:'ex-1'}),todos)
mesa.recibir(ws1,JSON.stringify({t:'cuenta_licencia_examen',opId:'ex-1'}),todos)
await mesa.esperar()
assert.equal(ws1.recibidos.at(-1).ok,true)
assert.equal(ws1.recibidos.at(-1).estado.licencia,true)

// 5. Límites de ingresos reportados por el cliente, gastos y ritmo por minuto + idempotencia.
const ws3=crearSocket()
const token3='C'.repeat(43)
mesa.sumar(ws3,[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'entrar',nombre:'Aliya'}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_auth',token:token3}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL)

mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'big-1',tipo:'ingreso',monto:MAX_INGRESO_EVENTO+1}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,false)
assert.equal(ws3.recibidos.at(-1).codigo,'limite_evento')

mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-1',tipo:'ingreso',monto:20000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-1',tipo:'ingreso',monto:20000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-2',tipo:'ingreso',monto:25000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-3',tipo:'ingreso',monto:20000}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,false)
assert.equal(ws3.recibidos.at(-1).codigo,'limite_ritmo')
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+45000)

t+=VENTANA_INGRESO_MS+1000
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-4',tipo:'ingreso',monto:10000}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+55000)

// Gasto mayor que saldo se rechaza; gasto válido se descuenta una vez.
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'g-big',tipo:'gasto',monto:999999}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,false)
assert.equal(ws3.recibidos.at(-1).codigo,'sin_saldo')

mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'g-1',tipo:'gasto',monto:15000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'g-1',tipo:'gasto',monto:15000}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+40000)

// 6. Hibernación del Durable Object: nueva instancia de Mesa con el mismo almacen conserva sesión y datos.
const mesa2=new Mesa(ahora,null,{almacen})
mesa2.recibir(ws3,JSON.stringify({t:'cuenta_estado'}),[ws3])
await mesa2.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+40000)

// 7. Integración cliente (cuentaServidor.js + respaldo sin pérdida + modo sin conexión).
const lsMap=new Map()
globalThis.localStorage={
 getItem:k=>lsMap.has(k)?lsMap.get(k):null,
 setItem:(k,v)=>lsMap.set(k,String(v)),
 removeItem:k=>lsMap.delete(k),
 key:i=>[...lsMap.keys()][i]??null,
 get length(){return lsMap.size},
}
const A=await import('../dist/almacenCuenta.js')
A.activarCuenta('c-remoto','Serik')
A.guardarPartida('arsenal',JSON.stringify({plata:140000,armas:['punos'],balas:{},chaleco:0}))
const {arsenal}=await import('../dist/arsenal.js')
const L=await import('../dist/licencia.js')
const {iniciarCuentaServidor}=await import('../dist/cuentaServidor.js')

const wsCli=crearSocket()
mesa2.sumar(wsCli,[wsCli])
mesa2.recibir(wsCli,JSON.stringify({t:'entrar',nombre:'Serik'}),[wsCli])
const oyentesMsg=new Set(),oyentesConn=new Set(),oyentesDisc=new Set()
const redFake={
 activo:true,
 enviarExtra(m){
  mesa2.recibir(wsCli,JSON.stringify(m),[wsCli])
  mesa2.esperar().then(()=>{
   while(wsCli.recibidos.length){
    const msg=wsCli.recibidos.shift()
    for(const fn of oyentesMsg)fn(msg)
   }
  })
  return true
 },
 alMensaje(fn){oyentesMsg.add(fn)},
 alConectar(fn){oyentesConn.add(fn);fn()},
 alDesconectar(fn){oyentesDisc.add(fn)},
}
wsCli.recibidos.length=0
const cli=iniciarCuentaServidor({red:redFake})
await mesa2.esperar()
await new Promise(r=>setTimeout(r,20))
assert.equal(cli.activo(),true)
assert.equal(arsenal.plata,140000)
assert.ok(lsMap.has('pavlodar.respaldo.servidor.v1.c-remoto'))

cli.notificarExamen()
await mesa2.esperar()
await new Promise(r=>setTimeout(r,20))
assert.equal(L.tieneLicencia(),true)
assert.equal((await almacen.get('cta:serik')).licencia,true)

redFake.activo=false
for(const fn of oyentesDisc)fn()
assert.equal(cli.activo(),false)

console.log('OK prueba_servidor_billetera')
