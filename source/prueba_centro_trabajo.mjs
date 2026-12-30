// Centro de empleo y turnos de taxi en Pavlodar: ubicación, catálogo, traducciones y contrato del ciclo.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {enPavlodar} from '../dist/pavlodarMundo.js'
import {CENTRO_TRABAJO,OFICIOS,SOLO_CENTRO,oficioDe,puestoDe,centroTrabajo} from '../dist/centroTrabajo.js'
import ingles from '../dist/ingles.js'
import ruso from '../dist/ruso.js'
import kazajo from '../dist/kazajo.js'

// 1. Ubicación libre en Pavlodar (sin edificios, sin invadir calzada, lejos de la ampliación de Satpaev).
assert.ok(enPavlodar(CENTRO_TRABAJO.x,CENTRO_TRABAJO.z),'Centro de empleo fuera de Pavlodar')
assert.ok(Math.hypot(CENTRO_TRABAJO.x-39999.0,CENTRO_TRABAJO.z-39987.2)<100,'Centro de empleo demasiado lejos del inicio')
assert.ok(Array.isArray(CENTRO_TRABAJO.puestos)&&CENTRO_TRABAJO.puestos.length>=3,'Faltan plazas para vehículos')

const dentro=(r,x,z)=>{
 let si=false
 for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])si=!si
 return si
}
const distSeg=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
const ci=Math.floor((CENTRO_TRABAJO.x+128)/256),cj=Math.floor((CENTRO_TRABAJO.z+243)/256)
const celda=JSON.parse(gunzipSync(readFileSync(new URL(`../dist/pavlodar/${ci}_${cj}.bin`,import.meta.url))))
for(const pt of [{x:CENTRO_TRABAJO.x,z:CENTRO_TRABAJO.z},...CENTRO_TRABAJO.puestos]){
 assert.ok(enPavlodar(pt.x,pt.z),'Punto fuera de Pavlodar')
 for(const [,,,r] of celda[1]){
  assert.equal(dentro(r,pt.x,pt.z),false,'Punto dentro de un edificio')
  for(let k=0;k<r.length;k++)assert.ok(distSeg(pt.x,pt.z,r[k],r[(k+1)%r.length])>10,'Muy cerca de un edificio')
 }
 let minVia=Infinity
 for(const [w,,nombre,r] of celda[0])for(let k=1;k<r.length;k++){
  const d=distSeg(pt.x,pt.z,r[k-1],r[k])
  assert.ok(d>w/100+0.65,'Punto invade la calzada: '+nombre)
  if(/Сатпаев/i.test(nombre||''))assert.ok(d>15,'Muy cerca de la ampliación de Satpaev (9.7 m por lado)')
  minVia=Math.min(minVia,d-w/100)
 }
 assert.ok(minVia<20,'Sin acceso vial cercano')
}

// 2. Catálogo extensible y traducciones.
assert.deepEqual(OFICIOS.map(o=>o.id),['taxi','carga','ruta'])
assert.equal(oficioDe('taxi').disponible,true)
assert.equal(oficioDe('carga').disponible,false)
assert.equal(oficioDe('ruta').disponible,false)
assert.equal(SOLO_CENTRO.has('taxi'),true)
assert.equal(SOLO_CENTRO.has('app'),true)
assert.equal(SOLO_CENTRO.has('domicilio'),false)
assert.equal(SOLO_CENTRO.has('ambulancia'),false)
assert.deepEqual(puestoDe(oficioDe('taxi')),CENTRO_TRABAJO.puestos[0])
for(const texto of ['Centro de empleo','Pulsa de nuevo para terminar el turno',...OFICIOS.flatMap(o=>[o.nombre,o.descripcion])]){
 assert.ok(ingles[texto]?.trim(),'Falta EN: '+texto)
 assert.ok(ruso[texto]?.trim(),'Falta RU: '+texto)
 assert.ok(kazajo[texto]?.trim(),'Falta KK: '+texto)
}

// 3. Verificar contratos en casas.js, trabajos.js y parqueados.js.
const casasSrc=readFileSync(new URL('../dist/casas.js',import.meta.url),'utf8')
assert.match(casasSrc,/!c\.deTrabajo/,'casas.js debe excluir vehículos de trabajo de guardable')
const trabajosSrc=readFileSync(new URL('../dist/trabajos.js',import.meta.url),'utf8')
assert.match(trabajosSrc,/soloCentro\?\.has\(tipo\)/,'trabajos.js debe bloquear oficios de soloCentro desde un carro cualquiera')
assert.match(trabajosSrc,/!asignado&&p\.seat&&tipoDe\(p\.seat\)===t/,'trabajos.js no debe permitir cambiar a otro taxi cualquiera en turno asignado')
assert.match(trabajosSrc,/if\(asignado&&confirmar<=0\)/,'trabajos.js debe pedir confirmación antes de terminar un turno del centro')
assert.match(trabajosSrc,/if\(!origen\|\|!destino\)\{[\s\S]*?fase='pausa'/, 'trabajos.js debe reintentar la búsqueda de cliente en lugar de terminar el turno')
const parqSrc=readFileSync(new URL('../dist/parqueados.js',import.meta.url),'utf8')
assert.match(parqSrc,/q\.deTrabajo/,'parqueados.js debe proteger vehículos emitidos por el centro')

// 4. Pruebas del controlador centroTrabajo con stubs ligeros de DOM.
const mkEl=tag=>({tag,id:'',hidden:false,innerHTML:'',textContent:'',style:{},dataset:{},children:[],
 appendChild(c){this.children.push(c);return c},addEventListener(){},querySelector(){return null},querySelectorAll(){return []}})
globalThis.document={head:mkEl('head'),body:mkEl('body'),createElement:mkEl}

// 4a. Modo Bogotá (activo=false): no crea despachador ni marcador.
{
 let creados=0
 const c=centroTrabajo({hud:mkEl('div'),say(){},gente:{crear(){creados++}},parqueo:{},camello:{},activo:false})
 assert.equal(creados,0)
 assert.deepEqual(c.puntos(),[])
 assert.equal(c.estado().activo,false)
}

// 4b. Modo Pavlodar: contratación, sin acumulación de vehículos, rechazo cuando está ocupado, liberación al terminar.
{
 const mensajes=[],quitados=[],soltados=[]
 let vivos=0,enTurno=false,tipo=null,asignado=false,rechazar=false
 const gente={lista:[],crear(d){this.lista.push(d);return d},abrir(){},soltar(){}}
 const parqueo={
  prestar(spec){vivos++;return {x:0,z:0,a:0,taxi:!!spec.taxi,salud:100,obj:{visible:false}}},
  quitar(q){if(q){q.obj.visible=false;q.deTrabajo=null;quitados.push(q);vivos--}}
 }
 let centro=null
 const camello={
  get activo(){return enTurno},
  estado:()=>({tipo,asignado}),
  empezarDesdeCentro(id){if(rechazar)return false;enTurno=true;tipo=id;asignado=true;return true},
  terminar(){enTurno=false;tipo=null;asignado=false;centro.liberarAuto()}
 }
 centro=centroTrabajo({hud:mkEl('div'),say:m=>mensajes.push(m),gente,parqueo,camello,activo:true,soltarAuto:q=>soltados.push(q)})
 assert.equal(gente.lista.length,1,'Debe existir 1 despachador')
 assert.equal(centro.puntos().length,1,'Debe existir 1 marcador en el mapa')
 // No permite contratar oficios no disponibles.
 centro.contratar(oficioDe('carga'))
 assert.equal(vivos,0,'Oficios no disponibles no emiten vehículo')
 // Contratar taxi emite exactamente 1 vehículo en la plaza 0.
 centro.contratar(oficioDe('taxi'))
 assert.equal(vivos,1)
 assert.equal(centro.estado().autoEmitido.deTrabajo,'taxi')
 assert.equal(centro.estado().autoEmitido.x,CENTRO_TRABAJO.puestos[0].x)
 // Contratar de nuevo recoge el anterior (sin pila de carros).
 centro.contratar(oficioDe('taxi'))
 assert.equal(vivos,1,'Contratar repetidamente no debe acumular carros')
 assert.equal(quitados.length,1)
 // Terminar el turno devuelve el vehículo y ejecuta soltarAuto.
 camello.terminar()
 assert.equal(vivos,0)
 assert.equal(soltados.length,2)
 // Si empezarDesdeCentro falla (p.ej. misión activa o policía), el vehículo se recoge de inmediato.
 rechazar=true
 centro.contratar(oficioDe('taxi'))
 assert.equal(vivos,0,'No debe quedar carro suelto si el turno es rechazado')
}

console.log('Centro de empleo y taxi: ubicación, catálogo, traducciones y controlador verificados')
