// Centro de empleo en Pavlodar: punto único para tomar turnos con vehículo asignado.
// Dirección temporal en una sola constante (CENTRO_TRABAJO) para moverla sin tocar la lógica.
import {tr} from './idioma.js'
import {registrarLugar,datosCentro,etiquetaLugar,nombreLugar,direccionLugar,lugarJuego} from './lugaresJuego.js'
import {doble,glifo} from './leyendas.js'

registrarLugar({
 id:'centroTrabajo',
 get nombre(){return datosCentro(CENTRO_TRABAJO).nombre},
 get direccion(){return datosCentro(CENTRO_TRABAJO).direccion},
 get x(){return CENTRO_TRABAJO.x},
 get z(){return CENTRO_TRABAJO.z},
 get a(){return CENTRO_TRABAJO.a},
 color:'#f5b82e',
 palabrasClave:['такси','таксопарк','таксист','работа','центр занятости','жұмыс','taxi','taxis','taxista','cab','job center','centro de empleo'],
})

// Ubicación temporal junto a la calle Krivenko, lejos de la ampliación de Satpaev y de edificios.
export const CENTRO_TRABAJO={
 nombre:'Centro de empleo',
 calle:'улица Кривенко',
 x:40032.0,
 z:39979.0,
 a:3.06,
 // Plazas de entrega de vehículos (taxi ahora; carga urbana y larga distancia después).
 puestos:[
  {x:40042.0,z:39979.5,a:1.49},
  {x:40050.0,z:39978.8,a:1.49},
  {x:40042.0,z:39973.0,a:1.49},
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

export const SOLO_CENTRO=new Set([...OFICIOS.filter(o=>o.disponible).map(o=>o.id),'app'])
export const oficioDe=id=>OFICIOS.find(o=>o.id===id)||null
export const puestoDe=oficio=>CENTRO_TRABAJO.puestos[oficio?.puesto||0]||CENTRO_TRABAJO.puestos[0]

const DORADO=0xf5b82e,COLOR='#f5b82e'

export function centroTrabajo({hud,say,gente,liberar,parqueo,camello,ubicarAuto,puntoMini,soltarAuto,activo=true}){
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
  +'@media(max-width:710px){#centroTrabajo{font-size:12px;padding:12px 13px}#centroTrabajo h3{font-size:16px}#centroTrabajo button{padding:6px 11px;min-width:84px}}'
 document.head.appendChild(estilo)

 const caja=document.createElement('div')
 caja.id='centroTrabajo';caja.hidden=true
 caja.addEventListener('pointerdown',e=>e.stopPropagation())
 caja.addEventListener('click',e=>e.stopPropagation())
 hud.appendChild(caja)

 let actual=null,autoEmitido=null

 const despachador=gente.crear({
  nombre:'Диспетчер',
  modelo:0,
  persona:'oficina05',
  x:CENTRO_TRABAJO.x,
  z:CENTRO_TRABAJO.z,
  a:CENTRO_TRABAJO.a,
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

 function contratar(oficio){
  if(!oficio?.disponible)return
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

 function abrir(q){actual=q;pintar();caja.hidden=false;gente.abrir(panel);liberar?.()}
 function cerrar(){gente.soltar(panel);panel.cerrar()}

 function pintar(){
  const est=camello.estado()
  const filas=OFICIOS.map(o=>{
   const enCurso=est.asignado&&est.tipo===o.id
   const accion=!o.disponible
    ?'<span class="pronto">'+tr('Próximamente')+'</span>'
    :enCurso
     ?'<button class="renunciar" data-renunciar="'+o.id+'">'+tr('Renunciar')+'</button>'
     :'<button data-contratar="'+o.id+'">'+tr('Trabajar')+'</button>'
   return '<div class="fila'+(o.disponible?'':' inactivo')+'"><div><b>'+tr(o.nombre)+'</b>'+(enCurso?'<span class="estado">'+tr('En turno')+'</span>':'')+'<small>'+tr(o.descripcion)+'</small></div>'+accion+'</div>'
  }).join('')
  caja.innerHTML='<header><h3>'+nombreLugar(lugarJuego('centroTrabajo'))+'</h3><button class="salir">'+doble(tr('Salir (E)'),tr('Salir')+' '+glifo('B'))+'</button></header>'
   +'<p class="sub">'+direccionLugar(lugarJuego('centroTrabajo'))+' · '+tr('El vehículo de trabajo se entrega aquí mismo.')+'</p>'+filas
  caja.querySelector('.salir').onclick=cerrar
  for(const b of caja.querySelectorAll('[data-contratar]'))b.onclick=()=>contratar(oficioDe(b.dataset.contratar))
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
