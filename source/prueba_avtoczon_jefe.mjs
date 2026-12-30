import assert from 'node:assert/strict'
import http from 'node:http'
import crypto from 'node:crypto'
import {Mesa} from '../servidor/src/plaza.js'
import {crearAlmacenMemoria} from '../servidor/src/economia.js'
import {
 PRECIO_JEFE_MIN,PRECIO_JEFE_MAX,PRECIO_JEFE_DEFECTO,PRECIO_SIN_JEFE,AUSENCIA_JEFE_MS,EMPRESAS,
} from '../servidor/src/empresas.js'

const AUTOCZON = EMPRESAS.autoczon

function crearWsFalso(){
 let att = null
 const mensajes = []
 return {
  mensajes,
  cerrado: null,
  serializeAttachment(v){ att = structuredClone(v) },
  deserializeAttachment(){ return att ? structuredClone(att) : null },
  send(t){ mensajes.push(JSON.parse(t)) },
  close(code, reason){ this.cerrado = {code, reason} },
  limpiar(){ mensajes.length = 0 },
 }
}

function ult(ws, tipo){
 for(let i = ws.mensajes.length - 1; i >= 0; i--) if(ws.mensajes[i].t === tipo) return ws.mensajes[i]
 return null
}

async function entrarYAuth(mesa, todos, ws, nombre, token, saldoInicial = 0, licenciaInicial = false){
 mesa.sumar(ws, todos)
 const id = ult(ws, 'hola').id
 mesa.recibir(ws, JSON.stringify({t:'entrar', nombre}), todos)
 mesa.recibir(ws, JSON.stringify({
  t:'cuenta_auth', token, migrar:{saldo: saldoInicial, licencia: licenciaInicial},
 }), todos)
 await mesa.esperar()
 assert.equal(ult(ws, 'cuenta')?.ok, true)
 return id
}

function mover(mesa, todos, ws, x, z){
 mesa.recibir(ws, JSON.stringify({t:'p', d:[x, z, 0, 0, 0, 0, 0, 0, 0, 0, 0]}), todos)
}

// 1. Jefe único, precio 75 000–150 000 (defecto 100 000), renuncia, desconexión y ausencia de 5 min
{
 let reloj = 10_000
 const almacen = crearAlmacenMemoria()
 const mesa = new Mesa(() => reloj, null, {almacen, codigoDueno: 'sec-test-owner'})
 const wsJefe = crearWsFalso()
 const wsOtro = crearWsFalso()
 const todos = [wsJefe, wsOtro]

 const idJefe = await entrarYAuth(mesa, [wsJefe], wsJefe, 'BossOne', 'tok-boss-one-1234567890abcdef1234xxxxxxxxxx', 50_000)
 const idOtro = await entrarYAuth(mesa, todos, wsOtro, 'SecondOne', 'tok-second-1234567890abcdef1234xxxxxxxxxxxx', 200_000)
 mover(mesa, todos, wsJefe, AUTOCZON.x, AUTOCZON.z)
 mover(mesa, todos, wsOtro, AUTOCZON.x + 3, AUTOCZON.z)

 wsJefe.limpiar(); wsOtro.limpiar()
 mesa.recibir(wsJefe, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos)
 await mesa.esperar()
 const u1 = ult(wsJefe, 'empresa_unirse')
 assert.equal(u1.ok, true)
 assert.equal(u1.jefe.id, idJefe)
 assert.equal(u1.jefe.precioLicencia, PRECIO_JEFE_DEFECTO)
 assert.equal(PRECIO_JEFE_DEFECTO, 100_000)

 // Segundo jugador no puede tomar puesto de jefe ocupado
 mesa.recibir(wsOtro, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos)
 await mesa.esperar()
 assert.equal(ult(wsOtro, 'empresa_unirse').ok, false)
 assert.equal(ult(wsOtro, 'empresa_unirse').codigo, 'jefe_ocupado')

 // Límites de precio: 75 000–150 000
 assert.equal(PRECIO_JEFE_MIN, 75_000)
 assert.equal(PRECIO_JEFE_MAX, 150_000)
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_precio', precio: 74_999}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_precio').ok, false)
 assert.equal(ult(wsJefe, 'avtoczon_precio').codigo, 'precio_invalido')

 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_precio', precio: 150_001}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_precio').ok, false)
 assert.equal(ult(wsJefe, 'avtoczon_precio').codigo, 'precio_invalido')

 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_precio', precio: 75_000}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_precio').ok, true)
 assert.equal(ult(wsJefe, 'avtoczon_precio').precio, 75_000)

 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_precio', precio: 150_000}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_precio').ok, true)
 assert.equal(ult(wsJefe, 'avtoczon_precio').precio, 150_000)

 // Empleado no puede cambiar precio
 mesa.recibir(wsOtro, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'empleado'}), todos)
 await mesa.esperar()
 assert.equal(ult(wsOtro, 'empresa_unirse').ok, true)
 mesa.recibir(wsOtro, JSON.stringify({t:'avtoczon_precio', precio: 90_000}), todos)
 await mesa.esperar()
 assert.equal(ult(wsOtro, 'avtoczon_precio').ok, false)
 assert.equal(ult(wsOtro, 'avtoczon_precio').codigo, 'no_es_jefe')

 // Ausencia > 5 minutos fuera de zona libera el puesto de jefe
 reloj += 1000
 mover(mesa, todos, wsJefe, AUTOCZON.x + 250, AUTOCZON.z + 250) // lejos (> 90m)
 reloj += AUSENCIA_JEFE_MS - 2000
 mover(mesa, todos, wsJefe, AUTOCZON.x + 260, AUTOCZON.z + 260) // aún < 5 min
 mesa.recibir(wsJefe, JSON.stringify({t:'empresa_estado', empresa:'autoczon'}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'empresa_estado').jefe?.id, idJefe)

 reloj += 3000 // > 5 min fuera
 mover(mesa, todos, wsJefe, AUTOCZON.x + 270, AUTOCZON.z + 270)
 assert.equal(ult(wsJefe, 'empresa_aviso')?.codigo, 'jefe_ausente')
 assert.equal(ult(wsOtro, 'empresa_estado')?.jefe, null)

 // Renuncia y desconexión también liberan puesto
 mesa.recibir(wsOtro, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos)
 await mesa.esperar()
 assert.equal(ult(wsOtro, 'empresa_unirse').jefe?.id, idOtro)
 mesa.recibir(wsOtro, JSON.stringify({t:'empresa_salir', empresa:'autoczon'}), todos)
 await mesa.esperar()
 assert.equal(ult(wsOtro, 'empresa_salir').jefe, null)

 mesa.recibir(wsOtro, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos)
 await mesa.esperar()
 assert.equal(ult(wsOtro, 'empresa_unirse').jefe?.id, idOtro)
 mesa.salir(wsOtro, todos)
 assert.equal(ult(wsJefe, 'empresa_estado')?.jefe, null)
}

// 2. Venta del jefe (10% comisión), rechazo, validaciones (auto-venta, lejos, sin saldo, ya tiene)
{
 const almacen = crearAlmacenMemoria()
 const mesa = new Mesa(() => Date.now(), null, {almacen})
 const wsJefe = crearWsFalso()
 const wsComp = crearWsFalso()
 const wsPobre = crearWsFalso()
 const todos = [wsJefe, wsComp, wsPobre]

 const idJefe = await entrarYAuth(mesa, [wsJefe], wsJefe, 'JefeVenta', 'tok-jv-1234567890abcdef1234xxxxxxxxxxxxxxxx', 50_000)
 const idComp = await entrarYAuth(mesa, [wsJefe, wsComp], wsComp, 'CompradorUno', 'tok-c1-1234567890abcdef1234xxxxxxxxxxxxxxxx', 200_000)
 const idPobre = await entrarYAuth(mesa, todos, wsPobre, 'PobreUno', 'tok-p1-1234567890abcdef1234xxxxxxxxxxxxxxxx', 20_000)

 mover(mesa, todos, wsJefe, AUTOCZON.x, AUTOCZON.z)
 mover(mesa, todos, wsComp, AUTOCZON.x + 50, AUTOCZON.z) // lejos (> 15 m)
 mover(mesa, todos, wsPobre, AUTOCZON.x + 2, AUTOCZON.z)

 mesa.recibir(wsJefe, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos)
 await mesa.esperar()
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_precio', precio: 120_000}), todos)
 await mesa.esperar()

 // Auto-venta prohibida
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_ofrecer', targetId: idJefe}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_oferta_enviada').codigo, 'auto_venta')

 // Comprador demasiado lejos
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_ofrecer', targetId: idComp}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_oferta_enviada').codigo, 'lejos')

 // Comprador sin saldo
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_ofrecer', targetId: idPobre}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_oferta_enviada').codigo, 'sin_saldo')

 // Acercar comprador y probar rechazo primero
 mover(mesa, todos, wsComp, AUTOCZON.x + 4, AUTOCZON.z)
 wsJefe.limpiar(); wsComp.limpiar()
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_ofrecer', targetId: idComp}), todos)
 await mesa.esperar()
 const ofRech = ult(wsComp, 'avtoczon_oferta')
 assert.equal(ofRech.trato.precio, 120_000)

 mesa.recibir(wsComp, JSON.stringify({t:'avtoczon_responder', tratoId: ofRech.trato.id, aceptar: false}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_trato_fin').ok, false)
 assert.equal(ult(wsJefe, 'avtoczon_trato_fin').codigo, 'rechazado')

 // Oferta nueva y aceptación -> comprador paga 120 000, jefe gana 12 000 (10%)
 wsJefe.limpiar(); wsComp.limpiar()
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_ofrecer', targetId: idComp}), todos)
 await mesa.esperar()
 const ofOk = ult(wsComp, 'avtoczon_oferta')
 mesa.recibir(wsComp, JSON.stringify({t:'avtoczon_responder', tratoId: ofOk.trato.id, aceptar: true, opId:'op-jefe-1'}), todos)
 await mesa.esperar()

 const finComp = ult(wsComp, 'avtoczon_trato_fin')
 assert.equal(finComp.ok, true)
 assert.equal(finComp.precio, 120_000)
 assert.equal(ult(wsComp, 'cuenta').estado.saldo, 80_000)
 assert.equal(ult(wsComp, 'cuenta').estado.licencia, true)
 assert.equal(ult(wsJefe, 'cuenta').estado.saldo, 62_000) // 50 000 + 12 000

 // Ya tiene licencia -> rechaza nueva oferta
 wsJefe.limpiar()
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_ofrecer', targetId: idComp}), todos)
 await mesa.esperar()
 assert.equal(ult(wsJefe, 'avtoczon_oferta_enviada').codigo, 'ya_tiene')
}

// 3. Venta de empleado: con jefe (5% + 5% al precio del jefe) y sin jefe (5% a 100 000 ₸)
{
 const almacen = crearAlmacenMemoria()
 const mesa = new Mesa(() => Date.now(), null, {almacen})
 const wsJefe = crearWsFalso()
 const wsEmp = crearWsFalso()
 const wsComp1 = crearWsFalso()
 const wsComp2 = crearWsFalso()
 const todos = [wsJefe, wsEmp, wsComp1, wsComp2]

 await entrarYAuth(mesa, [wsJefe], wsJefe, 'JefeReparto', 'tok-jr-1234567890abcdef1234xxxxxxxxxxxxxxxx', 50_000)
 await entrarYAuth(mesa, [wsJefe, wsEmp], wsEmp, 'EmpleadoUno', 'tok-e1-1234567890abcdef1234xxxxxxxxxxxxxxxx', 50_000)
 const idC1 = await entrarYAuth(mesa, [wsJefe, wsEmp, wsComp1], wsComp1, 'ClienteConJefe', 'tok-ccj-1234567890abcdef1234xxxxxxxxxxxxxxx', 200_000)
 const idC2 = await entrarYAuth(mesa, todos, wsComp2, 'ClienteSinJefe', 'tok-csj-1234567890abcdef1234xxxxxxxxxxxxxxx', 200_000)

 for(const w of todos) mover(mesa, todos, w, AUTOCZON.x, AUTOCZON.z)

 mesa.recibir(wsJefe, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos)
 await mesa.esperar()
 mesa.recibir(wsJefe, JSON.stringify({t:'avtoczon_precio', precio: 140_000}), todos)
 await mesa.esperar()
 mesa.recibir(wsEmp, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'empleado'}), todos)
 await mesa.esperar()

 // Empleado vende con jefe activo a 140 000 -> 7 000 (5%) empleado + 7 000 (5%) jefe
 wsJefe.limpiar(); wsEmp.limpiar(); wsComp1.limpiar()
 mesa.recibir(wsEmp, JSON.stringify({t:'avtoczon_ofrecer', targetId: idC1}), todos)
 await mesa.esperar()
 const of1 = ult(wsComp1, 'avtoczon_oferta')
 assert.equal(of1.trato.precio, 140_000)
 mesa.recibir(wsComp1, JSON.stringify({t:'avtoczon_responder', tratoId: of1.trato.id, aceptar: true, opId:'op-emp-1'}), todos)
 await mesa.esperar()

 assert.equal(ult(wsComp1, 'cuenta').estado.saldo, 60_000)
 assert.equal(ult(wsComp1, 'cuenta').estado.licencia, true)
 assert.equal(ult(wsEmp, 'cuenta').estado.saldo, 57_000)  // 50 000 + 7 000
 assert.equal(ult(wsJefe, 'cuenta').estado.saldo, 57_000) // 50 000 + 7 000

 // Jefe se va -> empleado vende a PRECIO_SIN_JEFE (100 000), recibe 5 000 (5%)
 mesa.recibir(wsJefe, JSON.stringify({t:'empresa_salir', empresa:'autoczon'}), todos)
 await mesa.esperar()
 wsEmp.limpiar(); wsComp2.limpiar()
 mesa.recibir(wsEmp, JSON.stringify({t:'avtoczon_ofrecer', targetId: idC2}), todos)
 await mesa.esperar()
 const of2 = ult(wsComp2, 'avtoczon_oferta')
 assert.equal(of2.trato.precio, PRECIO_SIN_JEFE)
 assert.equal(PRECIO_SIN_JEFE, 100_000)
 mesa.recibir(wsComp2, JSON.stringify({t:'avtoczon_responder', tratoId: of2.trato.id, aceptar: true, opId:'op-emp-2'}), todos)
 await mesa.esperar()

 assert.equal(ult(wsComp2, 'cuenta').estado.saldo, 100_000)
 assert.equal(ult(wsComp2, 'cuenta').estado.licencia, true)
 assert.equal(ult(wsEmp, 'cuenta').estado.saldo, 62_000) // 57 000 + 5 000
}

// 4. Modo de aprobación del dueño (desactivado por defecto, persistente tras reinicio DO)
{
 const almacen = crearAlmacenMemoria()
 const secreto = 'codigo-dueno-prueba'
 const mesa1 = new Mesa(() => Date.now(), null, {almacen, codigoDueno: secreto})
 const wsDueno = crearWsFalso()
 const wsCand = crearWsFalso()
 const todos1 = [wsDueno, wsCand]

 await entrarYAuth(mesa1, [wsDueno], wsDueno, 'Vasyan', 'tok-vasyan-1234567890abcdef1234xxxxxxxxxxxx', 0)
 await entrarYAuth(mesa1, todos1, wsCand, 'Candidato', 'tok-cand-1234567890abcdef1234xxxxxxxxxxxxxx', 0)

 // Jugador normal no puede cambiar config
 mesa1.recibir(wsCand, JSON.stringify({t:'empresa_config', empresa:'autoczon', requiereAprobacionDueno: true}), todos1)
 await mesa1.esperar()
 assert.equal(ult(wsCand, 'empresa_config').ok, false)
 assert.equal(ult(wsCand, 'empresa_config').codigo, 'solo_dueno')

 // Dueño se verifica con OWNER_CAR_CODE y activa aprobación
 mesa1.recibir(wsDueno, JSON.stringify({t:'dueno', codigo: secreto}), todos1)
 await mesa1.esperar()
 assert.equal(ult(wsDueno, 'dueno').ok, true)

 mesa1.recibir(wsDueno, JSON.stringify({t:'empresa_config', empresa:'autoczon', requiereAprobacionDueno: true}), todos1)
 await mesa1.esperar()
 assert.equal(ult(wsDueno, 'empresa_config').ok, true)
 assert.equal(ult(wsDueno, 'empresa_config').requiereAprobacionDueno, true)

 // Simular reinicio del Durable Object (mismo almacen)
 const mesa2 = new Mesa(() => Date.now(), null, {almacen, codigoDueno: secreto})
 const wsDueno2 = crearWsFalso()
 const wsCand2 = crearWsFalso()
 const todos2 = [wsDueno2, wsCand2]

 await entrarYAuth(mesa2, [wsDueno2], wsDueno2, 'Vasyan', 'tok-vasyan-1234567890abcdef1234xxxxxxxxxxxx', 0)
 await entrarYAuth(mesa2, todos2, wsCand2, 'Candidato', 'tok-cand-1234567890abcdef1234xxxxxxxxxxxxxx', 0)
 mesa2.recibir(wsDueno2, JSON.stringify({t:'dueno', codigo: secreto}), todos2)
 await mesa2.esperar()

 // Sin aprobación del dueño, Candidato es bloqueado
 mesa2.recibir(wsCand2, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos2)
 await mesa2.esperar()
 assert.equal(ult(wsCand2, 'empresa_unirse').ok, false)
 assert.equal(ult(wsCand2, 'empresa_unirse').codigo, 'requiere_aprobacion')

 // Dueño aprueba a Candidato -> ahora sí puede ser jefe
 mesa2.recibir(wsDueno2, JSON.stringify({t:'empresa_aprobar', empresa:'autoczon', apodo:'Candidato', aprobado: true}), todos2)
 await mesa2.esperar()
 assert.equal(ult(wsDueno2, 'empresa_aprobar').ok, true)

 mesa2.recibir(wsCand2, JSON.stringify({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'}), todos2)
 await mesa2.esperar()
 assert.equal(ult(wsCand2, 'empresa_unirse').ok, true)
 assert.equal(ult(wsCand2, 'empresa_unirse').jefe?.nombre, 'Candidato')
}

// 5. Prueba real con 2 clientes WebSocket en un servidor local (RFC 6455 mínimo sobre node:http)
function crearServidorWsLocal(mesa){
 const sockets = new Set()

 function frameTexto(str){
  const data = Buffer.from(str, 'utf8')
  const len = data.length
  let header
  if(len < 126){
   header = Buffer.from([0x81, len])
  }else if(len < 65536){
   header = Buffer.alloc(4)
   header[0] = 0x81; header[1] = 126; header.writeUInt16BE(len, 2)
  }else{
   header = Buffer.alloc(10)
   header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2)
  }
  return Buffer.concat([header, data])
 }

 const server = http.createServer((req, res) => { res.writeHead(404); res.end() })
 server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key']
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.write(
   'HTTP/1.1 101 Switching Protocols\r\n'
   + 'Upgrade: websocket\r\n'
   + 'Connection: Upgrade\r\n'
   + 'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  )
  let att = null
  const ws = {
   serializeAttachment(v){ att = structuredClone(v) },
   deserializeAttachment(){ return att ? structuredClone(att) : null },
   send(str){ if(!socket.destroyed) socket.write(frameTexto(str)) },
   close(){ try{ socket.end() }catch{} },
  }
  sockets.add(ws)
  mesa.sumar(ws, [...sockets])

  let buf = Buffer.alloc(0)
  socket.on('data', chunk => {
   buf = Buffer.concat([buf, chunk])
   while(buf.length >= 2){
    const opcode = buf[0] & 0x0f
    const masked = (buf[1] & 0x80) !== 0
    let len = buf[1] & 0x7f
    let off = 2
    if(len === 126){ if(buf.length < 4) return; len = buf.readUInt16BE(2); off = 4 }
    else if(len === 127){ if(buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10 }
    const maskLen = masked ? 4 : 0
    if(buf.length < off + maskLen + len) return
    const mask = masked ? buf.subarray(off, off + 4) : null
    const payload = Buffer.from(buf.subarray(off + maskLen, off + maskLen + len))
    if(mask) for(let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3]
    buf = buf.subarray(off + maskLen + len)
    if(opcode === 0x8){ socket.end(); return }
    if(opcode === 0x1){
     mesa.recibir(ws, payload.toString('utf8'), [...sockets])
    }
   }
  })
  socket.on('close', () => {
   sockets.delete(ws)
   mesa.salir(ws, [...sockets])
  })
 })
 return server
}

function conectarClienteWs(url){
 return new Promise((resolve, reject) => {
  const ws = new WebSocket(url)
  const cola = []
  const waiters = []
  ws.addEventListener('message', ev => {
   const msg = JSON.parse(String(ev.data))
   for(let i = 0; i < waiters.length; i++){
    if(waiters[i].pred(msg)){
     const w = waiters.splice(i, 1)[0]
     w.resolve(msg)
     return
    }
   }
   cola.push(msg)
  })
  ws.addEventListener('open', () => resolve({
   ws,
   enviar(obj){ ws.send(JSON.stringify(obj)) },
   esperar(pred, ms = 4000){
    for(let i = 0; i < cola.length; i++){
     if(pred(cola[i])) return Promise.resolve(cola.splice(i, 1)[0])
    }
    return new Promise((res, rej) => {
     const timer = setTimeout(() => rej(new Error('Timeout esperando mensaje WS')), ms)
     waiters.push({
      pred,
      resolve(m){ clearTimeout(timer); res(m) },
     })
    })
   },
   cerrar(){ ws.close() },
  }))
  ws.addEventListener('error', reject)
 })
}

{
 const almacen = crearAlmacenMemoria()
 const mesa = new Mesa(() => Date.now(), null, {almacen})
 const server = crearServidorWsLocal(mesa)
 await new Promise(res => server.listen(0, '127.0.0.1', res))
 const {port} = server.address()
 const url = 'ws://127.0.0.1:' + port + '/ws'

 const c1 = await conectarClienteWs(url)
 const c2 = await conectarClienteWs(url)
 try{
  const hola1 = await c1.esperar(m => m.t === 'hola')
  const hola2 = await c2.esperar(m => m.t === 'hola')
  assert.ok(hola1.id && hola2.id && hola1.id !== hola2.id)

  c1.enviar({t:'entrar', nombre:'WsJefe'})
  c2.enviar({t:'entrar', nombre:'WsComprador'})

  c1.enviar({t:'cuenta_auth', token:'tok-ws-jefe-1234567890abcdef1234xxxxxxxxxxx', migrar:{saldo: 50_000, licencia: false}})
  c2.enviar({t:'cuenta_auth', token:'tok-ws-comp-1234567890abcdef1234xxxxxxxxxxx', migrar:{saldo: 150_000, licencia: false}})
  const est1 = await c1.esperar(m => m.t === 'cuenta')
  const est2 = await c2.esperar(m => m.t === 'cuenta')
  assert.equal(est1.estado.saldo, 50_000)
  assert.equal(est2.estado.saldo, 150_000)

  // Posicionar ambos junto al АвтоЦОН
  c1.enviar({t:'p', d:[AUTOCZON.x, AUTOCZON.z, 0, 0, 0, 0, 0, 0, 0, 0, 0]})
  c2.enviar({t:'p', d:[AUTOCZON.x + 3, AUTOCZON.z + 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]})

  // Cliente 1 se vuelve jefe y fija precio 90 000 ₸
  c1.enviar({t:'empresa_unirse', empresa:'autoczon', rol:'jefe'})
  const un = await c1.esperar(m => m.t === 'empresa_unirse')
  assert.equal(un.ok, true)

  c1.enviar({t:'avtoczon_precio', precio: 90_000})
  const pr = await c1.esperar(m => m.t === 'avtoczon_precio')
  assert.equal(pr.ok, true)
  assert.equal(pr.precio, 90_000)

  // Cliente 1 ofrece licencia a Cliente 2
  c1.enviar({t:'avtoczon_ofrecer', targetId: hola2.id})
  const oferta = await c2.esperar(m => m.t === 'avtoczon_oferta')
  assert.equal(oferta.trato.precio, 90_000)
  assert.equal(oferta.trato.vendedorNombre, 'WsJefe')

  // Cliente 2 confirma y paga
  c2.enviar({t:'avtoczon_responder', tratoId: oferta.trato.id, aceptar: true, opId:'ws-deal-1'})
  const [fin1, fin2, saldo1, saldo2] = await Promise.all([
   c1.esperar(m => m.t === 'avtoczon_trato_fin'),
   c2.esperar(m => m.t === 'avtoczon_trato_fin'),
   c1.esperar(m => m.t === 'cuenta'),
   c2.esperar(m => m.t === 'cuenta'),
  ])
  assert.equal(fin1.ok, true)
  assert.equal(fin2.ok, true)
  assert.equal(saldo2.estado.saldo, 60_000)   // 150 000 - 90 000
  assert.equal(saldo2.estado.licencia, true)
  assert.equal(saldo1.estado.saldo, 59_000)   // 50 000 + 9 000 (10%)
 }finally{
  c1.cerrar()
  c2.cerrar()
  await new Promise(res => server.close(res))
 }
}

console.log('OK prueba_avtoczon_jefe (jefe/empleado, 75-150k, 10%/5%+5%, 5 min ausencia, dueño, 2 clientes WS)')
