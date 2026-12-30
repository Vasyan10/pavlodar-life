import assert from 'node:assert/strict'
import {Mesa} from '../servidor/src/plaza.js'
import {crearAlmacenMemoria} from '../servidor/src/economia.js'
import {idPublicoApodo} from '../servidor/src/adminLideres.js'

const almacen=crearAlmacenMemoria()
let ahora=1_700_000_000_000
const todos=[]
const mesa=new Mesa(()=>ahora,null,{almacen,codigoDueno:'local-test-owner-code'})
function ws(){let att=null;return {enviados:[],serializeAttachment(v){att=structuredClone(v)},deserializeAttachment(){return att?structuredClone(att):null},send(t){this.enviados.push(JSON.parse(t))},close(){}}}
async function enviar(w,m){ahora+=20;mesa.recibir(w,JSON.stringify(m),todos);await mesa.esperar()}
async function conectar(nombre){
 const w=ws();todos.push(w);mesa.sumar(w,todos)
 await enviar(w,{t:'entrar',nombre})
 await enviar(w,{t:'cuenta_auth',token:('token-'+nombre+'-').padEnd(40,'x')})
 return w
}
let n=0
async function admin(w,m){const opId='ak'+(++n);await enviar(w,{t:'admin',...m,opId});return w.enviados.findLast(x=>x.t==='admin'&&x.opId===opId)}

const owner=await conectar('Vasyan')
const a=await conectar('Aidos')
const b=await conectar('Dana')
await enviar(owner,{t:'dueno',codigo:'local-test-owner-code'})

assert.equal((await admin(a,{op:'akim_abrir',candidatos:['Aidos','Dana']})).codigo,'sin_permiso')
let r=await admin(owner,{op:'lideres_estado'})
const idOnline=r.lideres[0].id
r=await admin(owner,{op:'lideres_nombrar',empresa:'autoczon',jugador:'Aidos'})
assert.equal(r.lider.id,idPublicoApodo('aidos'))
r=await admin(owner,{op:'lideres_estado'})
assert.equal(r.lideres[0].id,idPublicoApodo('aidos'))

r=await admin(owner,{op:'akim_abrir',candidatos:['Aidos','Dana']})
assert.equal(r.ok,true)
assert.equal(r.abierta,true)
await enviar(a,{t:'akim',op:'golos',kandidat:'Dana'})
assert.equal(a.enviados.findLast(m=>m.t==='akim').ok,true)
await enviar(a,{t:'akim',op:'golos',kandidat:'Aidos'})
assert.equal(a.enviados.findLast(m=>m.t==='akim').codigo,'uzhe_golosoval')
await enviar(b,{t:'akim',op:'golos',kandidat:'Dana'})
r=await admin(owner,{op:'akim_cerrar'})
assert.equal(r.ganador.nombre,'Dana')
assert.equal(r.akim,null)
r=await admin(owner,{op:'akim_nombrar'})
assert.equal(r.akim.nombre,'Dana')
assert.equal(r.akim.id,idPublicoApodo('dana'))
console.log('OK prueba_admin_akim', idOnline)
