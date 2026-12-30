// Грузчик в ТЦ: точки, реестр, оплата и ограничения переноски.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as L from '../dist/lugaresJuego.js'
import * as D from '../dist/datosGruzchik.js'
import {MALLS_GRUZCHIK,PAGO_GRUZCHIK,pagoCaja,cicloMinimo,VELOCIDAD_CON_CAJA} from '../dist/datosGruzchik.js'
import vm from 'node:vm'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
assert.equal(MALLS_GRUZCHIK.length,6)
assert.doesNotMatch(leer('dist/datosGruzchik.js'),/PAGO_REPARTO|courierBici/)
assert.ok(VELOCIDAD_CON_CAJA<1.7)
assert.ok(PAGO_GRUZCHIK.factorVelocidad>=.6&&PAGO_GRUZCHIK.factorVelocidad<=.7)
assert.equal(PAGO_GRUZCHIK.velocidadCarga,5.25*PAGO_GRUZCHIK.factorVelocidad)
// Консервативная оценка велокурьера: длинный заказ, 3,5 м/с, без чаевых.
const horaCourier=(2500+10*380)/((120+380)/3.5)*3600
let sumaPagos=0,sumaCiclos=0
for(const m0 of MALLS_GRUZCHIK)for(const t of m0.destinos){
 const recta=Math.hypot(t.x-m0.desde.x,t.z-m0.desde.z)
 const pago=pagoCaja(t.d)
 assert.ok(pago>=300&&pago<=350,m0.id+' оплата вне диапазона')
 const ciclo=t.d/PAGO_GRUZCHIK.velocidadCarga+Math.max(0,t.d-6.4)/5.25
 assert.ok(pago*3600/ciclo<horaCourier,m0.id+' доход выше курьерского')
 const masRapido=Math.max(0,recta-2*3.2)/PAGO_GRUZCHIK.velocidadCarga
 assert.ok(cicloMinimo(recta)<masRapido,m0.id+' минимум выше самого быстрого честного пути')
 sumaPagos+=pago;sumaCiclos+=ciclo
}
const hora=sumaPagos/sumaCiclos*3600
assert.ok(hora>=47000&&hora<=55000,'расчётный доход в час: '+hora)
assert.deepEqual([42,50,58].map(pagoCaja),[300,320,340])
assert.equal(cicloMinimo(2),0)

const dentro=(r,x,z)=>{
 let si=false
 for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])si=!si
 return si
}
const distSeg=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
function celdas(x,z){
 const ci=Math.floor((x+128)/256),cj=Math.floor((z+243)/256),out=[]
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  try{out.push(JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+(ci+di)+'_'+(cj+dj)+'.bin',import.meta.url)))))}catch{}
 }
 return out
}
function revisar(pt,nombre){
 let inside=false,wall=Infinity
 for(const c of celdas(pt.x,pt.z))for(const b of c[1]){
  const r=b[3]; if(!r||r.length<3)continue
  if(dentro(r,pt.x,pt.z))inside=true
  for(let k=0;k<r.length;k++)wall=Math.min(wall,distSeg(pt.x,pt.z,r[k],r[(k+1)%r.length]))
 }
 assert.equal(inside,false,nombre+' внутри здания')
 return wall
}

const malos=[]
for(const m of MALLS_GRUZCHIK){
 assert.equal(m.destinos.length,3,m.id)
 const lugar=L.lugarJuego(m.id)
 assert.ok(lugar,m.id)
 assert.equal(lugar.nombre,m.nombre)
 assert.equal(lugar.direccion,m.direccion)
 assert.deepEqual([lugar.x,lugar.z],[m.desde.x,m.desde.z])
 for(const k of ['грузчик','работа','без прав'])assert.ok(L.buscarLugares(k).some(l=>l.id===m.id),'поиск '+k+' '+m.id)
 const w=revisar(m.desde,m.id+' погрузка')
 if(w<0.35)malos.push(m.id+' погрузка у стены '+w.toFixed(2)+' м')
 m.destinos.forEach((t,i)=>{
  const wt=revisar(t,m.id+' сдача '+i)
  if(wt<0.35)malos.push(m.id+' сдача '+i+' у стены '+wt.toFixed(2)+' м')
  assert.ok([42,50,58].includes(t.d))
 })
}
assert.deepEqual(malos.filter(s=>!s.includes('gruzchik-tsum')),[])

for(const d of [34,42,50,58,100]){
 assert.ok(pagoCaja(d)>=300&&pagoCaja(d)<=350)
}
assert.ok(pagoCaja(42)<pagoCaja(50)&&pagoCaja(50)<pagoCaja(58))

const src=leer('dist/gruzchik.js')
assert.match(src,/pagado=true/)
assert.match(src,/p\.seat&&lleva/)
assert.doesNotMatch(src,/esperaPago/)
assert.match(src,/\|\|'F'/)
assert.match(leer('dist/control.js'),/carga\.lenta/)
assert.match(leer('dist/juego.js'),/gruz\?\.usar/)
assert.match(leer('dist/misiones.js'),/cargador/)
assert.match(leer('dist/centroTrabajo.js'),/cargador/)

for(const f of ['ruso','kazajo','ingles']){
 const dic=(await import('../dist/'+f+'.js')).default
 for(const k of ['Cargador','{tecla}: tomar la caja','Toma la caja en el punto de carga: {lugar}.','Грузчик · City Centre','La caja quedó en su sitio: tras un desplazamiento brusco no se paga.']){
  assert.ok(dic[k]?.trim(),f+': '+k)
 }
}
// Поведение смены с подменённым отображением, часами и картой.
{
 let ahora=1000,marcado=null,indice=0
 const pagos=[],mensajes=[]
 class V{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}copy(v){return this.set(v.x,v.y,v.z)}applyQuaternion(){return this}}
 class Obj{
  constructor(){this.position=new V();this.rotation={};this.visible=true}
  add(){}
 }
 class Geo{}
 const T={Group:Obj,Mesh:Obj,BoxGeometry:Geo,MeshLambertMaterial:Geo,CylinderGeometry:Geo,Vector3:V}
 function elemento(){
  const clases=new Set()
  return {hidden:false,innerHTML:'',textContent:'',classList:{add:c=>clases.add(c),remove:c=>clases.delete(c),contains:c=>clases.has(c)}}
 }
 const hud=elemento();let panel=null
 hud.appendChild=e=>{panel=e}
 const document={createElement:elemento,head:{appendChild(){}},querySelector:()=>null}
 const tr=(s,d)=>d?s.replace(/\{(\w+)\}/g,(m,k)=>k in d?d[k]:m):s
 const p={x:0,z:0,a:0,seat:null}
 const camera={position:new V(0,0,0),quaternion:{}}

 // Настоящая связка карты: очищается только маршрут владельца.
 const mapa=leer('dist/mapa.js')
 const ma=mapa.indexOf(' function fijarRutaLugar(l){'),mb=mapa.indexOf(' function sincronizarRuta(externo){')
 assert.ok(ma>=0&&mb>ma)
 const ctxMapa=vm.createContext({
  esPavlodar:true,conectarRutaLugares:L.conectarRutaLugares,conectarLimpiezaRuta:L.conectarLimpiezaRuta,
  destinoLugar:L.destinoLugar,enEncargo:()=>false,p,marca:null,ultimoMetro:-1,rutaPreview:null,
  objetivoRuta:null,rutaActiva:null,sinRutaActiva:false,versionRuta:0,miniTexto:{},rotuloMini:'',
  nombreDe:d=>d[0],aPie:()=>true,calcularRutaHacia:()=>({puntos:[]}),performance:{now:()=>ahora},
  actualizarResumenMarca(){},seleccionarPunto(){}
 })
 vm.runInContext(mapa.slice(ma,mb)+'\nglobalThis.api={fijar,get marca(){return marca},get ruta(){return rutaActiva}}',ctxMapa)
 const mapaApi=ctxMapa.api

 const azar=Object.create(Math);azar.random=()=>(indice+.1)/3
 const ctx=vm.createContext({
  T,scene:new Obj(),camera,altura:()=>0,etiquetaLugar:L.etiquetaLugar,
  marcarLugar:L.marcarLugar,desmarcarLugar:L.desmarcarLugar,
  ...D,arsenal:{sumar:n=>pagos.push(n)},pesos:n=>n+' ₸',tr,segun:a=>a,
  document,performance:{now:()=>ahora},Math:azar
 })
 // модуль проверяется без WebGL
 const codigo=src.split('\n').filter(l=>!l.startsWith('import ')&&!l.startsWith('export {')).join('\n').replace(/^export function /gm,'function ')
 vm.runInContext(codigo+'\nglobalThis.crear=gruzchik',ctx)
 const g=ctx.crear({p,altura:()=>0,say:m=>mensajes.push(m),hud})
 const m=MALLS_GRUZCHIK[0]
 const poner=q=>{p.x=q.x;p.z=q.z}
 function comenzar(i=0){
  p.seat=null;poner(m.desde);indice=i
  assert.equal(g.usar(),true)
  assert.equal(g.lleva,true)
 }
 function caminar(q,manual=false,vel=PAGO_GRUZCHIK.velocidadCarga){
  const dt=.05
  for(let n=0;n<3000;n++){
   const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
   if(d<1e-8)break
   const paso=Math.min(d,vel*dt)
   p.x+=dx/d*paso;p.z+=dz/d*paso;ahora+=dt*1000
   if(manual&&Math.hypot(q.x-p.x,q.z-p.z)<3.19){g.usar();return}
   g.actualizar(dt)
   if(!g.lleva)return
  }
 }
 function terminar(){
  if(!g.activo)return
  g.alternar();g.alternar()
  assert.equal(g.activo,false)
 }

 poner(m.desde);g.actualizar(.05)
 assert.equal(panel.hidden,false)
 assert.equal(panel.classList.contains('en-turno'),false,'до начала смены задания видны')
 assert.match(panel.innerHTML,/F: tomar la caja/)
 assert.match(src,/#hud:has\(#gruzchik\.en-turno:not\(\[hidden\]\)\) #mision\{display:none\}/)

 // Честная доставка по каждому маршруту оплачивается сразу и один раз.
 for(const mall of MALLS_GRUZCHIK)for(let i=0;i<3;i++){
  poner(mall.desde);indice=i;p.seat=null
  assert.equal(g.usar(),true)
  assert.equal(panel.classList.contains('en-turno'),true)
  assert.ok(mapaApi.marca)
  const t=g.estado().destino,antes=pagos.length
  mensajes.length=0
  caminar(t,i===1)
  assert.equal(g.lleva,false,mall.id+' '+i)
  assert.equal(pagos.length,antes+1,mall.id+' '+i+' оплата сразу')
  assert.equal(pagos.at(-1),pagoCaja(t.d))
  assert.equal(g.estado().espera,false)
  assert.equal(mensajes.length,1,'одна доставка — одно сообщение')
  assert.match(mensajes[0],new RegExp('^\\+'+pagoCaja(t.d)+' ₸'))
  assert.match(mensajes[0],/Caja entregada/)
  assert.match(mensajes[0],/Toma la caja en el punto de carga/)
  assert.equal(mapaApi.marca,null)
  g.actualizar(.05);ahora+=60000;g.actualizar(.05)
  assert.equal(pagos.length,antes+1,'без двойной оплаты')
  terminar()
  assert.equal(panel.classList.contains('en-turno'),false)
  assert.equal(pagos.length,antes+1,'выплаченные деньги остаются после смены')
 }

 // Самый короткий честный путь: взять и сдать на внутренних краях областей.
 for(const mall of MALLS_GRUZCHIK)for(let i=0;i<3;i++){
  const t=mall.destinos[i],d=Math.hypot(t.x-mall.desde.x,t.z-mall.desde.z)
  p.x=mall.desde.x+(t.x-mall.desde.x)/d*3.19
  p.z=mall.desde.z+(t.z-mall.desde.z)/d*3.19
  indice=i;assert.equal(g.usar(),true)
  const antes=pagos.length
  caminar(t,true)
  assert.equal(pagos.length,antes+1,mall.id+' '+i+' кратчайший честный путь')
  terminar()
 }

 const sinPago=pagos.length
 // Телепорт фиксируется и в кадре, и при нажатии F между кадрами.
 for(const manual of [false,true]){
  comenzar(2);const t=g.estado().destino
  ahora+=20000
  if(!manual){for(let n=0;n<10;n++){ahora+=50;g.actualizar(.05)}}
  poner(t)
  if(manual)assert.equal(g.usar(),true);else g.actualizar(.05)
  assert.equal(g.lleva,false)
  assert.equal(pagos.length,sinPago)
  assert.equal(mapaApi.marca,null)
  terminar()
 }

 // Серия меньших, но невозможных скачков не обходит минимальное время.
 comenzar(0)
 {
  const t=g.estado().destino
  while(g.lleva){
   const d=Math.hypot(t.x-p.x,t.z-p.z),paso=Math.min(d,2.5)
   if(d<1e-6)break
   p.x+=(t.x-p.x)/d*paso;p.z+=(t.z-p.z)/d*paso;ahora+=50;g.actualizar(.05)
  }
  assert.equal(g.lleva,false);assert.equal(pagos.length,sinPago)
  terminar()
 }

 // Настоящая функция viajar из juego.js.
 {
  const juego=leer('dist/juego.js')
  const a=juego.indexOf('async function viajar('),b=juego.indexOf('const volver=',a)
  assert.ok(a>0&&b>a)
  const noop=()=>{}
  const cualquier=new Proxy({}, {get:()=>noop})
  for(const reinicio of [false,true])for(const fallo of [false,true]){
   comenzar(0)
   const ctxV=vm.createContext({
    viajando:false,p,gruz:g,carga:{lenta:true},
    hogar:cualquier,soltarVista:noop,stop:noop,sincronizarAudio:noop,$:()=>({}),tr,say:m=>mensajes.push(m),
    ciudad:{centrar:async()=>{if(fallo)throw Error('fallo');}},piso:{preparar:async()=>{},instalar:noop},
    traerAvioneta:async()=>{},garajeJuego:cualquier,camello:cualquier,escuela:cualquier,ultimoAuto:null,
    ley:cualquier,limpiarTransito:noop,patios:cualquier,parqueo:cualquier,desgasteAutos:cualquier,
    reset:noop,aparecer:noop,jugador:cualquier,updateUI:noop,hood:false,uiTime:0,
    sin:Math.sin,cos:Math.cos,PI:Math.PI,blocked:()=>false,offsetPuente:()=>0,
    traffic:[],suavizado:cualquier,ofrecerAuto:noop,mision:cualquier,console:{warn(){}}
   })
   vm.runInContext(juego.slice(a,b)+'\nglobalThis.viajar=viajar',ctxV)
   const t=g.estado().destino
   await ctxV.viajar(t.x,t.z,0,0,'Mapa',reinicio,0,true)
   assert.equal(ctxV.viajando,false)
   if(fallo){
    assert.equal(g.lleva,true,'неудачный переход сохраняет коробку')
   }else{
    assert.equal(g.lleva,false,'переход сбрасывает коробку')
    assert.equal(ctxV.carga.lenta,false)
    assert.equal(mapaApi.marca,null)
    g.actualizar(.05)
   }
   assert.equal(pagos.length,sinPago)
   terminar()
  }
 }

 // Транспорт, отмена смены и окончание смены после сброса коробки.
 comenzar(0);p.seat={};g.actualizar(.05);p.seat=null
 assert.equal(g.lleva,false);assert.equal(mapaApi.marca,null)
 terminar()

 comenzar(1)
 g.tocar();assert.ok(mapaApi.marca,'первое нажатие только просит подтверждение')
 g.tocar()
 assert.equal(g.activo,false);assert.equal(mapaApi.marca,null);assert.equal(mapaApi.ruta,null)

 comenzar(0);g.viajar();terminar()
 assert.equal(mapaApi.marca,null)

 // Чужой маршрут, выбранный игроком позже, не удаляется.
 comenzar(0)
 const ajeno=['otro','',100,200];mapaApi.fijar(ajeno)
 terminar()
 assert.equal(mapaApi.marca,ajeno)
 mapaApi.fijar(null)
 assert.equal(pagos.length,sinPago)
 console.log('Грузчик: мгновенная оплата, телепорты и очистка маршрута проверены')
}

console.log('Грузчик: точки, реестр, оплата и переводы проверены'+(malos.length?'; близко к стене: '+malos.join('; '):''))
