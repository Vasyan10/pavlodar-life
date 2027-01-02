// Pantalla de inicio de sesión y registro local, precarga del mapa en segundo plano
// y control de cuenta en el menú de pausa. Sólo habla con la interfaz de cuentas.js.

import {cuentas} from './cuentas.js'
import {activarModoLegado} from './almacenCuenta.js'
import {prepararBloqueo,esperarPestana,liberarPestana} from './pestanaCuenta.js'
import {tr} from './idioma.js'

const ESTILO_ID='estiloCuenta'

function inyectarEstilos(){
 if(document.getElementById(ESTILO_ID))return
 const st=document.createElement('style')
 st.id=ESTILO_ID
 st.textContent=`
  #loading.con-cuenta{
   display:flex;flex-direction:column;justify-content:center;align-items:center;
   overflow-y:auto;overflow-x:hidden;
   padding:max(14px,env(safe-area-inset-top)) 12px max(16px,env(safe-area-inset-bottom));
   box-sizing:border-box;gap:10px
  }
  #loading.con-cuenta #portada{position:fixed;pointer-events:none;filter:brightness(.72)}
  #loading.con-cuenta #letrero{opacity:.15}
  #loading.con-cuenta #cargando{
   position:relative;inset:auto;z-index:2;width:min(760px,100%);
   justify-content:center;align-items:center;gap:10px 22px;
   margin-top:0;padding:6px 12px 10px;background:none;text-align:center
  }
  #loading.con-cuenta #avance{display:none}
  #cuentaCaja{
   position:relative;z-index:3;width:min(420px,100%);max-width:100%;box-sizing:border-box;
   background:#0c171be8;border:1px solid #ffffff26;border-radius:20px;
   padding:18px 18px 16px;color:#edf5f3;box-shadow:0 16px 48px #0009;
   backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
   text-align:left;font-size:14px;line-height:1.4
  }
  #cuentaCaja *{box-sizing:border-box}
  #cuentaCaja{background:rgba(8,17,25,.85);border:1px solid rgba(255,255,255,.19);border-radius:22px;padding:28px;box-shadow:0 24px 80px #0009}
  .pl-choice-title{font-size:28px;letter-spacing:-.04em;margin:0 0 10px;color:white}
  .pl-other{display:block;width:100%;margin-top:10px;padding:12px;border:1px solid #ffffff40;border-radius:24px;background:#ffffff10;color:white;font:inherit;font-weight:650;cursor:pointer}
  .pl-other:hover{background:#ffffff22}
  #cuentaCaja .cuenta-nota{margin-bottom:18px}

  .cuenta-cab{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
  .cuenta-cab h2{margin:0;font-size:20px;letter-spacing:-.02em;color:#fff}
  .cuenta-fondo{font-size:12px;color:#9fc0ba;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52%}
  .cuenta-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#071013;padding:4px;border-radius:13px;margin-bottom:12px}
  .cuenta-tabs button{
   border:0;border-radius:10px;padding:9px 10px;font:inherit;font-weight:650;font-size:14px;
   background:transparent;color:#b7c9c5;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis
  }
  .cuenta-tabs button[aria-selected="true"]{background:var(--lime,#c6ff4f);color:#12201d}
  .cuenta-aviso{
   margin:0 0 11px;padding:9px 11px;border-radius:11px;font-size:12.5px;line-height:1.4;
   background:#173238;border:1px solid #53c7d844;color:#d6f5fa
  }
  .cuenta-aviso.alerta{background:#342511;border-color:#ffbe5555;color:#ffe6b8}
  .cuenta-error{
   margin:0 0 11px;padding:9px 11px;border-radius:11px;font-size:13px;line-height:1.38;
   background:#3d161b;border:1px solid #ff6b7a66;color:#ffd8dc
  }
  .cuenta-form{display:flex;flex-direction:column;gap:10px}
  .cuenta-fila{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .cuenta-campo{display:flex;flex-direction:column;gap:4px;min-width:0}
  .cuenta-campo label{font-size:12.5px;font-weight:600;color:#cbe0dc}
  .cuenta-entrada{position:relative;display:flex;align-items:center}
  .cuenta-campo input{
   width:100%;min-width:0;padding:10px 12px;border-radius:11px;
   border:1px solid #ffffff30;background:#081215;color:#fff;font:inherit;font-size:15px
  }
  .cuenta-campo input:focus{outline:2px solid var(--lime,#c6ff4f);outline-offset:1px;border-color:transparent}
  .cuenta-entrada input{padding-right:42px}
  .cuenta-ver{
   position:absolute;right:5px;top:50%;transform:translateY(-50%);
   border:0;background:transparent;color:#b5cbc6;cursor:pointer;
   padding:5px 7px;border-radius:8px;font-size:12px;font-weight:650
  }
  .cuenta-ver:hover{color:#fff;background:#ffffff18}
  .cuenta-check{display:flex;align-items:center;gap:8px;font-size:13px;color:#d6e5e2;cursor:pointer;user-select:none}
  .cuenta-check input{width:17px;height:17px;margin:0;accent-color:var(--lime,#c6ff4f);flex:0 0 auto}
  .cuenta-enviar{
   width:100%;padding:11px 16px;border:0;border-radius:24px;margin-top:2px;
   background:var(--lime,#c6ff4f);color:#11201d;font:inherit;font-size:15px;font-weight:750;
   cursor:pointer
  }
  .cuenta-enviar:disabled{opacity:.65;cursor:wait}
  .cuenta-nota{margin:4px 0 0;font-size:12px;line-height:1.4;color:#a9bfba}
  #cuentaPausa{
   display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
   margin:12px 0 2px;padding:10px 12px;border-radius:14px;
   background:#0b1517;border:1px solid #ffffff22;font-size:13.5px
  }
  #cuentaPausa b{color:var(--lime,#c6ff4f);word-break:break-word}
  #cuentaSalir{
   border:0;border-radius:18px;padding:7px 13px;background:#3c2327;color:#ffd8dc;
   font:inherit;font-size:13px;font-weight:650;cursor:pointer
  }
  #cuentaSalir:hover{background:#522a30}
  @media(max-width:460px){
   #cuentaCaja{padding:14px 13px 13px;border-radius:16px}
   .cuenta-fila{grid-template-columns:1fr}
   .cuenta-campo input{font-size:16px;padding:9px 11px}
   .cuenta-cab h2{font-size:18px}
  }
  @media(max-height:480px){
   #loading.con-cuenta{justify-content:flex-start;padding-top:10px;gap:8px}
   #cuentaCaja{width:min(620px,100%);padding:12px 14px}
   .cuenta-fila{grid-template-columns:1fr 1fr}
   .cuenta-form{gap:7px}
   .cuenta-campo input{padding:7px 10px;font-size:15px}
   .cuenta-aviso,.cuenta-error{padding:7px 9px;margin-bottom:7px;font-size:12px}
   .cuenta-tabs{margin-bottom:8px}
   .cuenta-tabs button{padding:7px 8px;font-size:13px}
   .cuenta-enviar{padding:9px 14px;font-size:14px}
  }
  /* Teléfono en horizontal: el registro (apodo, nombre, apellido, dos contraseñas,
     aviso y botón) debe caber sin desplazarse, p. ej. 844×390 o 740×360. */
  @media(max-height:480px) and (min-width:600px){
   #loading.con-cuenta{padding-top:6px;padding-bottom:6px;gap:6px}
   #cuentaCaja{width:min(800px,100%);padding:8px 14px 10px}
   .cuenta-cab{margin-bottom:6px}
   .cuenta-cab h2{font-size:18px}
   .cuenta-tabs{margin-bottom:6px}
   .cuenta-tabs button{padding:5px 8px}
   .cuenta-aviso,.cuenta-error{padding:5px 9px;margin-bottom:6px;line-height:1.3}
   .cuenta-form:has(#cuentaClave2){
    display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px 10px;align-items:end
   }
   .cuenta-form:has(#cuentaClave2)>.cuenta-fila{display:contents}
   .cuenta-form:has(#cuentaClave2) .cuenta-campo{gap:2px}
   .cuenta-form:has(#cuentaClave2) .cuenta-campo input{padding:5px 10px}
   .cuenta-form:has(#cuentaClave2)>.cuenta-aviso.alerta{grid-column:1/-1;margin:0}
   .cuenta-form:has(#cuentaClave2)>.cuenta-check{grid-column:1/3;align-self:center}
   .cuenta-form:has(#cuentaClave2)>.cuenta-enviar{grid-column:3;margin-top:0;padding:8px 14px}
  }
 `
 document.head.appendChild(st)
}

function precargarCiudad(onEstado){
 onEstado(tr('Cargando ciudad en segundo plano…'))
 try{
  for(const mod of ['./three.module.min.js','./ciudad.js']){
   if(!document.querySelector(`link[rel="modulepreload"][href="${mod}"]`)){
    const l=document.createElement('link')
    l.rel='modulepreload';l.href=mod
    document.head.appendChild(l)
   }
  }
 }catch{}
 const activos=['./pavlodar/manifest.json','./pavlodar/atlas.bin']
 Promise.allSettled(activos.map(u=>fetch(u,{cache:'force-cache'}).then(r=>r.ok?r.arrayBuffer():null)))
  .then(res=>{
   const ok=res.some(r=>r.status==='fulfilled'&&r.value)
   onEstado(ok?tr('Ciudad lista para iniciar'):tr('Preparando ciudad…'))
  })
  .catch(()=>onEstado(tr('Preparando ciudad…')))
}

function textoError(codigo,esperaMs){
 switch(codigo){
  case 'credenciales':return tr('Apodo o contraseña incorrectos.')
  case 'apodo_ocupado':return tr('Ese apodo ya está ocupado en este navegador.')
  case 'apodo_longitud':return tr('El apodo debe tener entre 3 y 20 caracteres.')
  case 'apodo_caracteres':return tr('El apodo sólo admite letras, números, guion y guion bajo.')
  case 'nombre_longitud':return tr('Escribe tu nombre y apellido (hasta 40 caracteres).')
  case 'nombre_caracteres':return tr('Nombre y apellido sólo admiten letras, espacios y guiones.')
  case 'clave_corta':return tr('La contraseña debe tener al menos 8 caracteres.')
  case 'clave_debil':return tr('La contraseña debe incluir al menos una letra y un número.')
  case 'claves_distintas':return tr('Las contraseñas no coinciden.')
  case 'bloqueado':return tr('El navegador bloqueó el almacenamiento local. Activa las cookies o datos del sitio para guardar tu cuenta.')
  case 'cuota':return tr('No hay espacio suficiente en el navegador para guardar. Libera espacio y vuelve a intentarlo.')
  case 'sin_webcrypto':return tr('Este navegador no permite proteger contraseñas en esta conexión. Abre el juego por HTTPS o localhost.')
  case 'espera':{
   const s=Math.max(1,Math.ceil((esperaMs||1000)/1000))
   return tr('Demasiados intentos. Espera {s} s y vuelve a intentarlo.',{s})
  }
  default:return tr('No se pudo completar la operación. Vuelve a intentarlo.')
 }
}

function instalarAvisoAlmacen(){
 addEventListener('cuenta-error-almacen',e=>{
  const msg=textoError(e?.detail?.codigo||'cuota')
  const toast=document.getElementById('toast')
  if(toast){
   toast.textContent=msg
   toast.classList.add('on')
   setTimeout(()=>toast.classList.remove('on'),6000)
  }
 })
}

export function montarCuentaEnPausa(perfil,servicio=cuentas){
 const panel=document.getElementById('panel')
 if(!panel||!perfil)return
 document.getElementById('cuentaPausa')?.remove()
 const caja=document.createElement('div')
 caja.id='cuentaPausa'
 const info=document.createElement('span')
 info.append(document.createTextNode(tr('Cuenta')+': '))
 const nick=document.createElement('b')
 nick.textContent=perfil.apodo
 info.append(nick)
 const salir=document.createElement('button')
 salir.id='cuentaSalir'
 salir.type='button'
 salir.textContent=tr('Cerrar sesión')
 salir.onclick=async()=>{
  salir.disabled=true
  await servicio.cerrarSesion()
  liberarPestana({definitivo:true})
  location.reload()
 }
 caja.append(info,salir)
 const reloj=document.getElementById('reloj')
 if(reloj)reloj.before(caja)
 else panel.append(caja)
}

export async function prepararCuenta(servicio=cuentas){
 const opciones=new URLSearchParams(location.search)
 // ?mapa=bogota y enlaces de prueba automatizada (?prueba=...) abren sin pantalla de cuenta.
 if(opciones.get('mapa')==='bogota'||opciones.has('prueba')){
  activarModoLegado()
  return {modo:'legado',perfil:null}
 }

 inyectarEstilos()
 instalarAvisoAlmacen()
 prepararBloqueo()

 const activa=await servicio.sesionActual()
 if(activa){
  const continuar=await new Promise(resolve=>{
   const loading=document.getElementById('loading'), cargando=document.getElementById('cargando')
   loading.classList.add('con-cuenta')
   const caja=document.createElement('section');caja.id='cuentaCaja';caja.setAttribute('aria-label','Выбор аккаунта')
   const lang=document.documentElement.lang
   const words={ru:['С возвращением','Продолжить как','Другой или новый аккаунт','Ваш прогресс сохранён в этом браузере'],kk:['Қайта оралдыңыз','Жалғастыру','Басқа немесе жаңа аккаунт','Прогресс осы браузерде сақталған'],en:['Welcome back','Continue as','Another or new account','Your progress is saved in this browser'],es:['Bienvenido','Continuar como','Otra cuenta o crear una','Tu progreso está guardado en este navegador']}[lang]||null
   const t=words||['С возвращением','Продолжить как','Другой или новый аккаунт','Ваш прогресс сохранён в этом браузере']
   const title=document.createElement('h2');title.className='pl-choice-title';title.textContent=t[0]
   const note=document.createElement('p');note.className='cuenta-nota';note.textContent=t[3]
   const btn=document.createElement('button');btn.type='button';btn.className='cuenta-enviar';btn.textContent=t[1]+' '+activa.apodo
   const otro=document.createElement('button');otro.type='button';otro.className='pl-other';otro.textContent=t[2]
   btn.onclick=()=>{caja.remove();loading.classList.remove('con-cuenta');resolve(true)}
   otro.onclick=()=>{caja.remove();resolve(false)}
   caja.append(title,note,btn,otro);loading.insertBefore(caja,cargando)
  })
  if(continuar){
   await esperarPestana(activa)
   montarCuentaEnPausa(activa,servicio)
   return {modo:'cuenta',perfil:activa}
  }
  await servicio.cerrarSesion()
 }

 return new Promise(resolve=>{
  const loading=document.getElementById('loading')
  const cargando=document.getElementById('cargando')
  loading.classList.add('con-cuenta')

  const caja=document.createElement('section')
  caja.id='cuentaCaja'
  caja.setAttribute('aria-label',tr('Cuenta'))

  // Impedir que escribir en los campos active atajos del juego.
  for(const ev of ['keydown','keyup','keypress'])caja.addEventListener(ev,e=>e.stopPropagation())

  const cab=document.createElement('div')
  cab.className='cuenta-cab'
  const titulo=document.createElement('h2')
  titulo.textContent='Pavlodar Life'
  const estadoFondo=document.createElement('span')
  estadoFondo.className='cuenta-fondo'
  estadoFondo.setAttribute('aria-live','polite')
  cab.append(titulo,estadoFondo)

  const tabs=document.createElement('div')
  tabs.className='cuenta-tabs'
  tabs.setAttribute('role','tablist')
  const tabEntrar=document.createElement('button')
  tabEntrar.type='button';tabEntrar.setAttribute('role','tab');tabEntrar.id='tabEntrar'
  tabEntrar.textContent=tr('Iniciar sesión')
  const tabReg=document.createElement('button')
  tabReg.type='button';tabReg.setAttribute('role','tab');tabReg.id='tabRegistro'
  tabReg.textContent=tr('Registrarse')
  tabs.append(tabEntrar,tabReg)

  const avisoLegado=document.createElement('p')
  avisoLegado.className='cuenta-aviso'
  avisoLegado.hidden=!servicio.hayLegado()
  avisoLegado.textContent=tr('Encontramos tu progreso anterior en este navegador. Al crear tu primera cuenta se conservará automáticamente.')

  const errorBox=document.createElement('p')
  errorBox.className='cuenta-error'
  errorBox.setAttribute('role','alert')
  errorBox.setAttribute('aria-live','polite')
  errorBox.hidden=true

  const form=document.createElement('form')
  form.className='cuenta-form'
  form.noValidate=true

  caja.append(cab,tabs,avisoLegado,errorBox,form)
  if(cargando)loading.insertBefore(caja,cargando)
  else loading.append(caja)

  precargarCiudad(t=>{estadoFondo.textContent=t})

  const pruebaAlmacen=servicio.probarAlmacen()
  if(!pruebaAlmacen.ok){
   errorBox.textContent=textoError(pruebaAlmacen.codigo)
   errorBox.hidden=false
  }

  let modo=servicio.tieneCuentas()?'entrar':'registro'
  let ocupado=false

  function mostrarError(msg){
   if(!msg){errorBox.hidden=true;errorBox.textContent='';return}
   errorBox.textContent=msg
   errorBox.hidden=false
  }

  function campoTexto({id,etiqueta,tipo='text',auto='',max=40,valor=''}){
   const w=document.createElement('div')
   w.className='cuenta-campo'
   const l=document.createElement('label')
   l.htmlFor=id;l.textContent=etiqueta
   const inp=document.createElement('input')
   inp.id=id;inp.name=id;inp.type=tipo;inp.maxLength=max;inp.value=valor
   if(auto)inp.autocomplete=auto
   inp.required=true
   w.append(l,inp)
   return {w,inp}
  }

  function campoClave({id,etiqueta,auto='current-password'}){
   const w=document.createElement('div')
   w.className='cuenta-campo'
   const l=document.createElement('label')
   l.htmlFor=id;l.textContent=etiqueta
   const wrap=document.createElement('div')
   wrap.className='cuenta-entrada'
   const inp=document.createElement('input')
   inp.id=id;inp.name=id;inp.type='password';inp.maxLength=128;inp.autocomplete=auto;inp.required=true
   const btn=document.createElement('button')
   btn.type='button';btn.className='cuenta-ver'
   btn.setAttribute('aria-pressed','false')
   btn.setAttribute('aria-label',tr('Mostrar contraseña'))
   btn.textContent=tr('Ver')
   btn.onclick=()=>{
    const ver=inp.type==='password'
    inp.type=ver?'text':'password'
    btn.setAttribute('aria-pressed',String(ver))
    btn.setAttribute('aria-label',ver?tr('Ocultar contraseña'):tr('Mostrar contraseña'))
    btn.textContent=ver?tr('Ocultar'):tr('Ver')
   }
   wrap.append(inp,btn)
   w.append(l,wrap)
   return {w,inp}
  }

  function pintar(){
   tabEntrar.setAttribute('aria-selected',String(modo==='entrar'))
   tabReg.setAttribute('aria-selected',String(modo==='registro'))
   mostrarError(!pruebaAlmacen.ok?textoError(pruebaAlmacen.codigo):'')
   form.replaceChildren()

   const apodo=campoTexto({id:'cuentaApodo',etiqueta:tr('Apodo'),auto:'username',max:20})
   form.append(apodo.w)

   let nombre=null,apellido=null,clave2=null
   if(modo==='registro'){
    const fila=document.createElement('div')
    fila.className='cuenta-fila'
    nombre=campoTexto({id:'cuentaNombre',etiqueta:tr('Nombre'),auto:'given-name',max:40})
    apellido=campoTexto({id:'cuentaApellido',etiqueta:tr('Apellido'),auto:'family-name',max:40})
    fila.append(nombre.w,apellido.w)
    form.append(fila)
   }

   const clave=campoClave({
    id:'cuentaClave',
    etiqueta:tr('Contraseña'),
    auto:modo==='registro'?'new-password':'current-password'
   })

   if(modo==='registro'){
    const filaClaves=document.createElement('div')
    filaClaves.className='cuenta-fila'
    clave2=campoClave({id:'cuentaClave2',etiqueta:tr('Repite la contraseña'),auto:'new-password'})
    filaClaves.append(clave.w,clave2.w)
    form.append(filaClaves)
   }else{
    form.append(clave.w)
   }

   const recWrap=document.createElement('label')
   recWrap.className='cuenta-check'
   const rec=document.createElement('input')
   rec.type='checkbox';rec.id='cuentaRecordar';rec.checked=true
   const recTxt=document.createElement('span')
   recTxt.textContent=tr('Recordarme')
   recWrap.append(rec,recTxt)
   form.append(recWrap)

   if(modo==='registro'){
    const nota=document.createElement('p')
    nota.className='cuenta-aviso alerta'
    nota.textContent=tr('La cuenta funciona sólo en este navegador: si borras los datos del sitio se perderá y una contraseña olvidada no se puede recuperar. No uses una contraseña de otro sitio.')
    form.append(nota)
   }

   const enviar=document.createElement('button')
   enviar.type='submit';enviar.className='cuenta-enviar';enviar.id='cuentaEnviar'
   enviar.textContent=modo==='registro'?tr('Crear cuenta'):tr('Entrar')
   enviar.disabled=!pruebaAlmacen.ok
   form.append(enviar)

   form.onsubmit=async e=>{
    e.preventDefault()
    if(ocupado||!pruebaAlmacen.ok)return
    mostrarError('')
    if(modo==='registro'&&clave.inp.value!==clave2.inp.value){
     mostrarError(textoError('claves_distintas'))
     clave2.inp.focus()
     return
    }
    ocupado=true
    enviar.disabled=true
    enviar.textContent=tr('Comprobando…')
    try{
     const res=modo==='registro'
      ?await servicio.registrar({
        apodo:apodo.inp.value,
        nombre:nombre.inp.value,
        apellido:apellido.inp.value,
        clave:clave.inp.value,
        recordar:rec.checked
       })
      :await servicio.iniciarSesion({
        apodo:apodo.inp.value,
        clave:clave.inp.value,
        recordar:rec.checked
       })
     if(!res.ok){
      mostrarError(textoError(res.codigo,res.esperaMs))
      if(res.campo==='apodo')apodo.inp.focus()
      else if(res.campo==='nombre')nombre?.inp.focus()
      else if(res.campo==='apellido')apellido?.inp.focus()
      else clave.inp.focus()
      return
     }
     // Éxito: quitar pantalla de cuenta y devolver el perfil para iniciar juego.js.
     await esperarPestana(res.perfil)
     caja.remove()
     loading.classList.remove('con-cuenta')
     montarCuentaEnPausa(res.perfil,servicio)
     resolve({modo:'cuenta',perfil:res.perfil})
    }finally{
     ocupado=false
     if(enviar.isConnected){
      enviar.disabled=false
      enviar.textContent=modo==='registro'?tr('Crear cuenta'):tr('Entrar')
     }
    }
   }
  }

  tabEntrar.onclick=()=>{if(modo!=='entrar'){modo='entrar';pintar()}}
  tabReg.onclick=()=>{if(modo!=='registro'){modo='registro';pintar()}}
  pintar()
 })
}
