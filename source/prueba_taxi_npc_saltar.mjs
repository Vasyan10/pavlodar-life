// Пропуск поездки NPC-такси и резервное завершение: загрузка места назначения без конфликта с игровым циклом.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import vm from 'node:vm'
import {PAVLODAR} from '../dist/pavlodarMundo.js'
import {crearGrafo} from '../dist/rutas.js'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const mkEl=tag=>({tag,id:'',hidden:false,innerHTML:'',textContent:'',style:{},dataset:{},children:[],
 buttons:new Map(),appendChild(c){this.children.push(c);return c},addEventListener(){},
 querySelector(s){if(!this.buttons.has(s))this.buttons.set(s,{onclick:null});return this.buttons.get(s)},
 querySelectorAll(){return []}})
globalThis.document={head:mkEl('head'),body:mkEl('body'),createElement:mkEl}

const base=new URL('../dist/taxiNpc.js',import.meta.url)
const data=t=>'data:text/javascript;base64,'+Buffer.from(t).toString('base64')
const autos=data('export const autosDejadosCerca=()=>[];export const semianchoTransversal=()=>1;export const chocaDejado=()=>false;')
const codigo=leer('dist/taxiNpc.js').replace(/(from |import )'\.\/([^']+)'/g,(_,a,f)=>a+"'"+(f==='autosDejados.js'?autos:new URL('./'+f,base).href)+"'")
const {destinosTaxi,taxiNpc}=await import(data(codigo))
// Копия модуля, в которой поездка сообщает о непреодолимом заторе.
const codigoAtasco=codigo.replace(" function actualizar(dt,now){", " function actualizar(dt,now){"+String.fromCharCode(10)+"  if(globalThis.__forzarAtascoTaxi&&fase==='viajando'&&!completando){completarConRespaldo();return}")
assert.ok(codigoAtasco.includes('__forzarAtascoTaxi'))
const {taxiNpc:taxiConAtasco}=await import(data(codigoAtasco))

const [vias]=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))))
const grafo=crearGrafo(vias)
const destino=destinosTaxi().find(d=>d.id==='autoczon')
const juego=leer('dist/juego.js')
const inicio=juego.indexOf(' iniciarCargaTaxi:nombre=>{')
const fin=juego.indexOf(" abrirMapa:()=>$('#mini').click(),",inicio)
assert.ok(inicio>=0&&fin>inicio,'NPC-такси подключён к экрану загрузки игры')

async function preparar({control=null,errorCarga=false,errorSalida=false,atasco=false}={}){
 const elementos={ '#loading':mkEl(), '#status':mkEl() }
 const ctx=vm.createContext({viajando:false,$:s=>elementos[s],tr:(s,v)=>s.replace('{nombre}',v?.nombre??''),stop(){},sincronizarAudio(){}})
 vm.runInContext('this.iniciar=({'+juego.slice(inicio,fin)+'}).iniciarCargaTaxi',ctx)
 const [sx,sz]=PAVLODAR.spawn
 const p={x:sx,z:sz,a:0,v:0,steer:0,aim:0,pitch:0,seat:null}
 const hud=mkEl()
 let liberarCarga
 const espera=control?new Promise(r=>liberarCarga=r):Promise.resolve()
 const cargas=[]
 let falloSalida=errorSalida
 const tx=(atasco?taxiConAtasco:taxiNpc)({
  hud,p,say(){},gente:{abrir(){},soltar(){}},
  parqueo:{prestar:spec=>({x:0,z:0,a:0,v:0,taxi:!!spec.taxi,salud:100,obj:{visible:false}}),quitar(){}},
  ubicarAuto(q,x,z,a){q.x=x;q.z=z;q.a=a},
  obtenerGrafo:()=>grafo,blocked:()=>false,activo:true,
  ciudad:{async centrar(x,z){cargas.push({x,z,viajando:ctx.viajando,loading:!elementos['#loading'].hidden});await espera;if(errorCarga)throw Error('carga')}},
  piso:{async preparar(x,z){cargas.push({piso:true,x,z,viajando:ctx.viajando,loading:!elementos['#loading'].hidden})}},
  iniciarCargaTaxi:ctx.iniciar,
  alBajar(){if(falloSalida){falloSalida=false;throw Error('salida')}},
 })
 assert.equal(await tx.pedir(destino),true)
 for(let i=0;i<400&&!tx.esperaAbordar;i++){
  const a=tx.estado().auto
  if(a&&i>0&&tx.estado().fase==='esperando'){p.x=a.x;p.z=a.z}
  tx.actualizar(.1,i*100)
 }
 assert.equal(tx.abordar(),true)
 const antes={x:p.x,z:p.z}
 const saltar=()=>{
  tx.actualizar(.001,1000)
  const b=hud.children.find(c=>c.id==='taxiHud').querySelector('.saltar')
  assert.ok(b.onclick)
  b.onclick({stopPropagation(){}})
 }
 return {tx,p,ctx,elementos,cargas,antes,saltar,liberar:()=>liberarCarga?.()}
}
const reposo=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r))}
function comprobarLibre(g){
 assert.equal(g.ctx.viajando,false)
 assert.equal(g.elementos['#loading'].hidden,true)
}
function comprobarLlegada(g){
 comprobarLibre(g)
 assert.ok(g.cargas.length>0)
 for(const c of g.cargas){assert.equal(c.viajando,true);assert.equal(c.loading,true)}
 assert.equal(g.tx.activo,false)
 assert.equal(g.p.seat,null)
 assert.ok(Math.hypot(g.p.x-destino.x,g.p.z-destino.z)<150)
}
for(const errorCarga of [false,true]){
 const g=await preparar({control:true,errorCarga})
 g.saltar()
 await reposo()
 assert.equal(g.ctx.viajando,true)
 assert.equal(g.elementos['#loading'].hidden,false)
 assert.equal(g.cargas.filter(c=>!c.piso).length,1)
 g.liberar()
 await reposo()
 comprobarLlegada(g)
 assert.equal(g.tx.estado().ultimoViaje.saltado,true)
}
{
 const g=await preparar({control:true})
 g.saltar()
 await reposo()
 assert.equal(g.tx.bajarTemprano(),true)
 comprobarLibre(g)
 const salida={x:g.p.x,z:g.p.z}
 g.liberar();await reposo()
 comprobarLibre(g)
 assert.deepEqual({x:g.p.x,z:g.p.z},salida)
}
{
 const g=await preparar({errorSalida:true})
 const error=new Promise((resolve,reject)=>{
  const h=e=>resolve(e)
  process.once('unhandledRejection',h)
  setTimeout(()=>resolve(null),200)
 })
 g.saltar()
 const e=await error
 assert.equal(e?.message,'salida')
 comprobarLibre(g)
}

// Резервное завершение застрявшей поездки.
for(const caso of ['ok','carga','cancelar']){
 const g=await preparar({control:true,errorCarga:caso==='carga',atasco:true})
 globalThis.__forzarAtascoTaxi=true
 g.tx.actualizar(.1,1000)
 globalThis.__forzarAtascoTaxi=false
 await reposo()
 assert.equal(g.ctx.viajando,true)
 assert.equal(g.elementos['#loading'].hidden,false)
 let salida=null
 if(caso==='cancelar'){
  assert.equal(g.tx.bajarTemprano(),true)
  comprobarLibre(g)
  salida={x:g.p.x,z:g.p.z}
 }
 g.liberar();await reposo()
 if(caso==='cancelar'){
  comprobarLibre(g)
  assert.deepEqual({x:g.p.x,z:g.p.z},salida)
 }else comprobarLlegada(g)
}
console.log('prueba_taxi_npc_saltar: ok')
