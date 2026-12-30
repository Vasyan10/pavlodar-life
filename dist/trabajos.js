// Trabajos repetibles ("camellos"). Con K (o tocando el aviso) estando al
// volante se empieza a trabajar con el vehículo que se tenga:
//  taxi        carreras de taxi: recoger a un pasajero y llevarlo
//  moto o bici domicilios contra el reloj: recoger el pedido y entregarlo
//  ambulancia  recoger a un paciente y llevarlo a urgencias contra el reloj;
//              de vez en cuando, una encomienda, que en Bogotá también se ha visto
//  otro carro  viajes de plataforma (pagan más en un deportivo)
// Los destinos salen al azar alrededor del jugador, en cualquier parte de la
// ciudad: paradas con nombre cuando hay una a buena distancia y, si no, un
// punto de calle. El destino lejano se ajusta a la calzada cuando su sector
// ya está cargado. Los viajes se encadenan y la racha sube la paga.
import {cierre} from './calzadaCerrada.js'
import {puntoMini} from './personajes.js'
import {leerPartida,guardarPartida} from './almacenCuenta.js'
import {arsenal,pesos} from './arsenal.js'
import {calleCercana,bloqueo,SIN_CALLE} from './espacio.js'
import {interiorMapa} from './cobertura.js'
import {tr} from './idioma.js'
import {etiquetaLugar,marcarLugar} from './lugaresJuego.js'
import {avisoSinLicencia} from './accesoVehiculo.js'
import {PAGO_REPARTO,DISTANCIAS_BICI,esBici,estacionBiciCercana} from './courierBici.js'
import {distancia} from './cartografia.js'
import {segun} from './leyendas.js'
import {hospitalPara} from './urgencias.js'
import {puedeTrabajarConLicencia,restanteLicenciaTrabajo,avisoLicenciaTrabajo,estadoLicenciaTrabajoTexto,finLicenciaTrabajo,textoLicenciaTrabajo,avisoAutoAjeno} from './licenciasTrabajo.js'

// Такси: фиксированной оплаты, бонуса серии и чаевых нет. Ставка за км выбирается для каждого заказа.
export const TARIFA_TAXI={base:0,metro:1.4,referencia:800,minKm:800,maxKm:2000,pasoKm:100}
// Мотокурьер: нужны права и маршруты длиннее. По той же оценке около 40 000 ₸/ч,
// больше велокурьера и меньше такси.
export const PAGO_REPARTO_MOTO=Object.freeze({base:230,metro:.39,multaTarde:.5,propina:58})
// Аренда служебной машины: 10% удерживается с каждой выплаты, без предоплаты (рекомендация ceny.json,
// потому что смену можно закончить в любое время). На своей машине аренды нет.
export const ARRIENDO_VEHICULO=.1
export function tarifaTexto(tipo,vehiculo=null,tarifaKm=null){
 if(tipo==='taxi')return tarifaKm?tr('Pago: {tarifa} por km, sin tarifa fija',{tarifa:pesos(tarifaKm)}):
  tr('Pago: {min}–{max} por km, depende del pedido',{min:pesos(TARIFA_TAXI.minKm),max:pesos(TARIFA_TAXI.maxKm)})
 const c=tipo==='taxi'?TARIFA_TAXI:tipo==='domicilio'?(vehiculo&&!esBici(vehiculo)?PAGO_REPARTO_MOTO:PAGO_REPARTO):null
 if(!c)return ''
 return tr('Pago: {base} + {metro} por km',{base:pesos(c.base),metro:pesos(c.metro*1000)})
}
const TIPOS={
 taxi:{nombre:'Taxista',base:TARIFA_TAXI.base,metro:TARIFA_TAXI.metro,min:350,max:1300,
  recoger:'Recoge al pasajero',llevar:'Lleva al pasajero',
  sube:['Buenas, ¿me lleva a {d}?','Hágale pues, a {d}, por favor.','Voy para {d}, pero sin afán.','A {d}. ¿Usted sí conoce la ruta?'],
  llega:['Por aquí está bien, gracias.','Listo, vecino. Que le rinda.','Quédese con las vueltas.']},
 domicilio:{nombre:'Domiciliario',base:PAGO_REPARTO_MOTO.base,metro:PAGO_REPARTO_MOTO.metro,min:260,max:950,reloj:true,
  recoger:'Recoge el pedido',llevar:'Entrega el pedido',
  sube:['Pedido listo: va para {d}. ¡Que llegue caliente!','Sale un corrientazo para {d}.','Dos hamburguesas para {d}. ¡Vuele!'],
  llega:['¡Qué rapidez! Gracias.','Por fin, tenía un hambre…','Gracias, parce.']},
 // desde: a qué distancia espera el paciente; min: lo menos que queda el hospital.
 ambulancia:{nombre:'Conductor de ambulancia',base:6000,metro:14,min:450,desde:[150,420],reloj:true,hospital:true,
  recoger:'Recoge al paciente',llevar:'Lleva al paciente',espera:'¡Por aquí! Gracias por venir.',
  sinClientes:'No hay emergencias por aquí. Prueba en otra calle.',abandono:'Otra ambulancia recogió al paciente',
  tarde:'llegó tarde: media paga',rapido:'bono por rapidez',
  sube:['Paciente a bordo. Vamos para {d}.','Está estable, pero no hay tiempo que perder: {d}.','Avisé a urgencias: nos esperan en {d}.'],
  llega:['Ya lo están atendiendo. Gracias.','Paciente entregado en urgencias.','Quedó en buenas manos.']},
 app:{nombre:'Conductor de plataforma',base:3000,metro:11,min:350,max:1300,
  recoger:'Recoge al usuario',llevar:'Lleva al usuario',
  sube:['¿Viaje para {d}? Hágale.','Buenas. Voy para {d}.','A {d}, y si puede sin tanto hueco.'],
  llega:['Gracias, le pongo cinco estrellas.','Aquí me quedo, gracias.','Listo, buen viaje.']}
}
// Encargo ocasional de la ambulancia: sin reloj, pero los golpes se descuentan.
const ENCOMIENDA={nombre:'Conductor de ambulancia',base:8000,metro:12,min:450,max:1300,desde:[150,420],
 recoger:'Recoge la encomienda',llevar:'Entrega la encomienda',espera:'¡Acá, acá! Es un paquetico no más.',
 sinClientes:TIPOS.ambulancia.sinClientes,abandono:'Se quedaron con la encomienda',
 sube:['Es un paquetico para {d}. Usted que va sin trancón…','Va para {d}. Si preguntan, es material médico.','Me hace el cruce hasta {d}, ¿sí? Es delicado.'],
 llega:['¡Llegó en ambulancia! Qué servicio.','Uy, pensé que le había pasado algo a alguien.','Gracias, y aquí no ha pasado nada.']}
const PERSONAS=['mujer05','hombre12','oficina05','mujer11']
const CLAVE='bogotown.trabajos',AZUL=0x35d0ff,COLOR='#35d0ff'
const RADIO=10,QUIETO=1.3
const azar=l=>l[Math.floor(Math.random()*l.length)]

export function trabajos({T,scene,p,altura,say,hud,gente,paradas=[],ocupado=()=>false,buscado=()=>0,soloCentro=null,tieneLicencia=()=>true,repartoBici=false,alTerminar=null}){
 let registro={}
 try{registro=JSON.parse(leerPartida('trabajos'))||{}}catch{}
 // taxi: отдельный счётчик заказов такси (аренда в Region и своя машина); viajes складывает курьера, доставку и такси.
 // taxista: игрок один раз устроился в таксопарк Region.
 const totales={viajes:registro.viajes|0,ganado:registro.ganado||0,racha:registro.racha|0,taxi:registro.taxi|0,taxista:!!registro.taxista}
 // t: tipo; fase: 'recoger' | 'llevar' | 'pausa'
 let t=null,fase='',origen=null,destino=null,racha=0,turno={viajes:0,ganado:0},reloj=0,limite=0,golpes=0,fuera=0,pausa=0,ajuste=0,carro=null,recorrido=0,encomienda=false,asignado=false,confirmar=0,reintentos=0
 const enBici=(tipo,c)=>repartoBici&&tipo==='domicilio'&&esBici(c)
 const repartoBicicleta={...TIPOS.domicilio,base:PAGO_REPARTO.base,metro:PAGO_REPARTO.metro,nombre:'Mensajero en bicicleta',desde:DISTANCIAS_BICI.desde,min:DISTANCIAS_BICI.min,max:DISTANCIAS_BICI.max,
  sube:['Recogiste el pedido. Detente en el punto de entrega: {d}'],llevar:'Entrega el pedido'}
 const oficio=()=>encomienda?ENCOMIENDA:enBici(t,carro)?repartoBicicleta:TIPOS[t]
 const esReparto=()=>repartoBici&&t==='domicilio'
 let asientoPrevio=null,avisoMoto=null,propio=false,avisoPropio=null
 const api={sucio:false}

 const tactil=!!globalThis.matchMedia?.('(pointer:coarse)').matches
 const estilo=document.createElement('style')
 estilo.textContent=`#trabajo{right:max(22px,env(safe-area-inset-right));top:calc(var(--top) + 96px);width:min(280px,60vw);pointer-events:auto;
  background:#06191fd9;border:1px solid #35d0ff66;border-radius:16px;padding:12px 15px;text-align:left;box-shadow:0 3px 13px #0005;font-size:14px;line-height:1.35}
  #trabajo b{display:block;font-size:15px;color:#7fe2ff}#trabajo .obj{margin-top:4px}
  #trabajo .meta{display:flex;justify-content:space-between;gap:8px;margin-top:7px;font-size:12px;opacity:.85}
  #trabajo .tiempo.apurado{color:#ff7a6b;font-weight:700}
  #trabajo.confirmar{border-color:#ff7a6b}#trabajo .aviso{margin-top:5px;color:#ff9b8f;font-weight:700}
  #trabajo:not(.activo){width:auto;padding:8px 13px;font-size:13px}#trabajo:not(.activo) b{font-size:13px;display:inline}
  #hud:has(#estrellas:not([hidden])) #trabajo{top:calc(var(--top) + 122px)}
  #hud:has(#trabajo:not([hidden])) #mision{display:none}
  @media(pointer:coarse),(max-width:730px){
   #trabajo{right:var(--mx);top:calc(var(--top) + 132px);max-width:calc(100vw - 166px);width:min(250px,calc(100vw - 166px));font-size:12px;padding:8px 10px}
   #trabajo b{font-size:13px}
   #hud:has(#estrellas:not([hidden])) #trabajo{top:calc(var(--top) + 156px)}
   #hud:has(#enLinea:not([hidden])) #trabajo,#hud:has(#lectura:not([hidden])) #trabajo{display:none}}
  @media(pointer:coarse) and (max-height:480px){#trabajo{top:calc(var(--top) + 96px)}#hud:has(#estrellas:not([hidden])) #trabajo{top:calc(var(--top) + 113px)}}`
 document.head.appendChild(estilo)
 const panel=document.createElement('button')
 panel.id='trabajo';panel.hidden=true;panel.title=tr('Trabajo')
 panel.onclick=e=>{e.stopPropagation();alternar()}
 hud.appendChild(panel)

 // Una persona de cuatro, que se mueve de recogida en entrega.
 const clientes=PERSONAS.map(persona=>gente.crear({nombre:'Cliente',modelo:1,persona,x:0,z:0,color:AZUL,ver:false,
  etiqueta:tr('Saludar'),activo(){return this.ver},alHablar(){say(tr(oficio()?.espera||'Estoy esperando a que llegue mi viaje.'))}}))
 let cliente=null
 function parar(q,x,z){
  q.x=x;q.z=z;q.g.position.set(x,altura(x,z),z)
  q.piso=null;q.intentos=0;q.espera=0;q.orientado=false;q.ver=true
 }
 function ocultar(){for(const q of clientes)q.ver=false}

 const marca=new T.Group()
 const columna=new T.Mesh(new T.CylinderGeometry(2,2,60,24,1,true),
  new T.MeshBasicMaterial({color:AZUL,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide,fog:false}))
 columna.position.y=30
 const aro=new T.Mesh(new T.TorusGeometry(RADIO*.6,.32,8,48),new T.MeshBasicMaterial({color:AZUL,fog:false}))
 aro.rotation.x=-Math.PI/2;aro.position.y=.4
 marca.add(columna,aro);marca.visible=false;scene.add(marca)

 const tipoDe=c=>c.ride?'domicilio':c.taxi?'taxi':c.real==='ambulancia'?'ambulancia':'app'
 // Личная машина из гаража (/car): deGaraje и personalId ставит garaje.js при выдаче и снимает при отзыве.
 // Читаем только флаги, код гаража не меняется. Пассажир сидит в отдельном месте pasajeroOnline, а не за рулём.
 // Чужая личная машина на этом клиенте не выдавалась из гаража, поэтому сюда не попадает.
 const esAutoPropio=c=>{
  if(!c||!c.deGaraje||!c.personalId||c.deTrabajo||c.pasajeroOnline||c.ride||c.avion||c.ajeno===true||c.deGarajeAjeno)return false
  // Если гараж доступен, своя — только машина, выданная гаражом этого игрока (чужую он не вызывал).
  const g=globalThis.__garaje?.estado?.()
  return !g||!('autoActivo' in g)||g.autoActivo===c
 }
 const alVolantePropio=()=>!!p.seat&&esAutoPropio(p.seat)&&!p.seat.pasajeroOnline
 const guardar=()=>{guardarPartida('trabajos',JSON.stringify(totales))}
 const licenciaTaxi=()=>!!soloCentro&&!puedeTrabajarConLicencia('taxi')
 const ajenoAqui=()=>!!(p.seat&&(p.seat.deGarajeAjeno||p.seat.ajeno===true))

 // Punto de calzada libre entre rmin y rmax metros de (cx, cz).
 function puntoVia(cx,cz,rmin,rmax,intentos=60){
  for(let i=0;i<intentos;i++){
   const r=rmin+Math.random()*(rmax-rmin),g=Math.random()*Math.PI*2
   const x=cx+Math.sin(g)*r,z=cz-Math.cos(g)*r
   if(!interiorMapa(x,z,12)||cierre.dentro?.(x,z))continue
   const [d,nombre,a]=calleCercana(x,z)
   // d es la distancia al borde de la vía: negativa dentro de la calzada
   if(!(d<-1.6)||!Number.isFinite(a)||bloqueo(x,z,1.2,null,false))continue
   return {x,z,a,nombre:typeof nombre==='string'&&nombre!==SIN_CALLE?nombre:''}
  }
  return null
 }
 // Andén junto a un punto de calzada, para que espere la persona.
 function anden(v){
  const ux=Math.cos(v.a),uz=Math.sin(v.a)
  for(let k=2;k<=14;k+=.5)for(const s of [1,-1]){
   const x=v.x+ux*s*k,z=v.z+uz*s*k
   if(calleCercana(x,z)[0]>.7&&!bloqueo(x,z,.35,null,true))return {x,z}
  }
  return null
 }
 // Destino: una parada con nombre a buena distancia o un rumbo al azar.
 function elegirDestino(desde,cfg){
  if(cfg.hospital){
   const [nombre,x,z]=hospitalPara(desde.x,desde.z,cfg.min)
   return {x,z,x0:x,z0:z,nombre,propio:true,fijo:true,intentos:0}
  }
  const lejos=paradas.map(([nombre,,x,z])=>({nombre,x,z,d:Math.hypot(x-desde.x,z-desde.z)}))
   .filter(q=>q.d>=cfg.min&&q.d<=cfg.max*1.25&&interiorMapa(q.x,q.z,12))
  const bici=cfg===repartoBicicleta
  const paradasValidas=bici?lejos.filter(q=>q.d<=cfg.max):lejos
  if(paradasValidas.length&&Math.random()<.6){
   const q=azar(paradasValidas)
   return {x:q.x,z:q.z,x0:q.x,z0:q.z,nombre:q.nombre,propio:true,fijo:false,intentos:0}
  }
  for(let i=0;i<40;i++){
   const r=cfg.min+Math.random()*(cfg.max-cfg.min),g=Math.random()*Math.PI*2
   const x=desde.x+Math.sin(g)*r,z=desde.z-Math.cos(g)*r
   if(interiorMapa(x,z,60))return {x,z,x0:x,z0:z,nombre:'',fijo:false,intentos:0}
  }
  return null
 }
 // Llevar el destino a la calzada cuando su sector ya tiene calles.
 function ajustar(d){
  // Una parada puede quedar en una plaza: ampliar la búsqueda de calzada.
  const v=puntoVia(d.x0,d.z0,0,Math.min(d.bici?DISTANCIAS_BICI.ajuste:220,(d.propio?45:75)+d.intentos*14),24)
  d.intentos++
  if(!v)return false
  d.x=v.x;d.z=v.z;d.a=v.a;d.fijo=true
  if(!d.propio&&v.nombre)d.nombre=v.nombre
  return true
 }
 const nombreDe=d=>d.nombre?(d.propio?tr(d.nombre):tr('la {via}',{via:tr(d.nombre.replace(/^la\s+/i,''))})):tr('el punto del mapa')

 function colocar(d){
  marca.visible=!!d
  if(d)marca.position.set(d.x,altura(d.x,d.z),d.z)
  api.sucio=true
 }
 function nuevoViaje(){
  if(t==='taxi'&&licenciaTaxi()){terminar(finLicenciaTrabajo());return}
  // El primer viaje del turno siempre es un paciente.
  encomienda=t==='ambulancia'&&turno.viajes>0&&Math.random()<.35
  const cfg=oficio()
  const sinClientes=cfg.sinClientes||'No hay clientes por aquí. Prueba en otra calle.'
  const [rmin,rmax]=cfg.desde||[70,280]
  origen=puntoVia(p.x,p.z,rmin,rmax)||puntoVia(p.x,p.z,Math.max(25,rmin*.5),rmax*2,80)
  destino=origen?elegirDestino(origen,cfg):null
  if(!origen||!destino){
   origen=destino=null;fase='pausa';pausa=2.5;colocar(null)
   if(reintentos%3===0)say(tr(sinClientes))
   reintentos++
   return
  }
  reintentos=0
  if(cfg===repartoBicicleta)destino.bici=true
  if(!destino.fijo)ajustar(destino)
  fase='recoger';golpes=0;ajuste=0
  if(t==='taxi'){
   const {minKm,maxKm,pasoKm}=TARIFA_TAXI
   destino.tarifaKm=minKm+pasoKm*Math.min((maxKm-minKm)/pasoKm,Math.floor(Math.random()*((maxKm-minKm)/pasoKm+1)))
  }
  cliente=azar(clientes);ocultar()
  const a=anden(origen)
  if(a)parar(cliente,a.x,a.z)
  colocar(origen)
  say(tr('{oficio} · {tarea} a {n} m',{oficio:tr(cfg.nombre),tarea:tr(cfg.recoger),n:Math.round(Math.hypot(origen.x-p.x,origen.z-p.z))})+(t==='taxi'?' · '+tarifaTexto('taxi',carro,destino.tarifaKm):''))
 }
 function recoger(){
  const cfg=oficio()
  // Оплата фиксируется при посадке по расстоянию между точками посадки и назначения, не по одометру.
  fase='llevar';reloj=0;recorrido=Math.hypot(destino.x-origen.x,destino.z-origen.z)
  // Domicilios: el tiempo sale de la distancia y de lo que corre el vehículo.
  limite=cfg.reloj?(cfg===repartoBicicleta?DISTANCIAS_BICI.tiempoBase+recorrido/DISTANCIAS_BICI.velocidad:24+recorrido/(carro.tipo==='moto'||t==='ambulancia'?7.5:4.2)):0
  ocultar();colocar(destino)
  say(tr(azar(cfg.sube),{d:nombreDe(destino)}))
 }
 // Служебная машина, выданная центром. Своя машина, велосипед и мотоцикл аренду не платят.
 function vehiculoAlquilado(){return !!t&&asignado&&!propio&&!!carro&&!carro.deGaraje}
 function entregar(){
  // Sólo se paga un pedido recogido y una única vez.
  if(!t||fase!=='llevar'||!destino||destino.pagado)return
  destino.pagado=true
  const cfg=oficio()
  const tarifaReparto=t==='domicilio'?(esBici(carro)?PAGO_REPARTO:PAGO_REPARTO_MOTO):null
  let pago=t==='taxi'?destino.tarifaKm*recorrido/1000:tarifaReparto?tarifaReparto.base+tarifaReparto.metro*recorrido:cfg.base+cfg.metro*recorrido,nota=''
  if(t==='app'&&carro.sport){pago*=1.5;nota=' · '+tr('viaje de lujo')}
  if(cfg.reloj){
   if(reloj>limite){pago*=tarifaReparto?tarifaReparto.multaTarde:.5;nota=' · '+tr(cfg.tarde||'llegó frío: media paga')}
   else if(reloj<limite*.7){pago+=tarifaReparto?tarifaReparto.propina:3000;nota=' · '+tr(cfg.rapido||'propina por rápido')}
  }else{
   if(golpes){pago*=Math.max(.4,1-.15*golpes);nota=' · '+tr('menos por los golpes')}
   else if(t!=='taxi'&&reloj<12+recorrido/9){pago*=1.2;nota=' · '+tr('propina')}
  }
  racha++
  const bono=t==='taxi'?0:Math.min(.5,.1*(racha-1))
  // Такси и курьер округляются до 1 ₸; остальные работы — как раньше, до 100 ₸.
  const paso=t==='taxi'||t==='domicilio'?1:100
  pago=Math.round(pago*(1+bono)/paso)*paso
  const alquiler=vehiculoAlquilado()?Math.round(pago*ARRIENDO_VEHICULO):0
  pago-=alquiler
  if(alquiler){
   turno.alquiler=(turno.alquiler||0)+alquiler
   nota+=' · '+tr('Alquiler 10%: −{plata}',{plata:pesos(alquiler)})
  }
  arsenal.sumar(pago)
  turno.viajes++;turno.ganado+=pago
  totales.viajes++;totales.ganado+=pago;totales.racha=Math.max(totales.racha,racha)
  if(t==='taxi')totales.taxi=(totales.taxi|0)+1
  guardar()
  // El paciente entra a urgencias; no se queda en el andén.
  const a=!cfg.hospital&&destino.fijo&&anden(destino)
  if(a&&cliente)parar(cliente,a.x,a.z)
  say('+'+pesos(pago)+nota+(bono?' · '+tr('racha ×{n}',{n:racha}):'')+' · '+tr(azar(cfg.llega)))
  fase='pausa';pausa=2.6;colocar(null)
 }
 // Доставка на мотоцикле требует водительских прав, как такси. Без прав остаётся только велосипед (esBici).
 const necesitaLicenciaMoto=(tipo,c)=>repartoBici&&tipo==='domicilio'&&!!c?.ride&&!esBici(c)&&!tieneLicencia()
 function avisarLicenciaMoto(){
  const avisoLic=avisoSinLicencia()
  return say(avisoLic+' '+tr('Sin licencia puedes repartir en bicicleta: {lugar}.',{lugar:etiquetaLugar(estacionBiciCercana(p).id)}))
 }

 // Смена такси на своей машине: без служебной машины и без аренды.
 function empezarPropio(){
  const c=p.seat
  if(c.salud===0)return say(tr('Este carro está averiado. Busca otro.'))
  if(ocupado())return say(tr('Termina primero la misión.'))
  if(buscado())return say(tr('Con la policía detrás nadie se te sube.'))
  if(!tieneLicencia())return say(avisoSinLicencia())
  if(licenciaTaxi())return say(avisoLicenciaTrabajo('taxi'))
  if(!totales.taxista){
   const lugar=etiquetaLugar('centroTrabajo')
   const marcado=marcarLugar('centroTrabajo')
   return say(tr(marcado?'Para trabajar de taxista, postúlate aquí: {lugar}. Ruta marcada.':'Para trabajar de taxista, postúlate aquí: {lugar}.',{lugar}))
  }
  t='taxi';carro=c;propio=true;asignado=true;confirmar=0;reintentos=0;encomienda=false;racha=0;fuera=0;turno={viajes:0,ganado:0}
  say(tr('Turno de taxi en tu propio auto. Sin auto de servicio ni alquiler.'))
  nuevoViaje();pintar()
 }
 function empezar(){
  if(p.seat?.pasajeroOnline)return
  if(alVolantePropio()&&soloCentro)return empezarPropio()
  if(!p.seat||p.seat.avion)return say(segun(tr('Súbete a un taxi, una moto o un carro para camellar (K).'),tr('Súbete a un taxi, una moto o un carro para camellar (Cruceta ↓).')))
  if(p.seat.salud===0)return say(tr('Este carro está averiado. Busca otro.'))
  if(ocupado())return say(tr('Termina primero la misión.'))
  if(buscado())return say(tr('Con la policía detrás nadie se te sube.'))
  const tipo=tipoDe(p.seat)
  if(necesitaLicenciaMoto(tipo,p.seat))return avisarLicenciaMoto()
  if(soloCentro?.has(tipo)){
   if(!tieneLicencia()){
    const avisoLic=avisoSinLicencia()
    return say(repartoBici?avisoLic+' '+tr('Sin licencia puedes repartir en bicicleta: {lugar}.',{lugar:etiquetaLugar(estacionBiciCercana(p).id)}):avisoLic)
   }
   const lugar=etiquetaLugar('centroTrabajo')
   if(totales.taxista&&(tipo==='app'||tipo==='taxi'))
    return say(tr('Ya trabajas en Region. En este carro no se puede empezar un turno de taxi. Usa tu propio auto (/car) o el del taxipark: {lugar}.',{lugar}))
   const marcado=marcarLugar('centroTrabajo')
   const aviso=tr(marcado?'Para trabajar de taxista, postúlate aquí: {lugar}. Ruta marcada.':'Para trabajar de taxista, postúlate aquí: {lugar}.',{lugar})
   return say(repartoBici&&!tieneLicencia()?aviso+' '+tr('Sin licencia puedes repartir en bicicleta: {lugar}.',{lugar:etiquetaLugar(estacionBiciCercana(p).id)}):aviso)
  }
  if((tipo==='taxi'||tipo==='app')&&licenciaTaxi())return say(avisoLicenciaTrabajo('taxi'))
  t=tipo;carro=p.seat;if(carro)carro.enReparto=true;asignado=false;confirmar=0;reintentos=0;racha=0;fuera=0;turno={viajes:0,ganado:0}
  nuevoViaje();pintar()
 }
 // Кнопка «Работать на своей машине» у диспетчера Region: устройство без аренды и сразу смена на своей машине.
 // Служебная машина не выдаётся. Если игрок не за рулём своей машины, смена ждёт посадки в неё (как арендованная).
 function empezarPropioDesdeCentro(){
  if(ajenoAqui()){say(avisoAutoAjeno());return false}
  if(!tieneLicencia()){say(avisoSinLicencia());return false}
  if(ocupado()){say(tr('Termina primero la misión.'));return false}
  if(buscado()){say(tr('Con la policía detrás nadie se te sube.'));return false}
  if(licenciaTaxi()){say(avisoLicenciaTrabajo('taxi'));return false}
  if(t&&propio){say(tr('Ya estás en un turno de taxi en tu auto.'));return true}
  const g=globalThis.__garaje?.estado?.()
  const c=alVolantePropio()?p.seat:(g?.autoActivo&&esAutoPropio(g.autoActivo)?g.autoActivo:null)
  if(!c){say(tr('Primero llama a tu auto: /car o el botón del garaje en el teléfono.'));return false}
  if(c.salud===0){say(tr('Este carro está averiado. Busca otro.'));return false}
  if(t)terminar(tr('Cambiaste de turno'))
  if(!totales.taxista){totales.taxista=true;guardar()}
  t='taxi';carro=c;propio=true;asignado=true;confirmar=0;reintentos=0;encomienda=false;racha=0;fuera=0;turno={viajes:0,ganado:0};origen=destino=null
  say(tr('Turno de taxi en tu propio auto. Sin auto de servicio ni alquiler.'))
  if(p.seat===carro)nuevoViaje()
  else{
   fase='abordar';colocar({x:carro.x,z:carro.z})
   say(tr('Taxi en tu auto · Sube a tu auto para empezar el turno'))
  }
  pintar()
  return true
 }
 function empezarDesdeCentro(tipo,vehiculo){
  if(!TIPOS[tipo]||!vehiculo)return false
  if((tipo==='taxi'||tipo==='app')&&licenciaTaxi()){say(avisoLicenciaTrabajo('taxi'));return false}
  if(vehiculo.salud===0){say(tr('Este carro está averiado. Busca otro.'));return false}
  if(ocupado()){say(tr('Termina primero la misión.'));return false}
  if(buscado()){say(tr('Con la policía detrás nadie se te sube.'));return false}
  if(t)terminar(tr('Cambiaste de turno'))
  t=tipo;carro=vehiculo;asignado=true;confirmar=0;reintentos=0;encomienda=false;racha=0;fuera=0;turno={viajes:0,ganado:0};origen=destino=null
  if(p.seat===carro){nuevoViaje()}
  else{
   fase='abordar';colocar({x:carro.x,z:carro.z})
   say(tr('{oficio} · Sube al vehículo asignado: {lugar}',{oficio:tr(TIPOS[tipo].nombre),lugar:etiquetaLugar('centroTrabajo')}))
  }
  pintar()
  // Успешная аренда в Region означает, что игрок устроился таксистом; дальше можно работать на своей машине.
  if(tipo==='taxi'&&!totales.taxista){totales.taxista=true;guardar()}
  return true
 }
 function terminar(motivo){
  const eraAsignado=asignado&&!propio,autoPrevio=carro,tipoPrevio=t
  propio=false
  const plata=pesos(turno.ganado)
  const hecho=(!turno.viajes?'':' · '+(turno.viajes===1?tr('Turno: 1 viaje, {plata}',{plata}):tr('Turno: {n} viajes, {plata}',{n:turno.viajes,plata})))+(turno.alquiler?' · '+tr('Alquiler retenido: {plata}',{plata:pesos(turno.alquiler)}):'')
  if(carro?.courier)carro.enReparto=false
  t=null;asignado=false;confirmar=0;reintentos=0;encomienda=false;fase='';origen=destino=carro=null;ocultar();colocar(null)
  if(eraAsignado)alTerminar?.({tipo:tipoPrevio,carro:autoPrevio,motivo})
  say((motivo||tr('Dejaste de camellar'))+hecho);pintar()
 }
 function alternar(){
  if(!t)return empezar()
  if((asignado||esReparto())&&confirmar<=0){
   confirmar=5
   say(tr(esReparto()?'Pulsa de nuevo para terminar el reparto. El pedido sin entregar no se paga.':'Pulsa de nuevo para terminar el turno'))
   pintar()
   return
  }
  confirmar=0
  terminar()
 }

 let ultimo=''
 function pintar(dist){
  let html,ver=true
  if(!t){
   // Aviso para empezar: al volante, sin misión y casi quieto.
   const tipo=p.seat&&!p.seat.avion?tipoDe(p.seat):null
   const bici=enBici(tipo,p.seat)
   ver=!!tipo&&!soloCentro?.has(tipo)&&!ocupado()&&!buscado()&&(bici||Math.abs(p.v)<3)
   const propioAqui=!!soloCentro&&alVolantePropio()&&!ocupado()&&!buscado()
   if(propioAqui)ver=true
   const motoSinLic=ver&&necesitaLicenciaMoto(tipo,p.seat)
   html=propioAqui&&ver?(totales.taxista&&tieneLicencia()?`<b>🚕 ${tr('Taxi en tu auto')}</b> · ${segun(tactil?tr('Toca para empezar el turno'):tr('K para empezar el turno'),tr('Cruceta ↓ para empezar el turno'))}`:`<b>🚕 ${tr('Taxi en tu auto')}</b> · ${tr(!tieneLicencia()?'Se requiere licencia de conducir: {lugar}':'Primero postúlate: {lugar}',{lugar:etiquetaLugar(!tieneLicencia()?'autoczon':'centroTrabajo')})}`):ver&&bici?`<b>🚲 ${tr('Mensajero en bicicleta')}</b> · ${segun(tactil?tr('Toca aquí para tomar un pedido'):tr('K: tomar un pedido'),tr('Cruceta ↓: tomar un pedido'))}`:motoSinLic?`<b>💼 ${tr(TIPOS[tipo].nombre)}</b> · ${tr('Se requiere licencia de conducir: {lugar}',{lugar:etiquetaLugar('autoczon')})}`:ver?`<b>💼 ${tr(TIPOS[tipo].nombre)}</b> · ${segun(tactil?tr('Toca para camellar'):tr('K para camellar')+(tipo==='ambulancia'?' · '+tr('B: sirena'):''),tr('Cruceta ↓ para camellar'))}`:''
  }else{
   const cfg=oficio(),llevar=fase==='llevar'
   const resta=llevar&&limite?Math.ceil(limite-reloj):null
   const tiempo=resta===null?'':`<span class="tiempo${resta<=12?' apurado':''}">⏱ ${resta<0?tr('tarde'):Math.floor(resta/60)+':'+String(resta%60).padStart(2,'0')}</span>`
   const obj=fase==='abordar'?tr(propio?'Sube a tu propio auto ({n} s)':'Sube al vehículo asignado ({n} s)',{n:Math.max(1,Math.ceil(45-fuera))}):fase==='pausa'?tr('Buscando el siguiente viaje…'):fuera>0?tr('Vuelve al vehículo ({n} s)',{n:Math.ceil(15-fuera)}):
    llevar?tr('{tarea} a {d}',{tarea:tr(cfg.llevar),d:nombreDe(destino)}):tr(cfg.recoger)
   const aviso=confirmar>0?`<div class="aviso">${tr(esReparto()?'Pulsa de nuevo para terminar el reparto. El pedido sin entregar no se paga.':'Pulsa de nuevo para terminar el turno')}</div>`:''
   html=`<b>${propio?'🚕 '+tr('Taxi en tu auto'):tr(cfg.nombre)}${racha&&t!=='taxi'?' · '+tr('racha {n}',{n:racha}):''}</b><div class="obj">${obj}</div>${aviso}<div class="meta"><span>${dist!=null?distancia(dist):''}</span>${tiempo}<span>${pesos(turno.ganado)}</span></div>${t==='taxi'&&destino&&(fase==='recoger'||fase==='llevar')?`<div class="meta"><span>${tarifaTexto(t,carro,destino.tarifaKm)}</span></div>`:''}${vehiculoAlquilado()?`<div class="meta"><span>${tr('Alquiler 10%: retenido {plata}',{plata:pesos(turno.alquiler||0)})}</span></div>`:t==='domicilio'&&!turno.viajes?`<div class="meta"><span>${tarifaTexto(t,carro)}</span></div>`:''}`
  }
  if(!t&&ver&&html&&p.seat&&!p.seat.pasajeroOnline&&(alVolantePropio()&&soloCentro||tipoDe(p.seat)==='domicilio'||tipoDe(p.seat)==='taxi'&&!soloCentro)){
   const tipoTarifa=alVolantePropio()&&soloCentro?'taxi':tipoDe(p.seat)
   html+=`<div class="meta"><span>${tarifaTexto(tipoTarifa,p.seat)}</span></div>`
  }
  if(soloCentro&&ver&&(t==='taxi'||!t&&alVolantePropio())){
   const permiso=puedeTrabajarConLicencia('taxi')
   const texto=permiso||t==='taxi'||restanteLicenciaTrabajo('taxi')>0?estadoLicenciaTrabajoTexto('taxi'):avisoLicenciaTrabajo('taxi')
   html+='<div class="meta"><span>'+texto+'</span></div>'
   if(t==='taxi'&&!permiso)html+='<div class="aviso">'+textoLicenciaTrabajo('terminar')+'</div>'
  }
  if(panel.hidden===ver)panel.hidden=!ver
  if(html!==ultimo){panel.classList.toggle('activo',!!t);panel.classList.toggle('confirmar',!!t&&confirmar>0);panel.innerHTML=html;ultimo=html}
 }

 api.actualizar=(dt,now)=>{
  if(!t){pintar();return}
  if(confirmar>0)confirmar=Math.max(0,confirmar-dt)
  if(buscado())return terminar(tr('¡Con la policía encima se acabó el turno!'))
  if(ocupado())return terminar(tr('Dejaste el camello por la misión'))
  if(carro.salud===0)return terminar(tr('Se te varó el vehículo'))
  if(propio&&(!carro.deGaraje||!carro.personalId))return terminar(tr('Tu auto fue retirado: se acabó el turno de taxi'))
  const k=1+.12*Math.sin(now/260)
  aro.scale.set(k,k,k);columna.material.opacity=.2+.1*Math.sin(now/400)
  if(fase==='abordar'){
   if(p.seat===carro){fuera=0;nuevoViaje();if(t)pintar();return}
   fuera+=dt
   const dist=Math.hypot(carro.x-p.x,carro.z-p.z)
   if(fuera>45||dist>65)return terminar(tr(propio?'No subiste a tu propio auto':'No subiste al vehículo asignado'))
   colocar({x:carro.x,z:carro.z})
   pintar(dist)
   return
  }
  if(p.seat!==carro){
   // En turnos del centro de empleo no se puede cambiar a un carro cualquiera.
   if(!asignado&&p.seat&&tipoDe(p.seat)===t&&fase!=='llevar'&&!necesitaLicenciaMoto(t,p.seat)){carro=p.seat;fuera=0;avisoMoto=null}
   else if(!asignado&&p.seat&&tipoDe(p.seat)===t&&fase!=='llevar'&&necesitaLicenciaMoto(t,p.seat)){
    if(avisoMoto!==p.seat){avisoMoto=p.seat;avisarLicenciaMoto()}
    fuera+=dt;if(fuera>15)return terminar(tr('Dejaste el vehículo'))
   }
   else{fuera+=dt;if(fuera>15)return terminar(fase==='llevar'?tr(oficio().abandono||'Dejaste botado al cliente'):tr('Dejaste el vehículo'))}
  }else fuera=0
  if(fase==='pausa'){
   pausa-=dt
   if(pausa<=0)nuevoViaje()
   if(t)pintar()
   return
  }
  const meta=fase==='recoger'?origen:destino
  let dist=Math.hypot(meta.x-p.x,meta.z-p.z)
  if(fase==='llevar'){
   reloj+=dt
   // El destino lejano se termina de ubicar al acercarse.
   if(!destino.fijo&&dist<420&&(ajuste-=dt)<=0){
    ajuste=.7
    if(ajustar(destino)){
     colocar(destino)
     dist=Math.hypot(destino.x-p.x,destino.z-p.z)
    }
    else if(dist<70&&destino.intentos>8)destino.fijo=destino.amplio=true
   }
  }
  const quieto=Math.abs(p.v)<QUIETO&&p.seat===carro
  if(quieto&&meta.fijo!==false&&dist<(meta.amplio?32:RADIO)){
   if(fase==='recoger')recoger();else entregar()
  }
  pintar(dist)
 }
 const actualizarTrabajo=api.actualizar
 api.actualizar=(dt,now)=>{
  if(repartoBici&&p.seat!==asientoPrevio){
   asientoPrevio=p.seat
   if(!t&&enBici('domicilio',p.seat)&&!ocupado()){
    const tecla=segun(tactil?tr('Toca el aviso de mensajero'):tr('Pulsa K'),tr('Pulsa la cruceta ↓'))
    say(tr(tieneLicencia()
     ?'{tecla} para trabajar de mensajero: recoge el pedido y llévalo al cliente. Para cobrar, detente en cada punto.'
     :'{tecla} para trabajar de mensajero, sin licencia: recoge el pedido y llévalo al cliente. Para cobrar, detente en cada punto.',{tecla}))
   }
  }
  if(carro?.courier)carro.enReparto=!!t
  if(soloCentro&&p.seat!==avisoPropio){
   avisoPropio=p.seat
   if(!t&&alVolantePropio()&&!ocupado()){
    if(!totales.taxista){const lugar=etiquetaLugar('centroTrabajo');say(tr('Para trabajar de taxista, postúlate aquí: {lugar}.',{lugar}))}
    else say(tr('Taxi en tu auto: pulsa K o toca el aviso para empezar el turno.'))
   }
  }
  actualizarTrabajo(dt,now)
 }
 api.choque=v=>{if(t&&fase==='llevar'&&v>4){golpes++;if(t!=='domicilio'&&golpes<4)say(tr('¡Uy, con cuidado!'))}}
 api.fallar=()=>{if(t)terminar(tr('Se acabó el turno'))}
 api.alternar=alternar
 api.terminar=terminar
 api.empezarDesdeCentro=empezarDesdeCentro
 api.tarifaTexto=tarifaTexto
 api.infoPago=tipo=>{
  const tarifa=tarifaTexto(tipo)
  if(!tarifa)return ''
  const alquiler=tr('Alquiler del vehículo: 10% de cada pago, sin adelanto. En un turno medio de 1 hora es unos {plata}.',{plata:pesos(47000*ARRIENDO_VEHICULO)})
  const saldo=Number(arsenal.plata||0)<=0?' '+tr('No tienes dinero: aun así puedes alquilar, el alquiler se descuenta solo de los pagos.'):''
  return '<small>'+tarifa+'</small><small>'+alquiler+saldo+'</small>'
 }
 api.empezarPropioDesdeCentro=empezarPropioDesdeCentro
 api.enAutoAjeno=ajenoAqui
 Object.defineProperty(api,'activo',{get:()=>!!t})
 api.mini=(map,scale)=>{
  api.sucio=!!t
  if(!t||fase==='pausa')return
  const d=fase==='abordar'?carro:fase==='recoger'?origen:destino
  if(d)puntoMini(map,p,d.x,d.z,scale,COLOR)
 }
 api.puntos=()=>{
  if(!t||fase==='pausa')return []
  const d=fase==='abordar'?carro:fase==='recoger'?origen:destino
  if(!d)return []
  return [{x:d.x,z:d.z,nombre:fase==='abordar'?tr('Vehículo asignado'):fase==='recoger'?tr('Recogida'):tr('Destino'),color:COLOR}]
 }
 api.totales=totales
 // Para pruebas: en qué va el turno.
 api.contratadoTaxi=()=>!!totales.taxista
 api.estado=()=>({tipo:t,recorrido,tarifaKm:t==='taxi'?destino?.tarifaKm??null:null,propio,asignado,confirmar:confirmar>0,reintentos,encomienda,fase,origen,destino,racha,turno,limite,reloj,carro:carro?{x:carro.x,z:carro.z,deTrabajo:carro.deTrabajo||null,salud:carro.salud}:null,cliente:cliente?.ver?[cliente.x,cliente.z]:null})
 globalThis.__camello=api
 return api
}
