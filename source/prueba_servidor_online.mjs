// node source/prueba_servidor_online.mjs
// Pruebas sin dependencias del núcleo del servidor (servidor/src/plaza.js),
// configuración Cloudflare Durable Objects y validaciones de cliente.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {CUPO,MAX_NOMBRE,SALA_PAVLODAR,Mesa,deCasa} from '../servidor/src/plaza.js'
import {SERVIDOR_ONLINE,SERVIDOR_RESERVA,servidoresDisponibles,resolverServidor,coordenadasValidas,autoConexionPermitida} from '../dist/redConfig.js'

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
assert.equal(SERVIDOR_ONLINE,'wss://pavlodar-life-online.pages.dev')
assert.equal(resolverServidor(SERVIDOR_ONLINE,''),SERVIDOR_ONLINE)
assert.equal(resolverServidor(SERVIDOR_ONLINE,'?servidor=ws://127.0.0.1:8887'),'ws://127.0.0.1:8887','La prueba local manda sobre el servidor publicado')
assert.equal(resolverServidor(SERVIDOR_ONLINE,'?servidor=wss://evil.example'),SERVIDOR_ONLINE,'Un ?servidor= ajeno no cambia el servidor')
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
assert.equal(leer('../servidor/src/plaza.js').includes('storage.put'),false,'plaza.js no debe escribir posiciones en storage del Durable Object')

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

// Puntos del mapa: un jugador a 480 m recibe posiciones en cada paquete; a 700 m, una de cada diez.
{
 let ahora=1000
 const sala=new Mesa(()=>ahora,null)
 const a=crearWs(),cerca=crearWs(),lejos=crearWs(),todos=[a]
 sala.sumar(a,todos);sala.recibir(a,JSON.stringify({t:'entrar',nombre:'Centro'}),todos)
 todos.push(cerca);sala.sumar(cerca,todos);sala.recibir(cerca,JSON.stringify({t:'entrar',nombre:'Cerca'}),todos)
 todos.push(lejos);sala.sumar(lejos,todos);sala.recibir(lejos,JSON.stringify({t:'entrar',nombre:'Lejos'}),todos)
 const pos=(x,z)=>[x,z,0,0,0,0,0,0,0,0,0]
 sala.recibir(a,JSON.stringify({t:'p',d:pos(40000,40000)}),todos)
 sala.recibir(cerca,JSON.stringify({t:'p',d:pos(40480,40000)}),todos)
 sala.recibir(lejos,JSON.stringify({t:'p',d:pos(40700,40000)}),todos)
 let recibidosCerca=0,recibidosLejos=0
 for(let i=1;i<=20;i++){
  ahora+=200
  cerca.enviados.length=0;lejos.enviados.length=0
  sala.recibir(a,JSON.stringify({t:'p',d:pos(40000+i*.1,40000)}),todos)
  const ve=(ws,id)=>ws.enviados.some(m=>m.t==='l'&&m.j.some(j=>j[0]===id))
  const idA=a.deserializeAttachment().id
  if(ve(cerca,idA))recibidosCerca++
  if(ve(lejos,idA))recibidosLejos++
 }
 assert.equal(recibidosCerca,20,'A 480 m las posiciones llegan en cada paquete')
 assert.ok(recibidosLejos<=3,'A 700 m las posiciones llegan rara vez: '+recibidosLejos)
}


// Pavlodar: el servidor no reparte golpe, baja, puno ni partida. tiro (sólo dibujo) sí pasa.
{
 const sala=new Mesa(()=>5000,null)
 const a=crearWs(),b=crearWs(),todos=[a]
 sala.sumar(a,todos);sala.recibir(a,JSON.stringify({t:'entrar',nombre:'Uno'}),todos)
 todos.push(b);sala.sumar(b,todos);sala.recibir(b,JSON.stringify({t:'entrar',nombre:'Dos'}),todos)
 const idB=b.deserializeAttachment().id
 sala.recibir(a,JSON.stringify({t:'p',d:[40000,40000,0,0,0,0,0,0,0,0,0]}),todos)
 sala.recibir(b,JSON.stringify({t:'p',d:[40002,40000,0,0,0,0,0,0,0,0,0]}),todos)
 b.enviados.length=0
 for(const m of [{t:'golpe',a:idB,daño:100},{t:'baja',a:idB},{t:'puno'},{t:'partida',dura:300,meta:10}])sala.recibir(a,JSON.stringify(m),todos)
 assert.deepEqual(b.enviados.filter(m=>['golpe','baja','puno','partida'].includes(m.t)),[])
 sala.recibir(a,JSON.stringify({t:'tiro',x:40000,y:1,z:40000,tx:40002,ty:1,tz:40000}),todos)
 assert.equal(b.enviados.some(m=>m.t==='tiro'),true,'tiro sólo dibuja el rastro')
}

// Un jugador lejano recibe la primera posición y la de parada sin esperar.
{
 let reloj=10000
 const sala=new Mesa(()=>reloj,null)
 const a=crearWs(),b=crearWs(),todos=[a]
 const pos=(x,q)=>JSON.stringify({t:'p',d:[x,40000,0,0,0,0,0,0,0,0,0],...(q?{q:1}:{})})
 sala.sumar(a,todos);sala.recibir(a,JSON.stringify({t:'entrar',nombre:'Uno'}),todos);sala.recibir(a,pos(40000),todos)
 todos.push(b);sala.sumar(b,todos);sala.recibir(b,JSON.stringify({t:'entrar',nombre:'Dos'}),todos)
 const ve=x=>a.enviados.some(m=>m.t==='l'&&m.j.some(f=>f[1]===x))
 reloj+=300;sala.recibir(b,pos(40700),todos)
 assert.ok(ve(40700),'primera posición de un jugador lejano')
 reloj+=300;sala.recibir(b,pos(40710,true),todos)
 assert.ok(ve(40710),'posición de parada de un jugador lejano')
}

assert.equal(SALA_PAVLODAR,'pavlodar')

// Cliente: en Pavlodar no se envían ni se aceptan golpe, baja, puno ni partida, y no hay botón ni contador de bajas.
{
 const src=leer('../dist/multijugador.js')
 assert.match(src,/const SIN_PVP=esPavlodar/)
 assert.ok(src.includes("SIN_PVP&&(m.t==='golpe'||m.t==='baja'||m.t==='puno'||m.t==='partida')"))
 assert.ok(src.includes("if(SIN_PVP)return\n   const antes=salud.muerto"))
 assert.ok(src.includes('if(!yo||SIN_PVP)return null'))
 assert.ok(src.includes('SIN_PVP?\'\':`<button class="partida">'))
 assert.ok(src.includes('Tab abre y cierra la lista'))
 assert.ok(src.includes('CERCA_MAPA=500'))
}
// En Pavlodar chocar() vacía enSala y no hace chocar a los jugadores; en Bogotá las colisiones siguen.
{
 const src=leer('../dist/multijugador.js')
 const cuerpoFn=src.slice(src.indexOf(' function chocar(dt){'),src.indexOf('\n pintar()\n',src.indexOf(' function chocar(dt){')))
 assert.ok(cuerpoFn.startsWith(' function chocar(dt){')&&cuerpoFn.trimEnd().endsWith('}'))
 const esp=leer('../dist/espacio.js')
 const desde=esp.indexOf('function alcanceAuto('),hasta=esp.indexOf('export function bloqueo(')
 const tocaAuto=new Function('abs','cos','sin','max',esp.slice(desde,hasta).replace('export function','function')+';return tocaAuto')(Math.abs,Math.cos,Math.sin,Math.max)
 const escenario=(sinPvp,{propio='auto',ajeno='auto',dist=4}={})=>{
  const enSala=[{viejo:true}],golpes=[]
  const p={x:0,z:0,a:0,v:propio==='auto'?12:0,seat:propio==='auto'?{a:0}:null,impacto:0}
  const otro={listo:false,ahora:{x:0,z:-dist,n:0,a:0,v:0,s:ajeno==='auto',vx:0,vz:0},lejos:0,atropello:-9,cuerpo:{x:0,z:0,a:0,nivel:0,contorno:null}}
  // Otro jugador algo por delante: todavía no se superponen al empezar.
  otro.listo=true
  const args={enSala,SIN_PVP:sinPvp,yo:'yo',p,piso:{libre:()=>false,offset:0},salud:{muerto:false},otros:new Map([['o',otro]]),
   PERSONA_CHOQUE:{ancho:.2,largo:.2,centro:0},MOTO_CHOQUE:{ancho:.36,largo:.98,centro:0},tocaAuto,tiempo:5,embestir:(...a)=>golpes.push(a)}
  const chocar=new Function(...Object.keys(args),'let empuje=null,vPrevia=0;\n'+cuerpoFn+'\nreturn chocar')(...Object.values(args))
  chocar(.016)
  return {enSala,p,otro,golpes}
 }
 for(const caso of [
  {propio:'auto',ajeno:'auto',dist:5},
  {propio:'auto',ajeno:'auto',dist:3},
  {propio:'auto',ajeno:'pie',dist:1.5},
  {propio:'auto',ajeno:'pie',dist:8},
  {propio:'pie',ajeno:'auto',dist:1},
  {propio:'pie',ajeno:'pie',dist:5}
 ]){
  const r=escenario(true,caso)
  assert.equal(r.enSala.length,0,'Pavlodar: otro jugador no bloquea '+JSON.stringify(caso))
  assert.equal(r.p.x,0);assert.equal(r.p.z,0)
  assert.equal(r.p.v,caso.propio==='auto'?12:0)
  assert.equal(r.p.impacto,0);assert.equal(r.p.golpeUrbano,undefined)
  assert.equal(r.golpes.length,0)
 }
 assert.equal(escenario(false,{propio:'auto',ajeno:'auto',dist:5}).enSala.length,1,'Bogotá: otro carro bloquea')
 assert.equal(escenario(false,{propio:'pie',ajeno:'pie',dist:5}).enSala.length,1,'Bogotá: otro peatón bloquea')
 assert.equal(escenario(false,{propio:'auto',ajeno:'auto',dist:3}).golpes.length,1,'Bogotá: choque entre carros')
 const pie=escenario(false,{propio:'auto',ajeno:'pie',dist:1.5})
 assert.equal(pie.p.golpeUrbano?.tipo,'peaton','Bogotá: atropello')
 assert.ok(pie.p.v<12)
}

{
 const normal={webdriver:false,userAgent:'Mozilla/5.0 Chrome/130'}
 const bot={webdriver:true,userAgent:'Mozilla/5.0 Chrome/130'}
 const headless={webdriver:false,userAgent:'Mozilla/5.0 HeadlessChrome/130'}
 const ok=(hostname,search,nav=normal)=>autoConexionPermitida({hostname,search},nav)
 assert.equal(ok('vasyan10.github.io',''),true)
 assert.equal(ok('localhost',''),true)
 assert.equal(ok('vasyan10.github.io','?prueba=1'),false)
 assert.equal(ok('localhost','?prueba=1'),false)
 assert.equal(ok('localhost','',bot),false)
 assert.equal(ok('127.0.0.1','',headless),false)
 assert.equal(ok('192.168.1.2','',bot),false)
 assert.equal(ok('[::1]','',bot),false)
 assert.equal(ok('127.0.0.1','?servidor=ws://127.0.0.1:8887',bot),true)
 assert.equal(ok('localhost','?prueba=1&servidor=ws://localhost:8887',headless),true)
 assert.equal(ok('127.0.0.1','?servidor=wss://pavlodar-life-online.vasavirimeev.workers.dev',bot),false)
}


// Reconexión: el servidor cierra sólo la conexión anterior cuyo secreto conoce el cliente.
{
 let hora=1000
 let sala=new Mesa(()=>hora,null)
 const viejo=crearWs(),amigo=crearWs(),atacante=crearWs(),nuevo=crearWs()
 const listaSockets=[viejo,amigo]
 for(const w of listaSockets)sala.sumar(w,listaSockets)
 const enviar=(w,m)=>{hora+=300;return sala.recibir(w,JSON.stringify(m),listaSockets)}
 enviar(viejo,{t:'entrar',nombre:'Vasyan'}) // cliente anterior: sin campos adicionales
 enviar(amigo,{t:'entrar',nombre:'Amigo'})
 const hola=viejo.enviados.find(m=>m.t==='hola')
 assert.equal(typeof hola.secreto,'string')
 assert.equal(amigo.enviados.find(m=>m.t==='entrar').secreto,undefined)
 assert.equal(viejo.deserializeAttachment().secreto,hola.secreto)
 enviar(viejo,{t:'f',ve:'',b:0,v:100})
 assert.equal(viejo.deserializeAttachment().secreto,hola.secreto)

 sala=new Mesa(()=>hora,null) // hibernación
 listaSockets.push(atacante);sala.sumar(atacante,listaSockets)
 const ha=atacante.enviados.find(m=>m.t==='hola')
 assert.equal(JSON.stringify(ha.jugadores).includes(hola.secreto),false)
 let cerrado=0
 viejo.close=()=>{cerrado++}
 enviar(atacante,{t:'entrar',nombre:'Atacante',anteriores:[{id:hola.id,secreto:'incorrecto'},{id:hola.id}]})
 assert.equal(cerrado,0)
 assert.equal(sala.gente.has(viejo),true)

 listaSockets.push(nuevo);sala.sumar(nuevo,listaSockets)
 amigo.enviados.length=0
 enviar(nuevo,{t:'entrar',nombre:'Vasyan',anteriores:[{id:hola.id,secreto:hola.secreto}]})
 assert.equal(cerrado,1)
 assert.equal(sala.gente.has(viejo),false)
 assert.deepEqual(amigo.enviados.filter(m=>m.t==='sale'||m.t==='entrar').map(m=>[m.t,m.de]),
  [['sale',hola.id],['entrar',nuevo.deserializeAttachment().id]])
 sala.salir(viejo,listaSockets) // cierre tardío
 assert.equal(amigo.enviados.filter(m=>m.t==='sale').length,1)
 enviar(viejo,{t:'entrar',nombre:'Fantasma'})
 const observador=crearWs();listaSockets.push(observador);sala.sumar(observador,listaSockets)
 const nombres=observador.enviados[0].jugadores.map(j=>j.nombre).sort()
 assert.deepEqual(nombres,['Amigo','Atacante','Vasyan'].sort())
 assert.equal(sala.gente.has(amigo),true)

 assert.equal(SERVIDOR_RESERVA,'wss://pavlodar-life-online.vasavirimeev.workers.dev')
 assert.deepEqual(servidoresDisponibles(SERVIDOR_ONLINE,''),[SERVIDOR_ONLINE,SERVIDOR_RESERVA])
 assert.deepEqual(servidoresDisponibles(SERVIDOR_ONLINE,'?servidor=ws://127.0.0.1:8887'),['ws://127.0.0.1:8887'])
 assert.deepEqual(servidoresDisponibles('',''),[])
}

console.log('OK prueba_servidor_online')

// ---- Voz por cercanía: señalización WebRTC (voz, vs) ----
{
 const {LARGO,LARGO_VOZ,VOZ_ALCANCE,senalValida}=await import('../servidor/src/plaza.js')
 let t=100000
 const sala=new Mesa(()=>t,null)
 const A=crearWs(),B=crearWs(),C=crearWs(),D=crearWs()
 const todos=[A]
 sala.sumar(A,todos)
 for(const [w,n] of [[A,'A'],[B,'B'],[C,'C'],[D,'D']]){
  if(w!==A){todos.push(w);sala.sumar(w,todos)}
  sala.recibir(w,JSON.stringify({t:'entrar',nombre:n}),todos)
 }
 const id=w=>w.deserializeAttachment().id
 const pos=(x,z)=>[x,z,0,0,0,0,0,0,0,0,0]
 const poner=(w,x,z)=>{t+=200;sala.recibir(w,JSON.stringify({t:'p',d:pos(x,z)}),todos)}
 poner(A,41000,40000);poner(B,41010,40000);poner(C,41005,40010);poner(D,41200,40000)
 const limpiar=()=>{for(const w of todos)w.enviados.length=0}
 const vs=(w,tipo)=>w.enviados.filter(m=>m.t===tipo)
 const sdp='v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'+'a=candidate:1 1 udp 1 1.1.1.1 1 typ host\r\n'.repeat(40)
 assert.ok(sdp.length>LARGO&&sdp.length<LARGO_VOZ,'SDP de prueba debe superar 1024 y caber en el límite de voz')

 // Forma de la señal
 assert.deepEqual(senalValida({k:'b'}),{k:'b'})
 assert.equal(senalValida({k:'x'}),null)
 assert.equal(senalValida({k:'o',sdp:'hola mundo'}),null)
 assert.equal(senalValida({k:'o',sdp:123}),null)
 assert.equal(senalValida({k:'i',c:{candidate:'a'.repeat(1001)}}),null)
 assert.equal(senalValida({k:'i',c:{candidate:'x',sdpMLineIndex:'0'}}),null)
 assert.deepEqual(senalValida({k:'i',c:{candidate:'x',sdpMid:'0',sdpMLineIndex:0,raro:1}}),{k:'i',c:{candidate:'x',sdpMid:'0',sdpMLineIndex:0}})
 assert.deepEqual(senalValida({k:'i',c:null}),{k:'i',c:null})

 // Sin voz encendida no pasa nada
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'o',sdp}}),todos)
 assert.equal(vs(B,'vs').length,0,'Sin voz encendida la señal no se reenvía')

 // A y B encienden la voz; C y D no
 sala.recibir(A,JSON.stringify({t:'voz',on:1}),todos)
 limpiar()
 sala.recibir(B,JSON.stringify({t:'voz',on:1}),todos)
 assert.deepEqual(vs(A,'voz').map(m=>[m.de,m.on]),[[id(B),1]],'A se entera de que B encendió la voz')
 assert.deepEqual(vs(B,'voz').map(m=>[m.de,m.on]),[[id(A),1]],'B recibe la lista de quienes ya tienen la voz')
 assert.equal(vs(C,'voz').length+vs(D,'voz').length,0,'Quien no encendió la voz no recibe avisos de voz')
 assert.equal(B.deserializeAttachment().voz,true,'El estado de voz queda en el adjunto')

 // SDP grande: pasa sólo como señalización y sólo al destinatario
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'o',sdp,extra:'no'}}),todos)
 assert.equal(vs(B,'vs').length,1,'B recibe la oferta')
 assert.deepEqual(vs(B,'vs')[0],{t:'vs',de:id(A),d:{k:'o',sdp}},'La oferta llega limpia y con el remitente')
 assert.equal(vs(C,'vs').length+vs(D,'vs').length,0,'La señal no se reparte a otros')
 limpiar()
 sala.recibir(A,JSON.stringify({t:'chat',texto:'x'.repeat(1100)}),todos)
 assert.equal(C.enviados.length,0,'Un mensaje largo que no es señalización se descarta')
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'o',sdp:sdp+'a'.repeat(LARGO_VOZ)}}),todos)
 assert.equal(vs(B,'vs').length,0,'Una señal mayor que LARGO_VOZ se descarta')

 // Destinatario sin voz, lejos o inexistente
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(C),d:{k:'o',sdp}}),todos)
 assert.equal(vs(C,'vs').length,0,'No se reenvía a quien no encendió la voz')
 sala.recibir(D,JSON.stringify({t:'voz',on:1}),todos)
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(D),d:{k:'o',sdp}}),todos)
 assert.equal(vs(D,'vs').length,0,'No se reenvía a quien está lejos ('+VOZ_ALCANCE+' m)')
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(A),d:{k:'o',sdp}}),todos)
 sala.recibir(A,JSON.stringify({t:'vs',a:'nadie',d:{k:'o',sdp}}),todos)
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'o',sdp:'basura'}}),todos)
 sala.recibir(A,JSON.stringify({t:'vs',a:{id:id(B)},d:{k:'b'}}),todos)
 assert.equal(todos.reduce((n,w)=>n+vs(w,'vs').length,0),0,'Señales mal formadas o a uno mismo se descartan')

 // Candidatos ICE
 limpiar()
 sala.recibir(B,JSON.stringify({t:'vs',a:id(A),d:{k:'i',c:{candidate:'candidate:1 1 udp 1 1.1.1.1 1 typ host',sdpMid:'0',sdpMLineIndex:0}}}),todos)
 assert.equal(vs(A,'vs').length,1,'A recibe el candidato de B')

 // Límite de ritmo propio de la señalización: ráfaga de 40, luego se descarta sin cerrar
 limpiar();t+=5000
 for(let i=0;i<80;i++)sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'i',c:null}}),todos)
 const pasaron=vs(B,'vs').length
 assert.ok(pasaron>=40&&pasaron<=45,'La ráfaga de señalización se limita: '+pasaron)
 t+=1000
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'i',c:null}}),todos)
 assert.ok(vs(B,'vs').length>=1,'Tras un segundo la señalización vuelve a pasar')

 // Apagar la voz avisa a los demás con voz; colgar sigue llegando
 limpiar()
 sala.recibir(B,JSON.stringify({t:'voz',on:0}),todos)
 assert.deepEqual(vs(A,'voz').map(m=>[m.de,m.on]),[[id(B),0]],'A se entera de que B apagó la voz')
 limpiar()
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'o',sdp}}),todos)
 assert.equal(vs(B,'vs').length,0,'Con la voz apagada no llegan ofertas')
 sala.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'b'}}),todos)
 assert.equal(vs(B,'vs').length,1,'Colgar llega aunque el otro apagó la voz')

 // Hibernación: el adjunto conserva voz y secreto, y sin posiciones la señalización sigue pasando
 assert.equal(typeof B.deserializeAttachment().secreto,'string')
 assert.equal(B.deserializeAttachment().voz,false)
 sala.recibir(B,JSON.stringify({t:'voz',on:1}),todos)
 assert.equal(B.deserializeAttachment().voz,true)
 assert.equal(typeof B.deserializeAttachment().secreto,'string','guardar la voz no borra el secreto de reconexión')
 const dormida=new Mesa(()=>t,null)
 for(const w of todos)dormida.recordar(w)
 for(const w of todos){const j=dormida.gente.get(w);if(j)j.d=null}
 limpiar()
 dormida.recibir(A,JSON.stringify({t:'vs',a:id(B),d:{k:'o',sdp}}),todos)
 assert.equal(vs(B,'vs').length,1,'Tras la hibernación, sin posiciones, la señal llega al destinatario con la voz encendida')

 // Cliente: volumen por distancia y límite de pares
 const {volumenPorDistancia,elegirVecinos,ALCANCE,MAX_PARES}=await import('../dist/voz.js')
 assert.equal(volumenPorDistancia(0),1)
 assert.equal(volumenPorDistancia(4),1)
 assert.ok(volumenPorDistancia(20)<volumenPorDistancia(10)&&volumenPorDistancia(20)>0)
 assert.equal(volumenPorDistancia(ALCANCE),0)
 assert.equal(volumenPorDistancia(100),0)
 const gente=Array.from({length:10},(_,i)=>({id:'p'+i,d:3+i*3,conectado:false}))
 gente.push({id:'lejos',d:40,conectado:true},{id:'borde',d:40,conectado:false})
 const elegidos=elegirVecinos(gente)
 assert.equal(elegidos.length,MAX_PARES)
 assert.deepEqual(elegidos,['p0','p1','p2','p3','p4','p5'])
 assert.deepEqual(elegirVecinos([{id:'a',d:40,conectado:true},{id:'b',d:40,conectado:false},{id:'c',d:50,conectado:true}]),['a'],'Conectado se mantiene hasta la distancia de corte')
 console.log('Voz: señalización, límites, ritmo, distancia y volumen comprobados')
}
