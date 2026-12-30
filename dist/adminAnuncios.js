// Вкладка «Объявления»: отправка всем онлайн и история.
import {registrarSeccionAdmin} from './adminApi.js'
import {iconoAdmin} from './adminIconos.js'

const estilo=document.createElement('style')
estilo.textContent=`
#menuAdmin .aa{display:flex;flex-direction:column;gap:8px;min-height:0;flex:1;overflow:hidden}
#menuAdmin .aa h4{margin:0;color:#f0c84a;font-size:16px}
#menuAdmin .aa small{color:#c5cdd4}
#menuAdmin .aaForm{display:flex;gap:8px;align-items:center}
#menuAdmin .aaForm input{flex:1;min-width:0;width:auto}
#menuAdmin .aaHist{border:1px solid #ffffff22;border-radius:10px;overflow:hidden;flex:1;min-height:0}
#menuAdmin .aaFila{display:grid;grid-template-columns:150px 1fr 120px;gap:8px;align-items:center;min-height:32px;padding:4px 10px;border-bottom:1px solid #ffffff14;font-size:13px}
#menuAdmin .aaFila.cab{color:#c5cdd4;font-size:12px;background:#ffffff08}
#menuAdmin .aaFila span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#menuAdmin .aaPag{display:flex;justify-content:center;align-items:center;gap:10px}
@media(max-width:710px){#menuAdmin .aaFila{grid-template-columns:1fr;font-size:11px}#menuAdmin .aaForm{flex-direction:column;align-items:stretch}}
`
document.head.appendChild(estilo)

registrarSeccionAdmin('anuncios',{
 titulo:'Объявления',
 montar(host,api){
  const raiz=api.el('div','aa')
  host.append(raiz)
  const свои=new Set()
  let pagina=1
  let история=[]
  let paginas=1
  const pedir=datos=>{const id=api.pedir(datos);if(id)свои.add(id);return id}

  const campo=api.el('input')
  function pintar(){
   if(!raiz.childElementCount){
   const titulo=api.el('h4','adminTitulo');titulo.append(iconoAdmin('anuncios'),document.createTextNode('Объявления'));raiz.append(titulo)
   raiz.append(api.el('small','','Сообщение всем игрокам онлайн'))
   const form=api.el('div','aaForm')
   campo.maxLength=300
   campo.placeholder='Текст объявления'
   campo.setAttribute('aria-label','Текст объявления')
   const enviar=api.el('button','primario','Отправить всем')
   enviar.type='button'
   enviar.onclick=()=>{
    const t=campo.value.trim()
    if(!t){api.estado('Введите текст объявления');return}
    if(t.length>300){api.estado('Введите текст до 300 символов');return}
    pedir({op:'anuncio',texto:t})
   }
   campo.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enviar.click()}}
   form.append(campo,enviar)
   raiz.append(form)
   raiz.append(api.el('b','','Последние объявления'))
   }
   raiz.querySelector('.aaHist')?.remove()
   raiz.querySelector('.aaPag')?.remove()
   const hist=api.el('div','aaHist')
   const cab=api.el('div','aaFila cab')
   cab.append(api.el('span','','Время'),api.el('span','','Сообщение'),api.el('span','','Администратор'))
   hist.append(cab)
   if(!история.length)hist.append(api.el('div','aaFila','Объявлений пока нет'))
   for(const f of история){
    const fila=api.el('div','aaFila')
    const cuando=new Date(f.t||0)
    fila.append(api.el('span','',Number.isFinite(cuando.getTime())?cuando.toLocaleString('ru-RU',{hour12:false}):''))
    fila.append(api.el('span','',String(f.texto||'')))
    fila.append(api.el('span','',String(f.admin||'')))
    hist.append(fila)
   }
   raiz.append(hist)
   const pag=api.el('div','aaPag')
   const atras=api.el('button','','‹ Назад'),adelante=api.el('button','','Вперёд ›')
   atras.type=adelante.type='button'
   atras.disabled=pagina<=1
   adelante.disabled=pagina>=paginas
   atras.onclick=()=>pedir({op:'anuncios_historia',pagina:pagina-1})
   adelante.onclick=()=>pedir({op:'anuncios_historia',pagina:pagina+1})
   pag.append(atras,api.el('span','','Страница '+pagina+' из '+paginas),adelante)
   raiz.append(pag)
  }

  raiz._anuncios={
   cargar(){pedir({op:'anuncios_historia',pagina})},
   mensaje(m){
    if(Array.isArray(m.anuncios)){
     история=m.anuncios
     pagina=m.pagina||1
     paginas=m.paginas||1
     pintar()
     return true
    }
    const наш=свои.has(m.opId)
    if(наш)свои.delete(m.opId)
    if(наш&&m.ok){
     api.estado('Объявление отправлено')
     campo.value=''
     pedir({op:'anuncios_historia',pagina:1})
     return true
    }
    return false
   }
  }
  pintar()
 },
 mostrar(){
  const raiz=document.querySelector('#menuAdmin [data-seccion="anuncios"] .aa')
  raiz?._anuncios?.cargar()
 },
 mensaje(m){
  const raiz=document.querySelector('#menuAdmin [data-seccion="anuncios"] .aa')
  return raiz?._anuncios?.mensaje(m)||false
 }
})
