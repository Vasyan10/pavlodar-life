// Панель владельца (/admin). Видимость кнопки только отражает ответ сервера;
// каждое действие сервер проверяет сам.
import {idioma} from './idioma.js'

const textos={
 es:{admin:'Admin',titulo:'Panel de administración',cerrar:'Cerrar',jugadores:'Jugadores en línea',actualizar:'Actualizar',ir:'Ir a él',traer:'Traer aquí',dar:'Dar dinero',quitar:'Quitar dinero',darLic:'Dar licencia',quitarLic:'Quitar licencia',monto:'Cantidad, ₸',anuncio:'Anuncio para todos',enviar:'Enviar a todos',con:'Con licencia',sin:'Sin licencia',viejo:'Sin cuenta en el servidor',coche:'En un vehículo',tu:'tú',ok:'Hecho',repetido:'Esta operación ya se había aplicado',negado:'Solo disponible para el propietario verificado',conexion:'Conéctate al servidor',anuncioTitulo:'Anuncio',teleport:'Teletransporte a {nombre}',muerto:'No se puede teletransportar ahora: el jugador ha caído',espera:'Servidor sin respuesta',cambio:'Cambio',kick:'Expulsar',ban:'Banear',unban:'Desbanear',bans:'Jugadores baneados',nobans:'No hay jugadores baneados',boss:'Jefe del АвтоЦОН',noboss:'No hay jefe',removeboss:'Quitar al jefe',approval:'El puesto de jefe requiere aprobación',approved:'Aprobados para ser jefe',approve:'Aprobar',revoke:'Quitar aprobación',nick:'Apodo del jugador',kicked:'El administrador te expulsó del servidor. Para volver, recarga la página.',banned:'El administrador te bloqueó el acceso al servidor.',},
 ru:{admin:'Админ',titulo:'Панель администратора',cerrar:'Закрыть',jugadores:'Игроки онлайн',actualizar:'Обновить',ir:'К нему',traer:'Ко мне',dar:'Выдать деньги',quitar:'Снять деньги',darLic:'Выдать права',quitarLic:'Забрать права',monto:'Сумма, ₸',anuncio:'Объявление для всех',enviar:'Отправить всем',con:'Есть права',sin:'Нет прав',viejo:'Нет серверного аккаунта',coche:'В транспорте',tu:'вы',ok:'Готово',repetido:'Эта операция уже была выполнена',negado:'Доступно только подтверждённому владельцу',conexion:'Подключитесь к серверу',anuncioTitulo:'Объявление',teleport:'Телепорт к игроку {nombre}',muerto:'Сейчас телепортировать нельзя: игрок погиб',espera:'Сервер не отвечает',cambio:'Изменение',kick:'Кикнуть',ban:'Забанить',unban:'Разбанить',bans:'Забаненные игроки',nobans:'Забаненных игроков нет',boss:'Начальник АвтоЦОНа',noboss:'Начальника нет',removeboss:'Снять начальника',approval:'Для начальника нужно подтверждение',approved:'Одобрены на должность начальника',approve:'Одобрить',revoke:'Снять одобрение',nick:'Ник игрока',kicked:'Администратор отключил вас от сервера. Чтобы вернуться, перезагрузите страницу.',banned:'Администратор заблокировал вам доступ к серверу.',},
 en:{admin:'Admin',titulo:'Administration panel',cerrar:'Close',jugadores:'Players online',actualizar:'Refresh',ir:'Go to player',traer:'Bring to me',dar:'Give money',quitar:'Take money',darLic:'Give license',quitarLic:'Revoke license',monto:'Amount, ₸',anuncio:'Announcement to everyone',enviar:'Send to everyone',con:'Licensed',sin:'No license',viejo:'No server account',coche:'In a vehicle',tu:'you',ok:'Done',repetido:'This operation was already applied',negado:'Only available to the verified owner',conexion:'Connect to the server',anuncioTitulo:'Announcement',teleport:'Teleport to {nombre}',muerto:'Cannot teleport now: the player is down',espera:'Server did not respond',cambio:'Change',kick:'Kick',ban:'Ban',unban:'Unban',bans:'Banned players',nobans:'No banned players',boss:'АвтоЦОН boss',noboss:'No boss',removeboss:'Remove boss',approval:'Boss role requires approval',approved:'Approved to be boss',approve:'Approve',revoke:'Remove approval',nick:'Player nickname',kicked:'An administrator disconnected you from the server. Reload the page to return.',banned:'An administrator blocked your access to the server.',},
 kk:{admin:'Админ',titulo:'Әкімші панелі',cerrar:'Жабу',jugadores:'Желідегі ойыншылар',actualizar:'Жаңарту',ir:'Оған бару',traer:'Маған шақыру',dar:'Ақша беру',quitar:'Ақша алу',darLic:'Куәлік беру',quitarLic:'Куәлікті алу',monto:'Сома, ₸',anuncio:'Барлығына хабарландыру',enviar:'Барлығына жіберу',con:'Куәлігі бар',sin:'Куәлігі жоқ',viejo:'Серверлік аккаунты жоқ',coche:'Көлікте',tu:'сіз',ok:'Дайын',repetido:'Бұл әрекет бұрын орындалған',negado:'Тек расталған иеге қолжетімді',conexion:'Серверге қосылыңыз',anuncioTitulo:'Хабарландыру',teleport:'{nombre} ойыншысына телепорт',muerto:'Қазір телепорттау мүмкін емес: ойыншы құлады',espera:'Сервер жауап бермейді',cambio:'Өзгеріс',kick:'Шығару',ban:'Бұғаттау',unban:'Бұғаттан шығару',bans:'Бұғатталған ойыншылар',nobans:'Бұғатталған ойыншылар жоқ',boss:'АвтоЦОН бастығы',noboss:'Бастық жоқ',removeboss:'Бастықты алу',approval:'Бастық болу үшін растау керек',approved:'Бастық болуға рұқсат етілгендер',approve:'Рұқсат беру',revoke:'Рұқсатты алу',nick:'Ойыншының лақап аты',kicked:'Әкімші сізді серверден ажыратты. Қайту үшін бетті қайта жүктеңіз.',banned:'Әкімші сізге серверге кіруге тыйым салды.',}
}
const T=textos[idioma]||textos.es
const errores={
 ru:{sin_permiso:'Нет прав администратора',sin_jugador:'Игрок уже не в сети',mismo_jugador:'Выберите другого игрока',sin_cuenta:'У игрока нет серверного аккаунта',monto_invalido:'Введите целое положительное число',max_saldo:'Превышен максимальный баланс',sin_posicion:'Позиция игрока неизвестна',texto_invalido:'Введите текст до 300 символов',error:'Ошибка сервера'},
 en:{sin_permiso:'No administrator permission',sin_jugador:'Player is no longer online',mismo_jugador:'Choose another player',sin_cuenta:'Player has no server account',monto_invalido:'Enter a positive whole number',max_saldo:'Maximum balance exceeded',sin_posicion:'Player position is unknown',texto_invalido:'Enter text up to 300 characters',error:'Server error'}
}
function textoError(c){return errores[idioma]?.[c]||(idioma==='ru'?'Не удалось выполнить действие':'No se pudo realizar la acción')+' ('+c+')'}

function el(tag,cls,texto){
 const e=document.createElement(tag)
 if(cls)e.className=cls
 if(texto!==undefined)e.textContent=String(texto)
 return e
}
function dinero(n){return new Intl.NumberFormat(idioma==='en'?'en-US':'ru-RU').format(n)+' ₸'}

export function panelAdmin({hud,red,say,liberar,teletransportar,abrirCodigo,alCuenta}){
 let expulsado=null
 const estilo=document.createElement('style')
 estilo.textContent=`
 #menuAdmin{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:auto;box-sizing:border-box;
  background:#0c171cf5;border:1px solid #4fc3ff66;border-radius:18px;color:#eef6f8;box-shadow:0 14px 40px #000b;
  z-index:30;font-size:14px;line-height:1.35;width:min(520px,95vw);max-height:min(86dvh,720px);display:flex;flex-direction:column;padding:14px 16px;gap:10px}
 #menuAdmin[hidden],#btnAdmin[hidden],#anuncioAdmin[hidden],#expulsadoAdmin[hidden]{display:none}
 #menuAdmin header{display:flex;justify-content:space-between;align-items:center;gap:10px}
 #menuAdmin h3{margin:0;font-size:17px;color:#9fe6ff}
 #menuAdmin button{padding:7px 11px;border-radius:14px;background:#ffffff1c;color:#d8f2ff;font-size:12.5px;font-weight:600}
 #menuAdmin button:disabled{opacity:.42;cursor:not-allowed}
 #menuAdmin .primario{background:#59d499;color:#082015}
 #menuAdmin .cerrar{width:32px;height:32px;padding:0;border-radius:50%;color:#fff;font-size:20px}
 #menuAdmin input,#menuAdmin textarea{box-sizing:border-box;width:100%;padding:8px 11px;border-radius:11px;border:1px solid #ffffff28;background:#081115;color:#fff;font:inherit}
 #menuAdmin .lista{overflow:auto;display:flex;flex-direction:column;gap:8px;min-height:0;flex:1}
 #menuAdmin .jugador,#menuAdmin .anuncio{padding:9px 11px;border-radius:12px;background:#14252d;border:1px solid #4fc3ff55}
 #menuAdmin .jugador b{overflow-wrap:anywhere}
 #menuAdmin small{display:block;color:#a9c4cc;font-size:12px;margin:2px 0 7px}
 #menuAdmin .acciones{display:flex;flex-wrap:wrap;gap:5px}
 #menuAdmin .fila{display:flex;justify-content:space-between;align-items:center;gap:8px}
 #menuAdmin form{display:flex;flex-direction:column;gap:6px}
 #menuAdmin .estado{min-height:17px;color:#ffd9a8;font-size:12.5px}
 #btnAdmin{font-size:11px;font-weight:700;padding:0 9px;border-radius:18px;background:#0c171cf5;color:#9fe6ff;border:1px solid #4fc3ff66}
 #anuncioAdmin{position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;
  background:#0c171cf5;border:1px solid #4fc3ff88;border-radius:14px;color:#fff;padding:10px 15px;z-index:40;pointer-events:none;overflow-wrap:anywhere;text-align:center}
 #anuncioAdmin b{color:#9fe6ff;display:block;margin-bottom:2px}
 #menuAdmin .bloque{padding:9px 11px;border-radius:12px;background:#ffffff0b;display:flex;flex-direction:column;gap:6px}
 #menuAdmin .bloque b{color:#9fe6ff}
 #menuAdmin label{display:flex;gap:8px;align-items:center}
 #menuAdmin label input{width:auto}
 #menuAdmin .aprobar{display:flex;gap:6px}
 #expulsadoAdmin{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:#0009;pointer-events:auto;padding:16px}
 #expulsadoAdmin[hidden]{display:none}
 #expulsadoAdmin div{background:#0c171cf5;border:1px solid #ff8a7a88;border-radius:18px;color:#fff;padding:18px 20px;max-width:min(440px,92vw);text-align:center;font-size:16px;line-height:1.4}
 @media(pointer:coarse),(max-width:710px){
  #menuAdmin{padding:11px;max-height:90dvh}
  #menuAdmin button{min-height:40px;flex:1 1 auto}
  #menuAdmin .cerrar{flex:none;width:40px}
  #menuAdmin input,#menuAdmin textarea{font-size:16px}
 }
 `
 document.head.appendChild(estilo)

 let dueno=false,abierto=false,timer=null,timerAnuncio=null,incierto=null
 const pendientes=new Map()
 const btn=el('button','','🛡 ' + T.admin);btn.id='btnAdmin';btn.type='button';btn.hidden=true
 btn.title=T.titulo+' (/admin)';btn.setAttribute('aria-label',T.titulo)
 const tools=document.getElementById('tools')
 if(tools)tools.appendChild(btn);else hud.appendChild(btn)
 btn.onclick=e=>{e.stopPropagation();if(abierto)cerrar();else abrir()}

 const caja=el('div');caja.id='menuAdmin';caja.hidden=true
 caja.setAttribute('role','dialog');caja.setAttribute('aria-modal','true');caja.setAttribute('aria-label',T.titulo)
 for(const ev of ['pointerdown','pointerup','click','mousedown','touchstart','wheel'])caja.addEventListener(ev,e=>e.stopPropagation())
 for(const ev of ['keydown','keyup','keypress'])caja.addEventListener(ev,e=>{
  e.stopPropagation()
  if(ev==='keydown'&&e.key==='Escape'){e.preventDefault();cerrar()}
 })
 const cab=el('header'),x=el('button','cerrar','×');x.type='button';x.setAttribute('aria-label',T.cerrar);x.onclick=cerrar
 cab.append(el('h3','',T.titulo),x)
 const fila=el('div','fila'),cuenta=el('b','',T.jugadores),refresh=el('button','',T.actualizar);refresh.type='button'
 fila.append(cuenta,refresh)
 const monto=el('input');monto.type='number';monto.inputMode='numeric';monto.min='1';monto.step='1';monto.placeholder=T.monto;monto.setAttribute('aria-label',T.monto)
 const lista=el('div','lista')
 const form=el('form','anuncio'),texto=el('textarea');texto.rows=2;texto.maxLength=300;texto.placeholder=T.anuncio;texto.setAttribute('aria-label',T.anuncio)
 const enviarAnuncio=el('button','primario',T.enviar);enviarAnuncio.type='submit'
 form.append(texto,enviarAnuncio)
 const estado=el('div','estado');estado.setAttribute('role','status');estado.setAttribute('aria-live','polite')
 const empresa=el('div','bloque')
 const bansBox=el('div','bloque')
 caja.append(cab,fila,monto,lista,empresa,bansBox,form,estado);hud.appendChild(caja)
 const aviso=el('div');aviso.id='expulsadoAdmin';aviso.hidden=true;aviso.setAttribute('role','alertdialog')
 const avisoTexto=el('div');aviso.append(avisoTexto);document.body.appendChild(aviso)
 for(const ev of ['pointerdown','click','keydown'])aviso.addEventListener(ev,e=>e.stopPropagation())

 const anuncio=el('div');anuncio.id='anuncioAdmin';anuncio.hidden=true;anuncio.setAttribute('role','status');anuncio.setAttribute('aria-live','polite')
 document.body.appendChild(anuncio)

 function nuevoId(){
  const b=new Uint8Array(12);crypto.getRandomValues(b)
  return 'adm-'+Array.from(b,v=>v.toString(16).padStart(2,'0')).join('')
 }
 function pedir(datos){
  if(!red?.activo){estado.textContent=T.conexion;return false}
  // Si una operación de dinero no recibió respuesta, repetirla con el mismo id.
  const firma=JSON.stringify(datos)
  const opId=incierto&&incierto.firma===firma?incierto.opId:nuevoId()
  for(const [id,p] of pendientes)if(p.vencido)pendientes.delete(id)
  pendientes.set(opId,{datos,firma,vencido:false})
  if(!red.enviarExtra({t:'admin',opId,...datos})){pendientes.delete(opId);estado.textContent=T.conexion;return false}
  if(['dar','quitar','licencia'].includes(datos.op))incierto={firma,opId}
  clearTimeout(timer)
  timer=setTimeout(()=>{
   for(const p of pendientes.values())p.vencido=true
   if(abierto&&pendientes.size)estado.textContent=T.espera
  },11000)
  return true
 }
 function abrir(){
  if(!red?.activo){say?.(T.conexion);return}
  if(!dueno){
   if(abrirCodigo)abrirCodigo();else say?.(T.negado)
   return
  }
  liberar?.()
  try{if(document.pointerLockElement)document.exitPointerLock()}catch{}
  abierto=true;caja.hidden=false;estado.textContent=''
  pedir({op:'estado'})
 }
 function cerrar(){abierto=false;caja.hidden=true;if(caja.contains(document.activeElement))document.activeElement.blur()}
 function fijarDueno(v){
  dueno=!!v;btn.hidden=!dueno
  if(!dueno){cerrar();lista.replaceChildren()}
 }
 refresh.onclick=()=>pedir({op:'estado'})
 form.onsubmit=e=>{
  e.preventDefault()
  const t=texto.value.trim()
  if(t)pedir({op:'anuncio',texto:t})
 }

 function pintarEmpresa(e){
  empresa.replaceChildren(el('b','',T.boss))
  empresa.append(el('small','',e.jefe?e.jefe.nombre:T.noboss))
  const quitar=el('button','',T.removeboss);quitar.type='button';quitar.disabled=!e.jefe
  quitar.onclick=()=>pedir({op:'quitar_jefe'})
  const lab=el('label'),chk=el('input');chk.type='checkbox';chk.checked=!!e.requiereAprobacionDueno
  chk.onchange=()=>pedir({op:'aprobacion',valor:chk.checked})
  lab.append(chk,document.createTextNode(T.approval))
  empresa.append(quitar,lab)
  if(e.requiereAprobacionDueno||e.aprobados?.length){
   empresa.append(el('small','',T.approved+(e.aprobados?.length?': ':'')))
   for(const a of e.aprobados||[]){
    const f=el('div','fila'),b=el('button','',T.revoke);b.type='button'
    b.onclick=()=>pedir({op:'aprobar',apodo:a,valor:false})
    f.append(el('span','',a),b);empresa.append(f)
   }
   const f=el('div','aprobar'),inp=el('input'),b=el('button','',T.approve)
   inp.maxLength=20;inp.placeholder=T.nick;inp.setAttribute('aria-label',T.nick);b.type='button'
   b.onclick=()=>{if(inp.value.trim()){pedir({op:'aprobar',apodo:inp.value.trim(),valor:true});inp.value=''}}
   f.append(inp,b);empresa.append(f)
  }
 }
 function pintarBans(bans){
  bansBox.replaceChildren(el('b','',T.bans+' ('+bans.length+')'))
  if(!bans.length)bansBox.append(el('small','',T.nobans))
  for(const b of bans){
   const f=el('div','fila'),btn=el('button','',T.unban);btn.type='button'
   btn.onclick=()=>pedir({op:'desbanear',apodo:b.apodo})
   f.append(el('span','',b.nombre),btn);bansBox.append(f)
  }
 }
 function pintar(jugadores){
  const scroll=lista.scrollTop
  lista.replaceChildren()
  cuenta.textContent=T.jugadores+' ('+jugadores.length+')'
  for(const j of jugadores){
   const card=el('div','jugador');card.dataset.jugador=j.id
   const yo=j.id===red?.id
   card.append(el('b','',j.nombre+(yo?' ('+T.tu+')':'')))
   const info=[j.cuenta?dinero(j.saldo):T.viejo]
   if(j.cuenta)info.push(j.licencia?T.con:T.sin)
   if(j.enAuto)info.push(T.coche)
   card.append(el('small','',info.join(' · ')))
   const acciones=el('div','acciones')
   const agregar=(texto,accion,habilitado=true)=>{
    const b=el('button','',texto);b.type='button';b.disabled=!habilitado
    b.onclick=accion;acciones.append(b)
   }
   if(!yo){
    agregar(T.ir,()=>{red.reenviarPosicion?.();if(pedir({op:'ir',a:j.id}))cerrar()})
    agregar(T.traer,()=>{red.reenviarPosicion?.();pedir({op:'traer',a:j.id})})
   }
   const cambiarDinero=op=>{
    const n=Number(monto.value)
    if(!Number.isSafeInteger(n)||n<=0){estado.textContent=textoError('monto_invalido');monto.focus();return}
    pedir({op,a:j.id,monto:n})
   }
   agregar(T.dar,()=>cambiarDinero('dar'),j.cuenta)
   agregar(T.quitar,()=>cambiarDinero('quitar'),j.cuenta)
   agregar(j.licencia?T.quitarLic:T.darLic,()=>pedir({op:'licencia',a:j.id,valor:!j.licencia}),j.cuenta)
   if(!yo&&!j.dueno){
    agregar(T.kick,()=>pedir({op:'kick',a:j.id}))
    agregar(T.ban,()=>pedir({op:'ban',a:j.id}))
   }
   card.append(acciones);lista.append(card)
  }
  lista.scrollTop=scroll
 }

 red?.alAdmin?.(texto=>{abrir()},m=>{
  if(m.ok)fijarDueno(true)
  else if(m.motivo==='token'||m.motivo==='cuenta'||m.motivo==='no_configurado')fijarDueno(false)
 })

 red?.alMensaje?.(m=>{
  if(m?.t==='cuenta'&&m.ok&&m.admin){alCuenta?.();return false}
  if(m?.t==='admin'){
   const p=pendientes.get(m.opId);pendientes.delete(m.opId)
   if(!pendientes.size)clearTimeout(timer)
   if(p&&incierto?.opId===m.opId)incierto=null
   if(m.codigo==='sin_permiso'){fijarDueno(false);say?.(T.negado);return true}
   if(Array.isArray(m.jugadores))pintar(m.jugadores)
   if(m.autoczon)pintarEmpresa(m.autoczon)
   if(Array.isArray(m.bans))pintarBans(m.bans)
   if(!m.ok){
    estado.textContent=textoError(m.codigo||'error')
    if(!abierto)say?.(estado.textContent)
   }else if(p&&p.datos.op!=='estado'){
    estado.textContent=m.repetido?T.repetido:T.ok+(typeof m.cambio==='number'?' · '+T.cambio+': '+(m.cambio>0?'+':'')+dinero(m.cambio):'')
    if(p.datos.op==='anuncio')texto.value=''
   }
   return true
  }
  if(m?.t==='admin_evento'){
   if(m.op==='posicion')red.reenviarPosicion?.()
   else if(m.op==='teleport'&&[m.x,m.z,m.a].every(Number.isFinite)){
    cerrar()
    teletransportar(m.x,m.z,m.a,T.teleport.replace('{nombre}',()=>String(m.nombre||'')))
   }else if(m.op==='expulsado'){
    expulsado=m.motivo==='ban'?'ban':'kick'
    red.salirPorAdmin?.()
    avisoTexto.textContent=expulsado==='ban'?T.banned:T.kicked
    aviso.hidden=false
    cerrar()
   }else if(m.op==='anuncio'&&typeof m.texto==='string'){
    anuncio.replaceChildren(el('b','',T.anuncioTitulo),document.createTextNode(m.texto.slice(0,300)))
    anuncio.hidden=false
    clearTimeout(timerAnuncio);timerAnuncio=setTimeout(()=>{anuncio.hidden=true},10000)
   }
   return true
  }
  return false
 })
 red?.alConectar?.(()=>{pendientes.clear();fijarDueno(false);incierto=null})
 red?.alDesconectar?.(()=>{pendientes.clear();clearTimeout(timer);fijarDueno(false)})
 return {abrir,cerrar,abierto:()=>abierto,fallecido:()=>say?.(T.muerto)}
}
