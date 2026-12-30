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
// 4. Licencia por examen en el servidor (idempotente).
mesa.recibir(ws1,JSON.stringify({t:'cuenta_licencia_examen',opId:'ex-1'}),todos)
mesa.recibir(ws1,JSON.stringify({t:'cuenta_licencia_examen',opId:'ex-1'}),todos)
await mesa.esperar()
assert.equal(ws1.recibidos.at(-1).ok,true)
assert.equal(ws1.recibidos.at(-1).estado.licencia,true)

// 5. Límites de ingresos generosos con cubo continuo + gastos sin límite de tamaño + idempotencia.
const ws3=crearSocket()
const token3='C'.repeat(43)
mesa.sumar(ws3,[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'entrar',nombre:'Aliya'}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_auth',token:token3}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL)

// Superar MAX_INGRESO_EVENTO (250 000) se rechaza.
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'big-1',tipo:'ingreso',monto:MAX_INGRESO_EVENTO+1}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,false)
assert.equal(ws3.recibidos.at(-1).codigo,'limite_evento')

// Carrera larga de taxi (65 000), flete largo (250 000) y ráfaga hasta 600 000/min pasan con idempotencia.
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-1',tipo:'ingreso',monto:250000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-1',tipo:'ingreso',monto:250000}),[ws1,ws2,ws3]) // duplicado
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-2',tipo:'ingreso',monto:250000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-3',tipo:'ingreso',monto:100000}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+600000)

// Ráfaga por encima del presupuesto de 600 000 -> limite_ritmo; tras 10 s se recargan 100 000.
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-4',tipo:'ingreso',monto:50000}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,false)
assert.equal(ws3.recibidos.at(-1).codigo,'limite_ritmo')

t+=10_000 // recarga continua: 100 000 ₸ en 10 s
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'inc-4',tipo:'ingreso',monto:50000}),[ws1,ws2,ws3])
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+650000)

// Los gastos nunca se rechazan por tamaño (ej. casa 1.2M o camión 24.85M); si exceden saldo se acota a 0 sin compra gratis.
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'g-1',tipo:'gasto',monto:450000}),[ws1,ws2,ws3])
mesa.recibir(ws3,JSON.stringify({t:'cuenta_mov',opId:'g-1',tipo:'gasto',monto:450000}),[ws1,ws2,ws3]) // duplicado
await mesa.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+200000)

// Gasto muy grande (24 850 000 ₸ furgón) no es rechazado por tamaño.
const wsRico=crearSocket()
mesa.sumar(wsRico,[wsRico])
mesa.recibir(wsRico,JSON.stringify({t:'entrar',nombre:'Rico'}),[wsRico])
mesa.recibir(wsRico,JSON.stringify({t:'cuenta_auth',token:'R'.repeat(43),migrar:{saldo:5_000_000,licencia:true}}),[wsRico])
await mesa.esperar()
mesa.recibir(wsRico,JSON.stringify({t:'cuenta_mov',opId:'g-truck',tipo:'gasto',monto:24_850_000}),[wsRico])
await mesa.esperar()
assert.equal(wsRico.recibidos.at(-1).ok,true)
assert.equal(wsRico.recibidos.at(-1).estado.saldo,0)

// 6. Hibernación del Durable Object: nueva instancia de Mesa con el mismo almacen conserva sesión y datos.
const mesa2=new Mesa(ahora,null,{almacen})
mesa2.recibir(ws3,JSON.stringify({t:'cuenta_estado'}),[ws3])
await mesa2.esperar()
assert.equal(ws3.recibidos.at(-1).ok,true)
assert.equal(ws3.recibidos.at(-1).estado.saldo,SALDO_INICIAL+200000)

// 7. Integración cliente: cola offline persistente, coalescencia, cobrarGuardando, sin sobrescritura y fallo de auth.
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
let pausarRed=false
const envios=[]
const redFake={
 activo:true,
 enviarExtra(m){
  envios.push(m)
  if(pausarRed)return true // simula paquetes en vuelo o perdidos en desconexión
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

// Examen sincroniza licencia.
cli.notificarExamen()
await mesa2.esperar()
await new Promise(r=>setTimeout(r,20))
assert.equal(L.tieneLicencia(),true)
assert.equal((await almacen.get('cta:serik')).licencia,true)

// Desconexión: movimientos offline + cobrarGuardando + coalescencia de pagos pequeños se persisten y se reproducen al reconectar.
redFake.activo=false
for(const fn of oyentesDisc)fn()
assert.equal(cli.activo(),false)

// 4 cajas pequeñas de gruzchik (500 c/u) se fusionan en 1 solo movimiento en cola (ahorro de escrituras DO).
arsenal.sumar(500)
arsenal.sumar(500)
arsenal.sumar(500)
arsenal.sumar(500)
assert.equal(cli.pendientes(),1)

// Un viaje largo de taxi (+42 000) y un gasto vía cobrarGuardando (-12 000).
arsenal.sumar(42000)
arsenal.cobrarGuardando(d=>({ok:true,saldo:d.plata-12000}))
assert.equal(arsenal.plata,140000+2000+42000-12000) // 172 000
assert.equal(cli.pendientes(),2) // 1 ingreso fusionado (44 000) + 1 gasto (12 000)

// Al reconectar, el ack inicial del servidor (140 000) NO borra los +32 000 pendientes; luego los reproduce idempotentemente.
redFake.activo=true
for(const fn of oyentesConn)fn()
await mesa2.esperar()
await new Promise(r=>setTimeout(r,30))
assert.equal(arsenal.plata,172000)
assert.equal((await almacen.get('cta:serik')).saldo,172000)
assert.equal(cli.pendientes(),0)

// Orden de saldo inicial (50 000) + recompensa de misión: funciona si auth ocurre antes o después.
const wsNuevo=crearSocket()
mesa2.sumar(wsNuevo,[wsNuevo])
mesa2.recibir(wsNuevo,JSON.stringify({t:'entrar',nombre:'NuevoInicio'}),[wsNuevo])
mesa2.recibir(wsNuevo,JSON.stringify({t:'cuenta_auth',token:'N'.repeat(43),migrar:{saldo:0,licencia:false}}),[wsNuevo])
await mesa2.esperar()
assert.equal(wsNuevo.recibidos.at(-1).estado.saldo,SALDO_INICIAL) // 50 000 garantizados incluso si migró 0

// Fallo de autenticación (mismo apodo en otro dispositivo): mantiene saldo local y expone errorAuth().
for(const fn of oyentesMsg)fn({t:'cuenta',ok:false,codigo:'token_invalido'})
assert.equal(cli.activo(),false)
assert.equal(cli.errorAuth(),'token_invalido')
assert.equal(arsenal.plata,172000) // saldo local intacto

console.log('OK prueba_servidor_billetera')
