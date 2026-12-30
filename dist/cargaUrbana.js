// Городские грузоперевозки, часть 1: аренда грузовика на площадке, заказ NPC, погрузка и доставка.
// Площадка и точки погрузки: /workspace/shared/obekty.json, loadingPoint и accessPath.
// Ставки: /workspace/shared/ceny.json, designSuggestion.city_freight.
// Следующие ступени (лучший КамАЗ после 10, фура после 20, свой грузовик, заказы игроков, дальнобой после 30)
// сюда не входят: счётчик entregas и NIVEL_CAMION оставлены для них.
import {tr} from './idioma.js'
import {registrarLugar} from './lugaresJuego.js'
import {leerPartida,guardarPartida} from './almacenCuenta.js'
import {arsenal,pesos} from './arsenal.js'
import {doble,glifo} from './leyendas.js'
import {umbralTrabajoAbierto} from './umbralesTrabajo.js'
import {puedeTrabajarConLicencia,avisoLicenciaTrabajo,estadoLicenciaTrabajoTexto,finLicenciaTrabajo,textoLicenciaTrabajo,pintarBloqueLicenciaTrabajo,posicionDespachadorTrabajo,salirOficinaTrabajo} from './licenciasTrabajo.js'

export const PLATAFORMA_GRUZ={
 id:'gruzPloshadka',
 nombre:'Грузовая площадка',
 direccion:'ул. Бекмаханова, 153/1',
 x:43240.0,
 z:39865.0,
 a:0,
 camion:{x:43240.0,z:39865.0,a:0},
}

// Заказы NPC между заводами и складами с точками погрузки World Builder.
// accessPath идёт от loadingPoint к выезду. У молзавода прямой путь перекрыт зданием, объезд с севера.
export const PUNTOS_GRUZ=[
 {id:'factory-plastotkos',nombre:'Завод ПластОткос',direccion:'ул. Толстого, 143/1',x:43732.8,z:40121.8,a:-0.4,ruta:'direct',
  accessPath:[[43732.8,40121.8],[43735.8,40124.8],[43737.8,40124.8],[43742.8,40119.8],[43746.1,40117.8]]},
 {id:'factory-molzavod',nombre:'Молзавод',direccion:'Северная промзона, 1',x:38916.3,z:36630.6,a:0,ruta:'detour',
  accessPath:[[38916.3,36630.6],[38947.3,36599.6],[38949.3,36599.6],[38974.3,36624.6],[38977.4,36626.8]]},
 {id:'factory-koktem',nombre:'Радиозавод Көктем',direccion:'Проезд В, 50',x:38827.7,z:36018.3,a:1.5708,ruta:'direct',
  accessPath:[[38827.7,36018.3],[38844.7,36035.3],[38844.7,36036.3],[38830.7,36050.3],[38829.5,36053.7]]},
 {id:'warehouse-metro',nombre:'Склад METRO',direccion:'ул. Торговая, 1/5',x:38926.8,z:37006.9,a:0,ruta:'direct',
  accessPath:[[38926.8,37006.9],[38923.8,37003.9],[38921.8,37003.9],[38919.8,37005.9],[38916.2,37007.4]]},
 {id:'warehouse-astra',nombre:'Склад АСТРА',direccion:'Северная промышленная зона, 7/1а',x:39280.9,z:32255.8,a:0,ruta:'direct',
  accessPath:[[39280.9,32255.8],[39270.9,32245.8],[39268.9,32245.8],[39260.9,32253.8],[39257.9,32255.9]]},
 {id:'warehouse-avtobaza',nombre:'Автобаза',direccion:'ул. Парковая, 21',x:41456.1,z:43918.3,a:0,ruta:'direct',
  accessPath:[[41456.1,43918.3],[41456.1,43894.3],[41454.2,43891.0]]},
]

// Цель ~64 556 ₸/ч до аренды. 628 ₸ покрывают около 35 с на погрузку, выгрузку, разгон и торможение.
// 1,374 ₸ за метр дороги соответствуют средней скорости грузовика около 13,05 м/с.
export const TARIFA_GRUZ={base:628,porMetro:1.374,redondeo:1}
export const MAX_REIS_GRUZ=6500
export const ARRIENDO_GRUZ=13800
// Доля аренды берётся из trabajos.js (#122): 10% с каждой выплаты, без предоплаты.
export const PEDIDOS_TAXI_GRUZ=20
export const NIVEL_CAMION=[
 {id:'kamaz',desde:0,modelo:'nhr',multiplicador:1},
 {id:'kamaz_mejor',desde:10,modelo:'nhr',multiplicador:1.15},
 {id:'semi',desde:20,modelo:'nhr',multiplicador:1.3},
]

export function pagoGruz(metros,multiplicador=1){
 const bruto=(TARIFA_GRUZ.base+TARIFA_GRUZ.porMetro*Math.max(0,metros))*multiplicador
 return Math.round(bruto/TARIFA_GRUZ.redondeo)*TARIFA_GRUZ.redondeo
}

// Длина пути по дорожному графу Павлодара вместе с подъездами, в метрах.
export const RUTAS_GRUZ={
 'factory-plastotkos':{'factory-molzavod':7875,'factory-koktem':8590,'warehouse-metro':7467,'warehouse-astra':12401,'warehouse-avtobaza':6291},
 'factory-molzavod':{'factory-plastotkos':7806,'factory-koktem':993,'warehouse-metro':1147,'warehouse-astra':5045,'warehouse-avtobaza':8938},
 'factory-koktem':{'factory-plastotkos':8521,'factory-molzavod':993,'warehouse-metro':1862,'warehouse-astra':4486,'warehouse-avtobaza':9653},
 'warehouse-metro':{'factory-plastotkos':7398,'factory-molzavod':1147,'factory-koktem':1862,'warehouse-astra':5673,'warehouse-avtobaza':8481},
 'warehouse-astra':{'factory-plastotkos':12332,'factory-molzavod':5045,'factory-koktem':4486,'warehouse-metro':5673,'warehouse-avtobaza':13464},
 'warehouse-avtobaza':{'factory-plastotkos':6248,'factory-molzavod':8942,'factory-koktem':9657,'warehouse-metro':8534,'warehouse-astra':13468},
 'gruzPloshadka':{'factory-plastotkos':789,'factory-molzavod':7196,'factory-koktem':7911,'warehouse-metro':6788,'warehouse-astra':11722,'warehouse-avtobaza':6014},
}
const distPuntos=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

export function metrosRutaGruz(a,b){
 if(a===b||a?.id&&a.id===b?.id)return 0
 const ruta=RUTAS_GRUZ[a.id]?.[b.id]
 if(Number.isFinite(ruta))return ruta
 return Math.round(distPuntos(a,b)*1.27)
}

// Погрузка в ближайшей точке. Доставка: ближайшая точка в 1,5–4 км,
// а если такой нет — ближайшая другая точка. Длина рейса не больше 6,5 км.
// Расстояния и оплата фиксируются при выдаче заказа, одометр не используется.
export function elegirPedidoGruz(lista,x,z){
 if(!lista?.length)return null
 let origen=lista[0],mejor=Infinity
 for(const punto of lista){
  const d=Math.hypot(punto.x-x,punto.z-z)
  if(d<mejor){mejor=d;origen=punto}
 }
 const opciones=[]
 for(const punto of lista){
  if(punto===origen)continue
  const d=distPuntos(origen,punto)
  const ruta=metrosRutaGruz(origen,punto)
  if(d>MAX_REIS_GRUZ||ruta>MAX_REIS_GRUZ)continue
  opciones.push({punto,d,ruta})
 }
 const preferidas=opciones.filter(o=>o.d>=1500&&o.d<=4000)
 let elegido=null
 for(const o of preferidas.length?preferidas:opciones)if(!elegido||o.d<elegido.d)elegido=o
 if(!elegido)return null
 let previo=0
 if(mejor>=16){
  const conocido=[PLATAFORMA_GRUZ,...lista].find(q=>Math.hypot(q.x-x,q.z-z)<16)
  previo=conocido?metrosRutaGruz(conocido,origen):Math.round(mejor*1.27)
 }
 return {origen,destino:elegido.punto,metros:elegido.d,ruta:elegido.ruta,previo,bruta:pagoGruz(elegido.ruta+previo,NIVEL_CAMION[0].multiplicador)}
}

export function nivelCamion(entregas){
 let nivel=NIVEL_CAMION[0]
 for(const n of NIVEL_CAMION)if(entregas>=n.desde)nivel=n
 return nivel
}

export function etiquetaPunto(p){
 return p.direccion?p.nombre+', '+p.direccion:p.nombre
}

registrarLugar({
 id:PLATAFORMA_GRUZ.id,
 nombre:PLATAFORMA_GRUZ.nombre,
 direccion:PLATAFORMA_GRUZ.direccion,
 x:PLATAFORMA_GRUZ.x,
 z:PLATAFORMA_GRUZ.z,
 a:PLATAFORMA_GRUZ.a,
 color:'#e0a030',
 palabrasClave:['грузоперевозки','грузовик','камаз','груз','площадка'],
})


export function puntoGuia(punto,x,z){
 if(!punto)return null
 const path=punto.accessPath
 if(punto.ruta!=='detour'||!path||path.length<2)return punto
 if(Math.hypot(x-punto.x,z-punto.z)<22)return punto
 let mejor=0,dist=Infinity
 for(let i=0;i<path.length;i++){
  const d=Math.hypot(x-path[i][0],z-path[i][1])
  if(d<dist){dist=d;mejor=i}
 }
 const i=dist<14&&mejor>0?mejor-1:mejor
 return {x:path[i][0],z:path[i][1]}
}

const RADIO=16
const QUIETO=2.2

export function cargaUrbana({T,scene,p,altura,say,hud,gente,parqueo,ubicarAuto,puntoMini,camello,tieneLicencia=()=>true,soltarAuto,activo=true,prueba=false,ocupado=()=>false,arriendo=0.1}){
 if(!activo)return {usar:()=>false,actualizar(){},viajar(){},mini(){},puntos:()=>[],estado:()=>({activo:false})}

 let registro={}
 try{registro=JSON.parse(leerPartida('carga'))||{}}catch{}
 const totales={entregas:registro.entregas|0,ganado:registro.ganado||0}
 const guardar=()=>guardarPartida('carga',JSON.stringify(totales))

 const estilo=document.createElement('style')
 estilo.textContent='#cargaPanel{max-height:82vh;overflow:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);pointer-events:auto;background:#0c171cf2;border:1px solid #e0a03080;border-radius:18px;padding:15px 17px;box-shadow:0 12px 38px #000a;font-size:14px;line-height:1.4;z-index:12;color:#fff}'
  +'#cargaPanel header{display:flex;justify-content:space-between;align-items:center;gap:10px}'
  +'#cargaPanel h3{margin:0;font-size:18px;color:#ffd089}'
  +'#cargaPanel p{margin:8px 0}'
  +'#cargaPanel button{padding:7px 14px;border-radius:16px;background:#e0a030;color:#1d1402;font-weight:700;margin:6px 6px 0 0}'
  +'#cargaPanel button.salir{background:#ffffff24;color:#fff}'
  +'#cargaHud{position:absolute;right:max(22px,env(safe-area-inset-right));top:calc(var(--top) + 168px);width:min(300px,62vw);pointer-events:auto;background:#1a1208e6;border:1px solid #f59e0b88;border-radius:16px;padding:10px 14px;text-align:left;font-size:14px;line-height:1.35;color:#fff6e8}'
  +'#cargaHud b{display:block;color:#ffd089}'
  +'#cargaHud button{margin-top:8px;padding:6px 12px;border-radius:14px;background:#ffffff24;color:#fff}'
 document.head.appendChild(estilo)

 const caja=document.createElement('div')
 caja.id='cargaPanel';caja.hidden=true
 caja.addEventListener('pointerdown',e=>e.stopPropagation())
 hud.appendChild(caja)
 const hudTurno=document.createElement('div')
 hudTurno.id='cargaHud';hudTurno.hidden=true
 hud.appendChild(hudTurno)

 const marca=new T.Mesh(new T.CylinderGeometry(2.2,2.2,28,18,1,true),new T.MeshBasicMaterial({color:0xf0a030,transparent:true,opacity:.32,depthWrite:false}))
 marca.visible=false
 scene.add(marca)

 const despachador=gente.crear({
  nombre:'Диспетчер',
  modelo:0,
  persona:'oficina05',
  ...posicionDespachadorTrabajo('carga',{x:PLATAFORMA_GRUZ.x+4,z:PLATAFORMA_GRUZ.z}),
  a:PLATAFORMA_GRUZ.a,
  color:0xe0a030,
  etiqueta:PLATAFORMA_GRUZ.nombre+', '+PLATAFORMA_GRUZ.direccion,
  alHablar(){abrir()}
 })

 let abierto=false
 const panel={get q(){return abierto?despachador:null},e:cerrar,raton:true,cerrar(){caja.hidden=true;abierto=false}}

 let turno=false,camion=null,fase='',origen=null,destino=null,pedidoFijo=null,cargado=false,turnoViajes=0,turnoPago=0,confirmar=0
 let pruebaSalto=false

 const pedidosTaxi=()=>camello?.totales?.taxi|0
 const puertaAbierta=()=>prueba&&pruebaSalto || umbralTrabajoAbierto(pedidosTaxi(),PEDIDOS_TAXI_GRUZ,!!tieneLicencia())

 function ponerMarca(q){
  marca.visible=!!q
  if(q)marca.position.set(q.x,altura(q.x,q.z)+14,q.z)
 }

 function elegirPedido(){
  if(!puedeTrabajarConLicencia('carga')){terminar(finLicenciaTrabajo());return}
  const x=camion?.x??p.x, z=camion?.z??p.z
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,x,z)
  if(!pedido){
   origen=destino=null;pedidoFijo=null
   cargado=false
   fase='recoger'
   ponerMarca(null)
   return
  }
  origen=pedido.origen;destino=pedido.destino;pedidoFijo=pedido
  cargado=false
  fase='recoger'
  ponerMarca(origen)
  say(tr('Pedido: recoge la carga en {lugar}',{lugar:etiquetaPunto(origen)}))
 }

 function liberar(){
  if(!camion)return
  const q=camion
  camion=null
  soltarAuto?.(q)
  q.deTrabajo=null
  parqueo.quitar(q)
 }

 function terminar(motivo){
  if(!turno)return
  turno=false;fase='';origen=destino=null;pedidoFijo=null;cargado=false;confirmar=0
  ponerMarca(null)
  liberar()
  hudTurno.hidden=true
  const итог=turnoViajes?tr(' · viajes: {n}, {plata}',{n:turnoViajes,plata:pesos(turnoPago)}):''
  say((motivo||tr('Terminó el turno de carga urbana'))+итог)
 }

 function арендовать(){
  if(turno){say(tr('Ya estás en un turno de carga urbana'));cerrar();return}
  if(!tieneLicencia()){say(tr('Para carga urbana se requiere licencia de conducir'));cerrar();return}
  if(!puedeTrabajarConLicencia('carga')){say(avisoLicenciaTrabajo('carga'));return}
  if(!puertaAbierta()){
   say(tr('La carga urbana se abre después de {n} pedidos de taxi. Ahora: {m}',{n:PEDIDOS_TAXI_GRUZ,m:pedidosTaxi()}))
   cerrar();return
  }
  if(ocupado()||camello?.activo){say(tr('Termina primero el trabajo actual'));cerrar();return}
  if(!salirOficinaTrabajo()){say(textoLicenciaTrabajo('salida'));return}
  const nivel=NIVEL_CAMION[0]
  const q=parqueo.prestar({modelo:nivel.modelo,color:0xd97706,placa:'KZ 153 GR'})
  if(!q){
   say(tr('No hay un camión libre ahora'))
   cerrar();return
  }
  const L=PLATAFORMA_GRUZ.camion
  q.deTrabajo='carga'
  q.salud=100;q.desplazado=false;q.tomado=false
  if(ubicarAuto)ubicarAuto(q,L.x,L.z,L.a);else{q.x=L.x;q.z=L.z;q.a=L.a}
  q.obj.visible=true
  camion=q
  turno=true;turnoViajes=0;turnoPago=0;fase='abordar'
  ponerMarca(camion)
  say(tr('Camión alquilado. El alquiler del 10% se descuenta de cada pago. Sube al camión.'))
  cerrar()
  pintarHud()
 }

 function abrir(){
  abierto=true
  pintarПанель()
  caja.hidden=false
  gente.abrir(panel)
 }
 function cerrar(){
  if(!abierto)return
  gente.soltar(panel)
  panel.cerrar()
 }
 function pintarПанель(){
  const abiertoДоступ=puertaAbierta()
  const лицензия=tieneLicencia()
  let estado=''
  if(!лицензия)estado=tr('Se requiere licencia de conducir.')
  else if(!abiertoДоступ)estado=tr('Se abre después de {n} pedidos de taxi. Ahora: {m}.',{n:PEDIDOS_TAXI_GRUZ,m:pedidosTaxi()})
  else estado=tr('Alquiler del camión: 10% de cada pago, sin adelanto.')
  const accion=turno
   ?'<button data-fin="1">'+tr('Terminar turno')+'</button>'
   :'<button data-rent="1"'+(лицензия&&abiertoДоступ?'':' disabled')+'>'+tr('Alquilar camión')+'</button>'
  caja.innerHTML='<header><h3>'+tr('Carga urbana')+'</h3><button class="salir">'+doble(tr('Salir (F)'),tr('Salir')+' '+glifo('B'))+'</button></header>'
   +'<p>'+PLATAFORMA_GRUZ.nombre+', '+PLATAFORMA_GRUZ.direccion+'</p>'
   +'<p>'+estado+'</p>'
   +'<p>'+tr('Viajes completados: {n}',{n:totales.entregas})+'</p>'
   +accion
  pintarBloqueLicenciaTrabajo(caja,'carga',{jugador:p,say})
  caja.querySelector('.salir').onclick=cerrar
  const rent=caja.querySelector('[data-rent]')
  if(rent)rent.onclick=арендовать
  const fin=caja.querySelector('[data-fin]')
  if(fin)fin.onclick=()=>{terminar();cerrar()}
 }

 function cerca(q){
  return q&&Math.hypot(p.x-q.x,p.z-q.z)<RADIO
 }

 function usar(){
  if(!turno||!camion)return false
  if(p.seat!==camion)return false
  if(Math.abs(p.v||0)>QUIETO)return false
  if(fase==='recoger'&&cerca(origen)){
   cargado=true
   fase='llevar'
   ponerMarca(destino)
   say(tr('Carga recogida. Llévala a {lugar}',{lugar:etiquetaPunto(destino)}))
   pintarHud()
   return true
  }
  if(fase==='llevar'&&cargado&&cerca(destino)){
   const bruto=pedidoFijo.bruta
   const alquiler=Math.round(bruto*arriendo)
   const pago=bruto-alquiler
   arsenal.sumar(pago)
   turnoViajes++;turnoPago+=pago
   totales.entregas++;totales.ganado+=pago
   guardar()
   cargado=false
   say(tr('Entregado: {lugar}. +{plata} · alquiler 10%: −{renta}',{lugar:etiquetaPunto(destino),plata:pesos(pago),renta:pesos(alquiler)}))
   elegirPedido()
   pintarHud()
   return true
  }
  return false
 }

 function pintarHud(){
  if(!turno){hudTurno.hidden=true;return}
  hudTurno.hidden=false
  let obj=''
  if(fase==='abordar')obj=tr('Sube al camión alquilado')
  else if(fase==='recoger')obj=tr('Carga: {lugar}. Detente y pulsa F',{lugar:etiquetaPunto(origen)})
  else if(fase==='llevar')obj=tr('Entrega: {lugar}. Detente y pulsa F',{lugar:etiquetaPunto(destino)})
  const meta=fase==='llevar'?destino:fase==='recoger'?origen:camion
  const dist=meta?Math.round(Math.hypot(meta.x-p.x,meta.z-p.z))+' м':''
  hudTurno.innerHTML='<b>'+tr('Carga urbana')+'</b><div>'+obj+'</div><div>'+dist+' · '+pesos(turnoPago)+' · '+tr('viajes: {n}',{n:totales.entregas})+'</div>'
   +(pedidoFijo?'<div>'+tr('Pedido: {km} km por carretera · {plata} después del alquiler',{km:(pedidoFijo.ruta/1000).toFixed(1),plata:pesos(pedidoFijo.bruta-Math.round(pedidoFijo.bruta*arriendo))})+'</div>':'')
   +'<div>'+estadoLicenciaTrabajoTexto('carga')+'</div>'
   +(puedeTrabajarConLicencia('carga')?'':'<div>'+textoLicenciaTrabajo('terminar')+'</div>')
   +'<button data-fin="1">'+tr('Terminar turno')+'</button>'
  hudTurno.querySelector('[data-fin]').onclick=e=>{e.stopPropagation();terminar()}
 }

 function actualizar(){
  if(!turno)return
  if(camion&&camion.salud===0){terminar(tr('El camión se averió, terminó el turno'));return}
  if(fase==='abordar'&&p.seat===camion){
   elegirPedido()
  }
  if(fase==='recoger')ponerMarca(puntoGuia(origen,p.x,p.z))
  if(fase==='llevar')ponerMarca(puntoGuia(destino,p.x,p.z))
  pintarHud()
 }

 const api={
  usar,
  actualizar,
  viajar(){if(turno)terminar(tr('Terminó el turno de carga urbana'))},
  mini(map,scale){
   if(puntoMini&&Math.hypot(PLATAFORMA_GRUZ.x-p.x,PLATAFORMA_GRUZ.z-p.z)<900)puntoMini(map,p,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z,scale,'#e0a030')
   const d=fase==='llevar'?destino:fase==='recoger'?origen:fase==='abordar'?camion:null
   if(turno&&d&&puntoMini)puntoMini(map,p,d.x,d.z,scale,'#f0a030')
  },
  puntos(){
   const lista=[{x:PLATAFORMA_GRUZ.x,z:PLATAFORMA_GRUZ.z,nombre:PLATAFORMA_GRUZ.nombre+', '+PLATAFORMA_GRUZ.direccion,color:'#e0a030'}]
   const d=fase==='llevar'?destino:fase==='recoger'?origen:null
   if(turno&&d)lista.push({x:d.x,z:d.z,nombre:etiquetaPunto(d),color:'#f0a030'})
   return lista
  },
  terminar,
  estado:()=>({turno,fase,origen,destino,ruta:pedidoFijo?.ruta??null,previo:pedidoFijo?.previo??null,bruta:pedidoFijo?.bruta??null,entregas:totales.entregas,taxi:pedidosTaxi(),camion:camion?{x:camion.x,z:camion.z,visible:camion.obj?.visible,deTrabajo:camion.deTrabajo}:null,pruebaSalto,plata:arsenal.plata,jugador:{x:p.x,z:p.z,a:p.a,v:p.v,seat:p.seat===camion}}),
  abrirPrueba(){if(prueba){pruebaSalto=true;abrir();return true}return false},
  pruebaIr(x,z){
   if(!prueba)return false
   p.x=x;p.z=z;p.v=0
   if(p.seat&&camion&&p.seat===camion){camion.x=x;camion.z=z;camion.marcha=0}
   return true
  },
  pruebaSest(){
   if(!prueba||!camion)return false
   camion.desplazado=true
   camion.tomado=true
   camion.marcha=0
   Object.assign(p,{seat:camion,x:camion.x,z:camion.z,a:camion.a,v:0,steer:0})
   return true
  },
  pruebaDinero(){return arsenal.plata},
 }
 globalThis.__gruz=api
 return api
}
