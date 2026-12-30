// Гараж и вызов личных машин (/car, кнопка телефона в HUD) + подтверждение кода владельца (/owner).
// Архитектура готова к добавлению купленных машин из автосалона через поле autos в сохранении 'garaje'.
import {leerPartida,guardarPartida,apodoCuentaActiva} from './almacenCuenta.js'
import {cars,traffic,decorarGrandeur} from './cars.js'
import {tr} from './idioma.js'
import {marcarLugar} from './lugaresJuego.js'
import {telefono,tactil} from './telefono.js'
import {AUTO_DUENO,esApodoDueno,ordenarParkovki,elegirLugarParkovka,normalizarAutoGuardado,generarPlacaKz} from './garajeConfig.js'
import {PARKOVKI_PAVLODAR} from './parkovkiDatos.js'

const CLAVE_GARAJE='garaje'

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}

function formatoDistancia(m){
 if(!Number.isFinite(m))return ''
 return m<1000?Math.round(m)+' '+tr('m'):(m/1000).toFixed(1)+' '+tr('km')
}

function leerEstadoGaraje(){
 const raw=leerPartida(CLAVE_GARAJE)
 if(!raw)return {v:2,autos:[],tokenDueno:''}
 try{
  const obj=JSON.parse(raw)
  const autos=Array.isArray(obj?.autos)?obj.autos.map(normalizarAutoGuardado).filter(Boolean):[]
  return {
   v:Number.isInteger(obj?.v)?obj.v:1,
   autos,
   tokenDueno:typeof obj?.tokenDueno==='string'?obj.tokenDueno:''
  }
 }catch{
  return {v:2,autos:[],tokenDueno:''}
 }
}

function guardarEstadoGaraje(estado){
 const prev=leerPartida(CLAVE_GARAJE)
 if(prev&&!leerPartida(CLAVE_GARAJE+'_respaldo')){
  try{const o=JSON.parse(prev);if(!o||!o.v)guardarPartida(CLAVE_GARAJE+'_respaldo',prev)}catch{}
 }
 const limpio={
  v:2,
  autos:(estado.autos||[]).filter(a=>a&&a.id!==AUTO_DUENO.id),
  tokenDueno:typeof estado.tokenDueno==='string'?estado.tokenDueno:''
 }
 // Пробег и бензин личных машин лежат в том же сохранении и не должны пропадать при записи гаража.
 try{const o=JSON.parse(prev);if(o&&o.pribory&&typeof o.pribory==='object')limpio.pribory=o.pribory}catch{}
 return guardarPartida(CLAVE_GARAJE,JSON.stringify(limpio))
}

export function garaje({p,hud,say,parqueo,red,ubicarAuto,liberar,soltarAuto,activo=true,parkings=PARKOVKI_PAVLODAR}){
 if(!activo||!hud){
  return {abrir(){},cerrar(){},abrirCodigo(){},retirar(){},limpiar(){},tieneAuto:()=>false,agregarAuto:()=>({ok:false,motivo:'inactivo'}),estado:()=>({abierto:false,verificadoDueno:false,autoActivo:null,autos:[]})}
 }

 let estado=leerEstadoGaraje()
 let verificadoDueno=false
 let autoActivo=null
 let autoElegidoId=''
 let filtro=''
 let abierto=false
 let dialogoAbierto=false
 let esperandoCodigo=false

 const estilo=document.createElement('style')
 estilo.textContent=`
  #menuGaraje,#dialogoDueno{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:auto;
   background:#0c171cf5;border:1px solid #4fc3ff66;border-radius:18px;color:#eef6f8;
   box-shadow:0 14px 40px #000b;z-index:26;font-size:14px;line-height:1.35}
  #menuGaraje{width:min(460px,93vw);max-height:min(82dvh,640px);display:flex;flex-direction:column;padding:14px 16px;gap:10px}
  #menuGaraje[hidden],#dialogoDueno[hidden]{display:none}
  #menuGaraje header,#dialogoDueno header{display:flex;justify-content:space-between;align-items:center;gap:10px}
  #menuGaraje h3,#dialogoDueno h3{margin:0;font-size:17px;color:#9fe6ff;display:flex;align-items:center;gap:7px}
  #menuGaraje .cerrar,#dialogoDueno .cerrar{width:32px;height:32px;border-radius:50%;background:#ffffff1c;color:#fff;font-size:20px;line-height:1}
  #menuGaraje .bloque{display:flex;flex-direction:column;gap:6px}
  #menuGaraje .titulo{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:#9eb5bc}
  #menuGaraje .vacio{padding:10px 12px;border-radius:12px;background:#ffffff0d;color:#c7d8dd;font-size:13px}
  #menuGaraje .autoCard{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 11px;border-radius:12px;
   background:#14252d;border:1px solid #4fc3ff55;cursor:pointer}
  #menuGaraje .autoCard.activo{border-color:#72f0b4;background:#163137}
  #menuGaraje .autoCard b{display:block;font-size:14px;color:#fff}
  #menuGaraje .autoCard small{display:block;font-size:12px;color:#a9c4cc;margin-top:2px}
  #menuGaraje .placaKz{display:inline-block;margin-top:4px;padding:1px 7px;border-radius:5px;background:#f4f6f2;color:#14171a;
   border:1px solid #1c2226;font:700 11px/1.35 monospace;letter-spacing:.04em}
  #menuGaraje .btnSec{padding:6px 11px;border-radius:14px;background:#ffffff1c;color:#d8f2ff;font-size:12px;font-weight:600;align-self:flex-start}
  #menuGaraje .buscar{width:100%;box-sizing:border-box;padding:7px 11px;border-radius:11px;border:1px solid #ffffff28;
   background:#081115;color:#fff;font:inherit;font-size:13px;outline:none}
  #menuGaraje .buscar:focus,#dialogoDueno input:focus{border-color:#4fc3ff}
  #menuGaraje .lista{overflow:auto;display:flex;flex-direction:column;gap:6px;max-height:38dvh;padding-right:2px}
  #menuGaraje .fila{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:8px 10px;border-radius:11px;background:#ffffff0b}
  #menuGaraje .fila b{display:block;font-size:13px;color:#fff}
  #menuGaraje .fila small{display:block;font-size:11.5px;color:#9eb5bc;margin-top:1px}
  #menuGaraje .btnPedir{padding:7px 12px;border-radius:14px;background:#59d499;color:#082015;font-weight:700;font-size:12.5px;white-space:nowrap}
  #menuGaraje .btnPedir:disabled{opacity:.42;cursor:not-allowed}
  #dialogoDueno{width:min(360px,92vw);padding:15px 16px;display:flex;flex-direction:column;gap:10px}
  #dialogoDueno p{margin:0;font-size:12.5px;color:#b8cdd3}
  #dialogoDueno form{display:flex;flex-direction:column;gap:9px}
  #dialogoDueno input{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:11px;border:1px solid #ffffff30;
   background:#081115;color:#fff;font:inherit;font-size:15px;outline:none}
  #dialogoDueno .estadoMsg{min-height:16px;font-size:12px;color:#ffb4a2}
  #dialogoDueno .acciones{display:flex;justify-content:flex-end;gap:8px}
  #dialogoDueno .btnOk{padding:8px 15px;border-radius:15px;background:#59d499;color:#082015;font-weight:700}
  #dialogoDueno .btnCancel{padding:8px 13px;border-radius:15px;background:#ffffff1c;color:#fff}
  @media(pointer:coarse),(max-width:710px){
   #menuGaraje{width:min(440px,95vw);padding:12px 13px;font-size:13px}
   #menuGaraje .buscar,#dialogoDueno input{font-size:16px}
   #menuGaraje .btnPedir{padding:9px 13px}
  }
 `
 document.head.appendChild(estilo)

 // Кнопка телефона в панели инструментов (#tools) — доступна на ПК и мобильных.
 const btnTel=document.createElement('button')
 btnTel.id='btnTelefono'
 btnTel.type='button'
 btnTel.className='round'
 const tituloTel=tr('Teléfono y garaje')+' (/car)'
 btnTel.setAttribute('aria-label',tituloTel)
 btnTel.title=tituloTel
 btnTel.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.3"/><path d="M10.5 18h3"/><path d="M9.5 6.5h5"/></svg>'
 btnTel.onclick=e=>{e.stopPropagation();if(abierto)cerrar();else abrir()}
 const tools=document.getElementById('tools')
 if(tools)tools.insertBefore(btnTel,tools.firstChild)
 else hud.appendChild(btnTel)

 const caja=document.createElement('div')
 caja.id='menuGaraje'
 caja.setAttribute('role','dialog')
 caja.setAttribute('aria-modal','true')
 caja.hidden=true
 for(const ev of ['pointerdown','click'])caja.addEventListener(ev,e=>e.stopPropagation())
 for(const ev of ['keydown','keyup'])caja.addEventListener(ev,e=>{
  e.stopPropagation()
  if(ev==='keydown'&&e.key==='Escape'){e.preventDefault();cerrar()}
 })
 hud.appendChild(caja)

 const dialogo=document.createElement('div')
 dialogo.id='dialogoDueno'
 dialogo.setAttribute('role','dialog')
 dialogo.setAttribute('aria-modal','true')
 dialogo.hidden=true
 dialogo.innerHTML=`
  <header><h3>${esc(tr('Código de propietario'))}</h3><button type="button" class="cerrar" aria-label="${esc(tr('Cerrar'))}">×</button></header>
  <p>${esc(tr('Introduce el código secreto del propietario. El servidor lo verifica en privado y nunca se muestra en el chat.'))}</p>
  <form>
   <input type="password" autocomplete="off" spellcheck="false" maxlength="128" placeholder="${esc(tr('Código secreto'))}">
   <div class="estadoMsg" role="status"></div>
   <div class="acciones">
    <button type="button" class="btnCancel">${esc(tr('Cancelar'))}</button>
    <button type="submit" class="btnOk">${esc(tr('Confirmar'))}</button>
   </div>
  </form>
 `
 for(const ev of ['pointerdown','click'])dialogo.addEventListener(ev,e=>e.stopPropagation())
 for(const ev of ['keydown','keyup'])dialogo.addEventListener(ev,e=>{
  e.stopPropagation()
  if(ev==='keydown'&&e.key==='Escape'){e.preventDefault();cerrarCodigo()}
 })
 hud.appendChild(dialogo)

 const formCodigo=dialogo.querySelector('form')
 const inputCodigo=dialogo.querySelector('input')
 const msgCodigo=dialogo.querySelector('.estadoMsg')
 dialogo.querySelector('.cerrar').onclick=cerrarCodigo
 dialogo.querySelector('.btnCancel').onclick=cerrarCodigo

 function apodoActual(){
  return apodoCuentaActiva()||leerPartida('nombre')||''
 }

 function autosDisponibles(){
  const lista=[]
  if(verificadoDueno&&esApodoDueno(apodoActual()))lista.push(AUTO_DUENO)
  for(const a of estado.autos)if(a&&a.id!==AUTO_DUENO.id)lista.push(a)
  return lista
 }

 function retirar(){
  if(!autoActivo)return
  const q=autoActivo
  autoActivo=null
  publicarTrasVerificar=false
  soltarAuto?.(q)
  decorarGrandeur(q,false)
  q.deGaraje=false
  q.personalId=null
  q.rendimiento=null
  parqueo?.quitar?.(q)
  red?.retirarAutoPropio?.()
 }

 function invocarEn(lot){
  const disponibles=autosDisponibles()
  const auto=disponibles.find(a=>a.id===autoElegidoId)||disponibles[0]
  if(!auto){say?.(tr('No tienes vehículos en el garaje'));return false}
  if(auto.id===AUTO_DUENO.id&&!(verificadoDueno&&esApodoDueno(apodoActual()))){
   say?.(tr('Solo disponible para el propietario verificado'))
   return false
  }
  const ocupados=[...cars,...traffic].filter(c=>c&&c!==autoActivo&&c.obj?.visible!==false)
  const spot=elegirLugarParkovka(lot,ocupados)
  const heading=Number.isFinite(spot.heading)?spot.heading:0

  let q=autoActivo
  if(q&&q.personalId!==auto.id){retirar();q=null}
  if(!q){
   q=parqueo?.prestar?.({modelo:auto.base,color:auto.color,placa:auto.placa,taxi:false,publico:false})
   if(!q){say?.(tr('No hay vehículos disponibles ahora mismo. Intenta en un momento.'));return false}
  }else if(p.seat===q){
   soltarAuto?.(q)
  }

  q.deGaraje=true
  q.personalId=auto.id
  q.rendimiento=auto.rendimiento||null
  q.salud=100;q.desplazado=false;q.tomado=false;q.apoyo=0;q.vuelco=null;q.bahia=false;q.inclinacionVial=undefined;q.contacto=0
  decorarGrandeur(q,auto.id===AUTO_DUENO.id)
  if(ubicarAuto)ubicarAuto(q,spot.x,spot.z,heading)
  else{q.x=spot.x;q.z=spot.z;q.a=heading}
  q.obj.visible=true
  autoActivo=q
  publicarTrasVerificar=false
  red?.publicarAutoPropio?.(q)

  marcarLugar({id:lot.id,nombre:lot.nombre,direccion:lot.direccion,x:spot.x,z:spot.z})
  say?.(tr('{auto} entregada en {lugar} ({direccion})',{auto:auto.nombre,lugar:lot.nombre,direccion:lot.direccion}))
  cerrar()
  return true
 }

 function tieneAuto(id){
  return estado.autos.some(a=>a&&a.id===id)
 }

 function entregarAutoEn(auto,entrega){
  if(!auto||!entrega)return null
  let q=autoActivo
  if(q&&q.personalId!==auto.id){retirar();q=null}
  if(!q){
   q=parqueo?.prestar?.({modelo:auto.base,color:auto.color,placa:auto.placa,taxi:false,publico:false})
   if(!q)return null
  }else if(p.seat===q){
   soltarAuto?.(q)
  }
  q.deGaraje=true
  q.personalId=auto.id
  q.rendimiento=auto.rendimiento||null
  q.salud=100;q.desplazado=false;q.tomado=false;q.apoyo=0;q.vuelco=null;q.bahia=false;q.inclinacionVial=undefined;q.contacto=0
  decorarGrandeur(q,false)
  const heading=Number.isFinite(entrega.heading)?entrega.heading:0
  if(ubicarAuto)ubicarAuto(q,entrega.x,entrega.z,heading)
  else{q.x=entrega.x;q.z=entrega.z;q.a=heading}
  q.obj.visible=true
  autoActivo=q
  publicarTrasVerificar=false
  red?.publicarAutoPropio?.(q)
  return q
 }

 function agregarAuto(spec,entrega=null){
  if(!spec||!spec.id||spec.id===AUTO_DUENO.id)return {ok:false,motivo:'invalido'}
  if(tieneAuto(spec.id))return {ok:false,motivo:'ya_tiene'}
  const placa=generarPlacaKz(apodoActual()+':'+spec.id)
  const entrada=normalizarAutoGuardado({...spec,placa,compradoEn:new Date().toISOString()})
  if(!entrada)return {ok:false,motivo:'invalido'}
  const q=entrega?entregarAutoEn(entrada,entrega):null
  if(entrega&&!q)return {ok:false,motivo:'sin_cupo'}
  estado.autos.push(entrada)
  guardarEstadoGaraje(estado)
  autoElegidoId=entrada.id
  if(abierto)pintar()
  return {ok:true,auto:entrada,q}
 }

 function pintar(){
  const disponibles=autosDisponibles()
  if(!disponibles.some(a=>a.id===autoElegidoId))autoElegidoId=disponibles[0]?.id||''
  const ordenadas=ordenarParkovki(parkings,p.x,p.z)
  const qNorm=filtro.trim().toLowerCase()
  const filtradas=qNorm?ordenadas.filter(l=>((l.nombre||'')+' '+(l.direccion||'')+' '+(l.district||'')).toLowerCase().includes(qNorm)):ordenadas
  const puedePedir=disponibles.length>0
  const esCuentaDueno=esApodoDueno(apodoActual())

  const autosHtml=disponibles.length
   ?disponibles.map(a=>`
    <div class="autoCard${a.id===autoElegidoId?' activo':''}" data-auto="${esc(a.id)}">
     <div>
      <b>${esc(a.nombre)} · ${esc(a.motor)}</b>
      <small>${esc(tr('Máx. {v} km/h',{v:a.velocidadMaxKmh}))}${a.exclusivoDueno?' · '+esc(tr('Vehículo personal del propietario')):''}</small>
      <span class="placaKz">KZ ${esc(a.placa)}</span>
     </div>
    </div>`).join('')
   :`<div class="vacio">${esc(tr('No tienes vehículos en el garaje'))}</div>`

  const botonCodigo=esCuentaDueno&&!verificadoDueno
   ?`<button type="button" class="btnSec" data-accion="codigo">${esc(tr('Código de propietario'))} (/owner)</button>`
   :''

  const filasHtml=filtradas.map(l=>`
   <div class="fila">
    <div>
     <b>${esc(l.nombre)}</b>
     <small>${esc(l.direccion)} · ${esc(formatoDistancia(l.dist))}</small>
    </div>
    <button type="button" class="btnPedir" data-lot="${esc(l.id)}"${puedePedir?'':' disabled'}>${esc(tr('Entregar aquí'))}</button>
   </div>`).join('')

  caja.innerHTML=`
   <header>
    <h3>📱 ${esc(tr('Garaje'))}</h3>
    <button type="button" class="cerrar" aria-label="${esc(tr('Cerrar'))}">×</button>
   </header>
   <div class="bloque">
    <div class="titulo">${esc(tr('Mis vehículos'))}</div>
    ${autosHtml}
    ${botonCodigo}
   </div>
   <div class="bloque">
    <div class="titulo">${esc(tr('Estacionamientos cercanos'))} (${filtradas.length})</div>
    <input class="buscar" type="search" value="${esc(filtro)}" placeholder="${esc(tr('Buscar estacionamiento o dirección'))}">
    <div class="lista">${filasHtml||'<div class="vacio">'+esc(tr('Sin resultados'))+'</div>'}</div>
   </div>
  `

  caja.querySelector('.cerrar').onclick=cerrar
  const buscar=caja.querySelector('.buscar')
  buscar.oninput=()=>{
   filtro=buscar.value
   const pos=buscar.selectionStart
   pintar()
   const b2=caja.querySelector('.buscar')
   if(b2){b2.focus();if(pos!=null)b2.setSelectionRange(pos,pos)}
  }
  for(const el of caja.querySelectorAll('.autoCard'))el.onclick=()=>{autoElegidoId=el.dataset.auto;pintar()}
  const btnCod=caja.querySelector('[data-accion="codigo"]')
  if(btnCod)btnCod.onclick=()=>{cerrar();abrirCodigo()}
  for(const b of caja.querySelectorAll('.btnPedir')){
   b.onclick=()=>{
    const lot=parkings.find(x=>x.id===b.dataset.lot)
    if(lot)invocarEn(lot)
   }
  }
 }

 function abrir(){
  cerrarCodigo()
  liberar?.()
  abierto=true
  pintar()
  caja.hidden=false
 }

 function cerrar(){
  abierto=false
  caja.hidden=true
 }

 function abrirCodigo(aviso=''){
  cerrar()
  liberar?.()
  dialogoAbierto=true
  msgCodigo.textContent=aviso
  inputCodigo.value=''
  dialogo.hidden=false
  if(!telefono&&!tactil)setTimeout(()=>inputCodigo.focus(),0)
 }

 function cerrarCodigo(){
  dialogoAbierto=false
  esperandoCodigo=false
  inputCodigo.value=''
  msgCodigo.textContent=''
  dialogo.hidden=true
 }

 formCodigo.onsubmit=e=>{
  e.preventDefault()
  const codigo=inputCodigo.value.trim()
  inputCodigo.value=''
  if(!codigo){msgCodigo.textContent=tr('Introduce el código');return}
  if(!esApodoDueno(apodoActual())){
   msgCodigo.textContent=tr('Solo disponible para el propietario verificado')
   return
  }
  if(!red?.enviarDueno?.({codigo})){
   msgCodigo.textContent=tr('Conéctate al servidor para verificar el código')
   return
  }
  esperandoCodigo=true
  msgCodigo.textContent=tr('Verificando código…')
 }

 let publicarTrasVerificar=false
 function manejarRespuestaDueno(m){
  if(!m||m.t!=='dueno')return
  if(m.ok){
   verificadoDueno=true
   if(publicarTrasVerificar){publicarTrasVerificar=false;if(autoActivo)red?.publicarAutoPropio?.(autoActivo)}
   if(typeof m.token==='string'&&m.token){
    estado.tokenDueno=m.token
    guardarEstadoGaraje(estado)
   }
   if(dialogoAbierto||esperandoCodigo){
    cerrarCodigo()
    say?.(tr('Acceso confirmado: Hyundai Grandeur 2017 disponible en el garaje'))
   }
   if(abierto)pintar()
   return
  }
  publicarTrasVerificar=false
  esperandoCodigo=false
  if(m.motivo==='token'){
   verificadoDueno=false
   if(estado.tokenDueno){estado.tokenDueno='';guardarEstadoGaraje(estado)}
   if(autoActivo?.personalId===AUTO_DUENO.id)retirar()
   if(abierto)pintar()
   return
  }
  const textos={
   no_configurado:tr('El código de propietario no está configurado en el servidor'),
   cuenta:tr('Solo disponible para el propietario verificado'),
   bloqueado:tr('Demasiados intentos. Intenta más tarde'),
   codigo:Number.isInteger(m.restantes)?tr('Código incorrecto (intentos restantes: {n})',{n:m.restantes}):tr('Código incorrecto')
  }
  const aviso=textos[m.motivo]||tr('Código incorrecto')
  if(dialogoAbierto)msgCodigo.textContent=aviso
  else say?.(aviso)
 }

 function revalidarEnConexion(){
  estado=leerEstadoGaraje()
  publicarTrasVerificar=false
  let verificando=false
  if(estado.tokenDueno&&esApodoDueno(apodoActual())){
   verificando=!!red?.enviarDueno?.({token:estado.tokenDueno})
  }
  if(autoActivo){
   // Проверка владельца асинхронная: Grandeur регистрируем только после её ответа.
   if(verificando&&autoActivo.personalId===AUTO_DUENO.id)publicarTrasVerificar=true
   else red?.publicarAutoPropio?.(autoActivo)
  }
 }

 red?.alDueno?.(manejarRespuestaDueno)
 red?.alConectar?.(revalidarEnConexion)
 red?.alComando?.(texto=>{
  const t=String(texto||'').trim()
  if(/^\/car(?:\s|$)/i.test(t)){abrir();return true}
  if(/^\/owner(?:\s|$)/i.test(t)){
   const conArgs=/^\/owner\s+\S/i.test(t)
   abrirCodigo(conArgs?tr('Por seguridad, escribe el código solo en este campo oculto'):'')
   return true
  }
  return false
 })

 const api={
  abrir,cerrar,abrirCodigo,cerrarCodigo,retirar,invocarEn,tieneAuto,agregarAuto,
  limpiar(){retirar();cerrar();cerrarCodigo()},
  estado:()=>({abierto,dialogoAbierto,verificadoDueno,autoActivo,autos:autosDisponibles()})
 }
 globalThis.__garaje=api
 return api
}
