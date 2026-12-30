// Interfaz del bloqueo: una cuenta juega en una sola pestaña.
import {crearBloqueo,claveMarca} from './bloqueoPestana.js'
import {controlarEscritura,congelarCuenta} from './almacenCuenta.js'
import {tr,idioma} from './idioma.js'

const RECARGA='pavlodar.pestana.recarga'
const TOMAR='pavlodar.pestana.tomar'
let actual=null,usoPantalla=null

function leerSesion(k){
 try{const v=sessionStorage.getItem(k);sessionStorage.removeItem(k);return v?JSON.parse(v):null}catch{return null}
}

export function liberarPestana({definitivo=false}={}){
 actual?.liberar({definitivo})
 if(definitivo)controlarEscritura(()=>false)
}

function estilos(){
 if(document.getElementById('estiloPestana'))return
 const s=document.createElement('style')
 s.id='estiloPestana'
 s.textContent=`
 #otraPestana{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;background:#0b1419e8;overflow:auto;pointer-events:auto;touch-action:manipulation}
 #otraPestana *{box-sizing:border-box}
 #otraPestana .otra-caja{width:min(360px,100%);padding:18px;border:1px solid #ffffff26;border-radius:16px;background:#0c171b;color:#edf5f3;box-shadow:0 16px 48px #0009;text-align:left;overflow-wrap:anywhere}
 #otraPestana h2{font-size:19px;line-height:1.25;letter-spacing:-.02em;margin:0 0 8px;color:#fff}
 #otraPestana p{font-size:14px;line-height:1.4;margin:0 0 14px;color:#cfdbda}
 #otraPestana button{display:block;width:100%;border:0;border-radius:22px;padding:10px 14px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;background:var(--lime,#c6ff4f);color:#11201d;touch-action:manipulation}
 #otraPestana button:disabled{opacity:.65;cursor:wait}
 #otraPestana button:focus-visible{outline:2px solid #fff;outline-offset:2px}
 @media(max-height:480px){#otraPestana .otra-caja{width:min(440px,100%);padding:12px 16px}#otraPestana h2{font-size:17px;margin-bottom:5px}#otraPestana p{font-size:13px;margin-bottom:9px}}
 `
 document.head.appendChild(s)
}

let inertes=[]
function aislar(fondo){
 for(const e of document.body.children){
  if(e===fondo||e.tagName==='SCRIPT'||e.tagName==='STYLE')continue
  if(!e.inert){e.inert=true;inertes.push(e)}
 }
}
function quitarAviso(){
 document.getElementById('otraPestana')?.remove()
 for(const e of inertes)e.inert=false
 inertes=[]
}

function mostrarAviso(perfil,perdida,jugar){
 estilos()
 quitarAviso()
 const fondo=document.createElement('div')
 fondo.id='otraPestana'
 fondo.setAttribute('role','alertdialog')
 fondo.setAttribute('aria-modal','true')
 fondo.setAttribute('aria-labelledby','otraPestanaTitulo')
 fondo.setAttribute('aria-describedby','otraPestanaTexto')
 fondo.lang=idioma
 const caja=document.createElement('div');caja.className='otra-caja'
 const titulo=document.createElement('h2');titulo.id='otraPestanaTitulo'
 titulo.textContent=tr('La cuenta ya está abierta en otra pestaña')
 const texto=document.createElement('p');texto.id='otraPestanaTexto'
 texto.textContent=perdida
  ?tr('Ahora juegas con {apodo} en otra pestaña. Esta pestaña ya no guarda el progreso.',{apodo:perfil.apodo})
  :tr('Para seguir aquí con {apodo}, la otra pestaña dejará de guardar y se cargará el último progreso.',{apodo:perfil.apodo})
 const error=document.createElement('p');error.hidden=true;error.setAttribute('role','alert')
 const boton=document.createElement('button');boton.type='button';boton.id='jugarAqui'
 boton.textContent=tr('Jugar aquí')
 boton.onclick=async()=>{
  if(boton.disabled)return
  boton.disabled=true;error.hidden=true
  const r=await jugar()
  if(r===true)return
  boton.disabled=false
  error.textContent=textoFallo(r)
  error.hidden=false
 }
 caja.append(titulo,texto,error,boton)
 fondo.append(caja)
 fondo.addEventListener('click',e=>e.stopPropagation())
 document.body.append(fondo)
 try{if(document.pointerLockElement)document.exitPointerLock()}catch{}
 aislar(fondo)
 boton.focus({preventScroll:true})
 return fondo
}

function textoFallo(r){
 if(r?.error==='cuota')return tr('No hay espacio suficiente en el navegador para guardar. Libera espacio y vuelve a intentarlo.')
 if(r?.error==='bloqueado')return tr('El navegador bloqueó el almacenamiento local. Activa las cookies o datos del sitio para guardar tu cuenta.')
 return tr('No se pudo completar la operación. Vuelve a intentarlo.')
}

// Impide que el teclado y el puntero lleguen al juego mientras se muestra el aviso.
export function prepararBloqueo(){
 if(usoPantalla)return
 usoPantalla=true
 controlarEscritura(()=>actual?actual.puedeEscribir():false)
 const eventos=['keydown','keyup','keypress','pointerdown','pointerup','pointermove','mousedown','mouseup','mousemove','click','dblclick','touchstart','touchmove','touchend','wheel','contextmenu']
 for(const ev of eventos)window.addEventListener(ev,e=>{
  const fondo=document.getElementById('otraPestana')
  if(!fondo)return
  if(!fondo.contains(e.target)){
   e.stopImmediatePropagation()
   if(ev!=='pointermove'&&ev!=='mousemove'&&e.cancelable)e.preventDefault()
   if(ev==='keydown')document.getElementById('jugarAqui')?.focus({preventScroll:true})
   return
  }
  if(ev==='keydown'&&(e.key==='Tab'||e.key==='Escape')){
   e.preventDefault()
   document.getElementById('jugarAqui')?.focus({preventScroll:true})
  }
  // El botón conserva su acción predeterminada, pero el juego no recibe el evento.
  if(e.target===fondo||!(ev==='click'))e.stopPropagation()
 },{capture:true,passive:false})
}

export async function esperarPestana(perfil){
 let almacen=null
 try{almacen=globalThis.localStorage}catch{}
 const recarga=leerSesion(RECARGA)
 let tomar=leerSesion(TOMAR)
 try{
  if(history.state?.[TOMAR]){
   tomar=tomar||history.state[TOMAR]
   const h={...history.state};delete h[TOMAR]
   history.replaceState(h,'')
  }
 }catch{}

 let jugando=false
 let bloqueo=null
 let canal=null
 try{if(typeof BroadcastChannel==='function')canal=new BroadcastChannel('pavlodar-pestanas')}catch{}
 let locks=null
 try{locks=navigator.locks||null}catch{}

 const alPerder=()=>{
  congelarCuenta()
  try{
   const ayuda=document.getElementById('help'),menu=document.getElementById('menu')
   if(jugando&&ayuda?.hidden&&menu?.onclick)menu.click()
  }catch{}
  mostrarAviso(perfil,true,async()=>{
   const dato={id:perfil.id,t:Date.now()}
   try{sessionStorage.setItem(TOMAR,JSON.stringify(dato))}
   catch{
    try{history.replaceState({...(history.state||{}),[TOMAR]:dato},'')}
    catch{return {error:'bloqueado'}}
   }
   location.reload()
   return true
  })
  // Si la ciudad termina de cargar después, vuelve a aislar lo que haya cambiado.
  const re=()=>{const f=document.getElementById('otraPestana');if(f)f.querySelector('button')?.focus({preventScroll:true})}
  addEventListener('juego-listo',()=>{
   try{
    const ayuda=document.getElementById('help'),menu=document.getElementById('menu')
    if(ayuda?.hidden&&menu?.onclick)menu.click()
   }catch{}
   const f=document.getElementById('otraPestana');if(f)aislar(f)
   re()
  },{once:true})
 }

 if(!almacen){
  mostrarAviso(perfil,false,async()=>{location.reload();return true})
  return new Promise(()=>{})
 }

 bloqueo=crearBloqueo({id:perfil.id,almacen,locks,canal,alPerder})
 actual=bloqueo

 addEventListener('storage',e=>{
  if(e.key===claveMarca(perfil.id)||e.key===null)bloqueo.puedeEscribir()
 })
 addEventListener('focus',()=>bloqueo.puedeEscribir())
 addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)bloqueo.puedeEscribir()})
 addEventListener('pagehide',()=>{
  if(bloqueo.estado==='mia'){
   try{sessionStorage.setItem(RECARGA,JSON.stringify({id:perfil.id,token:bloqueo.token}))}catch{}
   bloqueo.liberar()
  }
 })

 const forzar=!!(tomar&&tomar.id===perfil.id&&Date.now()-tomar.t<60000)
 let esperarMs=0
 try{
  if(recarga&&recarga.id===perfil.id&&recarga.token===almacen.getItem(claveMarca(perfil.id)))esperarMs=1500
 }catch{}

 let r=await bloqueo.adquirir({forzar,esperarMs}).catch(()=>({error:'error'}))
 if(r===true){jugando=true;return}

 await new Promise(resolve=>{
  let inicial=true
  const jugar=async()=>{
   // Si la otra pestaña ya se cerró, basta con tomar la cuenta.
   r=await bloqueo.adquirir({forzar:false}).catch(()=>({error:'error'}))
   if(r===false)r=await bloqueo.adquirir({forzar:true}).catch(()=>({error:'error'}))
   if(r===true){
    quitarAviso()
    jugando=true
    resolve()
    return true
   }
   return r
  }
  const f=mostrarAviso(perfil,false,jugar)
  if(r&&r.error&&inicial){
   const e=f.querySelector('[role="alert"]')
   e.textContent=textoFallo(r);e.hidden=false
  }
  inicial=false
 })
}

