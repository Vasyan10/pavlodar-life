import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {umbralTrabajoAbierto as abierto,UMBRALES_TRABAJO as U} from '../dist/umbralesTrabajo.js'
import {NIVEL_CAMION,NIVEL_DALNOBOI,PEDIDOS_DALNOBOI,nivelCamionAbierto} from '../dist/cargaUrbana.js'
import {activarCuenta} from '../dist/almacenCuenta.js'

assert.deepEqual({...U},{cargaUrbana:20,largaDistancia:30})
const src=readFileSync(new URL('../dist/cargaUrbana.js',import.meta.url),'utf8')
assert.match(src,/import \{[^}]*\bumbralTrabajoAbierto\b[^}]*\} from '.\/umbralesTrabajo.js'/)
const gate=src.slice(src.indexOf(' const tipoLicencia='),src.indexOf(' function ponerMarca'))
const аренда=src.slice(src.indexOf(' function арендовать(){'),src.indexOf(' function abrir(){'))

function nueva({licencia=true,taxi=0,entregas=0,nivel=0,largo=false,trabajador=null}={}){
 const camello={totales:{taxi}}
 let выдано=0
 const ctx=vm.createContext({
  puedeTrabajarConLicencia:t=>trabajador===null||trabajador===t,avisoLicenciaTrabajo:()=>'',salirOficinaTrabajo:()=>true,textoLicenciaTrabajo:s=>s,
  umbralTrabajoAbierto:abierto,PEDIDOS_TAXI_GRUZ:20,pedidosTaxi:()=>camello.totales.taxi,
  prueba:false,pruebaSalto:false,tieneLicencia:()=>licencia,
  turno:false,decir:null,tr:s=>s,say(){},cerrar(){},ocupado:()=>false,camello,
  largo,NIVEL_DALNOBOI,PEDIDOS_DALNOBOI,NIVEL_CAMION,nivelCamionAbierto,nivelElegido:NIVEL_CAMION[nivel],nivelTurno:NIVEL_CAMION[0],restaurarCamion:null,T:{},prepararCamion:()=>null,totales:{entregas},PLATAFORMA_GRUZ:{camion:{x:0,z:0,a:0}},
  parqueo:{prestar(){выдано++;return {obj:{}}}},ubicarAuto:null,pintarHud(){},
  ponerMarca(){},camion:null,fase:'',pedidoFijo:null,cargado:false,turnoViajes:0,turnoPago:0,
 })
 vm.runInContext([gate,аренда,"this.аренда=арендовать;this.puerta=()=>puertaAbierta();"].join(String.fromCharCode(10)),ctx)
 return {camello,арендовать:()=>ctx.аренда(),открыто:()=>!!ctx.puerta(),выдано:()=>выдано}
}
const storage=new Map()
const mem={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)}
function cuenta(nombre,verificadoDueno){
 activarCuenta('cuenta-'+nombre,nombre,mem)
 globalThis.__garaje={estado:()=>({verificadoDueno,nombre})}
}

try{
 for(const [nombre,flag] of [['Vasyan',false],['Vasyan','true'],['Jugador',false],['Jugador',true]]){
  cuenta(nombre,flag)
  for(const n of [U.cargaUrbana,U.largaDistancia,10]){
   assert.equal(abierto(n-1,n,true),false,nombre+' '+flag+' '+n)
   assert.equal(abierto(n,n,true),true)
   assert.equal(abierto(n,n,false),false)
  }
  const g=nueva()
  g.арендовать()
  assert.equal(g.выдано(),0)
  const обычный=nueva({taxi:20});обычный.арендовать()
  assert.equal(обычный.выдано(),1)
 }

 cuenta('Vasyan',true)
 const владелец=nueva()
 assert.equal(владелец.открыто(),true)
 владелец.арендовать()
 assert.equal(владелец.выдано(),1)
 assert.equal(владелец.camello.totales.taxi,0)
 assert.equal(abierto(0,U.largaDistancia,true),true)
 assert.equal(abierto(0,10,true),true)
 const без=nueva({licencia:false})
 без.арендовать()
 assert.equal(без.выдано(),0)
 assert.equal(без.открыто(),false)
 assert.equal(abierto(0,U.largaDistancia,false),false)

 // Снятие подтверждения сразу возвращает пороги.
 globalThis.__garaje={estado:()=>({verificadoDueno:false})}
 assert.equal(nueva().открыто(),false)
 delete globalThis.__garaje
 assert.equal(nueva().открыто(),false)
}finally{delete globalThis.__garaje}
try{
 cuenta('Jugador',false)
 for(const [entregas,nivel,esperado] of [[0,0,1],[9,1,0],[10,1,1],[19,2,0],[20,2,1],[20,1,1]]){
  const g=nueva({taxi:20,entregas,nivel});g.арендовать()
  assert.equal(g.выдано(),esperado,'доставки '+entregas+', уровень '+nivel)
 }
 cuenta('Vasyan',true)
 for(const nivel of [1,2]){
  const g=nueva({nivel});g.арендовать();assert.equal(g.выдано(),1)
  const sin=nueva({nivel,licencia:false});sin.арендовать();assert.equal(sin.выдано(),0)
 }
}finally{delete globalThis.__garaje}
console.log('Пороги работ для подтверждённого владельца и остальных игроков проверены')

try{
 cuenta('Jugador',false)
 for(const [opciones,esperado] of [
  [{entregas:29,largo:true},0],
  [{entregas:30,largo:true},1],
  [{entregas:30,largo:true,trabajador:'carga'},0],
  [{entregas:30,largo:true,trabajador:'dalnoboi'},1],
  [{entregas:30,largo:true,licencia:false},0],
 ]){
  const g=nueva(opciones);g.арендовать()
  assert.equal(g.выдано(),esperado,JSON.stringify(opciones))
 }
 cuenta('Vasyan',true)
 const g=nueva({largo:true});g.арендовать()
 assert.equal(g.выдано(),1)
 const sin=nueva({largo:true,licencia:false});sin.арендовать()
 assert.equal(sin.выдано(),0)
}finally{delete globalThis.__garaje}
console.log('Порог и отдельная лицензия дальнобоя проверены')
