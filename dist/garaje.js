// Гараж и вызов личных машин (/car, кнопка телефона в HUD) + подтверждение кода владельца (/owner).
// Поддерживает одновременный вызов всех своих машин (до 5 у обычных игроков, без лимита у владельца),
// замок (L / кнопка в /car), высадку пассажиров и поиск машины на карте.
import {leerPartida,guardarPartida,apodoCuentaActiva} from './almacenCuenta.js'
import {cars,traffic,decorarGrandeur} from './cars.js'
import {quitarErtis} from './ertis.js'
import {tr} from './idioma.js'
import {marcarLugar} from './lugaresJuego.js'
import {telefono,tactil} from './telefono.js'
import {AUTO_DUENO,esApodoDueno,ordenarParkovki,elegirLugarParkovka,normalizarAutoGuardado,generarPlacaKz} from './garajeConfig.js'
import {migrarAvtopark as migrarAvtoparkBase} from './avtoparkMigracion.js'
import {PARKOVKI_PAVLODAR} from './parkovkiDatos.js'
import {primenitPokrytie} from './kraskaAvto.js'

const CLAVE_GARAJE='garaje'
export const LIMITE_AUTOS_GARAGE=5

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
   tokenDueno:typeof obj?.tokenDueno==='string'?obj.tokenDueno:'',
   vozvrat:Number.isFinite(obj?.vozvrat)&&obj.vozvrat>0?Math.floor(obj.vozvrat):0,
   zamenaAvtoparka:Array.isArray(obj?.zamenaAvtoparka)?obj.zamenaAvtoparka:[]
   ,kompensaciyaVozvrata:obj?.kompensaciyaVozvrata===true
  }
 }catch{
  return {v:2,autos:[],tokenDueno:'',vozvrat:0,zamenaAvtoparka:[]}
 }
}

const migrarAvtopark=estado=>migrarAvtoparkBase(estado,{
 leer:()=>leerPartida(CLAVE_GARAJE),
 guardar:Object.assign(e=>guardarEstadoGaraje(e),{raw:t=>guardarPartida(CLAVE_GARAJE,t)}),
})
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
 if(estado.vozvrat>0)limpio.vozvrat=Math.floor(estado.vozvrat)
 if(Array.isArray(estado.zamenaAvtoparka)&&estado.zamenaAvtoparka.length)limpio.zamenaAvtoparka=estado.zamenaAvtoparka
 if(estado.kompensaciyaVozvrata)limpio.kompensaciyaVozvrata=true
 try{const o=JSON.parse(prev);if(o&&typeof o.respaldoAvtopark==='string')limpio.respaldoAvtopark=o.respaldoAvtopark}catch{}
 if(!limpio.respaldoAvtopark&&estado.respaldoAvtopark)limpio.respaldoAvtopark=estado.respaldoAvtopark
 // Пробег и бензин личных машин лежат в том же сохранении и не должны пропадать при записи гаража.
 try{const o=JSON.parse(prev);if(o&&o.pribory&&typeof o.pribory==='object')limpio.pribory=o.pribory}catch{}
 return guardarPartida(CLAVE_GARAJE,JSON.stringify(limpio))
}

export function garaje({p,hud,say,parqueo,red,ubicarAuto,liberar,soltarAuto,activo=true,parkings=PARKOVKI_PAVLODAR}){
 if(!activo||!hud){
  return {
   abrir(){},cerrar(){},abrirCodigo(){},retirar(){},retirarTodos(){},limpiar(){},
   tieneAuto:()=>false,agregarAuto:()=>({ok:false,motivo:'inactivo'}),
   alternarCandado:()=>false,expulsarPasajeros:()=>false,buscarEnMapa:()=>false,
   obtenerAuto:()=>null,
   estado:()=>({abierto:false,verificadoDueno:false,autoActivo:null,autosActivos:[],autos:[]})
  }
 }

 let estado=leerEstadoGaraje()
 migrarAvtopark(estado)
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
  #menuGaraje{width:min(480px,94vw);max-height:min(84dvh,680px);display:flex;flex-direction:column;padding:14px 16px;gap:10px}
  #menuGaraje[hidden],#dialogoDueno[hidden]{display:none}
  #menuGaraje header,#dialogoDueno header{display:flex;justify-content:space-between;align-items:center;gap:8px}
  #menuGaraje .headAcc{display:flex;align-items:center;gap:6px}
  #menuGaraje h3,#dialogoDueno h3{margin:0;font-size:17px;color:#9fe6ff;display:flex;align-items:center;gap:7px}
  #menuGaraje .cerrar,#dialogoDueno .cerrar{width:32px;height:32px;border-radius:50%;background:#ffffff1c;color:#fff;font-size:20px;line-height:1}
  #menuGaraje .bloque{display:flex;flex-direction:column;gap:6px}
  #menuGaraje .titulo{font-size:11px;letter-spacing:.09em;text-transform:uppercase;color:#9eb5bc}
  #menuGaraje .vacio{padding:10px 12px;border-radius:12px;background:#ffffff0d;color:#c7d8dd;font-size:13px}
  #menuGaraje .autosLista{display:flex;flex-direction:column;gap:6px;max-height:34dvh;overflow:auto;padding-right:2px}
  #menuGaraje .autoCard{display:flex;flex-direction:column;gap:6px;padding:9px 11px;border-radius:12px;
   background:#14252d;border:1px solid #4fc3ff55;cursor:pointer}
  #menuGaraje .autoCard.activo{border-color:#72f0b4;background:#163137}
  #menuGaraje .autoCard .arriba{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
  #menuGaraje .autoCard b{display:block;font-size:14px;color:#fff}
  #menuGaraje .autoCard small{display:block;font-size:12px;color:#a9c4cc;margin-top:2px}
  #menuGaraje .badgeAct{font-size:11px;padding:2px 7px;border-radius:999px;background:#59d49928;color:#72f0b4;white-space:nowrap;font-weight:600}
  #menuGaraje .placaKz{display:inline-block;margin-top:4px;padding:1px 7px;border-radius:5px;background:#f4f6f2;color:#14171a;
   border:1px solid #1c2226;font:700 11px/1.35 monospace;letter-spacing:.04em}
  #menuGaraje .autoBtns{display:flex;flex-wrap:wrap;gap:5px}
  #menuGaraje .btnMini{padding:5px 9px;border-radius:11px;background:#ffffff1a;color:#e6f4f8;font-size:11.5px;font-weight:600;white-space:nowrap}
  #menuGaraje .btnMini.ok{background:#59d499;color:#082015}
  #menuGaraje .btnMini.peligro{background:#ff6b6b2e;color:#ffb4b4}
  #menuGaraje .btnMini.cerrado{background:#f59e0b33;color:#fde68a}
  #menuGaraje .btnSec{padding:6px 11px;border-radius:14px;background:#ffffff1c;color:#d8f2ff;font-size:12px;font-weight:600;align-self:flex-start}
  #menuGaraje .btnTodo{padding:5px 10px;border-radius:13px;background:#ff6b6b2e;color:#ffb4b4;font-size:11.5px;font-weight:600;white-space:nowrap}
  #menuGaraje .buscar{width:100%;box-sizing:border-box;padding:7px 11px;border-radius:11px;border:1px solid #ffffff28;
   background:#081115;color:#fff;font:inherit;font-size:13px;outline:none}
  #menuGaraje .buscar:focus,#dialogoDueno input:focus{border-color:#4fc3ff}
  #menuGaraje .lista{overflow:auto;display:flex;flex-direction:column;gap:6px;max-height:28dvh;padding-right:2px}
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
   #menuGaraje{width:min(450px,96vw);padding:12px 13px;font-size:13px}
   #menuGaraje .buscar,#dialogoDueno input{font-size:16px}
   #menuGaraje .btnPedir,#menuGaraje .btnMini{padding:7px 11px}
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
 hud.appendChild(caja)

 const dialogo=document.createElement('div')
 dialogo.id='dialogoDueno'
 dialogo.setAttribute('role','dialog')
 dialogo.setAttribute('aria-modal','true')
 dialogo.hidden=true
 dialogo.innerHTML=`
  <header>
   <h3>${esc(tr('Código de propietario'))}</h3>
   <button type="button" class="cerrar" aria-label="${esc(tr('Cerrar'))}">×</button>
  </header>
  <p>${esc(tr('Introduce el código secreto para desbloquear tu vehículo personal'))}</p>
  <form>
   <input type="password" autocomplete="off" spellcheck="false" placeholder="${esc(tr('Código secreto'))}">
   <div class="estadoMsg"></div>
   <div class="acciones">
    <button type="button" class="btnCancel">${esc(tr('Cancelar'))}</button>
    <button type="submit" class="btnOk">${esc(tr('Confirmar'))}</button>
   </div>
  </form>
 `
 hud.appendChild(dialogo)
 const formCodigo=dialogo.querySelector('form')
 const inputCodigo=dialogo.querySelector('input')
 const msgCodigo=dialogo.querySelector('.estadoMsg')
 dialogo.querySelector('.cerrar').onclick=cerrarCodigo
 dialogo.querySelector('.btnCancel').onclick=cerrarCodigo

 function apodoActual(){
  return apodoCuentaActiva()
 }

 const autosActivos=new Map()

 function esDuenoVerificado(){
  return verificadoDueno&&esApodoDueno(apodoActual())
 }

 function autosDisponibles(){
  const lista=[]
  if(esDuenoVerificado())lista.push(AUTO_DUENO)
  for(const a of estado.autos)if(a&&a.id!==AUTO_DUENO.id)lista.push(a)
  return lista
 }

 function sincronizarAutoActivo(){
  if(autoActivo&&autoActivo.personalId&&autosActivos.get(autoActivo.personalId)===autoActivo)return
  autoActivo=autosActivos.values().next().value||null
 }

 function elegirLugarLibre(lot,ocupados){
  const spot=elegirLugarParkovka(lot,ocupados)
  const heading=Number.isFinite(spot.heading)?spot.heading:0
  const libre=(x,z)=>!ocupados.some(c=>c&&Math.hypot((c.x??1e9)-x,(c.z??1e9)-z)<2.6)
  if(libre(spot.x,spot.z))return {x:spot.x,z:spot.z,heading}
  // Если все штатные места парковки заняты другими нашими машинами — ставим рядом без наложения.
  const rx=Math.cos(heading),rz=Math.sin(heading)
  const fx=Math.sin(heading),fz=-Math.cos(heading)
  const pasos=[[3.2,0],[-3.2,0],[6.4,0],[-6.4,0],[0,-5.6],[3.2,-5.6],[-3.2,-5.6],[9.6,0],[-9.6,0]]
  for(const [lat,lon] of pasos){
   const nx=spot.x+rx*lat+fx*lon,nz=spot.z+rz*lat+fz*lon
   if(libre(nx,nz))return {x:nx,z:nz,heading}
  }
  return {x:spot.x,z:spot.z,heading}
 }

 function retirarUno(id,{notificar=true}={}){
  const q=autosActivos.get(id)
  if(!q)return false
  autosActivos.delete(id)
  if(autoActivo===q)autoActivo=null
  sincronizarAutoActivo()
  soltarAuto?.(q)
  decorarGrandeur(q,false)
  if(typeof quitarErtis==='function')quitarErtis(q)
  q.deGaraje=false
  q.personalId=null
  q.rendimiento=null
  q.cerrado=false
  q.parpadeoHasta=0
  parqueo?.quitar?.(q)
  if(notificar)red?.retirarAutoPropio?.(id)
  return true
 }

 function retirarTodos(){
  if(!autosActivos.size){autoActivo=null;return}
  for(const id of [...autosActivos.keys()])retirarUno(id,{notificar:false})
  autoActivo=null
  red?.retirarAutoPropio?.()
 }

 function retirar(id=null){
  if(id)return retirarUno(id,{notificar:true})
  retirarTodos()
  return true
 }

 function invocarEn(lot,autoId=null){
  const disponibles=autosDisponibles()
  const elegido=autoId||autoElegidoId
  const auto=disponibles.find(a=>a.id===elegido)||disponibles[0]
  if(!auto){say?.(tr('No tienes vehículos en el garaje'));return false}
  if(auto.id===AUTO_DUENO.id&&!esDuenoVerificado()){
   say?.(tr('Solo disponible para el propietario verificado'))
   return false
  }
  let q=autosActivos.get(auto.id)||null
  if(!q&&!esDuenoVerificado()&&autosActivos.size>=LIMITE_AUTOS_GARAGE){
   say?.(tr('Límite de vehículos simultáneos alcanzado ({n})',{n:LIMITE_AUTOS_GARAGE}))
   return false
  }
  const ocupados=[...cars,...traffic].filter(c=>c&&c!==q&&c.obj?.visible!==false)
  const spot=elegirLugarLibre(lot,ocupados)
  const heading=spot.heading

  if(!q){
   q=parqueo?.prestar?.({modelo:auto.base,color:auto.color,placa:auto.placa,taxi:false,publico:false})
   if(!q){say?.(tr('No hay vehículos disponibles ahora mismo. Intenta en un momento.'));return false}
   q.cerrado=false
  }else if(p.seat===q){
   soltarAuto?.(q)
  }

  q.deGaraje=true
  q.personalId=auto.id
  q.pokrytie=auto.pokrytie==='mat'?'mat':'glynec'
  primenitPokrytie(q)
  q.rendimiento=auto.rendimiento||null
  q.salud=100;q.desplazado=false;q.tomado=false;q.apoyo=0;q.vuelco=null;q.bahia=false;q.inclinacionVial=undefined;q.contacto=0
  decorarGrandeur(q,auto.id===AUTO_DUENO.id)
  if(ubicarAuto)ubicarAuto(q,spot.x,spot.z,heading)
  else{q.x=spot.x;q.z=spot.z;q.a=heading}
  q.obj.visible=true
  autosActivos.set(auto.id,q)
  autoActivo=q
  autoElegidoId=auto.id
  publicarTrasVerificar=false
  red?.publicarAutoPropio?.(q)

  marcarLugar({id:lot.id,nombre:lot.nombre,direccion:lot.direccion,x:spot.x,z:spot.z})
  say?.(tr('{auto} entregada en {lugar} ({direccion})',{auto:auto.nombre,lugar:lot.nombre,direccion:lot.direccion}))
  if(abierto)pintar()
  return true
 }

 function tieneAuto(id){
  return estado.autos.some(a=>a&&a.id===id)
 }

 function entregarAutoEn(auto,entrega){
  if(!auto||!entrega)return null
  let q=autosActivos.get(auto.id)||null
  if(!q&&!esDuenoVerificado()&&autosActivos.size>=LIMITE_AUTOS_GARAGE){
   const primero=autosActivos.keys().next().value
   if(primero)retirarUno(primero,{notificar:true})
  }
  if(!q){
   q=parqueo?.prestar?.({modelo:auto.base,color:auto.color,placa:auto.placa,taxi:false,publico:false})
   if(!q)return null
   q.cerrado=false
  }else if(p.seat===q){
   soltarAuto?.(q)
  }
  q.deGaraje=true
  q.personalId=auto.id
  q.pokrytie=auto.pokrytie==='mat'?'mat':'glynec'
  primenitPokrytie(q)
  q.rendimiento=auto.rendimiento||null
  q.salud=100;q.desplazado=false;q.tomado=false;q.apoyo=0;q.vuelco=null;q.bahia=false;q.inclinacionVial=undefined;q.contacto=0
  decorarGrandeur(q,false)
  const heading=Number.isFinite(entrega.heading)?entrega.heading:0
  if(ubicarAuto)ubicarAuto(q,entrega.x,entrega.z,heading)
  else{q.x=entrega.x;q.z=entrega.z;q.a=heading}
  q.obj.visible=true
  autosActivos.set(auto.id,q)
  autoActivo=q
  publicarTrasVerificar=false
  red?.publicarAutoPropio?.(q)
  return q
 }

 function agregarAuto(spec,entrega=null){
  if(!spec||!spec.id||spec.id===AUTO_DUENO.id)return {ok:false,motivo:'invalido'}
  if(tieneAuto(spec.id))return {ok:false,motivo:'ya_tiene'}
  const placa=generarPlacaKz(apodoActual()+':'+spec.id)
  const entrada=normalizarAutoGuardado({...spec,placa,compradoEn:new Date().toISOString(),pokrytie:spec.pokrytie==='mat'?'mat':'glynec'})
  if(!entrada)return {ok:false,motivo:'invalido'}
  const q=entrega?entregarAutoEn(entrada,entrega):null
  if(entrega&&!q)return {ok:false,motivo:'sin_cupo'}
  estado.autos.push(entrada)
  guardarEstadoGaraje(estado)
  autoElegidoId=entrada.id
  if(abierto)pintar()
  return {ok:true,auto:entrada,q}
 }

 function obtenerAuto(cid=null){
  if(cid)return autosActivos.get(cid)||null
  return autoActivo
 }

 function alternarCandado(id=null){
  let q=null
  if(id){
   q=autosActivos.get(id)||null
  }else if(p.seat?.deGaraje&&p.seat.personalId&&autosActivos.get(p.seat.personalId)===p.seat){
   q=p.seat
  }else if(!p.seat){
   let mejor=null,dist=12
   for(const c of autosActivos.values()){
    const d=Math.hypot((c.x??1e9)-p.x,(c.z??1e9)-p.z)
    if(d<=dist){dist=d;mejor=c}
   }
   q=mejor
  }else if(p.seat?.deGarajeAjeno||p.seat?.pasajeroOnline){
   say?.(tr('Solo el propietario puede bloquear este vehículo'))
   return true
  }
  if(!q)return false
  q.cerrado=!q.cerrado
  q.parpadeoHasta=(typeof performance!=='undefined'?performance.now():Date.now())+900
  red?.fijarCandadoAutoPropio?.(q.personalId,q.cerrado)
  say?.(q.cerrado?'🔒 '+tr('Vehículo cerrado'):'🔓 '+tr('Vehículo abierto'))
  if(abierto)pintar()
  return true
 }

 function expulsarPasajeros(id){
  const q=autosActivos.get(id)
  if(!q)return false
  const n=red?.ocupantesAutoPropio?.(id)||0
  if(!red?.expulsarAutoPropio?.(id)||n<=0){
   say?.(tr('No hay pasajeros en este vehículo'))
   return false
  }
  say?.(tr('Pasajeros expulsados'))
  if(abierto)pintar()
  return true
 }

 function buscarEnMapa(id){
  const q=autosActivos.get(id)
  if(!q)return false
  const auto=autosDisponibles().find(a=>a.id===id)
  const pos=red?.poseAutoPropio?.(id)||{x:q.x,z:q.z}
  const dist=Math.hypot(pos.x-p.x,pos.z-p.z)
  marcarLugar({id:'garaje-'+id,nombre:auto?.nombre||tr('Mi vehículo'),direccion:auto?.placa||'',x:pos.x,z:pos.z})
  say?.(tr('{auto} marcada en el mapa · {dist}',{auto:auto?.nombre||tr('Mi vehículo'),dist:formatoDistancia(dist)}))
  cerrar()
  return true
 }

 // Забрать накопленный возврат за снятые с продажи машины (один раз: после выдачи обнуляется).
 function zabratVozvrat(){
  const v=Math.floor(estado.vozvrat||0)
  if(!(v>0))return 0
  estado.vozvrat=0
  guardarEstadoGaraje(estado)
  return v
 }

 function pintar(){
  const disponibles=autosDisponibles()
  if(!disponibles.some(a=>a.id===autoElegidoId))autoElegidoId=disponibles[0]?.id||''
  const ordenadas=ordenarParkovki(parkings,p.x,p.z)
  const qFiltro=filtro.trim().toLowerCase()
  const filtradas=qFiltro
   ?ordenadas.filter(l=>l.nombre.toLowerCase().includes(qFiltro)||l.direccion.toLowerCase().includes(qFiltro))
   :ordenadas

  const puedePedirCodigo=esApodoDueno(apodoActual())&&!verificadoDueno
  const limiteTxt=esDuenoVerificado()
   ?autosActivos.size+' '+tr('en calle')
   :autosActivos.size+'/'+LIMITE_AUTOS_GARAGE
  const autosHtml=disponibles.length
   ?'<div class="autosLista">'+disponibles.map(a=>{
    const q=autosActivos.get(a.id)||null
    const activa=!!q
    const seleccionada=a.id===autoElegidoId
    const bloqueada=!!q?.cerrado
    const ocup=activa?(red?.ocupantesAutoPropio?.(a.id)||0):0
    const specs=a.motor?esc(a.motor)+' · '+esc(tr('Máx. {v} km/h',{v:a.velMaxKm||150})):esc(tr('Máx. {v} km/h',{v:a.velMaxKm||350}))
    const botones=activa
     ?`<button type="button" class="btnMini peligro" data-act="retirar" data-id="${esc(a.id)}">${esc(tr('Retirar'))}</button>
       <button type="button" class="btnMini ${bloqueada?'cerrado':''}" data-act="candado" data-id="${esc(a.id)}">${bloqueada?'🔒 '+esc(tr('Abrir')):'🔓 '+esc(tr('Cerrar'))}</button>
       <button type="button" class="btnMini" data-act="buscar" data-id="${esc(a.id)}">📍 ${esc(tr('Encontrar'))}</button>
       ${ocup>0?`<button type="button" class="btnMini peligro" data-act="expulsar" data-id="${esc(a.id)}">${esc(tr('Expulsar'))} (${ocup})</button>`:''}`
     :`<button type="button" class="btnMini ok" data-act="invocar" data-id="${esc(a.id)}">${esc(tr('Llamar'))}</button>`
    return `<div class="autoCard ${seleccionada?'activo':''}" data-auto="${esc(a.id)}">
     <div class="arriba">
      <div>
       <b>${esc(a.nombre)}</b>
       <small>${specs}</small>
       ${a.placa?`<span class="placaKz">KZ ${esc(a.placa)}</span>`:''}
      </div>
      ${activa?`<span class="badgeAct">${bloqueada?'🔒 ':'🔓 '}${esc(tr('En calle'))}</span>`:''}
     </div>
     <div class="autoBtns">${botones}</div>
    </div>`
   }).join('')+'</div>'
   :`<div class="vacio">${esc(tr('Tu garaje está vacío. Cuando compres vehículos, aparecerán aquí.'))}</div>`

  const botonCodigo=puedePedirCodigo
   ?`<button type="button" class="btnSec" data-accion="codigo">${esc(tr('Confirmar código de propietario'))}</button>`
   :''

  const botonTodo=autosActivos.size>0
   ?`<button type="button" class="btnTodo" data-accion="retirarTodos">${esc(tr('Retirar todos'))}</button>`
   :''

  const filasHtml=filtradas.map(l=>`
   <div class="fila">
    <div>
     <b>${esc(l.nombre)}</b>
     <small>${esc(l.direccion)} · ${esc(formatoDistancia(l.dist))}</small>
    </div>
    <button type="button" class="btnPedir" data-lot="${esc(l.id)}" ${disponibles.length?'':'disabled'}>${esc(tr('Llamar'))}</button>
   </div>
  `).join('')

  caja.innerHTML=`
   <header>
    <h3>📱 ${esc(tr('Garaje'))}</h3>
    <div class="headAcc">
     ${botonTodo}
     <button type="button" class="cerrar" aria-label="${esc(tr('Cerrar'))}">×</button>
    </div>
   </header>
   <div class="bloque">
    <div class="titulo">${esc(tr('Mis vehículos'))} (${esc(limiteTxt)})</div>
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
  const btnTodo=caja.querySelector('[data-accion="retirarTodos"]')
  if(btnTodo)btnTodo.onclick=()=>{retirarTodos();say?.(tr('Todos los vehículos retirados'));pintar()}
  const buscar=caja.querySelector('.buscar')
  buscar.oninput=()=>{
   filtro=buscar.value
   const pos=buscar.selectionStart
   pintar()
   const b2=caja.querySelector('.buscar')
   if(b2){b2.focus();if(pos!=null)b2.setSelectionRange(pos,pos)}
  }
  for(const el of caja.querySelectorAll('.autoCard'))el.onclick=e=>{
   if(e.target.closest('button'))return
   autoElegidoId=el.dataset.auto;pintar()
  }
  for(const b of caja.querySelectorAll('.autoBtns button')){
   b.onclick=e=>{
    e.stopPropagation()
    const id=b.dataset.id,act=b.dataset.act
    if(act==='invocar'){const cerca=ordenadas[0];if(cerca)invocarEn(cerca,id)}
    else if(act==='retirar'){retirarUno(id,{notificar:true});pintar()}
    else if(act==='candado'){alternarCandado(id)}
    else if(act==='buscar'){buscarEnMapa(id)}
    else if(act==='expulsar'){expulsarPasajeros(id)}
   }
  }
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
   if(publicarTrasVerificar){
    publicarTrasVerificar=false
    const qDueno=autosActivos.get(AUTO_DUENO.id)
    if(qDueno)red?.publicarAutoPropio?.(qDueno)
   }
   if(typeof m.token==='string'&&m.token){
    estado.tokenDueno=m.token
    guardarEstadoGaraje(estado)
   }
   if(dialogoAbierto||esperandoCodigo){
    cerrarCodigo()
    say?.(tr('Propietario verificado: Hyundai Grandeur disponible en el garaje'))
    abrir()
   }else if(abierto){
    pintar()
   }
   return
  }
  esperandoCodigo=false
  if(m.revalidado){
   verificadoDueno=false
   publicarTrasVerificar=false
   if(estado.tokenDueno){
    estado.tokenDueno=''
    guardarEstadoGaraje(estado)
   }
   if(abierto)pintar()
   return
  }
  const mapa={
   bloqueado:tr('Demasiados intentos. Espera unos minutos.'),
   no_dueno:tr('Solo disponible para el propietario verificado'),
   no_configurado:tr('Código no configurado en el servidor'),
   incorrecto:tr('Código incorrecto'),
  }
  msgCodigo.textContent=mapa[m.motivo]||tr('Código incorrecto')
 }

 function revalidarEnConexion(){
  estado=leerEstadoGaraje()
  migrarAvtopark(estado)
  publicarTrasVerificar=false
  let verificando=false
  if(estado.tokenDueno&&esApodoDueno(apodoActual())){
   verificando=!!red?.enviarDueno?.({token:estado.tokenDueno})
  }
  for(const [id,q] of autosActivos){
   // Проверка владельца асинхронная: Grandeur регистрируем только после её ответа.
   if(verificando&&id===AUTO_DUENO.id)publicarTrasVerificar=true
   else red?.publicarAutoPropio?.(q)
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
  abrir,cerrar,abrirCodigo,cerrarCodigo,retirar,retirarTodos,invocarEn,tieneAuto,agregarAuto,
  alternarCandado,expulsarPasajeros,buscarEnMapa,obtenerAuto,zabratVozvrat,
  limpiar(){retirarTodos();cerrar();cerrarCodigo()},
  estado:()=>({abierto,dialogoAbierto,verificadoDueno,autoActivo,autosActivos:[...autosActivos.values()],autos:autosDisponibles()})
 }
 globalThis.__garaje=api
 return api
}
