// node source/prueba_garaje_dueno.mjs
// Проверка личной машины владельца (Hyundai Grandeur 2017), серверного кода OWNER_CAR_CODE,
// подписанного токена, фильтра модели в мультиплеере, данных парковок и физики 350 км/ч.
import assert from 'node:assert/strict'
import {Mesa,compararCodigoConstante,emitirTokenDueno,verificarTokenDueno,esVehiculoDueno} from '../servidor/src/plaza.js'
import {AUTO_DUENO,APODO_DUENO_GRANDEUR,esApodoDueno,esPlacaKz,ordenarParkovki,elegirLugarParkovka,claveVehiculoDueno} from '../dist/garajeConfig.js'
import {PARKOVKI_PAVLODAR} from '../dist/parkovkiDatos.js'
import {CLAVES_CUENTA} from '../dist/almacenCuenta.js'

const DUMMY_CODE='test-dummy-owner-code-9876'

// 1. Конфигурация личной машины владельца и парковок
assert.equal(APODO_DUENO_GRANDEUR,'Vasyan')
assert.equal(AUTO_DUENO.id,'grandeur2017')
assert.equal(AUTO_DUENO.nombre,'Hyundai Grandeur 2017')
assert.equal(AUTO_DUENO.motor,'3.0 L')
assert.equal(AUTO_DUENO.placa,'697 AKJ 14')
assert.equal(AUTO_DUENO.velocidadMaxKmh,350)
assert.equal(AUTO_DUENO.comprable,false)
assert.equal(AUTO_DUENO.transferible,false)
assert.equal(AUTO_DUENO.exclusivoDueno,true)
assert.ok(esPlacaKz(AUTO_DUENO.placa))
assert.ok(!esPlacaKz('BOG 093'))
assert.ok(esApodoDueno('Vasyan'))
assert.ok(esApodoDueno('  vasyan  '))
assert.ok(esApodoDueno('VASYAN'))
assert.ok(!esApodoDueno('Vasyan2'))
assert.ok(!esApodoDueno('Player'))
assert.ok(!esApodoDueno(''))
assert.ok(esVehiculoDueno(claveVehiculoDueno()))
assert.ok(!esVehiculoDueno('c/mazda3/0d0e11/BOG 093/0'))
assert.ok(CLAVES_CUENTA.includes('garaje'))

assert.ok(Array.isArray(PARKOVKI_PAVLODAR)&&PARKOVKI_PAVLODAR.length>=30,'мало парковок: '+PARKOVKI_PAVLODAR.length)
for(const l of PARKOVKI_PAVLODAR){
 assert.ok(l.id&&!/dealer|aster/i.test(l.id),'в списке парковок не должно быть автосалона: '+l.id)
 assert.ok(l.nombre&&l.direccion&&Number.isFinite(l.x)&&Number.isFinite(l.z))
 assert.ok(Array.isArray(l.spots)&&l.spots.length>0)
}
const ordenadas=ordenarParkovki(PARKOVKI_PAVLODAR,40071,39955)
assert.ok(ordenadas[0].dist<=ordenadas[1].dist&&ordenadas[1].dist<=ordenadas[ordenadas.length-1].dist)
const elegido=elegirLugarParkovka(ordenadas[0],[{x:ordenadas[0].spots[0].x,z:ordenadas[0].spots[0].z}])
assert.notEqual(elegido,ordenadas[0].spots[0])

// 2. Физика разгона до 350 км/ч (97.23 м/с) с переопределением rendimiento
{
 const [maxSpeed,potencia,,arrastre]=AUTO_DUENO.rendimiento
 let v=0
 const dt=1/60
 for(let i=0;i<60*20;i++){
  const friccion=0.95+arrastre*v*v
  const fuerza=potencia*(1-0.28*v/maxSpeed)
  v=Math.min(maxSpeed,Math.max(0,v+(fuerza-friccion)*dt))
 }
 assert.ok(Math.round(v*3.6)>=350,'Grandeur должна достигать 350 км/ч, вышло '+Math.round(v*3.6))
}

// 3. Серверная проверка OWNER_CAR_CODE, постоянное время, токен, лимит попыток и фильтр модели
function crearWs(){
 let att=null
 const enviados=[]
 return {
  enviados,
  serializeAttachment(v){att=structuredClone(v)},
  deserializeAttachment(){return att},
  send(t){enviados.push(JSON.parse(t))},
  close(){}
 }
}

assert.equal(await compararCodigoConstante(DUMMY_CODE,DUMMY_CODE),true)
assert.equal(await compararCodigoConstante(DUMMY_CODE,DUMMY_CODE+'x'),false)
assert.equal(await compararCodigoConstante('',DUMMY_CODE),false)

// 3a. Если OWNER_CAR_CODE не задан — доступ закрыт даже для Vasyan
{
 const mesa=new Mesa(()=>1000,null,{codigoDueno:''})
 const w1=crearWs(),w2=crearWs(),todos=[w1,w2]
 mesa.sumar(w1,todos);mesa.sumar(w2,todos)
 mesa.recibir(w1,JSON.stringify({t:'entrar',nombre:'Vasyan'}),todos)
 mesa.recibir(w2,JSON.stringify({t:'entrar',nombre:'Aidos'}),todos)
 mesa.recibir(w1,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 const resp=w1.enviados.find(m=>m.t==='dueno')
 assert.deepEqual(resp,{t:'dueno',ok:false,motivo:'no_configurado'})
 assert.ok(!w2.enviados.some(m=>m.t==='dueno'),'ответ dueno не должен рассылаться другим')
 w2.enviados.length=0
 mesa.recibir(w1,JSON.stringify({t:'f',ve:claveVehiculoDueno(),b:0,v:100}),todos)
 const f2=w2.enviados.find(m=>m.t==='f')
 assert.equal(f2.ve,'','неподтверждённый игрок не может транслировать grandeur2017')
}

// 3b. Настроенный OWNER_CAR_CODE: чужой аккаунт, лимит попыток, успешная проверка и токен
{
 let reloj=1_700_000_000_000
 const mesa=new Mesa(()=>reloj,null,{codigoDueno:DUMMY_CODE})
 const wOwner=crearWs(),wOther=crearWs(),todos=[wOwner,wOther]
 mesa.sumar(wOwner,todos);mesa.sumar(wOther,todos)
 mesa.recibir(wOwner,JSON.stringify({t:'entrar',nombre:'vasyan'}),todos)
 mesa.recibir(wOther,JSON.stringify({t:'entrar',nombre:'OtherPlayer'}),todos)

 // Чужой аккаунт даже с правильным кодом не получает доступ
 mesa.recibir(wOther,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 assert.equal(wOther.enviados.findLast(m=>m.t==='dueno')?.motivo,'cuenta')
 wOwner.enviados.length=0
 mesa.recibir(wOther,JSON.stringify({t:'f',ve:claveVehiculoDueno(),b:0,v:100}),todos)
 assert.equal(wOwner.enviados.find(m=>m.t==='f')?.ve,'')

 // 5 неверных попыток -> блокировка
 for(let i=0;i<5;i++){
  mesa.recibir(wOwner,JSON.stringify({t:'dueno',codigo:'wrong-'+i}),todos)
  await mesa.esperar()
 }
 assert.equal(wOwner.enviados.findLast(m=>m.t==='dueno')?.motivo,'bloqueado')
 // Во время блокировки даже верный код отклоняется
 mesa.recibir(wOwner,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 assert.equal(wOwner.enviados.findLast(m=>m.t==='dueno')?.motivo,'bloqueado')

 // После истечения паузы верный код подтверждает доступ и выдаёт подписанный токен
 reloj+=16*60*1000
 mesa.recibir(wOwner,JSON.stringify({t:'dueno',codigo:DUMMY_CODE}),todos)
 await mesa.esperar()
 const okResp=wOwner.enviados.findLast(m=>m.t==='dueno')
 assert.equal(okResp?.ok,true)
 assert.ok(typeof okResp?.token==='string'&&okResp.token.startsWith('v1.vasyan.'))
 assert.ok(!wOther.enviados.some(m=>m.t==='dueno'&&m.token),'токен не должен уходить другим игрокам')

 // Подтверждённый владелец транслирует Grandeur другим игрокам
 wOther.enviados.length=0
 mesa.recibir(wOwner,JSON.stringify({t:'f',ve:claveVehiculoDueno(),b:0,v:100}),todos)
 assert.equal(wOther.enviados.find(m=>m.t==='f')?.ve,claveVehiculoDueno())

 // Чат /owner никогда не ретранслируется
 wOther.enviados.length=0
 mesa.recibir(wOwner,JSON.stringify({t:'chat',texto:'/owner '+DUMMY_CODE}),todos)
 assert.ok(!wOther.enviados.some(m=>m.t==='chat'))

 // Повторное подключение с сохранённым токеном
 const wReconn=crearWs(),todos2=[wReconn,wOther]
 mesa.sumar(wReconn,todos2)
 mesa.recibir(wReconn,JSON.stringify({t:'entrar',nombre:'Vasyan'}),todos2)
 mesa.recibir(wReconn,JSON.stringify({t:'dueno',token:okResp.token}),todos2)
 await mesa.esperar()
 assert.deepEqual(wReconn.enviados.findLast(m=>m.t==='dueno'),{t:'dueno',ok:true,revalidado:true})

 // Поддельный и просроченный токены отклоняются
 assert.equal(await verificarTokenDueno(DUMMY_CODE,okResp.token+'x','vasyan',reloj),false)
 const expToken=await emitirTokenDueno(DUMMY_CODE,'vasyan',reloj-1)
 assert.equal(await verificarTokenDueno(DUMMY_CODE,expToken,'vasyan',reloj),false)
}

// 4. Регрессия: после R, перехода по карте, сброса и возврата самолёта гараж очищается,
// а машину можно вызвать снова без повторного подтверждения владельца.
{
 const {readFileSync}=await import('node:fs')
 const vm=await import('node:vm')
 const leer=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
 const juego=leer('juego.js'),garajeSrc=leer('garaje.js'),parqueoSrc=leer('parqueados.js')
 const entre=(src,desde,hasta)=>{
  const i=src.indexOf(desde),j=src.indexOf(hasta,i+desde.length)
  assert.ok(i>=0&&j>i,'не найден фрагмент: '+desde)
  return src.slice(i,j)
 }
 const viajes=entre(juego,'async function viajar(','const prediosChico=')
 const salida=entre(juego,'const garajeJuego=garaje(','const mecanica=')
 const funcionesGaraje=entre(garajeSrc,' function apodoActual(){',' function pintar(){')
 const apiGaraje=entre(garajeSrc,' const api={',' globalThis.__garaje=api')
 const quitar=entre(parqueoSrc,'  function quitar(q) {','  function ocupar(q,s) {')
 const limpiarPark=entre(parqueoSrc,'  function limpiar() {','  // Para los que entran y salen')
 const prestar=entre(parqueoSrc,'  const disponible=','  function llegar(q,c) {')
 const script=new vm.Script(
  'const parqueo=(()=>{\n'+quitar+limpiarPark+prestar+'\nreturn {quitar,limpiar,prestar}\n})();\n'+
  'function garaje({soltarAuto}){\nlet autoActivo=null;\n'+funcionesGaraje+apiGaraje+'\nreturn api\n}\n'+
  salida+'\n'+viajes+'\n({garajeJuego,viajar,volver,aCabecera,parqueo})',
  {filename:'garaje-viaje-test.js'}
 )
 const origen={id:'origen',nombre:'Origen',direccion:'A',x:10,z:10,spots:[{x:10,z:10,heading:0}]}
 const destino={id:'destino',nombre:'Destino',direccion:'B',x:1010,z:1000,spots:[{x:1010,z:1000,heading:0}]}

 function crearMundo({casa=true}={}){
  const noop=()=>{}
  const errores=[]
  const q={real:'mazda3',pool:true,x:1e5,z:1e5,a:0,obj:{visible:false},pintura:{color:{getHex:()=>0}}}
  const p={x:10,z:10,a:0,seat:null,v:0}
  const control={falloCarga:false,sinLugar:false,centro:{x:10,z:10}}
  const avion={avion:true,obj:{visible:true},subir(){p.seat=avion;p.x=500;p.z=500}}
  const ctx=vm.createContext({
   cos:Math.cos,sin:Math.sin,PI:Math.PI,primenitPokrytie:()=>{},
   p,cars:[q],traffic:[],AUTO_DUENO,esApodoDueno,elegirLugarParkovka,
   console:{warn:e=>errores.push(e)},
   $:()=>({}),tr:s=>s,say:noop,stop:noop,soltarVista:noop,sincronizarAudio:noop,
   viajando:false,hood:false,uiTime:0,ultimoAuto:null,esPavlodar:true,
   ciudad:{async centrar(x,z){
    if(control.falloCarga)throw Error('carga')
    control.centro={x,z}
   }},
   piso:{async preparar(){},instalado:null,instalar(){this.instalado={x:p.x,z:p.z}},bajar:noop},
   // После загрузки нового места исходный участок может быть уже выгружен.
   blocked(x,z){return control.sinLugar||Math.hypot(x-control.centro.x,z-control.centro.z)>265},
   hogar:{cancelar:noop,llegada:()=>casa?{x:1000,z:1000,a:0,nombre:'Casa'}:null},
   jugador:{reiniciar:noop},suavizado:{invalidar:noop},
   camello:{fallar:noop},escuela:{fallar:noop},gruz:{viajar:noop,lleva:false},carga:{lenta:false},ley:{limpiar:noop},patios:{limpiar:noop},
   desgasteAutos:{limpiar:noop},mision:{fallar:noop},
   limpiarTransito:noop,traerAvioneta:async()=>{},ofrecerAuto:noop,traerCupe:noop,updateUI:noop,
   reset(){p.seat=null;p.v=0},
   aparecer(){p.x=2000;p.z=2000},
   zonaAlAzar:()=>'zona',puntoEn:()=>[3000,3000],medicionVuelo:null,
   avioneta:{puesto:[500,500],c:avion,reponer:noop},
   pool:[q],enCupo:new Map(),ocupados:new Set(),posiciones:new Map(),anteriorX:Infinity,anteriorZ:Infinity,
   dejarCupo:noop,reponerTodo:noop,preparar:()=>[],relevar:libres=>libres[0],revestirAuto:()=>true,
   estado:{autos:[],tokenDueno:'saved-token'},verificadoDueno:true,autoElegidoId:'',
   apodoCuentaActiva:()=>'Vasyan',leerPartida:()=>'',
   decorarGrandeur(c,on){c.obj.decorado=on},
   ubicarAuto(c,x,z,a){Object.assign(c,{x,z,a})},
   marcarLugar:noop,abrir:noop,abrirCodigo:noop,
   abierto:false,dialogoAbierto:false,liberar:noop,red:null,panelAdmin:()=>null,concesionario:()=>null,arsenal:null,
   cerrar(){ctx.abierto=false},cerrarCodigo(){ctx.dialogoAbierto=false}
  })
  const api=script.runInContext(ctx)
  assert.equal(api.garajeJuego.invocarEn(origen),true)
  assert.equal(api.garajeJuego.estado().autoActivo,q)
  return {api,p,q,ctx,control,errores,avion}
 }

 const casos=[
  {nombre:'R, возврат домой',ejecutar:m=>m.api.volver(),llegada:[1000,1000]},
  {nombre:'R без дома',casa:false,ejecutar:m=>m.api.volver(),llegada:[2000,2000]},
  {nombre:'переход по карте',ejecutar:m=>m.api.viajar(1000,1000,0,.13,'Mapa',false,0,true),llegada:[1000,1000]},
  {nombre:'полный сброс',ejecutar:m=>m.api.viajar(2000,2000,0,.13,'Reset','zona'),llegada:[2000,2000]},
  {nombre:'возврат самолёта',avion:true,ejecutar:m=>m.api.volver(),llegada:[500,500]}
 ]
 for(const caso of casos)for(const modo of (caso.avion?['avion']:['dentro','fuera'])){
  const m=crearMundo({casa:caso.casa??true})
  const {api,p,q,ctx}=m
  const etiqueta=caso.nombre+' / '+modo
  if(modo==='avion')p.seat=m.avion
  else if(modo==='dentro')Object.assign(p,{seat:q,v:8,steer:1})
  ctx.ultimoAuto=q
  ctx.abierto=true
  await caso.ejecutar(m)
  assert.deepEqual(m.errores,[],etiqueta+': ошибка перехода')
  assert.deepEqual([p.x,p.z],caso.llegada,etiqueta+': игрок не попал в точку назначения')
  assert.equal(p.seat,caso.avion?m.avion:null,etiqueta)
  assert.equal(ctx.viajando,false,etiqueta)
  assert.equal(ctx.ultimoAuto,null,etiqueta)
  assert.equal(api.garajeJuego.estado().autoActivo,null,etiqueta+': гараж хранит удалённую машину')
  assert.equal(api.garajeJuego.estado().abierto,false,etiqueta)
  assert.equal(api.garajeJuego.estado().verificadoDueno,true,etiqueta)
  assert.equal(ctx.estado.tokenDueno,'saved-token',etiqueta)
  assert.ok(!q.deGaraje&&!q.personalId&&!q.rendimiento&&!q.obj.decorado,etiqueta+': машина не сброшена')
  assert.equal(q.obj.visible,false,etiqueta)
  assert.equal(ctx.posiciones.has(q),false,etiqueta)
  api.garajeJuego.limpiar()
  assert.deepEqual([p.x,p.z],caso.llegada,etiqueta+': повторная очистка переместила игрока')
  assert.equal(api.garajeJuego.invocarEn(destino),true,etiqueta+': нельзя вызвать машину повторно')
  assert.equal(api.garajeJuego.estado().autoActivo,q,etiqueta)
  assert.deepEqual([q.x,q.z],[destino.x,destino.z],etiqueta)
  assert.equal(q.obj.visible,true,etiqueta)
  assert.equal(q.personalId,AUTO_DUENO.id,etiqueta)
 }

 // Ошибка загрузки или отсутствие свободного места не удаляют вызванную машину.
 for(const fallo of ['falloCarga','sinLugar']){
  const m=crearMundo()
  Object.assign(m.p,{seat:m.q})
  m.control[fallo]=true
  await m.api.viajar(1000,1000,0,.13,'Mapa',false,0,true)
  m.control.falloCarga=false
  assert.equal(m.errores.length>0,true)
  assert.equal(m.api.garajeJuego.estado().autoActivo,m.q,fallo)
  assert.equal(m.p.seat,m.q,fallo)
  assert.equal(m.q.obj.visible,true,fallo)
  assert.equal(m.ctx.viajando,false,fallo)
 }
}

// 5. Регрессия: при прибытии к машине синхронизация сбрасывает метку до отрисовки миникарты.
{
 const {readFileSync}=await import('node:fs')
 const vm=await import('node:vm')
 const mapa=readFileSync(new URL('../dist/mapa.js',import.meta.url),'utf8')
 const juego=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
 const entre=(desde,hasta)=>{
  const i=mapa.indexOf(desde),j=mapa.indexOf(hasta,i+desde.length)
  assert.ok(i>=0&&j>i,'не найден фрагмент: '+desde)
  return mapa.slice(i,j)
 }
 const llamada=juego.split('\n').filter(l=>l.includes('navegacion.indicar('))
 assert.equal(llamada.length,1)
 let dibujos=0
 const ctx=vm.createContext({
  p:{x:0,z:0},marca:['','',100,0],
  fijar(v){ctx.marca=v},
  rutaActiva:{},objetivoRuta:{},sinRutaActiva:false,versionRuta:0,
  miniTexto:{innerHTML:'',textContent:''},rotuloMini:'',atlas:null,cargando:true,fallo:false,
  nombreDe:()=>'',esPavlodar:true,tr:s=>s,distancia:d=>String(d),ultimoMetro:-1,
  map:new Proxy({}, {get:()=>()=>{dibujos++}}),scale:1
 })
 ctx.navegacionMarca=()=>ctx.marca
 vm.runInContext([
  entre(' function sincronizarRuta(',' function dibujarAvisos()'),
  entre(' function indicar(ctx,s)',' function dibujar()'),
  'var navegacion={sincronizarRuta,indicar};'
 ].join('\n'),ctx)
 const cuadro=new vm.Script(['var marca=navegacionMarca();','navegacion.sincronizarRuta(null);',llamada[0]].join('\n'))
 cuadro.runInContext(ctx)
 assert.ok(dibujos>0,'активная метка должна отображаться')
 dibujos=0
 ctx.p.x=90
 assert.doesNotThrow(()=>cuadro.runInContext(ctx))
 assert.equal(ctx.marca,null)
 assert.equal(dibujos,0)
 assert.doesNotThrow(()=>ctx.navegacion.indicar(ctx.map,1))
}

console.log('OK prueba_garaje_dueno: Grandeur 350 км/ч, OWNER_CAR_CODE, токен, фильтр модели и '+PARKOVKI_PAVLODAR.length+' парковок')
