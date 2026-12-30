// Павлодар: старые поручения Bogotown отключены, стартовое задание в АвтоЦОН сохранено.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const datos=new Map()
globalThis.localStorage={
 getItem:k=>datos.has(k)?datos.get(k):null,
 setItem:(k,v)=>datos.set(k,String(v)),
 removeItem:k=>datos.delete(k),
 key:i=>[...datos.keys()][i]??null,
 get length(){return datos.size}
}
const A=await import('../dist/almacenCuenta.js')
const I=await import('../dist/inicio.js')
const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

let licenciado=false,falloGuardado=false
const pagos=[]
const mkEl=()=>({id:'',hidden:false,innerHTML:'',textContent:'',style:{},title:'',children:[],
 classList:{set:new Set(),toggle(c,v){if(v)this.set.add(c);else this.set.delete(c)},contains(c){return this.set.has(c)}},
 appendChild(c){this.children.push(c);return c},addEventListener(){},querySelector(){return {}}})
class Obj{
 constructor(){this.visible=true;this.material={};this.children=[];this.userData={};this.position={x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}};this.rotation={};this.scale={set(){}}}
 add(...c){this.children.push(...c)}
}
class Base{constructor(...a){this.args=a}}
const T={Group:Obj,Mesh:Obj,CylinderGeometry:Base,MeshBasicMaterial:Base,TorusGeometry:Base,ConeGeometry:Base,DoubleSide:2}
const E=I.ENTRADA_AUTOCZON

function cargar(esPavlodar=true){
 let mini=[]
 const gente=[]
 const ctx=vm.createContext({
  adaptarMisiones(){},esPavlodar,
  puntoMini(map,p,x,z,scale,color){mini.push({x,z,color})},
  MISION_INICIAL:I.MISION_INICIAL,progresoInicial:I.progresoInicial,
  completarLlegadaInicial:()=>falloGuardado?false:I.completarLlegadaInicial(),
  distancia:n=>Math.round(n)+' m',etiquetaLugar:id=>id==='autoczon'?'АвтоЦОН':id,marcarLugar(){},
  estacionBiciCercana:()=>({id:'bici'}),tieneLicenciaGuardada:()=>licenciado,mallGruzchikCercano:()=>({id:'mall'}),
  leerPartida:A.leerPartida,guardarPartida:A.guardarPartida,
  arsenal:{sumar:n=>pagos.push(n)},pesos:n=>n+' ₸',traffic:[],
  tr:(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s,habla:s=>s,
  doble:a=>a,glifo:a=>a,segun:a=>a,
  document:{head:mkEl(),createElement:mkEl},console,performance
 })
 const src=leer('dist/misiones.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')
 new vm.Script(src+'\nthis.misiones=misiones;this.MISIONES=MISIONES;').runInContext(ctx)
 const hud=mkEl(),scene=new Obj(),mensajes=[],completados=[]
 const p={x:E.x+300,z:E.z,seat:null}
 return {ctx,hud,scene,mensajes,completados,p,gente,
  iniciar(inicio=true){
   this.api=ctx.misiones({T,scene,p,altura:()=>0,say:m=>mensajes.push(m),hud,
    gente:{crear:q=>{Object.assign(q,{g:new Obj()});q.g.position.set(q.x,0,q.z);gente.push(q);return q},abrir(){},soltar(){}},
    alCompletar:id=>completados.push(id),inicio})
   this.panel=hud.children.find(c=>c.id==='mision')
   this.charla=hud.children.find(c=>c.id==='charla')
   return this
  },
  mini(){mini=[];this.api.mini({},1);return mini}
 }
}

let n=0
function cuenta(guardado){
 A.activarCuenta('sin-encargos-'+(++n))
 if(guardado!==undefined)A.guardarPartida('misiones',guardado)
 A.guardarPartida('trabajos',JSON.stringify({taxi:7}))
}

function comprobarInicio(g){
 assert.equal(g.api.activa,false)
 assert.equal(g.api.inicial,true)
 assert.equal(g.gente.length,0)
 assert.equal(g.charla.hidden,true)
 assert.equal(g.panel.hidden,false)
 assert.match(g.panel.innerHTML,/Ve al АвтоЦОН/)
 assert.match(g.panel.innerHTML,/Sin licencia puedes repartir en bicicleta/)
 assert.match(g.panel.innerHTML,/Sin licencia también puedes trabajar de cargador/)
 assert.doesNotMatch(g.panel.innerHTML,/morado|encargos en/)
 assert.equal(g.api.rutaInicial().fuente,'misionInicial')
 assert.equal(g.api.rutaInicial().x,E.x)
 assert.deepEqual(Array.from(g.api.puntos(),q=>q.nombre),['АвтоЦОН'])
 assert.deepEqual(g.mini().map(q=>q.color),['#ffdb61'])
 assert.equal(g.scene.children.filter(o=>o.visible).length,1)
}

function comprobarFin(g){
 assert.equal(g.api.activa,false)
 assert.equal(g.api.inicial,false)
 assert.equal(g.gente.length,0)
 assert.equal(g.panel.hidden,true)
 assert.equal(g.panel.innerHTML,'')
 assert.equal(g.panel.classList.contains('activa'),false)
 assert.equal(g.charla.hidden,true)
 assert.equal(g.api.rutaInicial(),null)
 assert.equal(g.api.puntos().length,0)
 assert.equal(g.mini().length,0)
 assert.equal(g.scene.children.filter(o=>o.visible).length,0)
}

// Новый игрок: стартовое задание, ошибка сохранения, прибытие и повторная загрузка.
{
 cuenta()
 const g=cargar().iniciar()
 assert.equal(g.ctx.MISIONES.length,10)
 comprobarInicio(g)
 g.api.actualizar(.1,0);comprobarInicio(g)
 g.panel.onclick({stopPropagation(){}})
 assert.match(g.mensajes.at(-1),/АвтоЦОН/)
 g.p.x=E.x;g.p.z=E.z
 falloGuardado=true
 g.api.actualizar(.1,100);comprobarInicio(g)
 falloGuardado=false
 g.api.actualizar(.1,200);comprobarFin(g)
 assert.deepEqual(g.completados,['inicio-autoczon'])
 assert.match(g.mensajes.at(-1),/Llegaste al АвтоЦОН/)
 comprobarFin(cargar().iniciar())
}

// Старые сохранения: активное поручение не возобновляется и не оплачивается,
// деньги, история и данные других систем остаются на месте.
const ids=Array.from(cargar().ctx.MISIONES,m=>m.id)
for(const id of ids){
 for(const llegado of [false,true]){
  const viejo=JSON.stringify({hechas:['paseo'],plata:60000,actual:{id,paso:1},activa:id,mision:id})
  cuenta(viejo)
  if(llegado)assert.equal(I.completarLlegadaInicial(),true)
  const g=cargar().iniciar()
  if(llegado)comprobarFin(g);else comprobarInicio(g)
  g.api.actualizar(.1,0);g.api.choque(20);g.api.fallar('fallo')
  if(llegado)comprobarFin(g);else comprobarInicio(g)
  g.p.x=E.x;g.p.z=E.z
  g.api.actualizar(.1,100);comprobarFin(g)
  if(llegado){
   const antes=g.mensajes.length
   g.panel.onclick({stopPropagation(){}})
   assert.equal(g.mensajes.length,antes)
  }
  assert.equal(A.leerPartida('misiones'),viejo)
  assert.equal(A.leerPartida('trabajos'),JSON.stringify({taxi:7}))
 }
}
assert.equal(pagos.length,0)

// Повреждённые данные, завершённый круг старых поручений и режим без стартового задания.
for(const viejo of ['{roto','null',JSON.stringify({hechas:ids})]){
 cuenta(viejo)
 const g=cargar().iniciar()
 comprobarInicio(g)
 assert.equal(A.leerPartida('misiones'),viejo)
 comprobarFin(cargar().iniciar(false))
}
cuenta()
licenciado=true
{
 const g=cargar().iniciar()
 assert.equal(g.panel.hidden,false)
 assert.match(g.panel.innerHTML,/Ve al АвтоЦОН/)
 assert.doesNotMatch(g.panel.innerHTML,/bicicleta|cargador|morado/)
}
licenciado=false
A.activarModoLegado()
comprobarFin(cargar().iniciar(false))

// Только Павлодар: исходный мир сохраняет прежние поручения.
{
 const g=cargar(false).iniciar(false)
 assert.equal(g.gente.length,10)
 assert.equal(g.panel.hidden,false)
 assert.equal(g.api.puntos().length,10)
}

// Остальные системы продолжают использовать тот же интерфейс.
const juego=leer('dist/juego.js')
assert.ok(juego.includes("import {misiones} from './misiones.js'"))
assert.ok(juego.includes("if(mision.activa)"))
assert.ok(juego.includes('const rutaInicial=mision.rutaInicial?.()'))
console.log('prueba_sin_encargos_bogotown: ok')
