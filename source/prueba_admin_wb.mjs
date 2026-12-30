// Сервер вкладок «Руководители» и «Блокировки». Только локальная Mesa и тестовые аккаунты.
import assert from 'node:assert/strict'
import {Mesa} from '../servidor/src/plaza.js'
import {crearAlmacenMemoria} from '../servidor/src/economia.js'
import {idPublicoApodo} from '../servidor/src/adminLideres.js'

const CODIGO='local-test-owner-code'
const almacen=crearAlmacenMemoria()
let ahora=1_700_000_000_000
const todos=[]
const mesa=new Mesa(()=>ahora,null,{almacen,codigoDueno:CODIGO})
function ws(){
 let att=null
 return {enviados:[],serializeAttachment(v){att=structuredClone(v)},deserializeAttachment(){return att?structuredClone(att):null},send(t){this.enviados.push(JSON.parse(t))},close(){}}
}
async function enviar(w,m){ahora+=20;mesa.recibir(w,JSON.stringify(m),todos);await mesa.esperar()}
async function conectar(nombre,x=40325){
 const w=ws();todos.push(w);mesa.sumar(w,todos)
 w.id=w.enviados.find(m=>m.t==='hola').id
 await enviar(w,{t:'entrar',nombre})
 await enviar(w,{t:'cuenta_auth',token:('token-'+nombre+'-').padEnd(40,'x')})
 await enviar(w,{t:'p',d:[x,36650,0,0,0,0,0,0,0,0,0],q:1})
 return w
}
let n=0
async function admin(w,m){
 const opId=m.opId||'wb-'+(++n)
 await enviar(w,{t:'admin',...m,opId})
 return w.enviados.findLast(x=>x.t==='admin'&&x.opId===opId)
}

const owner=await conectar('Vasyan',40300)
const user=await conectar('Aidos',40400)
const other=await conectar('Dana',40410)

for(const op of ['lideres_estado','lideres_nombrar','lideres_quitar','lideres_aprobar','lideres_aprobacion','bloqueos_estado','bloqueos_poner','bloqueos_quitar','bloqueos_comprobar']){
 const r=await admin(user,{op,empresa:'autoczon',jugador:'Dana',motivo:'тест',permanente:true})
 assert.equal(r.codigo,'sin_permiso',op)
 assert.equal(r.lideres,undefined)
 assert.equal(r.bloqueos,undefined)
}
await enviar(owner,{t:'dueno',codigo:CODIGO})

let r=await admin(owner,{op:'lideres_estado'})
assert.equal(r.ok,true)
assert.equal(r.lideres.length,1)
assert.equal(r.lideres[0].empresa,'autoczon')
assert.equal(r.lideres[0].estado,'vacante')

r=await admin(owner,{op:'lideres_aprobar',empresa:'autoczon',jugador:'Aidos',valor:true})
assert.equal(r.ok,true)
assert.ok(r.lider.aprobados.some(a=>a.nombre==='Aidos'))
r=await admin(owner,{op:'lideres_aprobacion',empresa:'autoczon',valor:true})
assert.equal(r.lider.requiereAprobacion,true)

r=await admin(owner,{op:'lideres_nombrar',empresa:'autoczon',jugador:user.id})
assert.equal(r.ok,true)
assert.equal(r.lider.estado,'asignado')
assert.equal(r.lider.jugador,'Aidos')
assert.equal(r.lider.porAdmin,true)
assert.ok(!JSON.stringify(r).includes('token'))
assert.ok(!JSON.stringify(r).includes(CODIGO))

// 5 минут вне зоны не снимают назначенного админом.
ahora+=6*60_000
await enviar(user,{t:'p',d:[40400,37000,0,0,0,0,0,0,0,0,0],q:2})
r=await admin(owner,{op:'lideres_estado'})
assert.equal(r.lideres[0].jugador,'Aidos')

r=await admin(owner,{op:'lideres_nombrar',empresa:'autoczon',jugador:'нет-такого'})
assert.equal(r.codigo,'sin_jugador')

r=await admin(owner,{op:'lideres_quitar',empresa:'autoczon'})
assert.equal(r.ok,true)
assert.equal(r.lider.estado,'vacante')
r=await admin(owner,{op:'lideres_aprobar',empresa:'autoczon',jugador:'Aidos',valor:false})
assert.equal(r.lider.aprobados.length,0)

r=await admin(owner,{op:'bloqueos_comprobar',jugador:'Dana'})
assert.equal(r.ok,true)
assert.equal(r.jugador.nombre,'Dana')
assert.equal((await admin(owner,{op:'bloqueos_comprobar',jugador:'призрак'})).codigo,'sin_jugador')
assert.equal((await admin(owner,{op:'bloqueos_poner',jugador:'Dana',motivo:'',permanente:true})).codigo,'motivo_invalido')
assert.equal((await admin(owner,{op:'bloqueos_poner',jugador:'Dana',motivo:'нарушение'})).codigo,'plazo_invalido')
assert.equal((await admin(owner,{op:'bloqueos_poner',jugador:'Vasyan',motivo:'нет',permanente:true})).codigo,'mismo_jugador')

r=await admin(owner,{op:'bloqueos_poner',jugador:'Dana',motivo:'нарушение',minutos:10})
assert.equal(r.ok,true)
assert.equal(r.bloqueo.permanente,false)
assert.equal(r.bloqueo.motivo,'нарушение')
assert.ok(other.enviados.some(m=>m.t==='admin_evento'&&m.motivo==='ban'))

r=await admin(owner,{op:'bloqueos_estado'})
assert.equal(r.bloqueos.length,1)
assert.equal(r.bloqueos[0].jugador,'Dana')

const dana2=await conectar('Dana',40420)
assert.ok(dana2.enviados.some(m=>m.t==='admin_evento'&&m.motivo==='ban'))

ahora+=11*60_000
const dana3=await conectar('Dana',40430)
assert.ok(!dana3.enviados.some(m=>m.t==='admin_evento'&&m.motivo==='ban'))
r=await admin(owner,{op:'bloqueos_estado'})
assert.equal(r.bloqueos.length,0)

r=await admin(owner,{op:'bloqueos_poner',jugador:idPublicoApodo('aidos'),motivo:'навсегда',permanente:true})
assert.equal(r.ok,true)
assert.equal(r.bloqueo.permanente,true)
r=await admin(owner,{op:'bloqueos_quitar',jugador:'Aidos'})
assert.equal(r.ok,true)
r=await admin(owner,{op:'bloqueos_estado'})
assert.equal(r.total,0)

const registro=await almacen.get('admin:registro')
assert.ok(Array.isArray(registro)&&registro.some(x=>x.accion==='bloqueos_poner'&&x.ok))
assert.ok(!JSON.stringify(registro).includes('token-'))

console.log('OK prueba_admin_wb')
