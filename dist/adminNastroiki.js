// Вкладка «Настройки» и журнал действий.
import {registrarSeccionAdmin} from './adminApi.js'
import {iconoAdmin} from './adminIconos.js'
import {ajustesAdmin,prinyatAjustes,primenitUvedomleniya} from './adminAjustes.js'

const estilo=document.createElement('style')
estilo.textContent=`
#menuAdmin .as{display:flex;flex-direction:column;gap:8px;min-height:0;flex:1;overflow:hidden}
#menuAdmin .as h4{margin:0;color:#f0c84a;font-size:16px}
#menuAdmin .as small{color:#c5cdd4}
#menuAdmin .asGrid{display:grid;grid-template-columns:1fr 1fr;gap:8px;flex:1;min-height:0;align-content:start}
#menuAdmin .asItem{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid #ffffff22;border-radius:10px;padding:10px 12px;min-height:52px}
#menuAdmin .asItem span{font-size:13px}
#menuAdmin .asSw{width:42px;height:24px;border-radius:999px;border:1px solid #ffffff44;background:#1a222a;position:relative;padding:0;flex:none}
#menuAdmin .asSw.on{background:#e0b33a;border-color:#e0b33a}
#menuAdmin .asSw i{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .12s}
#menuAdmin .asSw.on i{left:20px}
#menuAdmin .asSave{display:flex;justify-content:center;gap:8px}
#menuAdmin .asLog .filaReg{display:grid;grid-template-columns:118px 1.3fr 1fr 110px;overflow-wrap:anywhere;gap:8px;padding:6px 8px;border-bottom:1px solid #ffffff18;font-size:12.5px}
#menuAdmin .asPag{display:flex;justify-content:center;gap:10px;align-items:center}
@media(max-width:710px){#menuAdmin .asGrid{grid-template-columns:1fr}#menuAdmin .asLog .filaReg{grid-template-columns:1fr 1fr;font-size:11px}}
`
document.head.appendChild(estilo)

const erroresRegistro={sin_fondos:'Недостаточно средств',sin_permiso:'Нет прав администратора',sin_jugador:'Игрок не найден',mismo_jugador:'Недопустимый игрок',sin_cuenta:'Нет серверного аккаунта',monto_invalido:'Неверная сумма',max_saldo:'Превышен максимальный баланс',sin_posicion:'Позиция неизвестна',texto_invalido:'Неверный текст',error:'Ошибка сервера',ya_licencia:'Права уже выданы',sin_licencia:'Нет прав'}

registrarSeccionAdmin('ajustes',{
 titulo:'Настройки',
 montar(host,api){
  const raiz=api.el('div','as')
  host.append(raiz)
  let вид='настройки'
  let черновик={...ajustesAdmin}
  let журнал=[]
  let pagina=1,paginas=1
  const свои=new Set()
  const pedir=datos=>{const id=api.pedir(datos);if(id)свои.add(id);return id}

  function переключатель(ключ,подпись){
   const item=api.el('div','asItem')
   item.append(api.el('span','',подпись))
   const sw=api.el('button','asSw'+(черновик[ключ]?' on':''))
   sw.type='button'
   sw.setAttribute('aria-pressed',черновик[ключ]?'true':'false')
   sw.append(api.el('i'))
   sw.onclick=()=>{черновик[ключ]=!черновик[ключ];pintar()}
   item.append(sw)
   return item
  }

  function pintar(){
   raiz.replaceChildren()
   if(вид==='журнал'){
    raiz.append(api.el('h4','','Журнал действий'))
    const box=api.el('div','asLog')
    if(!журнал.length)box.append(api.el('small','','Записей пока нет'))
    for(const f of журнал){
     const fila=api.el('div','filaReg')
     const когда=new Date(f.t||0)
     fila.append(api.el('span','',Number.isFinite(когда.getTime())?когда.toLocaleString('ru-RU',{hour12:false}):''))
     fila.append(api.el('span','',String(f.admin||'')+' · '+String(f.accionRu||f.accion||'')))
     fila.append(api.el('span','',String(f.objetivo||'')+(Number.isSafeInteger(f.monto)?' · '+new Intl.NumberFormat('ru-RU').format(f.monto)+' ₸':'')))
     fila.append(api.el('span','',f.ok?'успех':'ошибка'+(f.codigo?' '+(erroresRegistro[f.codigo]||f.codigo):'')))
     box.append(fila)
    }
    raiz.append(box)
    const pag=api.el('div','asPag')
    const назад=api.el('button','','‹ Назад'),вперёд=api.el('button','','Вперёд ›'),к=api.el('button','','К настройкам')
    назад.type=вперёд.type=к.type='button'
    назад.disabled=pagina<=1
    вперёд.disabled=pagina>=paginas
    назад.onclick=()=>pedir({op:'registro',pagina:pagina-1})
    вперёд.onclick=()=>pedir({op:'registro',pagina:pagina+1})
    к.onclick=()=>{вид='настройки';pintar()}
    pag.append(назад,api.el('span','','Страница '+pagina+' из '+paginas),вперёд,к)
    raiz.append(pag)
    return
   }
   const titulo=api.el('h4','adminTitulo');titulo.append(iconoAdmin('ajustes'),document.createTextNode('Настройки'));raiz.append(titulo)
   raiz.append(api.el('small','','Параметры администрирования'))
   const grid=api.el('div','asGrid')
   grid.append(переключатель('confirmarDinero','Подтверждать выдачу и снятие денег'))
   grid.append(переключатель('confirmarBloqueo','Подтверждать блокировку'))
   grid.append(переключатель('aprobarLideres','Требовать одобрение руководителей'))
   grid.append(переключатель('uvedomleniya','Показывать уведомления админу'))
   const log=api.el('button','','Открыть журнал действий')
   log.type='button'
   log.onclick=()=>{вид='журнал';pedir({op:'registro',pagina:1})}
   const item=api.el('div','asItem')
   item.append(log)
   grid.append(item)
   raiz.append(grid)
   const save=api.el('div','asSave')
   const b=api.el('button','primario','Сохранить')
   b.type='button'
   b.onclick=()=>pedir({op:'ajustes_guardar',ajustes:{...черновик}})
   save.append(b)
   raiz.append(save)
  }

  raiz._ajustes={
   cargar(){pedir({op:'ajustes_estado'})},
   mensaje(m){
    if(m.ajustes&&typeof m.ajustes==='object'){
     prinyatAjustes(m.ajustes)
     primenitUvedomleniya()
     черновик={...ajustesAdmin}
     if(свои.has(m.opId)){
      свои.delete(m.opId)
      if(m.ok)api.estado('Настройки сохранены')
     }
     if(вид==='настройки')pintar()
     return true
    }
    if(Array.isArray(m.registro)&&вид==='журнал'){
     журнал=m.registro
     pagina=m.pagina||1
     paginas=m.paginas||1
     pintar()
     return true
    }
    return false
   }
  }
  pintar()
 },
 mostrar(){
  document.querySelector('#menuAdmin [data-seccion="ajustes"] .as')?._ajustes?.cargar()
 },
 mensaje(m){
  return document.querySelector('#menuAdmin [data-seccion="ajustes"] .as')?._ajustes?.mensaje(m)||false
 }
})
