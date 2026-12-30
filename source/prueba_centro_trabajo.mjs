import * as licenciasPrueba from './licencias_trabajo_prueba.mjs'
licenciasPrueba.concederLicenciasPrueba()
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
// Region, улица Естая, 150/1: центр здания OSM way 240180269.
const ZDANIE_REGION=[42493.2,39727.0]
assert.equal(CENTRO_TRABAJO.calle,'улица Естая, 150/1','Адрес центра занятости')
assert.equal(CENTRO_TRABAJO.nombre,'Таксопарк Region','Название центра')
assert.equal(CENTRO_TRABAJO.direccion,'ул. Естая, 150/1','Поле direccion')
assert.ok(Math.hypot(CENTRO_TRABAJO.x-ZDANIE_REGION[0],CENTRO_TRABAJO.z-ZDANIE_REGION[1])<45,'Диспетчер далеко от здания Естая, 150/1')
assert.ok(Math.hypot(CENTRO_TRABAJO.x-40032.0,CENTRO_TRABAJO.z-39979.0)>1000,'Центр занятости остался на старом месте у Кривенко')
assert.ok(Array.isArray(CENTRO_TRABAJO.camiones)&&CENTRO_TRABAJO.camiones.length>=2,'Нет мест под грузовики')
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
// Клетки вокруг точки и соседние: здания и дороги у границы клетки лежат и в соседних.
const kletki=[]
{
 const ci=Math.floor((CENTRO_TRABAJO.x+128)/256),cj=Math.floor((CENTRO_TRABAJO.z+243)/256)
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  try{kletki.push(JSON.parse(gunzipSync(readFileSync(new URL(`../dist/pavlodar/${ci+di}_${cj+dj}.bin`,import.meta.url)))))}catch{}
 }
}
const zdaniya=kletki.flatMap(c=>c[1]).filter(b=>b[3]?.length>=3)
const dorogi=kletki.flatMap(c=>c[0])
const derevya=kletki.flatMap(c=>c[3]||[])
function proverit(pt,otstup,imya){
 assert.ok(enPavlodar(pt.x,pt.z),imya+' вне Павлодара')
 for(const [,,,r] of zdaniya){
  assert.equal(dentro(r,pt.x,pt.z),false,imya+' внутри здания')
  for(let k=0;k<r.length;k++)assert.ok(distSeg(pt.x,pt.z,r[k],r[(k+1)%r.length])>otstup,imya+' слишком близко к зданию')
 }
 let minVia=Infinity
 for(const [w,,nombre,r] of dorogi)for(let k=1;k<r.length;k++){
  const d=distSeg(pt.x,pt.z,r[k-1],r[k])
  assert.ok(d>w/100+otstup,imya+' занимает проезжую часть: '+nombre)
  minVia=Math.min(minVia,d-w/100)
 }
 assert.ok(minVia<45,imya+': нет близкого выезда на дорогу')
 for(const t of derevya)assert.ok(Math.hypot(pt.x-t[0],pt.z-t[1])>2.5,imya+' на месте дерева')
}
proverit(CENTRO_TRABAJO,1.0,'Диспетчер')
if(CENTRO_TRABAJO.vyveska)proverit(CENTRO_TRABAJO.vyveska,1.0,'Вывеска')
for(const p of CENTRO_TRABAJO.puestos)proverit(p,2.0,'Место выдачи')
for(const p of CENTRO_TRABAJO.camiones)proverit(p,3.0,'Место для грузовика')
// Прямоугольники мест не пересекаются между собой; фура 22 × 3,6 м, легковая машина 5,2 × 2,3 м.
const ugol=(p,L,W)=>[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]].map(([u,v])=>[p.x+u*Math.sin(p.a)+v*Math.cos(p.a),p.z+u*Math.cos(p.a)-v*Math.sin(p.a)])
const pryamougolniki=[...CENTRO_TRABAJO.puestos.map(p=>ugol(p,5.2,2.3)),...CENTRO_TRABAJO.camiones.map(p=>ugol(p,p.largo||22,p.ancho||3.6))]
const osi=r=>[0,1].flatMap(k=>{const a=r[k],b=r[k+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [[-(b[1]-a[1])/l,(b[0]-a[0])/l]]})
const peresek=(A,B)=>{for(const [nx,nz] of [...osi(A),...osi(B)]){const pa=A.map(([x,z])=>x*nx+z*nz),pb=B.map(([x,z])=>x*nx+z*nz);if(Math.max(...pa)<Math.min(...pb)||Math.max(...pb)<Math.min(...pa))return false}return true}
for(let i=0;i<pryamougolniki.length;i++)for(let j=i+1;j<pryamougolniki.length;j++)assert.ok(!peresek(pryamougolniki[i],pryamougolniki[j]),'Места выдачи пересекаются: '+i+' и '+j)
for(const r of pryamougolniki)for(const [x,z] of r)for(const [,,,b] of zdaniya)assert.ok(!dentro(b,x,z),'Площадка машины заходит в здание')

// 2. Catálogo extensible y traducciones.
assert.deepEqual(OFICIOS.map(o=>o.id),['taxi','carga','ruta'])
assert.equal(oficioDe('taxi').disponible,true)
assert.equal(oficioDe('carga').disponible,false)
assert.equal(oficioDe('ruta').disponible,false)
assert.equal(SOLO_CENTRO.has('taxi'),true)
assert.equal(SOLO_CENTRO.has('app'),true)
assert.equal(SOLO_CENTRO.has('domicilio'),false)
assert.equal(SOLO_CENTRO.has('ambulancia'),true)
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
assert.match(trabajosSrc,/if\(\(asignado\|\|esReparto\(\)\)&&confirmar<=0\)/,'trabajos.js debe pedir confirmación antes de terminar un turno del centro')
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
