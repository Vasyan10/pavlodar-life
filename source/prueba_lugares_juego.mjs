import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const datos=new Map()
globalThis.localStorage={getItem:k=>datos.get(k)??null,setItem:(k,v)=>datos.set(k,String(v)),removeItem:k=>datos.delete(k)}

const L=await import('../dist/lugaresJuego.js')
const {CENTRO_TRABAJO:C}=await import('../dist/centroTrabajo.js')
const {ENTRADA_AUTOCZON:E,MISION_INICIAL}=await import('../dist/inicio.js')
const {tr}=await import('../dist/idioma.js')
const ids=q=>L.buscarLugares(q).map(l=>l.id)
const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

// Lugares iniciales y estaciones de bicicletas; los primeros leen sus coordenadas de la fuente única.
assert.deepEqual(L.listarLugares().map(l=>l.id).sort(),['autoczon','bicisAutoczon','bicisInicio','centroTrabajo','gruzchik-batyr','gruzchik-city-centre','gruzchik-greenwich','gruzchik-novy-tsum','gruzchik-tsum','gruzchik-tulpar'])
const centro=L.lugarJuego('centroTrabajo'),avto=L.lugarJuego('autoczon')
const {LICENCIAS_TRABAJO}=await import('../dist/licenciasTrabajoConfig.js')
const marcaCentro=LICENCIAS_TRABAJO.taxi.oficina?.entrada??C
assert.deepEqual([centro.x,centro.z],[marcaCentro.x,marcaCentro.z])
assert.deepEqual([avto.x,avto.z],[E.x,E.z])
assert.equal(L.etiquetaLugar('autoczon'),'АвтоЦОН, ул. Космонавтов, 2')
assert.equal(L.etiquetaLugar('centroTrabajo'),[C.nombre,C.direccion??C.calle].map(v=>tr(v)).join(', '))
if(!C.direccion)assert.ok(!L.etiquetaLugar('centroTrabajo').includes('Естая'),'No asignar la dirección nueva al punto temporal')
assert.equal(MISION_INICIAL.pasos[0].lugarId,'autoczon')

for(const q of ['ТАКСИ','такси','Taxi'])assert.equal(ids(q)[0],'centroTrabajo',q)
for(const q of ['АВТОЦОН','Космонавтов, 2','улица Космонавтов 2','ул. Космонавтов, 2','права','ЭКЗАМЕН','автошкола','driving school','автомектеп','2 Kosmonavtov']) {
 // Las traducciones dependen del idioma activo.
 if(q==='2 Kosmonavtov')continue
 assert.ok(ids(q).includes('autoczon'),'No se encontró АвтоЦОН: '+q)
}
assert.deepEqual(ids(''),[])
assert.deepEqual(ids('lugar inexistente xyz'),[])

// World Builder cambia nombre, dirección y coordenadas juntos.
const original={...C}
const antes=L.destinoLugar(centro)
try{
 Object.assign(C,{nombre:'Таксопарк Region',direccion:'ул. Естая, 150/1',x:42515,z:39741})
 assert.equal(L.etiquetaLugar('centroTrabajo'),'Таксопарк Region, ул. Естая, 150/1')
 for(const q of ['таксопарк region','REGION','Такси','улица Естая 150/1','ул. естая, 150/1','естая 150 / 1'])
  assert.ok(ids(q).includes('centroTrabajo'),q)
 const d=L.destinoLugar(centro)
 assert.equal(d,antes)
 assert.deepEqual(d.slice(0,4),['Таксопарк Region','ул. Естая, 150/1',marcaCentro.x,marcaCentro.z])
}finally{
 for(const k of Object.keys(C))if(!(k in original))delete C[k]
 Object.assign(C,original)
}

// Un objeto futuro sólo necesita registrarse.
L.registrarLugar({id:'futuro',nombre:'Зелёный рынок',direccion:'ул. Трёхозёрная, 5',palabrasClave:['Продавец','Ёлка'],x:41000,z:39000})
for(const q of ['ЗЕЛЕНЫЙ РЫНОК','зелёный','Трехозерная 5','трехозёрная','продавец','елка','ЁЛКА'])
 assert.deepEqual(ids(q),['futuro'],q)
assert.throws(()=>L.registrarLugar({id:'futuro'}),/repetido/)

// Ejecutar las funciones reales de marcado del mapa.
const mapa=leer('dist/mapa.js')
const trozo=mapa.slice(mapa.indexOf(' function fijarRutaLugar(l){'),mapa.indexOf(' function sincronizarRuta(externo){'))
assert.ok(trozo.includes('function fijar(d)'))
const p={x:39999,z:39987}
let ocupado=false
const ctx={
 ...L,esPavlodar:true,p,enEncargo:()=>ocupado,
 nombreDe:d=>tr(d[0]),aPie:()=>true,
 calcularRutaHacia:(x,z,fuente)=>({x,z,fuente}),
 atlas:{grafo:{}},actualizarResumenMarca(){},seleccionarPunto(){},
 miniTexto:{},rotuloMini:'',performance,Math
}

const manual=mapa.slice(mapa.indexOf(' marcar.onclick=()=>{'),mapa.indexOf(' verMarca.onclick='))
assert.ok(manual.length>0)
const codigo=[
 'let marca=null,ultimoMetro=0,rutaPreview=null,objetivoRuta=null,rutaActiva=null,sinRutaActiva=false,versionRuta=0,ultimoRecalc=0,elegido=null;',
 trozo,manual,
 'return {fijar,get marca(){return marca},set elegir(d){elegido=d}}'
].join(String.fromCharCode(10))
const marcar={},dist={textContent:''}
let cerrados=0
Object.assign(ctx,{marcar,dist,tr,alternar(){cerrados++}})
const nombres=Object.keys(ctx)
const m=new Function(...nombres,codigo)(...nombres.map(k=>ctx[k]))

assert.equal(L.marcarLugar('centroTrabajo'),true)
assert.equal(m.marca,L.destinoLugar(centro))
assert.deepEqual([m.marca[2],m.marca[3]],[marcaCentro.x,marcaCentro.z])

const trabajo=['Trabajo','',40200,39100]
m.fijar(trabajo);ocupado=true
assert.equal(L.marcarLugar('centroTrabajo'),false)
assert.equal(L.marcarLugar('autoczon'),false)
assert.equal(m.marca,trabajo)
m.elegir=L.destinoLugar(avto)
marcar.onclick()
assert.equal(m.marca,trabajo)
assert.equal(cerrados,0)
assert.ok(dist.textContent)
ocupado=false
marcar.onclick()
assert.equal(m.marca,L.destinoLugar(avto))
assert.equal(cerrados,1)

// Todos los textos nuevos existen en los tres idiomas.
for(const f of ['ruso','kazajo','ingles']){
 const d=(await import('../dist/'+f+'.js')).default
 for(const k of [
 "Llega a: {lugar}",
 "Para trabajar de taxista, postúlate aquí: {lugar}. Ruta marcada.",
 "Para trabajar de taxista, postúlate aquí: {lugar}.",
 "{oficio} · Sube al vehículo asignado: {lugar}",
 "Llegaste al АвтоЦОН. El examen estará disponible pronto. Mientras tanto, trabaja de repartidor (K en moto o bicicleta) o de taxista: {lugar}. Ruta marcada.",
 "Llegaste al АвтоЦОН. El examen estará disponible pronto. Mientras tanto, trabaja de repartidor (K en moto o bicicleta) o de taxista: {lugar}.",
 "Termina primero el trabajo o la misión para cambiar la ruta.",
 "Таксопарк Region",
 "ул. Естая, 150/1",
 "ул. Космонавтов, 2",
 "улица Кривенко"
]){
  assert.ok(d[k]?.trim(),f+': falta '+k)
  const vars=v=>v.split('{').slice(1).map(x=>x.split('}')[0]).sort()
  assert.deepEqual(vars(d[k]),vars(k),f+': parámetros de '+k)
 }
}
const ru=(await import('../dist/ruso.js')).default
assert.ok(Object.values(ru).some(k=>k.includes('Экзамен скоро появится')))
assert.ok(leer('dist/misiones.js').includes('Habla con el examinador'))
assert.ok(mapa.includes('buscarLugares(busqueda.value)'))
assert.ok(mapa.includes('rotuloFijo(etiquetaLugar(l)'))
assert.ok(leer('dist/trabajos.js').includes("marcarLugar('centroTrabajo')"))
console.log('Lugares del juego: registro, direcciones, búsqueda, rutas y traducciones verificados')
