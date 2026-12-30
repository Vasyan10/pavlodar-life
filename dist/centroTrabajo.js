// Centro de empleo en Pavlodar: punto único para tomar turnos con vehículo asignado.
// Dirección temporal en una sola constante (CENTRO_TRABAJO) para moverla sin tocar la lógica.
import {tr} from './idioma.js'
import {registrarLugar,datosCentro,etiquetaLugar,nombreLugar,direccionLugar,lugarJuego,marcarLugar} from './lugaresJuego.js'
import {doble,glifo} from './leyendas.js'
import {tieneLicenciaGuardada} from './courierBici.js'
import './datosGruzchik.js'
import {avisoSinLicencia} from './accesoVehiculo.js'
import {puedeTrabajarConLicencia,avisoLicenciaTrabajo,pintarBloqueLicenciaTrabajo,posicionDespachadorTrabajo,salirOficinaTrabajo,textoLicenciaTrabajo,avisoAutoAjeno} from './licenciasTrabajo.js'
import {LICENCIAS_TRABAJO} from './licenciasTrabajoConfig.js'

registrarLugar({
 id:'centroTrabajo',
 get nombre(){return datosCentro(CENTRO_TRABAJO).nombre},
 get direccion(){return datosCentro(CENTRO_TRABAJO).direccion},
 get x(){return LICENCIAS_TRABAJO.taxi.oficina?.entrada?.x??CENTRO_TRABAJO.x},
 get z(){return LICENCIAS_TRABAJO.taxi.oficina?.entrada?.z??CENTRO_TRABAJO.z},
 get a(){return CENTRO_TRABAJO.a},
 color:'#f5b82e',
 palabrasClave:['такси','таксопарк','таксист','работа','центр занятости','жұмыс','taxi','taxis','taxista','cab','job center','centro de empleo'],
})

// Region, служба заказа такси: улица Естая, 150/1 (2ГИС: https://2gis.kz/pavlodar/firm/70000001020324375).
// Здание OSM way 240180269 (addr:housenumber=150/1, Естай көшесі). Диспетчер и вывеска — во дворе у восточного фасада,
// площадки выдачи — восточнее, на свободной площадке с выездом на улицу Естая.
export const CENTRO_TRABAJO={
 nombre:'Таксопарк Region',
 direccion:'ул. Естая, 150/1',
 // calle остаётся подписью адреса в панели центра; совпадает с direccion.
 calle:'улица Естая, 150/1',
 x:42515.0,
 z:39741.0,
 a:0.70,
 // Вывеска на двух стойках рядом с диспетчером, лицевой стороной к юго-востоку (подход со стороны улицы Естая).
 vyveska:{x:42513.5,z:39737.5,a:0.70},
 // Plazas de entrega de vehículos (taxi ahora; carga urbana y larga distancia después).
 puestos:[
  {x:42517.7,z:39733.4,a:0.70},
  {x:42520.3,z:39731.2,a:0.70},
  {x:42522.9,z:39729.0,a:0.70},
 ],
 // Места под грузовики для будущих грузоперевозок (КамАЗ, позже фура): 22 × 3,6 м, восточнее легковых мест,
 // носом на юго-восток, к улице Естая.
 camiones:[
  {x:42527.4,z:39725.3,a:0.70,largo:22,ancho:3.6},
  {x:42531.6,z:39721.7,a:0.70,largo:22,ancho:3.6},
 ]
}

// Catálogo extensible: los oficios nuevos se añaden aquí con disponible:true y su vehículo.
export const OFICIOS=[
 {
  id:'taxi',
  nombre:'Taxista',
  descripcion:'Recoge pasajeros por la ciudad en un taxi de la empresa.',
  disponible:true,
  vehiculo:{modelo:'picanto3',color:0xf8ba00,taxi:true,placa:'KZ 104 TX'},
  puesto:0,
 },
 {
  id:'carga',
  nombre:'Carga urbana',
  descripcion:'Reparto de mercancía por los barrios de Pavlodar.',
  disponible:false,
  puesto:1,
 },
 {
  id:'ruta',
  nombre:'Transporte de larga distancia',
  descripcion:'Viajes de carga hacia las salidas de la ciudad.',
  disponible:false,
  puesto:2,
 },
]

export const SOLO_CENTRO=new Set([...OFICIOS.filter(o=>o.disponible).map(o=>o.id),'app','ambulancia'])
export const oficioDe=id=>OFICIOS.find(o=>o.id===id)||null
export const puestoDe=oficio=>CENTRO_TRABAJO.puestos[oficio?.puesto||0]||CENTRO_TRABAJO.puestos[0]

const DORADO=0xf5b82e,COLOR='#f5b82e'

// Вывеска центра: без реальных логотипов, только текст.
function textoVyveski(g,w,h){
 g.fillStyle='#12303a';g.fillRect(0,0,w,h)
 g.strokeStyle='#f5b82e';g.lineWidth=10;g.strokeRect(12,12,w-24,h-24)
 g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#ffd873';g.font='700 92px Arial, sans-serif';g.fillText('ТАКСОПАРК REGION',w/2,h*0.36)
 g.fillStyle='#ffffff';g.font='600 58px Arial, sans-serif';g.fillText('ул. Естая, 150/1',w/2,h*0.72)
}
export function crearVyveska({T,scene},altura,v=CENTRO_TRABAJO.vyveska){
 if(!v||typeof document==='undefined')return null
 const grupo=new T.Group();grupo.name='vyveskaCentroTrabajo'
 const y0=altura(v.x,v.z)
 const ancho=3.6,alto=1.5,niz=1.7
 const stolb=new T.MeshStandardMaterial({color:0x4a4f52,roughness:.6,metalness:.4})
 for(const lado of [-1,1]){
  const s=new T.Mesh(new T.CylinderGeometry(.07,.07,niz+alto,8),stolb)
  s.position.set(lado*(ancho/2-.15),(niz+alto)/2,0);grupo.add(s)
 }
 const c=document.createElement('canvas');c.width=1024;c.height=426
 textoVyveski(c.getContext('2d'),c.width,c.height)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const litso=new T.MeshStandardMaterial({map:tex,roughness:.7})
 const bok=new T.MeshStandardMaterial({color:0x12303a,roughness:.7})
 const panel=new T.Mesh(new T.BoxGeometry(ancho,alto,.12),[bok,bok,bok,bok,litso,litso])
 panel.position.set(0,niz+alto/2,0);grupo.add(panel)
 grupo.position.set(v.x,y0,v.z);grupo.rotation.y=v.a
 scene.add(grupo)
 return grupo
}

export function centroTrabajo({hud,say,gente,liberar,parqueo,camello,ubicarAuto,puntoMini,soltarAuto,tieneLicencia=()=>true,activo=true}){
 if(!activo){
  return {mini(){},puntos:()=>[],liberarAuto(){},estado:()=>({activo:false,autoEmitido:null})}
 }

 const estilo=document.createElement('style')
 estilo.textContent='#centroTrabajo{left:50%;top:50%;transform:translate(-50%,-50%);width:min(480px,92vw);max-height:82vh;overflow:auto;pointer-events:auto;'
  +'background:#0c171cf2;border:1px solid #f5b82e80;border-radius:18px;padding:15px 17px;box-shadow:0 12px 38px #000a;font-size:14px;line-height:1.4;z-index:12}'
  +'#centroTrabajo header{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}'
  +'#centroTrabajo h3{margin:0;font-size:18px;color:#ffd873}'
  +'#centroTrabajo .sub{margin:0 0 10px;font-size:12px;opacity:.78}'
  +'#centroTrabajo .fila{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #ffffff16}'
  +'#centroTrabajo .fila.inactivo{opacity:.62}'
  +'#centroTrabajo .fila small{display:block;opacity:.74;font-size:12px;margin-top:2px}'
  +'#centroTrabajo .estado{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:10px;background:#35d0ff2b;color:#7fe2ff;font-size:11px;font-weight:600;vertical-align:middle}'
  +'#centroTrabajo button{padding:7px 14px;border-radius:16px;background:'+COLOR+';color:#1d1402;font-weight:700;min-width:96px}'
  +'#centroTrabajo button.salir{background:#ffffff24;color:#fff;font-weight:600;min-width:0;padding:6px 12px}'
  +'#centroTrabajo button.renunciar{background:#ff6b57;color:#fff}'
  +'#centroTrabajo .pronto{font-size:12px;padding:5px 10px;border-radius:14px;background:#ffffff14;color:#d6e2e5;white-space:nowrap}'
  +'#centroTrabajo .avisoLic{margin:0 0 10px;padding:9px 11px;border-radius:12px;background:#ffdb611f;border:1px solid #ffdb6155;color:#ffeb99;font-size:12px;display:flex;justify-content:space-between;align-items:center;gap:8px}'
  +'@media(max-width:710px){#centroTrabajo{font-size:12px;padding:12px 13px}#centroTrabajo h3{font-size:16px}#centroTrabajo button{padding:6px 11px;min-width:84px}}'
 document.head.appendChild(estilo)

 const caja=document.createElement('div')
 caja.id='centroTrabajo';caja.hidden=true
 caja.addEventListener('pointerdown',e=>e.stopPropagation())
 caja.addEventListener('click',e=>e.stopPropagation())
 hud.appendChild(caja)

 let actual=null,autoEmitido=null
 if(typeof window!=='undefined')Promise.all([import('./render.js'),import('./relieve.js')]).then(([r,m])=>crearVyveska(r,m.altura)).catch(e=>console.error('Вывеска центра занятости:',e))

 const despachador=gente.crear({
  nombre:'Диспетчер',
  modelo:0,
  persona:'oficina05',
  a:LICENCIAS_TRABAJO.taxi.oficina?.heading??CENTRO_TRABAJO.a,
  ...posicionDespachadorTrabajo('taxi',{x:CENTRO_TRABAJO.x,z:CENTRO_TRABAJO.z}),
  color:DORADO,
  etiqueta:etiquetaLugar('centroTrabajo'),
  alHablar(){abrir(this)}
 })

 const panel={get q(){return actual},e:cerrar,raton:true,cerrar(){caja.hidden=true;actual=null}}

 function liberarAuto(){
  if(!autoEmitido)return
  const q=autoEmitido
  autoEmitido=null
  soltarAuto?.(q)
  q.deTrabajo=null
  parqueo.quitar(q)
 }

 function avisarSinLicencia(){
  const avisoLic=avisoSinLicencia()
  say(avisoLic+' '+tr('Sin licencia puedes repartir en bicicleta. Busca «курьер» en el mapa; hay bicicletas cerca del inicio y del АвтоЦОН.'))
 }

 function contratar(oficio){
  if(!oficio?.disponible)return
  if(!tieneLicencia()){avisarSinLicencia();cerrar();return}
  if(oficio.id==='taxi'&&!puedeTrabajarConLicencia('taxi')){say(avisoLicenciaTrabajo('taxi'));return}
  if(!salirOficinaTrabajo()){say(textoLicenciaTrabajo('salida'));return}
  // Cerrar cualquier turno previo y recoger el vehículo emitido para no acumular carros.
  if(camello.activo)camello.terminar(tr('Cambiaste de turno'))
  liberarAuto()
  const q=parqueo.prestar(oficio.vehiculo)
  if(!q){say(tr('No hay vehículos disponibles ahora mismo. Intenta en un momento.'));return}
  const L=puestoDe(oficio)
  q.deTrabajo=oficio.id
  q.salud=100;q.desplazado=false;q.tomado=false;q.apoyo=0;q.vuelco=null;q.bahia=false;q.inclinacionVial=undefined;q.contacto=0
  if(ubicarAuto)ubicarAuto(q,L.x,L.z,L.a);else{q.x=L.x;q.z=L.z;q.a=L.a}
  q.obj.visible=true
  autoEmitido=q
  if(!camello.empezarDesdeCentro(oficio.id,q)){
   liberarAuto()
   return
  }
  cerrar()
 }

 // «Работать на своей машине»: без аренды и без служебной машины.
 function trabajarPropio(){
  if(!tieneLicencia()){avisarSinLicencia();cerrar();return}
  if(!puedeTrabajarConLicencia('taxi')){say(avisoLicenciaTrabajo('taxi'));return}
  if(camello.enAutoAjeno?.()){say(avisoAutoAjeno());return}
  if(!salirOficinaTrabajo()){say(textoLicenciaTrabajo('salida'));return}
  if(camello.empezarPropioDesdeCentro?.())cerrar()
 }

 function abrir(q){actual=q;pintar();caja.hidden=false;gente.abrir(panel);liberar?.()}
 function cerrar(){gente.soltar(panel);panel.cerrar()}

 function pintar(){
  const est=camello.estado()
  const filas=OFICIOS.map(o=>{
   const enCurso=est.asignado&&!est.propio&&est.tipo===o.id
   const accion=!o.disponible
    ?'<span class="pronto">'+tr('Próximamente')+'</span>'
    :enCurso
     ?'<button class="renunciar" data-renunciar="'+o.id+'">'+tr('Renunciar')+'</button>'
     :'<button data-contratar="'+o.id+'">'+tr('Trabajar')+'</button>'
   return '<div class="fila'+(o.disponible?'':' inactivo')+'"><div><b>'+tr(o.nombre)+'</b>'+(enCurso?'<span class="estado">'+tr('En turno')+'</span>':'')+'<small>'+tr(o.descripcion)+'</small>'+(o.id==='taxi'&&camello.infoPago?camello.infoPago('taxi'):'')+'</div>'+accion+'</div>'
  }).join('')
  const filaPropio='<div class="fila"><div><b>'+tr('Taxi en tu propio auto')+'</b>'+(est.propio?'<span class="estado">'+tr('En turno')+'</span>':'')+'<small>'+tr('Trabaja de taxista en tu propio auto, sin auto de servicio ni alquiler.')+'</small>'+(camello.tarifaTexto?'<small>'+camello.tarifaTexto('taxi')+'</small>':'')+'</div>'+(est.propio?'<button class="renunciar" data-renunciar-propio="1">'+tr('Renunciar')+'</button>':'<button data-propio="1">'+tr('Trabajar en tu auto')+'</button>')+'</div>'
  const sinLic=!tieneLicencia()
  const avisoLic=sinLic?'<div class="avisoLic"><span>'+tr('Se requiere licencia de conducir: {lugar}',{lugar:etiquetaLugar('autoczon')})+'</span><button class="salir" data-ruta-autoczon="1">'+tr('Ruta')+'</button></div>':''
  caja.innerHTML='<header><h3>'+nombreLugar(lugarJuego('centroTrabajo'))+'</h3><button class="salir">'+doble(tr('Salir (F)'),tr('Salir')+' '+glifo('B'))+'</button></header>'
   +'<p class="sub">'+direccionLugar(lugarJuego('centroTrabajo'))+' · '+tr('El vehículo de trabajo se entrega aquí mismo.')+'</p>'+avisoLic+(sinLic?'<p class="sub">'+tr('Sin licencia puedes repartir en bicicleta. Busca «курьер» en el mapa; hay bicicletas cerca del inicio y del АвтоЦОН.')+'</p><p class="sub">'+tr('Sin licencia también puedes trabajar de cargador en un centro comercial. Busca «грузчик» en el mapa.')+'</p>':'')+filas+filaPropio
  pintarBloqueLicenciaTrabajo(caja,'taxi',{say})
  caja.querySelector('.salir').onclick=cerrar
  const bAuto=caja.querySelector('[data-ruta-autoczon]')
  if(bAuto)bAuto.onclick=()=>{avisarSinLicencia();cerrar()}
  for(const b of caja.querySelectorAll('[data-contratar]'))b.onclick=()=>contratar(oficioDe(b.dataset.contratar))
  const bPropio=caja.querySelector('[data-propio]')
  if(bPropio)bPropio.onclick=trabajarPropio
  const bRenPropio=caja.querySelector('[data-renunciar-propio]')
  if(bRenPropio)bRenPropio.onclick=()=>{camello.terminar(tr('Renunciaste al turno'));cerrar()}
  for(const b of caja.querySelectorAll('[data-renunciar]'))b.onclick=()=>{camello.terminar(tr('Renunciaste al turno'));cerrar()}
 }

 const api={
  mini(map,p,scale){if(puntoMini&&Math.hypot(despachador.x-p.x,despachador.z-p.z)<700)puntoMini(map,p,despachador.x,despachador.z,scale,COLOR)},
  puntos:()=>[{x:despachador.x,z:despachador.z,nombre:nombreLugar(lugarJuego('centroTrabajo')),color:COLOR}],
  liberarAuto,
  contratar,
  despachador,
  estado:()=>({activo:true,autoEmitido:autoEmitido?{x:autoEmitido.x,z:autoEmitido.z,deTrabajo:autoEmitido.deTrabajo,salud:autoEmitido.salud,visible:autoEmitido.obj.visible}:null,abierto:!caja.hidden})
 }
 globalThis.__centroTrabajo=api
 return api
}
