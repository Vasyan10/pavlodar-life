// Лицензии на работу: сервер списывает деньги и задаёт срок одной операцией.
// Локальная отдельная запись — только копия ответа сервера.
import {idioma} from './idioma.js'
import {estadoAlmacen,guardarInicioCuenta} from './almacenCuenta.js'
import {licenciaTrabajoNoRequerida} from './umbralesTrabajo.js'
import {precioCamion} from './camionesPrecio.js'
import {LICENCIAS_TRABAJO,configLicenciaTrabajo,puntoLicenciaTrabajo,enPuntoLicenciaTrabajo} from './licenciasTrabajoConfig.js'

const TEXTOS={
 // ru, en, kk, es
 licencia:['Лицензия: {nombre}','License: {nombre}','Лицензия: {nombre}','Licencia: {nombre}'],
 taxi:['Такси','Taxi','Такси','Taxi'],
 carga:['Грузоперевозки','Freight','Жүк тасымалы','Carga'],
 dalnoboi:['Дальнобой','Long-haul','Алыс қашықтыққа тасымал','Larga distancia'],
 quedan:['осталось {tiempo}','{tiempo} left','қалды: {tiempo}','quedan {tiempo}'],
 no:['нет','none','жоқ','no tiene'],
 vencida:['срок истёк','expired','мерзімі аяқталды','vencida'],
 dueno:['Лицензия на работу не нужна для подтверждённого владельца','The verified owner does not need a work license','Расталған иеге жұмыс лицензиясы қажет емес','El propietario verificado no necesita licencia de trabajo'],
 necesita:['Нужна лицензия на работу «{nombre}». Купить или продлить: {lugar}.','You need a work license for "{nombre}". Buy or renew it at: {lugar}.','«{nombre}» жұмысына лицензия керек. Сатып алу немесе ұзарту: {lugar}.','Necesitas una licencia de trabajo «{nombre}». Cómprala o renuévala en: {lugar}.'],
 region:['Таксопарк Region','Region taxi fleet','Region таксопаркі','Central de taxis Region'],
 depot:['Грузовая площадка, ул. Бекмаханова, 153/1','Freight depot, 153/1 Bekmakhanov St.','Жүк алаңы, Бекмаханов көш., 153/1','Base de carga, calle Bekmakhanov 153/1'],
 oficina:[' (кабинет)',' (office)',' (кабинет)',' (oficina)'],
 tarifa:['{dias} дней — ₸{precio}','{dias} days — ₸{precio}','{dias} күн — ₸{precio}','{dias} días — ₸{precio}'],
 confirmar:['Подтвердить: {tarifa}','Confirm: {tarifa}','Растау: {tarifa}','Confirmar: {tarifa}'],
 aviso:['Реальное время. Продление добавляет дни к остатку.','Real time. Renewal adds days to the remaining time.','Нақты уақыт. Ұзарту қалған мерзімге күндерді қосады.','Tiempo real. La renovación suma días al tiempo restante.'],
 comprada:['Лицензия оплачена.','License paid.','Лицензия төленді.','Licencia pagada.'],
 fin:['Срок лицензии на работу истёк. Смена завершена.','Your work license expired. The shift has ended.','Жұмыс лицензиясының мерзімі аяқталды. Ауысым аяқталды.','La licencia de trabajo venció. Terminó el turno.'],
 terminar:['Лицензия истекла: закончите текущий заказ. Новый заказ не выдаётся.','License expired: finish the current order. No new order will be issued.','Лицензия аяқталды: ағымдағы тапсырысты аяқтаңыз. Жаңа тапсырыс берілмейді.','Licencia vencida: termina el pedido actual. No habrá pedidos nuevos.'],
 sin_saldo:['Недостаточно денег.','Not enough money.','Ақша жетпейді.','No tienes suficiente dinero.'],
 lejos:['Подойдите к диспетчеру или в кабинет.','Go to the dispatcher or the office.','Диспетчерге немесе кабинетке барыңыз.','Acércate al despachador o a la oficina.'],
 espera:['Ожидание ответа сервера…','Waiting for the server…','Сервердің жауабын күту…','Esperando al servidor…'],
 conexion:['Нет связи с сервером. Покупка доступна только онлайн.','No connection to the server. Purchases are online only.','Сервермен байланыс жоқ. Сатып алу тек онлайн.','Sin conexión con el servidor. La compra sólo está disponible en línea.'],
 error:['Не удалось подтвердить покупку. Попробуйте ещё раз.','Could not confirm the purchase. Try again.','Сатып алуды растау мүмкін болмады. Қайталап көріңіз.','No se pudo confirmar la compra. Inténtalo de nuevo.'],
 pendientes:['Дождитесь синхронизации баланса и повторите покупку.','Wait for your balance to sync and try again.','Баланс синхрондалуын күтіп, қайталаңыз.','Espera a que se sincronice el saldo e inténtalo de nuevo.'],
 salida:['Не удалось выйти из кабинета. Выйдите и попробуйте снова.','Could not leave the office. Leave it and try again.','Кабинеттен шығу мүмкін болмады. Шығып, қайталаңыз.','No se pudo salir de la oficina. Sal e inténtalo de nuevo.'],
 ajeno:['В чужой машине нельзя начать смену такси на своей машине.','You cannot start an own-car taxi shift in another player car.','Бөтен көлікте жеке көлікпен такси ауысымын бастауға болмайды.','No puedes empezar un turno de taxi propio en el carro de otra persona.'],
 d:['д','d','күн','d'],
 h:['ч','h','сағ','h'],
 m:['мин','min','мин','min'],
};
const IDX={ru:0,en:1,kk:2,es:3}[idioma]??3
export function textoLicenciaTrabajo(k,datos={}){
 const s=(TEXTOS[k]||[k,k,k,k])[IDX]
 return s.replace(/\{(\w+)\}/g,(m,n)=>n in datos?String(datos[n]):m)
}
const L=textoLicenciaTrabajo

let cuenta=null,datos=null,cuentaId=null,reloj=null,enCurso=false,mensaje=''
let camiones=null,camionesCuenta=null
const oyentesCamiones=new Set()
export function camionesServidor(){
 return camiones&&camionesCuenta===estadoAlmacen().cuentaId?[...camiones]:null
}
export function alCambiarCamiones(fn){oyentesCamiones.add(fn);return ()=>oyentesCamiones.delete(fn)}
const oyentes=new Set()
const inciertas=new Map()
const mono=()=>globalThis.performance?.now?.()??Date.now()

function avisarCambios(){for(const f of [...oyentes]){try{f()}catch{}}}

function recibir(est){
 const actual=estadoAlmacen().cuentaId
 if(!est||!cuenta?.activo()||!actual)return
 const comprados=Array.isArray(est.carga?.camiones)?est.carga.camiones.filter(id=>precioCamion(id)) : []
 const cambioCamiones=camionesCuenta!==actual||JSON.stringify(camiones)!==JSON.stringify(comprados)
 camiones=comprados;camionesCuenta=actual
 if(cuentaId!==actual){datos=null;reloj=null}
 cuentaId=actual
 const hora=cuenta.horaServidor?.()
 if(Number.isFinite(hora))reloj={servidor:hora,mono:mono(),wall:Date.now(),elapsed:0}
 if(est.licenciasTrabajo&&typeof est.licenciasTrabajo==='object'){
  const nuevo={...est.licenciasTrabajo}
  if(JSON.stringify(nuevo)!==JSON.stringify(datos))guardarInicioCuenta('licenciasTrabajo',JSON.stringify(nuevo))
  datos=nuevo
 }
 if(cambioCamiones)for(const fn of oyentesCamiones){try{fn([...comprados])}catch{}}
 avisarCambios()
}

export function conectarLicenciasTrabajo(c){
 cuenta=c||null
 camiones=null;camionesCuenta=null
 datos=null;reloj=null;cuentaId=null
 if(cuenta){
  cuenta.alEstado(recibir)
  if(cuenta.activo())recibir(cuenta.estado())
 }
}

function ahoraServidor(){
 if(!reloj)return null
 const e=Math.max(0,mono()-reloj.mono,Date.now()-reloj.wall)
 reloj.elapsed=Math.max(reloj.elapsed,e)
 return reloj.servidor+reloj.elapsed
}

export function restanteLicenciaTrabajo(tipo){
 const ahora=ahoraServidor()
 if(!datos||ahora===null||estadoAlmacen().cuentaId!==cuentaId)return 0
 return Math.max(0,(Number(datos[tipo])||0)-ahora)
}

export function puedeTrabajarConLicencia(tipo){
 if(!configLicenciaTrabajo(tipo))return false
 return licenciaTrabajoNoRequerida()||restanteLicenciaTrabajo(tipo)>0
}

function nombre(tipo){return TEXTOS[tipo]?L(tipo):configLicenciaTrabajo(tipo)?.nombre||tipo}
function lugar(tipo){
 const p=puntoLicenciaTrabajo(tipo)
 return (tipo==='taxi'?L('region'):tipo==='carga'||tipo==='dalnoboi'?L('depot'):configLicenciaTrabajo(tipo)?.nombre||'')+(p?.oficina?L('oficina'):'')
}
export const avisoLicenciaTrabajo=tipo=>L('necesita',{nombre:nombre(tipo),lugar:lugar(tipo)})
export const finLicenciaTrabajo=()=>L('fin')
export const avisoAutoAjeno=()=>L('ajeno')

export function estadoLicenciaTrabajoTexto(tipo){
 if(licenciaTrabajoNoRequerida())return L('dueno')
 const resta=restanteLicenciaTrabajo(tipo)
 let estado=L('no')
 if(resta>0){
  const min=Math.ceil(resta/60000),d=Math.floor(min/1440),h=Math.floor(min%1440/60),m=min%60
  const tiempo=d?d+' '+L('d')+' '+h+' '+L('h'):h?h+' '+L('h')+' '+m+' '+L('m'):m+' '+L('m')
  estado=L('quedan',{tiempo})
 }else if(datos&&estadoAlmacen().cuentaId===cuentaId&&Number(datos[tipo])>0)estado=L('vencida')
 return L('licencia',{nombre:nombre(tipo)})+': '+estado
}

export function salirOficinaTrabajo(){
 const k=globalThis.__kabinety
 if(!k?.adentro)return true
 try{return k.salir()!==false&&!k.adentro}catch{return false}
}

export function posicionDespachadorTrabajo(tipo,base){
 const c=configLicenciaTrabajo(tipo),p=puntoLicenciaTrabajo(tipo)
 if(!c?.oficina)return base
 return {
  x:p.x,z:p.z,radioHablar:p.radius,
  ...(Number.isFinite(c.oficina.height)?{piso:c.oficina.height}:{}),
  ...(Number.isFinite(c.oficina.heading)?{a:c.oficina.heading}:{}),
  activo:()=>{const k=globalThis.__kabinety;return !k||k.esAdentro(c.kabinet)},
 }
}

function nuevoId(){
 const b=new Uint8Array(12)
 crypto.getRandomValues(b)
 return 'lt-'+[...b].map(x=>x.toString(16).padStart(2,'0')).join('')
}

export async function comprarLicenciaDeTrabajo(tipo,dias,{confirmado=false}={}){
 if(confirmado!==true)return {ok:false,codigo:'sin_confirmar'}
 if(enCurso)return {ok:false,codigo:'en_curso'}
 if(!cuenta?.activo())return {ok:false,codigo:'sin_conexion'}
 if(!configLicenciaTrabajo(tipo)?.tarifas.some(t=>t.dias===dias))return {ok:false,codigo:'plazo_invalido'}
 const idCuenta=estadoAlmacen().cuentaId
 const clave=idCuenta+':'+tipo
 const previa=inciertas.get(clave)
 // Если ответ потерялся, повтор той же покупки использует прежний номер операции.
 const opId=previa&&previa.dias===dias?previa.opId:nuevoId()
 enCurso=true
 try{
  const r=await cuenta.comprarLicenciaTrabajo(tipo,dias,opId)
  if(['tiempo','sin_conexion','error','pendientes'].includes(r?.codigo)){
   if(r.codigo!=='pendientes'||previa)inciertas.set(clave,{dias,opId})
  }else inciertas.delete(clave)
  return r||{ok:false,codigo:'error'}
 }catch{
  inciertas.set(clave,{dias,opId})
  return {ok:false,codigo:'error'}
 }finally{enCurso=false}
}

export async function comprarCamionPropio(id,trabajo,{confirmado=false}={}){
 if(confirmado!==true)return {ok:false,codigo:'sin_confirmar'}
 if(enCurso)return {ok:false,codigo:'en_curso'}
 if(!precioCamion(id))return {ok:false,codigo:'camion_invalido'}
 if(!cuenta?.activo()||!cuenta.comprarCamion)return {ok:false,codigo:'sin_conexion'}
 const idCuenta=estadoAlmacen().cuentaId
 const clave='camion:'+idCuenta+':'+id
 const opId=inciertas.get(clave)?.opId||nuevoId()
 enCurso=true
 avisarCambios()
 try{
  const r=await cuenta.comprarCamion(id,trabajo,opId)
  if(['tiempo','sin_conexion','error'].includes(r?.codigo))inciertas.set(clave,{opId})
  else inciertas.delete(clave)
  return r||{ok:false,codigo:'error'}
 }catch{
  inciertas.set(clave,{opId})
  return {ok:false,codigo:'error'}
 }finally{enCurso=false;avisarCambios()}
}

export function textoErrorCamion(codigo){
 if(codigo==='sin_conexion')return L('conexion')
 if(codigo==='pendientes')return L('pendientes')
 if(codigo==='lejos')return L('lejos')
 return L('error')
}

export function pintarBloqueLicenciaTrabajo(caja,tipo,{jugador=null,say=()=>{}}={}){
 if(!configLicenciaTrabajo(tipo)||typeof document.createElement!=='function')return
 let bloque=document.createElement('div')
 // Простые тестовые панели могут не поддерживать отдельные элементы.
 if(typeof caja.appendChild!=='function'||typeof bloque.appendChild!=='function')return
 const viejo=caja.querySelector('[data-licencia-trabajo]')
 if(viejo?.remove)viejo.remove()
 bloque.dataset.licenciaTrabajo=tipo
 bloque.style.cssText='margin:10px 0;padding:10px 0;border-top:1px solid #ffffff20;font-size:13px;color:#fff'
 caja.appendChild(bloque)
 let confirmar=null
 // Подписка предыдущей отрисовки отключается, когда блок больше не в панели.
 for(const f of [...oyentes])if(f.caja===caja)oyentes.delete(f)

 function render(){
  const dueno=licenciaTrabajoNoRequerida()
  let html='<div><b>'+estadoLicenciaTrabajoTexto(tipo)+'</b></div>'
  if(!dueno){
   html+='<div style="opacity:.75;margin:4px 0;font-size:12px">'+L('aviso')+'</div>'
   for(const t of LICENCIAS_TRABAJO[tipo].tarifas){
    const tarifa=L('tarifa',{dias:t.dias,precio:t.precio})
    html+='<button data-comprar-licencia="'+t.dias+'" style="margin:4px 4px 0 0"'+(enCurso?' disabled':'')+'>'+(confirmar===t.dias?L('confirmar',{tarifa}):tarifa)+'</button>'
   }
  }
  if(enCurso)html+='<div>'+L('espera')+'</div>'
  else if(mensaje&&mensajeTipo===tipo)html+='<div style="margin-top:5px">'+mensaje+'</div>'
  bloque.innerHTML=html
  for(const b of bloque.querySelectorAll('[data-comprar-licencia]'))b.onclick=async e=>{
   e?.stopPropagation?.()
   if(enCurso)return
   const dias=Number(b.dataset.comprarLicencia)
   mensajeTipo=tipo
   if(jugador&&!enPuntoLicenciaTrabajo(tipo,jugador.x,jugador.z)){mensaje=L('lejos');render();return}
   if(confirmar!==dias){confirmar=dias;mensaje='';render();return}
   confirmar=null;mensaje=''
   const promesa=comprarLicenciaDeTrabajo(tipo,dias,{confirmado:true})
   render()
   const r=await promesa
   if(r.ok){mensaje=L('comprada');say(L('comprada')+' '+estadoLicenciaTrabajoTexto(tipo))}
   else if(r.codigo==='sin_saldo'||r.codigo==='lejos'||r.codigo==='pendientes')mensaje=L(r.codigo)
   else if(r.codigo==='sin_conexion'||(!cuenta?.activo()))mensaje=L('conexion')
   else mensaje=L('error')
   cuenta?.actualizarEstado?.()
   avisarCambios()
  }
 }
 function actualizar(){
  if(bloque.isConnected===false||caja.hidden){oyentes.delete(actualizar);return}
  render()
 }
 actualizar.caja=caja
 oyentes.add(actualizar)
 render()
 setTimeout(()=>cuenta?.actualizarEstado?.(),0)
}
let mensajeTipo=''
