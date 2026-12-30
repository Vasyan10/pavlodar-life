// Examen de conducir del АвтоЦОН (teoría ПДД, práctica en autódromo, cooldown y licencia por cuenta).
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {enPavlodar} from '../dist/pavlodarMundo.js'

const datos=new Map()
globalThis.localStorage={
 getItem:k=>datos.has(k)?datos.get(k):null,
 setItem:(k,v)=>datos.set(k,String(v)),
 removeItem:k=>datos.delete(k),
 key:i=>[...datos.keys()][i]??null,
 get length(){return datos.size}
}

const A=await import('../dist/almacenCuenta.js')
const {crearServicioCuentas}=await import('../dist/cuentas.js')
const {ENTRADA_AUTOCZON,PLAZAS_EXAMEN,AREA_ESTACIONAMIENTO,RUTA_EXAMEN}=await import('../dist/datosAutoescuela.js')
const {CONFIG_EXAMEN,PREGUNTAS_PDD}=await import('../dist/preguntasPdd.js')
const L=await import('../dist/licencia.js')
await import('../dist/inicio.js')
const {conectarRutaLugares}=await import('../dist/lugaresJuego.js')
const {centroTrabajo,oficioDe}=await import('../dist/centroTrabajo.js')

// 1. Integridad de datos (ПДД y автодром).
assert.equal(PREGUNTAS_PDD.length,40)
assert.equal(new Set(PREGUNTAS_PDD.map(q=>q.id)).size,40)
for(const q of PREGUNTAS_PDD){
 assert.equal(q.options.length,4,'4 opciones en '+q.id)
 assert.ok(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4,'correct inválido en '+q.id)
 assert.ok(q.question?.trim()&&q.explanation?.trim(),q.id)
}
assert.equal(CONFIG_EXAMEN.preguntas,20)
assert.equal(CONFIG_EXAMEN.aprobar,18)
assert.equal(CONFIG_EXAMEN.esperaSegundos,300)
assert.ok(enPavlodar(ENTRADA_AUTOCZON.x,ENTRADA_AUTOCZON.z))
assert.equal(PLAZAS_EXAMEN.length,4)
assert.equal(RUTA_EXAMEN.puntos.length,8)
assert.deepEqual(RUTA_EXAMEN.puntos.map(p=>p.order),[1,2,3,4,5,6,7,8])
for(const pt of [...PLAZAS_EXAMEN,...RUTA_EXAMEN.puntos])assert.ok(enPavlodar(pt.x,pt.z))

// 2. Barajado de preguntas y opciones conservando la respuesta correcta.
let seed=42
const rng=()=>((seed=(seed*1664525+1013904223)>>>0)/0x100000000)
const sesion=L.prepararTeoria(PREGUNTAS_PDD,CONFIG_EXAMEN,rng)
assert.equal(sesion.length,20)
assert.equal(new Set(sesion.map(q=>q.id)).size,20)
const origById=new Map(PREGUNTAS_PDD.map(q=>[q.id,q]))
let algunaReordenada=false
for(const q of sesion){
 const orig=origById.get(q.id)
 assert.equal(q.options[q.correct],orig.options[orig.correct],'respuesta correcta desalineada en '+q.id)
 if(q.correct!==orig.correct)algunaReordenada=true
}
assert.ok(algunaReordenada,'Las opciones deben barajarse')

// 3. Distancia a la ruta del autódromo.
assert.equal(L.distanciaARuta(AREA_ESTACIONAMIENTO.centro.x,AREA_ESTACIONAMIENTO.centro.z),0)
for(const cp of RUTA_EXAMEN.puntos)assert.ok(L.distanciaARuta(cp.x,cp.z)<2,'cp '+cp.order)
assert.ok(L.distanciaARuta(AREA_ESTACIONAMIENTO.centro.x-45,AREA_ESTACIONAMIENTO.centro.z)>18)

// 4. Licencia por cuenta y cooldown de 5 minutos.
const sesionMap=new Map()
const ss={getItem:k=>sesionMap.get(k)??null,setItem:(k,v)=>sesionMap.set(k,String(v)),removeItem:k=>sesionMap.delete(k)}
const srv=crearServicioCuentas({local:globalThis.localStorage,sesion:ss,iteraciones:1000,esperar:async()=>{}})
const clave=['Prueba','12345'].join('')
const r1=await srv.registrar({apodo:'Exam1',nombre:'Алия',apellido:'Нур',clave,recordar:true})
const r2=await srv.registrar({apodo:'Exam2',nombre:'Серик',apellido:'Бек',clave,recordar:true})
assert.ok(r1.ok&&r2.ok)

A.activarCuenta(r1.perfil.id)
assert.equal(L.tieneLicencia({requerida:true}),false)
assert.equal(L.tieneLicencia({requerida:false}),true)

const t0=1_700_000_000_000
L.registrarResultadoTeoria(false,15,t0)
assert.equal(L.esperaRestante(L.leerEstadoLicencia(),t0),300)
assert.equal(L.formatearEspera(299),'4:59')
assert.equal(L.esperaRestante(L.leerEstadoLicencia(),t0+300_000),0)

L.registrarResultadoTeoria(true,19,t0+301_000)
assert.equal(L.leerEstadoLicencia().teoriaAprobada,true)
assert.equal(L.leerEstadoLicencia().aprobada,false)
assert.equal(L.esperaRestante(L.leerEstadoLicencia(),t0+301_000),0)

// Al fallar práctica, se conserva la teoría aprobada y se aplica espera de 5 min.
L.registrarResultadoPractica(false,t0+320_000)
assert.equal(L.leerEstadoLicencia().teoriaAprobada,true)
assert.equal(L.leerEstadoLicencia().aprobada,false)
assert.equal(L.esperaRestante(L.leerEstadoLicencia(),t0+320_000),300)

// Al aprobar práctica, se guarda la licencia sólo en esta cuenta.
L.registrarResultadoPractica(true,t0+700_000)
assert.equal(L.tieneLicencia({requerida:true}),true)
assert.equal(L.esperaRestante(L.leerEstadoLicencia(),t0+700_000),0)

A.activarCuenta(r2.perfil.id)
assert.equal(L.tieneLicencia({requerida:true}),false,'La licencia no debe filtrarse a otra cuenta')

// 5. Bloqueo de contratación de taxi sin licencia + aviso y ruta al АвтоЦОН.
const mkEl=tag=>({tag,id:'',hidden:false,innerHTML:'',textContent:'',style:{},dataset:{},children:[],
 appendChild(c){this.children.push(c);return c},addEventListener(){},querySelector(){return null},querySelectorAll(){return []}})
globalThis.document={head:mkEl('head'),body:mkEl('body'),createElement:mkEl}
let marcado=null
conectarRutaLugares(l=>{marcado=l.id;return true})
const mensajes=[]
let prestados=0
const centroSinLic=centroTrabajo({
 hud:mkEl('div'),say:m=>mensajes.push(m),
 gente:{crear:d=>d,abrir(){},soltar(){}},
 parqueo:{prestar(){prestados++;return {x:0,z:0,a:0,salud:100,obj:{visible:true}}},quitar(){}},
 camello:{activo:false,estado:()=>({tipo:null,asignado:false}),empezarDesdeCentro(){return true},terminar(){}},
 tieneLicencia:()=>false,activo:true,
})
centroSinLic.contratar(oficioDe('taxi'))
assert.equal(prestados,0,'No debe emitir taxi sin licencia')
assert.equal(marcado,'autoczon','Debe marcar ruta al АвтоЦОН')
assert.ok(mensajes.at(-1).includes('АвтоЦОН')&&mensajes.at(-1).includes('Космонавтов, 2'),mensajes.at(-1))

// 6. Contratos en juego.js y misiones.js.
const juego=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.ok(juego.includes("if(!cargaInicial.hidden||escuela.ocupado)return"))
assert.ok(juego.includes("requerida:inicioActivo"))
const misiones=readFileSync(new URL('../dist/misiones.js',import.meta.url),'utf8')
assert.ok(!misiones.includes('El examen estará disponible pronto'))

// 7. Traducciones RU / KK / EN.
for(const f of ['ruso','kazajo','ingles']){
 const d=(await import('../dist/'+f+'.js')).default
 for(const k of [
  'АвтоЦОН · Examen de conducir',
  'Comenzar teoría',
  'Comenzar práctica',
  'Para trabajar de conductor necesitas licencia de conducir. Rinde el examen aquí: {lugar}. Ruta marcada.',
  '¡Felicidades! Obtuviste tu licencia de conducir. Ya puedes trabajar de taxista: {lugar}. Ruta marcada.',
  'Llegaste al АвтоЦОН. Habla con el examinador en la entrada para rendir el examen y obtener tu licencia de conducir.',
 ])assert.ok(d[k]?.trim(),f+': falta '+k)
}
console.log('Examen de conducir: ПДД, autódromo, cooldown, licencia por cuenta y bloqueo de taxi verificados')
