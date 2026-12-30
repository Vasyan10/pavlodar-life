// node source/prueba_servidor_online.mjs
// Pruebas sin dependencias del núcleo del servidor (servidor/src/plaza.js),
// configuración Cloudflare Durable Objects y validaciones de cliente.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {CUPO,MAX_NOMBRE,SALA_PAVLODAR,Mesa,deCasa} from '../servidor/src/plaza.js'
import {SERVIDOR_ONLINE,resolverServidor,coordenadasValidas} from '../dist/redConfig.js'

const leer=rel=>readFileSync(new URL(rel,import.meta.url),'utf8')

// 1. Orígenes permitidos (GitHub Pages de Pavlodar Life, localhost y LAN; nunca bogo.town ni terceros)
for(const ok of [
 'https://vasyan10.github.io',
 'http://localhost:8000',
 'http://127.0.0.1:8000',
 'https://localhost:8443',
 'http://[::1]:8000',
 'http://192.168.1.42:8000',
 'http://10.0.0.5:8000',
 'http://172.16.0.10:8000',
 'http://172.31.255.1:8000'
])assert.equal(deCasa(ok),true,'Debe permitir '+ok)

for(const mal of [
 '',
 null,
 undefined,
 'https://bogo.town',
 'https://salas.bogo.town',
 'https://vasyan10.github.io.evil.com',
 'http://vasyan10.github.io',
 'https://evil.example',
 'http://172.15.0.1:8000',
 'http://172.32.0.1:8000'
])assert.equal(deCasa(mal),false,'Debe rechazar '+String(mal))

// 2. Configuración del cliente y sin referencias a salas.bogo.town
assert.equal(SERVIDOR_ONLINE,'','SERVIDOR_ONLINE debe estar vacío hasta desplegar')
assert.equal(resolverServidor('',''),'')
assert.equal(resolverServidor('','?servidor=ws://127.0.0.1:8787'),'ws://127.0.0.1:8787')
assert.equal(resolverServidor('','?servidor=ws://localhost:8787/plaza/pavlodar'),'ws://localhost:8787')
assert.equal(resolverServidor('','?servidor=wss://[::1]:8787'),'wss://[::1]:8787')
assert.equal(resolverServidor('','?servidor=wss://evil.example:8787'),'','Debe ignorar ?servidor= no local')
assert.equal(resolverServidor('','?servidor=https://127.0.0.1:8787'),'','Debe exigir ws/wss')
assert.equal(resolverServidor('wss://pavlodar.workers.dev/',''),'wss://pavlodar.workers.dev')

const multiSrc=leer('../dist/multijugador.js')
assert.equal(multiSrc.includes('salas.bogo.town'),false,'multijugador.js no debe mencionar salas.bogo.town')

// 3. Coordenadas de Pavlodar aceptadas y fuera de rango rechazadas
assert.equal(coordenadasValidas(41000,40000,true),true,'Centro de Pavlodar debe ser válido')
assert.equal(coordenadasValidas(55000,48000,true),true,'Norte/este de Pavlodar debe ser válido')
assert.equal(coordenadasValidas(0,0,true),false,'Origen de Bogotá fuera de Pavlodar')
assert.equal(coordenadasValidas(100000,100000,true),false,'Coordenada lejana inválida')
assert.equal(coordenadasValidas(100,100,false),true,'Bogotá sigue válida en modo Bogotá')
assert.equal(coordenadasValidas(41000,40000,false),false,'Fuera de rango en modo Bogotá')

// 4. Configuración Cloudflare Worker / SQLite DO y sin escritura a storage
const wranglerSrc=leer('../servidor/wrangler.jsonc')
const indexSrc=leer('../servidor/src/index.js')
assert.match(wranglerSrc,/"new_sqlite_classes"\s*:\s*\[\s*"Plaza"\s*\]/,'Debe usar SQLite Durable Object')
assert.match(wranglerSrc,/"workers_dev"\s*:\s*true/,'Debe habilitar workers.dev')
assert.equal(wranglerSrc.includes('bogo.town'),false,'wrangler.jsonc no debe contener bogo.town')
assert.match(indexSrc,/locationHint\s*:\s*'eeur'/,'Debe usar locationHint eeur')
assert.equal(indexSrc.includes('ctx.storage'),false,'No debe escribir en storage del Durable Object')

// 5. Pruebas de Mesa (núcleo independiente de runtime)
function crearWs(){
 let adjunto=null
 const enviados=[]
 return {
  enviados,
  send(t){enviados.push(JSON.parse(t))},
  serializeAttachment(v){adjunto=structuredClone(v)},
  deserializeAttachment(){return structuredClone(adjunto)}
 }
}

let reloj=1000
const mesa=new Mesa(()=>reloj,null)
const wsA=crearWs(),wsB=crearWs()
const todos=[wsA]

mesa.sumar(wsA,todos)
assert.equal(wsA.enviados[0].t,'hola')
assert.equal(wsA.enviados[0].cupo,CUPO)
assert.deepEqual(wsA.enviados[0].jugadores,[])

// Límite de 20 caracteres en el apodo (coincide con cuentas.js)
const apodo20='Игрок_Павлодар_2026X'
assert.equal(apodo20.length,MAX_NOMBRE)
mesa.recibir(wsA,JSON.stringify({t:'entrar',nombre:apodo20+'EXTRA'}),todos)
assert.equal(wsA.deserializeAttachment().nombre,apodo20)

// Entra segundo jugador y recibe al primero
todos.push(wsB)
mesa.sumar(wsB,todos)
assert.equal(wsB.enviados[0].t,'hola')
assert.equal(wsB.enviados[0].jugadores.length,1)
assert.equal(wsB.enviados[0].jugadores[0].nombre,apodo20)

mesa.recibir(wsB,JSON.stringify({t:'entrar',nombre:'Алматы_01'}),todos)
const avisoEntrar=wsA.enviados.find(m=>m.t==='entrar')
assert.ok(avisoEntrar,'A debe recibir entrada de B')
assert.equal(avisoEntrar.nombre,'Алматы_01')

// Posiciones en Pavlodar (~41000, 40000) a 5 Hz y entrega garantizada al detenerse (q:1)
const posA1=[41000,40000,0,0,1.2,5,0,0,0,0,0]
const posA2=[41003,40000,0,0,1.2,0,0,0,0,0,0]
const posB1=[41010,40005,0,0,0.5,3,0,0,0,0,0]

wsA.enviados.length=0
wsB.enviados.length=0

reloj=2000
mesa.recibir(wsA,JSON.stringify({t:'p',d:posA1}),todos)
assert.equal(wsB.enviados.length,1,'Primera posición debe entregarse')
assert.equal(wsB.enviados[0].t,'l')
assert.equal(wsB.enviados[0].j[0][1],41000)

// B envía 50 ms después (no dispara batch de 180 ms)
reloj=2050
mesa.recibir(wsB,JSON.stringify({t:'p',d:posB1}),todos)
assert.equal(wsA.enviados.length,0,'Antes de 180 ms no debe saturar')

// A se detiene en t=2200 (>= 180 ms desde su último q:1) y envía q:1; debe entregarse de inmediato
reloj=2200
wsB.enviados.length=0
mesa.recibir(wsA,JSON.stringify({t:'p',d:posA2,q:1}),todos)
assert.equal(wsB.enviados.length,1,'Posición final al detenerse (q:1) debe entregarse')
assert.equal(wsB.enviados[0].j[0][1],41003)

// Incluso si otro jugador acaba de disparar repartir hace 50 ms, q:1 de B (que no ha usado q:1 aún) vacía su parada
reloj=2250
wsA.enviados.length=0
mesa.recibir(wsB,JSON.stringify({t:'p',d:[41012,40005,0,0,0.5,0,0,0,0,0,0],q:1}),todos)
assert.equal(wsA.enviados.length,1,'q:1 de B debe entregar su posición final aunque A haya vaciado hace 50 ms')
assert.equal(wsA.enviados[0].j[0][1],41012)

// Salida notifica al otro jugador
wsA.enviados.length=0
mesa.salir(wsB,todos)
assert.equal(wsA.enviados.length,1)
assert.equal(wsA.enviados[0].t,'sale')
assert.equal(wsA.enviados[0].de,wsB.deserializeAttachment().id)

// Mudo expulsa a quien lleva >2 min callado
reloj=2250+125000
assert.equal(mesa.mudo([wsA]),wsA)

// Freno cierra conexión abusiva
const wsSpam=crearWs()
mesa.sumar(wsSpam,[wsA,wsSpam])
let resultado=true
for(let i=0;i<600;i++){
 resultado=mesa.recibir(wsSpam,'{"t":"chat","texto":"x"}',[wsA,wsSpam])
 if(resultado===false)break
}
assert.equal(resultado,false,'Debe cerrar conexión que inunda el servidor')

// Si q:1 llega demasiado pronto, la posición se entrega con un único envío aplazado.
{
 let ahora=1000
 const tareas=[]
 const sala=new Mesa(()=>ahora,(fn,ms)=>tareas.push({fn,ms}))
 const a=crearWs(),b=crearWs(),c=crearWs(),todos=[a,b]
 sala.sumar(a,todos);sala.sumar(b,todos)
 sala.recibir(a,JSON.stringify({t:'entrar',nombre:'Primero'}),todos)
 sala.recibir(b,JSON.stringify({t:'entrar',nombre:'Segundo'}),todos)
 const pos=x=>[40000+x,40000,0,.315,0,0,0,0,0,0,0]
 sala.recibir(a,JSON.stringify({t:'p',d:pos(1),q:1}),todos)
 ahora+=20
 sala.recibir(a,JSON.stringify({t:'p',d:pos(2),q:1}),todos)
 ahora+=20
 sala.recibir(a,JSON.stringify({t:'p',d:pos(3),q:1}),todos)
 assert.equal(tareas.length,1,'Sólo un envío aplazado')
 b.enviados.length=0
 // Un jugador que entra antes del envío aplazado también recibe la posición.
 todos.push(c);sala.sumar(c,todos)
 ahora=1180;tareas.shift().fn()
 assert.equal(b.enviados.at(-1).j[0][1],40003)
 assert.equal(c.enviados.at(-1).j[0][1],40003)
 // Si todos salen, el envío aplazado no recrea jugadores.
 ahora+=10
 sala.recibir(a,JSON.stringify({t:'p',d:pos(4)}),todos)
 while(todos.length){const w=todos.shift();sala.salir(w,todos)}
 tareas.shift().fn()
 assert.equal(sala.gente.size,0)
}

assert.equal(SALA_PAVLODAR,'pavlodar')
console.log('OK prueba_servidor_online')
