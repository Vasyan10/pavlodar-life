// Trabajo en el АвтоЦОН (empleado y jefe) y venta de licencias entre jugadores reales.
// El jefe fija el precio (75 000–150 000 ₸, por defecto 100 000 ₸) y recibe 10% al vender.
// El empleado vende al precio del jefe (o 100 000 ₸ sin jefe): 5% para el empleado y 5% para el jefe.
import {tr} from './idioma.js'
import {arsenal,pesos} from './arsenal.js'

export const PRECIO_MIN=75000
export const PRECIO_MAX=150000
export const PRECIO_SIN_JEFE=100000
const DISTANCIA_OFERTA=15

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}

function opIdUnico(pref){
 if(typeof crypto?.randomUUID==='function')return pref+'-'+crypto.randomUUID()
 return pref+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
}

export function crearTrabajoAutoczon({red,cuenta,say,liberar,alCambiar}={}){
 let sala={jefe:null,empleados:[],requiereAprobacionDueno:false}
 let ofertaEntrante=null
 let respondiendo=false
 let aviso=''

 if(typeof document!=='undefined'&&document.head){
  const estilo=document.createElement('style')
  estilo.textContent=''
   +'#ofertaAutoczonFondo{position:fixed;inset:0;z-index:26;background:#050c10b8;display:flex;align-items:center;justify-content:center;padding:12px;pointer-events:auto}'
   +'#ofertaAutoczon{width:min(440px,94vw);background:#0c171cf8;color:#eef6f8;border:1px solid #35c9bc85;border-radius:18px;padding:16px 18px;box-shadow:0 16px 44px #000c;font-size:14px;line-height:1.42}'
   +'#ofertaAutoczon h3{margin:0 0 8px;font-size:17px;color:#7ff0e4}'
   +'#ofertaAutoczon .sub{margin:0 0 12px;font-size:12px;opacity:.82}'
   +'#ofertaAutoczon .acciones{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px}'
   +'#ofertaAutoczon button.primario{cursor:pointer;padding:9px 16px;border-radius:14px;background:#35c9bc;color:#05201e;font-weight:700;cursor:pointer;border:0}'
   +'#ofertaAutoczon button.secundario{padding:8px 14px;border-radius:14px;background:#ffffff1e;color:#fff;font-weight:600;cursor:pointer;border:0}'
   +'.trabajoAutoczon{margin-top:14px;padding-top:12px;border-top:1px solid #ffffff20}'
   +'.trabajoAutoczon h4{margin:0 0 6px;font-size:15px;color:#7ff0e4}'
   +'.trabajoAutoczon .filaPrecio{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}'
   +'.trabajoAutoczon input[type=number]{width:128px;padding:7px 10px;border-radius:10px;border:1px solid #ffffff30;background:#ffffff14;color:#fff;font-size:14px}'
   +'.trabajoAutoczon .listaCerca{display:grid;gap:6px;margin-top:8px}'
   +'.trabajoAutoczon .itemCerca{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;background:#ffffff10;font-size:13px}'
  document.head.appendChild(estilo)
 }

 const fondo=typeof document!=='undefined'?document.createElement('div'):null
 const cajaOferta=typeof document!=='undefined'?document.createElement('div'):null
 if(fondo&&cajaOferta){
  fondo.id='ofertaAutoczonFondo';fondo.hidden=true
  cajaOferta.id='ofertaAutoczon';cajaOferta.setAttribute('role','dialog');cajaOferta.setAttribute('aria-modal','true')
  fondo.appendChild(cajaOferta)
  for(const ev of ['pointerdown','pointerup','click','touchstart','wheel'])fondo.addEventListener(ev,e=>e.stopPropagation())
  document.body.appendChild(fondo)
 }

 function miRol(){
  const yo=red?.id
  if(!yo)return null
  if(sala.jefe?.id===yo)return 'jefe'
  if(sala.empleados.some(e=>e.id===yo))return 'empleado'
  return null
 }

 function precioActual(){
  return sala.jefe?.precioLicencia??PRECIO_SIN_JEFE
 }

 function notificar(){alCambiar?.()}

 function mensajeCodigo(codigo){
  if(codigo==='jefe_ocupado')return tr('Ya hay un jefe en el АвтоЦОН.')
  if(codigo==='requiere_aprobacion')return tr('El puesto de jefe requiere aprobación del propietario.')
  if(codigo==='no_autenticado')return tr('Necesitas estar en línea con tu cuenta.')
  if(codigo==='precio_invalido')return tr('El precio debe estar entre {min} y {max}.',{min:pesos(PRECIO_MIN),max:pesos(PRECIO_MAX)})
  if(codigo==='lejos')return tr('El jugador está demasiado lejos.')
  if(codigo==='auto_venta')return tr('No puedes venderte una licencia a ti mismo.')
  if(codigo==='ya_tiene')return tr('Ese jugador ya tiene licencia de conducir.')
  if(codigo==='sin_saldo')return tr('No hay suficiente dinero para completar el trato.')
  if(codigo==='rechazado')return tr('La oferta de licencia fue rechazada.')
  if(codigo==='jefe_quitado')return tr('El propietario te quitó el puesto de jefe del АвтоЦОН.')
  if(codigo==='jefe_ausente')return tr('Dejaste el puesto de jefe por estar más de 5 minutos lejos del АвтоЦОН.')
  if(codigo==='vendedor_fuera'||codigo==='jefe_fuera')return tr('El vendedor ya no está en el puesto.')
  return tr('No se pudo completar la operación.')
 }

 function liberarRaton(){
  liberar?.()
  if(typeof document!=='undefined'&&document.pointerLockElement){
   try{document.exitPointerLock()}catch{}
  }
 }
 if(typeof document!=='undefined'){
  document.addEventListener('pointerlockchange',()=>{
   if(ofertaEntrante&&document.pointerLockElement)liberarRaton()
  })
 }

 function pintarOferta(){
  if(!fondo||!cajaOferta)return
  if(!ofertaEntrante){fondo.hidden=true;return}
  liberarRaton()
  fondo.hidden=false
  const precio=ofertaEntrante.precio
  const saldo=arsenal.plata
  const alcanza=saldo>=precio
  cajaOferta.innerHTML='<h3>'+esc(tr('Oferta de licencia de conducir'))+'</h3>'
   +'<p>'+esc(tr('{nombre} te ofrece una licencia de conducir por {precio}.',{nombre:ofertaEntrante.vendedorNombre,precio:pesos(precio)}))+'</p>'
   +'<p class="sub">'+esc(tr('Saldo actual: {saldo}. Tras el trato: {restante}.',{saldo:pesos(saldo),restante:pesos(Math.max(0,saldo-precio))}))+'</p>'
   +(!alcanza?'<p class="sub" style="color:#fecaca">'+esc(tr('No hay suficiente dinero para completar el trato.'))+'</p>':'')
   +'<div class="acciones">'
   +'<button class="secundario" data-rechazar="1"'+(respondiendo?' disabled':'')+'>'+esc(tr('Rechazar'))+'</button>'
   +'<button class="primario" data-aceptar="1"'+(respondiendo||!alcanza?' disabled':'')+'>'+esc(tr('Aceptar y pagar'))+'</button>'
   +'</div>'
  cajaOferta.querySelector('[data-rechazar]').onclick=()=>responderOferta(false)
  cajaOferta.querySelector('[data-aceptar]').onclick=()=>responderOferta(true)
 }

 function responderOferta(aceptar){
  if(!ofertaEntrante||respondiendo)return
  respondiendo=true
  pintarOferta()
  const ok=red?.enviarExtra?.({
   t:'avtoczon_responder',
   tratoId:ofertaEntrante.id,
   aceptar:!!aceptar,
   opId:opIdUnico('trato'),
  })
  if(!ok){
   respondiendo=false
   ofertaEntrante=null
   pintarOferta()
  }
 }

 if(typeof window!=='undefined'){
  window.addEventListener('keydown',e=>{
   if(!ofertaEntrante)return
   e.stopImmediatePropagation()
   if(e.code==='Escape'){e.preventDefault();responderOferta(false)}
  },true)
 }

 function manejarMensaje(m){
  if(!m||typeof m.t!=='string')return false
  if(m.t==='empresa_estado'&&m.empresa==='autoczon'){
   sala={
    jefe:m.jefe||null,
    empleados:Array.isArray(m.empleados)?m.empleados:[],
    requiereAprobacionDueno:!!m.requiereAprobacionDueno,
   }
   notificar()
   return true
  }
  if((m.t==='empresa_unirse'||m.t==='empresa_salir')&&m.empresa==='autoczon'){
   if(m.ok){
    sala={
     jefe:m.jefe||null,
     empleados:Array.isArray(m.empleados)?m.empleados:[],
     requiereAprobacionDueno:!!m.requiereAprobacionDueno,
    }
    aviso=''
   }else{
    aviso=mensajeCodigo(m.codigo)
    say?.(aviso)
   }
   notificar()
   return true
  }
  if(m.t==='empresa_aviso'&&m.empresa==='autoczon'){
   aviso=mensajeCodigo(m.codigo)
   say?.(aviso)
   notificar()
   return true
  }
  if(m.t==='avtoczon_precio'){
   if(m.ok){
    aviso=''
    say?.(tr('Precio de licencia actualizado: {precio}.',{precio:pesos(m.precio)}))
   }else{
    aviso=mensajeCodigo(m.codigo)
    say?.(aviso)
   }
   notificar()
   return true
  }
  if(m.t==='avtoczon_oferta'&&m.trato){
   ofertaEntrante=m.trato
   respondiendo=false
   pintarOferta()
   return true
  }
  if(m.t==='avtoczon_oferta_enviada'){
   if(m.ok){
    aviso=''
    say?.(tr('Oferta enviada a {nombre} por {precio}.',{nombre:m.trato.compradorNombre,precio:pesos(m.trato.precio)}))
   }else{
    aviso=mensajeCodigo(m.codigo)
    say?.(aviso)
   }
   notificar()
   return true
  }
  if(m.t==='avtoczon_trato_fin'){
   if(ofertaEntrante&&(!m.tratoId||m.tratoId===ofertaEntrante.id)){
    ofertaEntrante=null;respondiendo=false;pintarOferta()
   }
   if(m.ok){
    const yo=red?.id
    if(yo===m.compradorId){
     say?.(tr('Compraste tu licencia de conducir por {precio}.',{precio:pesos(m.precio)}))
    }else if(yo===m.vendedorId){
     say?.(tr('Vendiste una licencia a {nombre} y ganaste {comision}.',{nombre:m.compradorNombre,comision:pesos(m.comision)}))
    }else if(m.comisionJefe>0){
     say?.(tr('Un empleado vendió una licencia y recibiste {comision}.',{comision:pesos(m.comisionJefe)}))
    }
   }else{
    say?.(mensajeCodigo(m.codigo))
   }
   notificar()
   return true
  }
  return false
 }

 function pedirEstado(){
  if(red?.activo)red.enviarExtra?.({t:'empresa_estado',empresa:'autoczon'})
 }

 red?.alMensaje?.(manejarMensaje)
 cuenta?.alEstado?.(()=>notificar())
 red?.alConectar?.(()=>pedirEstado())
 red?.alDesconectar?.(()=>{
  sala={jefe:null,empleados:[],requiereAprobacionDueno:false}
  ofertaEntrante=null;respondiendo=false
  pintarOferta();notificar()
 })

 function renderizarHtml(){
  if(!red?.activo||!cuenta?.activo?.()){
   const err=cuenta?.errorAuth?.()
   const msg=err==='token_invalido'
    ?tr('Este apodo ya está registrado en otro dispositivo. Puedes seguir jugando localmente, pero el trabajo en el АвтоЦОН requiere tu dispositivo original u otro apodo.')
    :tr('Conéctate en línea para trabajar en el АвтоЦОН o vender licencias a otros jugadores.')
   return '<div class="trabajoAutoczon"><h4>'+esc(tr('Trabajo en el АвтоЦОН'))+'</h4>'
    +(err?'<div class="aviso mal">'+esc(msg)+'</div>':'<p class="sub">'+esc(msg)+'</p>')+'</div>'
  }
  const rol=miRol()
  const precio=precioActual()
  const lineaJefe=sala.jefe
   ?tr('Jefe actual: {nombre} ({precio})',{nombre:sala.jefe.nombre,precio:pesos(precio)})
   :tr('No hay jefe ahora (los empleados venden por {precio}).',{precio:pesos(PRECIO_SIN_JEFE)})
  const lineaEmp=tr('Empleados en turno: {n}',{n:sala.empleados.length})
  let html='<div class="trabajoAutoczon"><h4>'+esc(tr('Trabajo en el АвтоЦОН'))+'</h4>'
   +'<p class="sub">'+esc(lineaJefe)+' · '+esc(lineaEmp)+'</p>'
  if(aviso)html+='<div class="aviso mal">'+esc(aviso)+'</div>'
  html+='<div class="acciones" style="justify-content:flex-start;margin:6px 0 8px">'
  if(!rol)html+='<button class="secundario" data-emp-rol="empleado">'+esc(tr('Trabajar de empleado'))+'</button>'
  if(!sala.jefe)html+='<button class="secundario" data-emp-rol="jefe">'+esc(tr('Ser jefe'))+'</button>'
  if(rol)html+='<button class="peligro" data-emp-salir="1">'+esc(tr('Dejar el puesto'))+'</button>'
  html+='</div>'

  if(rol==='jefe'){
   html+='<p class="sub">'+esc(tr('Como jefe fijas el precio (75 000–150 000 ₸) y recibes 10% al vender. Si te alejas más de 5 minutos, el puesto queda libre.'))+'</p>'
    +'<div class="filaPrecio"><input type="number" min="'+PRECIO_MIN+'" max="'+PRECIO_MAX+'" step="5000" value="'+precio+'" data-emp-precio-input="1">'
    +'<button class="secundario" data-emp-precio-guardar="1">'+esc(tr('Guardar precio'))+'</button></div>'
  }else if(rol==='empleado'){
   html+='<p class="sub">'+esc(tr('Como empleado vendes licencias al precio actual ({precio}): 5% para ti y 5% para el jefe.',{precio:pesos(precio)}))+'</p>'
  }

  if(rol==='jefe'||rol==='empleado'){
   const cerca=red.jugadoresCerca?.(DISTANCIA_OFERTA)||[]
   if(cerca.length){
    html+='<div class="listaCerca">'
    for(const o of cerca){
     html+='<div class="itemCerca"><span>'+esc(tr('{nombre} ({n} m)',{nombre:o.nombre,n:Math.round(o.d)}))+'</span>'
      +'<button class="primario" data-emp-ofrecer="'+esc(o.id)+'">'+esc(tr('Ofrecer licencia'))+'</button></div>'
    }
    html+='</div>'
   }else{
    html+='<p class="sub">'+esc(tr('No hay jugadores cerca para ofrecer una licencia.'))+'</p>'
   }
  }
  return html+'</div>'
 }

 function conectarEventos(caja){
  for(const b of caja.querySelectorAll('[data-emp-rol]'))b.onclick=()=>{
   red?.enviarExtra?.({t:'empresa_unirse',empresa:'autoczon',rol:b.dataset.empRol})
  }
  for(const b of caja.querySelectorAll('[data-emp-salir]'))b.onclick=()=>{
   red?.enviarExtra?.({t:'empresa_salir',empresa:'autoczon'})
  }
  const guardarBtn=caja.querySelector('[data-emp-precio-guardar]')
  if(guardarBtn)guardarBtn.onclick=()=>{
   const inp=caja.querySelector('[data-emp-precio-input]')
   const val=Math.floor(Number(inp?.value))
   red?.enviarExtra?.({t:'avtoczon_precio',precio:val})
  }
  for(const b of caja.querySelectorAll('[data-emp-ofrecer]'))b.onclick=()=>{
   const inp=caja.querySelector('[data-emp-precio-input]')
   const payload={t:'avtoczon_ofrecer',targetId:b.dataset.empOfrecer}
   if(miRol()==='jefe'&&inp)payload.precio=Math.floor(Number(inp.value))
   red?.enviarExtra?.(payload)
  }
 }

 return {
  get ocupado(){return !!ofertaEntrante},
  pedirEstado,
  renderizarHtml,
  conectarEventos,
 }
}
