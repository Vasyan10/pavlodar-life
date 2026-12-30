// node source/prueba_admin.mjs
import assert from 'node:assert/strict'
import {Mesa} from '../servidor/src/plaza.js'
import {crearAlmacenMemoria} from '../servidor/src/economia.js'

const CODIGO='local-test-owner-code'
const almacen=crearAlmacenMemoria()
let ahora=1_700_000_000_000
const todos=[]
let mesa=new Mesa(()=>ahora,null,{almacen,codigoDueno:CODIGO})
function ws(){
 let att=null
 return {
  enviados:[],
  serializeAttachment(v){att=structuredClone(v)},
  deserializeAttachment(){return att?structuredClone(att):null},
  send(t){this.enviados.push(JSON.parse(t))},
  close(){}
 }
}
async function enviar(w,m){
 ahora+=20
 mesa.recibir(w,JSON.stringify(m),todos)
 await mesa.esperar()
}
async function conectar(nombre,x=40325,cuenta=true){
 const w=ws();todos.push(w);mesa.sumar(w,todos)
 w.id=w.enviados.find(m=>m.t==='hola').id
 await enviar(w,{t:'entrar',nombre})
 if(cuenta)await enviar(w,{t:'cuenta_auth',token:('token-'+nombre+'-').padEnd(40,'x')})
 await enviar(w,{t:'p',d:[x,36650,0,0,0,0,0,0,0,0,0],q:1})
 return w
}
let n=0
async function admin(w,m){
 const opId=m.opId||'test-'+(++n)
 await enviar(w,{t:'admin',...m,opId})
 return w.enviados.findLast(x=>x.t==='admin'&&x.opId===opId)
}
const saldo=async nombre=>(await almacen.get('cta:'+nombre.toLowerCase())).saldo

const owner=await conectar('Vasyan',40300)
const user=await conectar('Aidos',40400)
const legacy=await conectar('Legacy',40500,false)

// Ni un jugador normal ni el nombre del dueño bastan sin verificar el código.
for(const w of [user,owner]){
 for(const op of ['estado','ir','traer','dar','quitar','licencia','anuncio']){
  const r=await admin(w,{op,a:user.id,monto:1000,valor:true,texto:'fraude',dueno:true,admin:true})
  assert.equal(r.ok,false)
  assert.equal(r.codigo,'sin_permiso')
  assert.equal(r.jugadores,undefined)
 }
}
await enviar(user,{t:'dueno',codigo:CODIGO})
assert.equal((await admin(user,{op:'estado'})).codigo,'sin_permiso')
assert.equal(await saldo('Aidos'),50000)
assert.ok(!user.enviados.some(m=>m.t==='admin_evento'))

await enviar(owner,{t:'dueno',codigo:CODIGO})
const lista=await admin(owner,{op:'estado'})
assert.equal(lista.ok,true)
assert.deepEqual(lista.jugadores.map(j=>j.nombre),['Vasyan','Aidos','Legacy'])
assert.equal(lista.jugadores[1].saldo,50000)
assert.ok(!user.enviados.some(m=>m.t==='admin'&&m.jugadores))

// Dinero: sin límites de ingreso, sin duplicados y sin saldo negativo.
let r=await admin(owner,{op:'dar',a:user.id,monto:2_000_000,opId:'grant-1'})
assert.equal(r.ok,true);assert.equal(r.estado.saldo,2_050_000)
r=await admin(owner,{op:'dar',a:user.id,monto:2_000_000,opId:'grant-1'})
assert.equal(r.repetido,true);assert.equal(await saldo('Aidos'),2_050_000)
r=await admin(owner,{op:'dar',a:user.id,monto:5,opId:'grant-1'})
assert.equal(r.ok,false)
for(const monto of [0,-1,1.5,'100',null])assert.equal((await admin(owner,{op:'dar',a:user.id,monto})).codigo,'monto_invalido')
assert.equal((await admin(owner,{op:'dar',a:legacy.id,monto:10})).codigo,'sin_cuenta')
r=await admin(owner,{op:'quitar',a:user.id,monto:50_000})
assert.equal(r.estado.saldo,2_000_000)
r=await admin(owner,{op:'quitar',a:user.id,monto:9_000_000,opId:'take-too-much'})
assert.equal(r.ok,false);assert.equal(r.codigo,'sin_fondos');assert.equal(await saldo('Aidos'),2_000_000)
r=await admin(owner,{op:'quitar',a:user.id,monto:2_000_000,opId:'take-all'})
assert.equal(r.estado.saldo,0);assert.equal(r.cambio,-2_000_000)
assert.equal(user.enviados.findLast(m=>m.t==='cuenta').estado.saldo,0)
r=await admin(owner,{op:'dar',a:user.id,monto:2_000_000,opId:'grant-1'})
assert.equal(r.repetido,true);assert.equal(await saldo('Aidos'),0)

// Licencia.
r=await admin(owner,{op:'licencia',a:user.id,valor:true})
assert.equal(r.estado.licencia,true)
assert.equal(user.enviados.findLast(m=>m.t==='cuenta').estado.licencia,true)
r=await admin(owner,{op:'licencia',a:user.id,valor:false})
assert.equal(r.estado.licencia,false)
const rev=user.enviados.findLast(m=>m.t==='cuenta').estado
assert.equal(rev.licencia,false);assert.equal(rev.licenciaRevocada,1)
await enviar(user,{t:'cuenta_licencia_examen',opId:'stale-exam'})
assert.equal((await almacen.get('cta:aidos')).licencia,false)
await enviar(user,{t:'cuenta_licencia_examen',opId:'new-exam',revocada:1})
assert.equal((await almacen.get('cta:aidos')).licencia,true)

// Teletransporte, incluido el conductor con pasajero.
await enviar(user,{t:'f',ve:'c/logan2/ffffff',b:0,v:100})
await enviar(legacy,{t:'p',d:[40400,36650,0,0,0,0,0,0,0,0,0],q:1})
await enviar(legacy,{t:'vj',op:'subir',c:user.id})
assert.ok(mesa.recordar(legacy).vj)
r=await admin(owner,{op:'traer',a:user.id})
assert.equal(r.ok,true)
let tp=user.enviados.findLast(m=>m.t==='admin_evento'&&m.op==='teleport')
assert.ok(Math.hypot(tp.x-40300,tp.z-36650)<3)
assert.equal(mesa.recordar(legacy).vj,null)
assert.equal(mesa.recordar(user).f.ve,'')
r=await admin(owner,{op:'ir',a:user.id})
assert.equal(r.ok,true)
tp=owner.enviados.findLast(m=>m.t==='admin_evento'&&m.op==='teleport')
assert.ok(Math.hypot(tp.x-40400,tp.z-36650)<3)
assert.equal((await admin(owner,{op:'ir',a:owner.id})).codigo,'mismo_jugador')
assert.equal((await admin(owner,{op:'ir',a:'nadie'})).codigo,'sin_jugador')

// Anuncio a todos.
const texto='<img src=x onerror=alert(1)> Привет'
assert.equal((await admin(owner,{op:'anuncio',texto})).ok,true)
for(const w of todos)assert.equal(w.enviados.findLast(m=>m.op==='anuncio')?.texto,texto)
assert.equal((await admin(owner,{op:'anuncio',texto:'  '})).ok,false)

// Hibernación: se conservan permisos, posiciones y deduplicación.
mesa=new Mesa(()=>ahora,null,{almacen,codigoDueno:CODIGO})
r=await admin(owner,{op:'ir',a:user.id})
assert.equal(r.ok,true)
assert.equal((await admin(user,{op:'dar',a:user.id,monto:100})).codigo,'sin_permiso')
r=await admin(owner,{op:'dar',a:user.id,monto:2_000_000,opId:'grant-1'})
assert.equal(r.repetido,true);assert.equal(await saldo('Aidos'),0)

// Conexión hibernada anterior a esta versión, sin posición guardada.
mesa.recordar(user).d=null
user.enviados.length=0;owner.enviados.length=0
assert.equal(await admin(owner,{op:'ir',a:user.id,opId:'late'}),undefined)
assert.ok(user.enviados.some(m=>m.t==='admin_evento'&&m.op==='posicion'))
await enviar(user,{t:'p',d:[40600,36650,0,0,0,0,0,0,0,0,0],q:1})
assert.equal(owner.enviados.findLast(m=>m.t==='admin'&&m.opId==='late')?.ok,true)


// Parte 2: кик, бан, начальник и подтверждение.
await enviar(owner,{t:'entrar',nombre:'Vasyan'})
await enviar(owner,{t:'dueno',codigo:CODIGO})
assert.equal((await admin(owner,{op:'estado'})).ok,true)
for(const op of ['kick','ban','desbanear','quitar_jefe','aprobacion','aprobar']){
 assert.equal((await admin(user,{op,a:owner.id,apodo:'Aidos',valor:true})).codigo,'sin_permiso')
}
assert.equal((await admin(owner,{op:'kick',a:owner.id})).codigo,'mismo_jugador')
assert.equal((await admin(owner,{op:'ban',a:owner.id})).codigo,'mismo_jugador')
assert.equal(mesa.recordar(owner).expulsado,false)

r=await admin(owner,{op:'kick',a:legacy.id})
assert.equal(r.ok,true)
assert.deepEqual(legacy.enviados.findLast(m=>m.t==='admin_evento'&&m.op==='expulsado'),{t:'admin_evento',op:'expulsado',motivo:'kick'})
assert.equal(mesa.recordar(legacy).expulsado,true)
assert.ok(!r.jugadores.some(j=>j.nombre==='Legacy'))
const legacy2=await conectar('Legacy',40500,false)
assert.equal(mesa.recordar(legacy2).expulsado,false,'кик не запрещает вернуться')

r=await admin(owner,{op:'ban',a:user.id})
assert.equal(r.ok,true)
assert.equal(user.enviados.findLast(m=>m.t==='admin_evento'&&m.op==='expulsado')?.motivo,'ban')
assert.equal(mesa.recordar(user).expulsado,true)
assert.ok(r.bans.some(b=>b.apodo==='aidos'))
assert.ok((await almacen.get('admin:bans')).aidos)

// После гибернации бан сохраняется и не пускает обратно.
mesa=new Mesa(()=>ahora,null,{almacen,codigoDueno:CODIGO})
const banned=await conectar('aidos',40400)
assert.equal(banned.enviados.findLast(m=>m.t==='admin_evento'&&m.op==='expulsado')?.motivo,'ban')
assert.equal(mesa.recordar(banned).expulsado,true)
r=await admin(owner,{op:'estado'})
assert.equal(r.ok,true)
assert.ok(r.bans.some(b=>b.apodo==='aidos'))
assert.ok(!r.jugadores.some(j=>j.nombre.toLowerCase()==='aidos'))
r=await admin(owner,{op:'desbanear',apodo:'Aidos'})
assert.equal(r.ok,true)
assert.ok(!r.bans.some(b=>b.apodo==='aidos'))
const unbanned=await conectar('Aidos',40400)
assert.equal(mesa.recordar(unbanned).expulsado,false)
assert.ok(!unbanned.enviados.some(m=>m.op==='expulsado'))
assert.equal((await admin(owner,{op:'desbanear',apodo:'Aidos'})).codigo,'no_baneado')

// Подтверждение начальника и одобрение.
r=await admin(owner,{op:'aprobacion',valor:true})
assert.equal(r.ok,true)
assert.equal(r.autoczon.requiereAprobacionDueno,true)
await enviar(unbanned,{t:'empresa_unirse',empresa:'autoczon',rol:'jefe'})
assert.equal(unbanned.enviados.findLast(m=>m.t==='empresa_unirse')?.codigo,'requiere_aprobacion')
r=await admin(owner,{op:'aprobar',apodo:'Aidos',valor:true})
assert.equal(r.ok,true)
assert.ok(r.autoczon.aprobados.includes('aidos'))
await enviar(unbanned,{t:'p',d:[40325,36650.2,0,0,0,0,0,0,0,0,0],q:1})
await enviar(unbanned,{t:'empresa_unirse',empresa:'autoczon',rol:'jefe'})
assert.equal(unbanned.enviados.findLast(m=>m.t==='empresa_unirse')?.ok,true)
r=await admin(owner,{op:'estado'})
assert.equal(r.autoczon.jefe?.nombre,'Aidos')
r=await admin(owner,{op:'quitar_jefe'})
assert.equal(r.ok,true)
assert.equal(r.autoczon.jefe,null)
assert.equal(unbanned.enviados.findLast(m=>m.t==='empresa_aviso')?.codigo,'jefe_quitado')
assert.equal(mesa.recordar(unbanned).expulsado,false,'снятый начальник остаётся в игре')
assert.equal((await admin(owner,{op:'quitar_jefe'})).codigo,'sin_jefe')
r=await admin(owner,{op:'aprobar',apodo:'Aidos',valor:false})
assert.ok(!r.autoczon.aprobados.includes('aidos'))
r=await admin(owner,{op:'aprobacion',valor:false})
assert.equal(r.autoczon.requiereAprobacionDueno,false)
mesa=new Mesa(()=>ahora,null,{almacen,codigoDueno:CODIGO})
assert.equal((await mesa.empresas.estadoAdmin('autoczon')).requiereAprobacionDueno,false)

// Al cambiar de nombre se pierde el permiso.
await enviar(owner,{t:'entrar',nombre:'Otro'})
assert.equal((await admin(owner,{op:'estado'})).codigo,'sin_permiso')
// Старый клиент отправляет /owner и /admin как обычный чат: сервер их не рассылает.
for(const texto of ['/owner secret-code','/admin','  /OWNER code','/Admin']){
 user.enviados.length=0;owner.enviados.length=0;legacy.enviados.length=0
 await enviar(legacy2,{t:'chat',texto})
 for(const w of [user,owner,legacy])assert.ok(!w.enviados.some(m=>m.t==='chat'),'команда попала в чат: '+texto)
}
await enviar(legacy2,{t:'chat',texto:'привет'})
assert.ok(owner.enviados.some(m=>m.t==='chat'&&m.texto==='привет'))

console.log('Admin: todas las pruebas pasaron')
