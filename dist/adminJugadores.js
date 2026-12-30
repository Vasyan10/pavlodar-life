// Вкладка «Игроки»: список онлайн, поиск и карточка. Текст игроков только через textContent.
import {registrarSeccionAdmin} from './adminApi.js'
import {ajustesAdmin} from './adminAjustes.js'
import {iconoAdmin} from './adminIconos.js'

const estilo=document.createElement('style')
estilo.textContent=`
#menuAdmin .adminHost{display:flex;flex-direction:column;min-height:0;flex:1;overflow:hidden}
#menuAdmin .aj{display:flex;flex-direction:column;gap:8px;min-height:0;flex:1;overflow:hidden}
#menuAdmin .ajTop{display:flex;align-items:center;gap:8px;flex:none}
#menuAdmin .ajTop b{color:#f0c84a}
#menuAdmin .ajCuenta{border:1px solid #e0b33a88;border-radius:999px;padding:1px 8px;color:#f0c84a;font-size:12px}
#menuAdmin .ajTop input{flex:1;min-width:0;width:auto}
#menuAdmin .ajTabla{border:1px solid #ffffff22;border-radius:10px;overflow:hidden;flex:1;min-height:0}
#menuAdmin .ajFila{display:grid;grid-template-columns:36px 1.4fr 1fr 1fr 90px;gap:8px;align-items:center;min-height:32px;padding:0 10px;border-bottom:1px solid #ffffff14;font-size:13px}
#menuAdmin .ajFila.cab{color:#c5cdd4;font-size:12px;background:#ffffff08}
#menuAdmin .ajFila.dato{cursor:pointer}
#menuAdmin .ajFila.dato:hover{background:#ffffff0a}
#menuAdmin .ajFila span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#menuAdmin .ajSaldo{color:#f0c84a}
#menuAdmin .ajPunto{display:inline-block;width:8px;height:8px;border-radius:50%;background:#3dcc7a;margin-right:6px}
#menuAdmin .ajPunto.off{background:#8a939c}
#menuAdmin .ajPag{display:flex;justify-content:center;align-items:center;gap:10px;flex:none}
#menuAdmin .ajCard{display:flex;flex-direction:column;gap:8px;min-height:0;flex:1;overflow:hidden}
#menuAdmin .ajCardTop{display:flex;align-items:center;gap:8px}
#menuAdmin .ajOnline{margin-left:auto;border:1px solid #3dcc7a88;color:#7ddea4;border-radius:999px;padding:1px 8px;font-size:12px}
#menuAdmin .ajOnline.off{border-color:#ffffff33;color:#c5cdd4}
#menuAdmin .ajGrid{display:grid;grid-template-columns:110px 1fr 150px 1fr;gap:6px 10px;border:1px solid #ffffff22;border-radius:10px;padding:8px 10px;font-size:13px}
#menuAdmin .ajGrid .k{color:#c5cdd4}
#menuAdmin .ajGrupo b{color:#f0c84a;font-size:13px}
#menuAdmin .ajAcc{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
#menuAdmin .ajBan{display:flex;flex-direction:column;gap:6px}
#menuAdmin .ajBan label{display:flex;gap:6px;align-items:center}
@media(max-width:710px){
 #menuAdmin .ajFila{grid-template-columns:24px 1.2fr .8fr 70px;font-size:11px}
 #menuAdmin .ajFila .ajId{display:none}
 #menuAdmin .ajGrid{grid-template-columns:90px 1fr;font-size:12px}
}
#menuAdmin .ajGrupos{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.9fr) minmax(0,1.25fr);gap:12px;align-items:start}
#menuAdmin .ajGrupo{border:0;padding:2px 0;min-width:0}
#menuAdmin .ajGrupo>b{display:inline-block;border-left:3px solid #e0b33a;padding-left:7px;line-height:18px}
#menuAdmin .ajAcc,#menuAdmin .ajAcc>*{box-sizing:border-box}
#menuAdmin .ajAcc input{width:100%;height:34px;padding:5px 9px}
#menuAdmin .ajAcc button{min-height:34px}
#menuAdmin .ajSuma{flex:1 1 100%}
#menuAdmin .ajFila .ajNombre{display:flex;align-items:center;gap:6px}
#menuAdmin .ajNombre .adminIcono{width:16px;height:16px;color:#c5cdd4}
#menuAdmin .ajNombre span{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#menuAdmin .ajNombreTexto{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
@media(min-width:711px){
 #menuAdmin .ajGrupos{grid-template-columns:minmax(0,1.5fr) minmax(0,.72fr) minmax(0,1.15fr)}
 #menuAdmin .ajSuma{flex:1 1 70px;width:70px;min-width:60px}
}
@media(pointer:coarse),(max-width:710px){
 #menuAdmin .aj button{flex:1 1 auto;min-width:0;white-space:normal;overflow-wrap:anywhere;padding:5px 6px;line-height:1.2}
 #menuAdmin .ajTop button{flex:0 0 auto;padding:5px 8px;white-space:nowrap}
 #menuAdmin .ajAcc button{flex:1 1 40%}
 #menuAdmin .ajSuma{flex:1 1 100%;width:100%;min-width:0}
}
@media(max-width:710px){
 #menuAdmin .ajTop{flex-wrap:wrap;gap:6px}
 #menuAdmin .ajTop .adminTitulo{order:0;white-space:nowrap;font-size:13px}
 #menuAdmin .ajTop .ajCuenta{order:1}
 #menuAdmin .ajTop .ajRefresh{order:2;margin-left:auto}
 #menuAdmin .ajTop input{order:3;flex:1 1 55%;width:0;min-width:0;height:38px;padding:4px 7px}
 #menuAdmin .ajTop .ajBuscar{order:4}
 #menuAdmin .ajFila.dato,#menuAdmin .ajFila.cab{
  grid-template-columns:minmax(0,1fr) minmax(0,1fr);
  grid-template-areas:"name balance" "id status";
  gap:2px 6px;padding:6px 7px;font-size:12px;min-height:48px
 }
 #menuAdmin .ajFila>span{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
 #menuAdmin .ajFila.dato>span:nth-child(1),#menuAdmin .ajFila.cab>span:nth-child(1){display:none}
 #menuAdmin .ajFila.dato>span:nth-child(2),#menuAdmin .ajFila.cab>span:nth-child(2){grid-area:name}
 #menuAdmin .ajFila.dato>span:nth-child(3),#menuAdmin .ajFila.cab>span:nth-child(3){display:block;grid-area:id;color:#c5cdd4}
 #menuAdmin .ajFila.dato>span:nth-child(4),#menuAdmin .ajFila.cab>span:nth-child(4){grid-area:balance;text-align:right}
 #menuAdmin .ajFila.dato>span:nth-child(5),#menuAdmin .ajFila.cab>span:nth-child(5){grid-area:status;text-align:right}
 #menuAdmin .ajFila.cab{min-height:28px;padding-top:3px;padding-bottom:3px}
 #menuAdmin .ajFila .ajNombre .adminIcono{display:none}
 #menuAdmin .ajNombre span{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
 #menuAdmin .ajGrid{grid-template-columns:minmax(0,100px) minmax(0,1fr);font-size:12px}
 #menuAdmin .ajGrid span{overflow-wrap:anywhere}
 #menuAdmin .ajCardTop button{flex:0 0 auto}
 #menuAdmin .ajCardTop b{min-width:0;overflow-wrap:anywhere}
 #menuAdmin .ajPag{gap:5px}
 #menuAdmin .ajPag button{flex:1 1 0;padding:4px 3px;font-size:11px}
 #menuAdmin .ajPag>span{flex:0 0 auto;text-align:center;font-size:11px}
 #menuAdmin .ajGrupos{grid-template-columns:minmax(0,1fr);gap:6px}
 #menuAdmin .ajAcc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:3px}
 #menuAdmin .ajAcc button{width:100%;min-width:0;padding:4px 5px;font-size:12px}
 #menuAdmin .ajAcc .ajSuma{grid-column:1/-1;width:100%;min-width:0;height:38px}
}
#menuAdmin .ajCabecera{display:contents}
@media(max-width:710px){
 #menuAdmin .aj .ajTop{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:5px}
 #menuAdmin .aj .ajCabecera{display:flex;grid-column:1/-1;align-items:center;gap:6px}
 #menuAdmin .aj .ajTop input{grid-column:1;grid-row:2}
 #menuAdmin .aj .ajTop .ajBuscar{grid-column:2;grid-row:2}
 #menuAdmin .aj .ajTop .ajRefresh{grid-column:3;grid-row:2;margin:0}
 #menuAdmin .aj .ajTop button{padding:4px 6px;font-size:11px}
}

`
document.head.appendChild(estilo)

function dinero(n){return new Intl.NumberFormat('ru-RU').format(n)+' ₸'}

registrarSeccionAdmin('jugadores',{
 titulo:'Игроки',
 montar(host,api){
  const raiz=api.el('div','aj')
  host.append(raiz)
  const свои=new Set()
  const pedir=(datos)=>{
   const id=api.pedir(datos)
   if(id)свои.add(id)
   return id
  }
  let jugadores=[]
  let q=''
  let pagina=1
  let ficha=null
  let modo='lista'
  const porPagina=()=>window.innerWidth<=710||window.innerHeight<640?5:8

  function filtrados(){
   const n=q.trim().toLowerCase()
   if(!n)return jugadores
   return jugadores.filter(j=>String(j.nombre||'').toLowerCase().includes(n)||String(j.idPublico||j.id||'').toLowerCase().includes(n))
  }

  function pintarLista(){
   modo='lista'
   raiz.replaceChildren()
   const top=api.el('div','ajTop')
   const titulo=api.el('b','adminTitulo');titulo.append(iconoAdmin('jugadores'),document.createTextNode('Игроки онлайн'))
   top.append(titulo)
   const cuenta=api.el('span','ajCuenta',String(jugadores.length))
   const busca=api.el('input')
   busca.type='search';busca.placeholder='Ник или ID';busca.value=q;busca.setAttribute('aria-label','Поиск игрока')
   const buscar=api.el('button','ajBuscar','Найти');buscar.type='button'
   const refresh=api.el('button','ajRefresh','Обновить');refresh.type='button'
   const cabecera=api.el('div','ajCabecera');cabecera.append(titulo,cuenta)
   top.append(cuenta,busca,buscar,refresh)
   top.prepend(cabecera)
   raiz.append(top)
   const tabla=api.el('div','ajTabla')
   const cab=api.el('div','ajFila cab')
   cab.append(api.el('span','','#'),api.el('span','','Игрок'),api.el('span','ajId','ID'),api.el('span','','Баланс'),api.el('span','','Статус'))
   tabla.append(cab)
   const lista=filtrados()
   const tam=porPagina()
   const paginas=Math.max(1,Math.ceil(lista.length/tam))
   if(pagina>paginas)pagina=paginas
   const trozo=lista.slice((pagina-1)*tam,pagina*tam)
   if(!trozo.length)tabla.append(api.el('div','ajFila',q.trim()?'Игрок не найден':'Игроков онлайн нет'))
   trozo.forEach((j,i)=>{
    const fila=api.el('div','ajFila dato')
    fila.append(api.el('span','',String((pagina-1)*tam+i+1)))
    const nombre=api.el('span','ajNombre');nombre.append(iconoAdmin('jugadores'),api.el('span','ajNombreTexto',String(j.nombre||'')))
    fila.append(nombre)
    fila.append(api.el('span','ajId',String(j.idPublico||j.id||'')))
    fila.append(api.el('span','ajSaldo',j.cuenta&&Number.isFinite(j.saldo)?dinero(j.saldo):'—'))
    const st=api.el('span')
    st.append(api.el('i','ajPunto'),document.createTextNode('Онлайн'))
    fila.append(st)
    fila.onclick=()=>abrirKartochku(j)
    tabla.append(fila)
   })
   raiz.append(tabla)
   const pag=api.el('div','ajPag')
   const atras=api.el('button','','‹ Назад'),adelante=api.el('button','','Вперёд ›')
   atras.type=adelante.type='button'
   atras.disabled=pagina<=1
   adelante.disabled=pagina>=paginas
   atras.onclick=()=>{pagina--;pintarLista()}
   adelante.onclick=()=>{pagina++;pintarLista()}
   pag.append(atras,api.el('span','','Страница '+pagina+' из '+paginas),adelante)
   raiz.append(pag)
   const aplicar=()=>{q=busca.value;pagina=1;pintarLista()}
   buscar.onclick=async()=>{
    q=busca.value.trim()
    pagina=1
    if(q&&!filtrados().length){
     const id=pedir({op:'jugadores_buscar',q})
     if(id)busca.dataset.espera='1'
     return
    }
    pintarLista()
   }
   busca.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();buscar.click()}}
   refresh.onclick=()=>pedir({op:'estado'})
  }

  function abrirKartochku(j){
   ficha={
    nombre:j.nombre,
    id:j.idPublico||j.id,
    conexion:j.enLinea===false?'':(j.conexion||(j.idPublico?j.id:j.id)),
    enLinea:j.enLinea!==false,
    cuenta:!!j.cuenta,
    saldo:j.saldo,
    licencia:!!j.licencia,
    dueno:!!j.dueno
   }
   pintarKartochku()
  }

  function pintarKartochku(ban){
   modo=ban?'ban':'card'
   raiz.replaceChildren()
   const card=api.el('div','ajCard')
   const top=api.el('div','ajCardTop')
   const atras=api.el('button','','← К списку');atras.type='button'
   atras.onclick=()=>{ficha=null;pintarLista()}
   top.append(atras,api.el('b','','Игрок: '+String(ficha.nombre||'')))
   const badge=api.el('span','ajOnline'+(ficha.enLinea?'':' off'),ficha.enLinea?'Онлайн':'Офлайн')
   top.append(badge)
   card.append(top)
   const grid=api.el('div','ajGrid')
   const par=(k,v,cls)=>{grid.append(api.el('span','k',k),api.el('span',cls||'',v))}
   par('ID',String(ficha.id||''))
   par('Статус',ficha.enLinea?'Онлайн':'Офлайн')
   par('Никнейм',String(ficha.nombre||''))
   par('Водительские права',ficha.cuenta?(ficha.licencia?'Есть':'Нет'):'Нет серверного аккаунта')
   par('Баланс',ficha.cuenta&&Number.isFinite(ficha.saldo)?dinero(ficha.saldo):'—','ajSaldo')
   const suma=api.el('input')
   suma.type='number';suma.min='1';suma.step='1';suma.inputMode='numeric';suma.placeholder='Сумма, ₸';suma.setAttribute('aria-label','Сумма, ₸')
   card.append(grid)

   if(ban){
    const form=api.el('div','ajBan')
    form.append(api.el('b','','Заблокировать игрока'))
    const motivo=api.el('input');motivo.placeholder='Причина';motivo.maxLength=160;motivo.setAttribute('aria-label','Причина')
    const minutos=api.el('input');minutos.type='number';minutos.min='1';minutos.placeholder='Срок, минут';minutos.setAttribute('aria-label','Срок, минут')
    const navsegda=api.el('input');navsegda.type='checkbox'
    const lab=api.el('label');lab.append(navsegda,document.createTextNode('Навсегда'))
    const comentario=api.el('input');comentario.placeholder='Комментарий';comentario.maxLength=80;comentario.setAttribute('aria-label','Комментарий')
    const acc=api.el('div','ajAcc')
    const ok=api.el('button','primario','Заблокировать');ok.type='button'
    const cancel=api.el('button','','Отмена');cancel.type='button'
    cancel.onclick=()=>pintarKartochku()
    ok.onclick=async()=>{
     const razon=[motivo.value.trim(),comentario.value.trim()].filter(Boolean).join(' · ')
     if(!razon){api.estado('Укажите причину');return}
     const plazo=navsegda.checked?'навсегда':(Number(minutos.value)+' мин')
     if(!navsegda.checked&&!(Number.isSafeInteger(Number(minutos.value))&&Number(minutos.value)>0)){api.estado('Укажите срок или «Навсегда»');return}
     if(ajustesAdmin.confirmarBloqueo&&!await api.confirmar('Заблокировать '+ficha.nombre+'? Причина: '+razon+'. Срок: '+plazo))return
     const datos={op:'bloqueos_poner',jugador:ficha.nombre,motivo:razon}
     if(navsegda.checked)datos.permanente=true
     else datos.minutos=Number(minutos.value)
     pedir(datos)
    }
    acc.append(ok,cancel)
    form.append(motivo,minutos,lab,comentario,acc)
    card.append(form)
    raiz.append(card)
    return
   }

   const monto=()=>{
    const n=Number(suma.value)
    return Number.isSafeInteger(n)&&n>0?n:null
   }
   const dineroOp=async(accion)=>{
    const n=monto()
    if(!n){api.estado('Введите целое положительное число');return}
    const tipo=accion==='dar'?'Выдать':'Снять'
    if(accion==='quitar'&&ficha.cuenta&&Number.isFinite(ficha.saldo)&&n>ficha.saldo){api.estado('Недостаточно средств');return}
    if(ajustesAdmin.confirmarDinero&&!await api.confirmar(tipo+' '+dinero(n)+' игроку '+ficha.nombre+'?'))return
    if(ficha.enLinea&&ficha.conexion)pedir({op:accion,a:ficha.conexion,monto:n})
    else pedir({op:'jugadores_cuenta',jugador:ficha.nombre,accion,monto:n})
   }
   const licencia=async(valor)=>{
    if(ficha.cuenta&&!!ficha.licencia===valor){api.estado(valor?'Права уже выданы':'У игрока нет прав');return}
    if(ficha.enLinea&&ficha.conexion)pedir({op:'licencia',a:ficha.conexion,valor})
    else pedir({op:'jugadores_cuenta',jugador:ficha.nombre,accion:'licencia',valor})
   }
   const grupos=api.el('div','ajGrupos')
   card.append(grupos)
   suma.className='ajSuma'
   const grupo=(titulo,botones)=>{
    const g=api.el('div','ajGrupo')
    g.append(api.el('b','',titulo))
    const acc=api.el('div','ajAcc')
    for(const b of botones)acc.append(b)
    g.append(acc)
    grupos.append(g)
   }
   const btn=(texto,fn,cls)=>{const b=api.el('button',cls||'',texto);b.type='button';b.onclick=fn;return b}
   grupo('Баланс',[
    suma,
    btn('Выдать',()=>dineroOp('dar'),'primario'),
    btn('Снять',()=>dineroOp('quitar'))
   ])
   grupo('Перемещение',[
    btn('К игроку',()=>{
     if(!ficha.enLinea){api.estado('Игрок не в сети. Перемещение недоступно.');return}
     pedir({op:'ir',a:ficha.conexion})
    }),
    btn('Ко мне',()=>{
     if(!ficha.enLinea){api.estado('Игрок не в сети. Перемещение недоступно.');return}
     pedir({op:'traer',a:ficha.conexion})
    })
   ])
   const upravlenie=[
    btn('Выдать права',()=>licencia(true)),
    btn('Забрать права',()=>licencia(false)),
    btn('Заблокировать',()=>pintarKartochku(true))
   ]
   if(ficha.enLinea&&!ficha.dueno)upravlenie.push(btn('Кикнуть',async()=>{
    if(ajustesAdmin.confirmarBloqueo&&!await api.confirmar('Кикнуть игрока '+ficha.nombre+'?'))return
    pedir({op:'kick',a:ficha.conexion})
   }))
   grupo('Управление',upravlenie)
   raiz.append(card)
  }

  raiz._jugadores={
   set(lista){jugadores=Array.isArray(lista)?lista:jugadores;if(modo==='lista')pintarLista();else if(ficha&&ficha.enLinea){
    const vivo=jugadores.find(j=>j.id===ficha.conexion)||jugadores.find(j=>j.idPublico&&j.idPublico===ficha.id)
    if(vivo){ficha.conexion=vivo.id;ficha.saldo=vivo.saldo;ficha.licencia=!!vivo.licencia;ficha.cuenta=!!vivo.cuenta;ficha.nombre=vivo.nombre;pintarKartochku(modo==='ban')}
   }},
   mensaje(m){
    if(m.op==='jugadores_buscar'||m.jugador&&m.opId){}
    if(Array.isArray(m.jugadores))this.set(m.jugadores)
    const наш=свои.has(m.opId)
    if(наш)свои.delete(m.opId)
    if(наш&&m.jugador&&typeof m.jugador==='object'&&m.jugador.nombre){
     abrirKartochku({...m.jugador,enLinea:!!m.jugador.enLinea})
     return true
    }
    if(наш&&m.codigo==='no_encontrado'){api.estado('Игрок не найден');if(modo==='lista')pintarLista();return true}
    if(наш&&m.ok&&m.bloqueo&&ficha){api.estado('Игрок заблокирован');ficha=null;pintarLista();return true}
    return false
   }
  }
  pintarLista()
 },
 mostrar(api){api.pedir({op:'estado'})},
 mensaje(m){
  const host=document.querySelector('#menuAdmin [data-seccion="jugadores"] .aj')
  if(!host||!host._jugadores)return false
  return host._jugadores.mensaje(m)
 }
})
