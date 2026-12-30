// Вкладка «Блокировки». Подключается каркасом через dist/adminApi.js.
import {registrarSeccionAdmin} from './adminApi.js'

const POR=6
let host=null,api=null
let pagina=1,paginas=1,q=''
let filas=[]
let elegida=null
let forma=false
const svoi=new Set()

function estilo(){
 if(document.getElementById('cssAdminBloqueos'))return
 const s=document.createElement('style')
 s.id='cssAdminBloqueos'
 s.textContent=`
 #menuAdmin .wbBan{display:flex;flex-direction:column;gap:6px;min-height:0;height:100%;overflow:hidden}
 #menuAdmin .wbBan .bar,#menuAdmin .wbBan .acts{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
 #menuAdmin .wbBan input,#menuAdmin .wbBan select{min-width:0;background:#121a22;color:#f2f5f7;border:1px solid #ffffff33;border-radius:8px;padding:6px 8px}
 #menuAdmin .wbBan .tabla{border:1px solid #ffffff28;border-radius:10px;overflow:hidden}
 #menuAdmin .wbBan .tr{display:grid;grid-template-columns:1.1fr .8fr 1.3fr 1fr .7fr;gap:6px;align-items:center;min-height:30px;padding:0 8px;border-top:1px solid #ffffff18;font-size:12.5px}
 #menuAdmin .wbBan button{flex:0 0 auto}
 #menuAdmin .wbBan .tr>span{min-width:0;overflow-wrap:anywhere}
 @media(max-width:710px){
  #menuAdmin .wbBan .tr{grid-template-columns:1fr .9fr;gap:2px 6px;padding:4px 6px;font-size:11px}
  #menuAdmin .wbBan .bar{flex-wrap:wrap}
 }
 #menuAdmin .wbBan .tr.cab{border-top:0;color:#c9d3da;font-size:11.5px}
 #menuAdmin .wbBan .pag{display:flex;gap:8px;justify-content:center;align-items:center;font-size:12px}
 `
 document.head.appendChild(s)
}
function btn(texto,fn){const b=api.el('button','',texto);b.type='button';b.onclick=fn;return b}
function kogda(b){
 if(b.permanente||b.hasta==null)return 'Навсегда'
 const d=new Date(b.hasta)
 return d.toLocaleString('ru-RU',{hour12:false})
}
function pintar(){
 if(!host)return
 host.replaceChildren()
 const raiz=api.el('div','wbBan')
 if(forma){pintarForma(raiz);host.append(raiz);return}
 if(elegida){pintarKart(raiz);host.append(raiz);return}
 const bar=api.el('div','bar')
 const buscar=api.el('input');buscar.type='search';buscar.placeholder='Игрок, ID или причина';buscar.value=q
 buscar.onkeydown=e=>{if(e.key==='Enter'){q=buscar.value.trim();pagina=1;pedir()}}
 bar.append(buscar,btn('Обновить',()=>{q=buscar.value.trim();pedir()}))
 raiz.append(bar)
 const tabla=api.el('div','tabla')
 const cab=api.el('div','tr cab')
 for(const t of ['Игрок','ID','Причина','До','Статус'])cab.append(api.el('span','',t))
 tabla.append(cab)
 for(const b of filas){
  const tr=api.el('div','tr')
  tr.append(api.el('span','',b.jugador),api.el('span','',b.id||'—'),api.el('span','',b.motivo||'—'),api.el('span','',kogda(b)),api.el('span','',b.estado==='activo'?'Активна':b.estado))
  tr.onclick=()=>{elegida=b;pintar()}
  tabla.append(tr)
 }
 if(!filas.length)tabla.append(api.el('div','tr','Блокировок нет'))
 raiz.append(tabla)
 const pag=api.el('div','pag')
 const atras=btn('‹ Назад',()=>{pagina=Math.max(1,pagina-1);pedir()});atras.disabled=pagina<=1
 const vpered=btn('Вперёд ›',()=>{pagina=Math.min(paginas,pagina+1);pedir()});vpered.disabled=pagina>=paginas
 pag.append(atras,api.el('span','','Страница '+pagina+' из '+paginas),vpered)
 raiz.append(pag)
 raiz.append(btn('+ Заблокировать игрока',()=>{forma=true;pintar()}))
 host.append(raiz)
}
function pintarForma(raiz){
 raiz.append(api.el('div','','Заблокировать игрока'))
 const jugador=api.el('input');jugador.placeholder='Ник или ID'
 const motivo=api.el('input');motivo.placeholder='Причина';motivo.maxLength=160
 const srok=api.el('select')
 for(const [v,t] of [['60','1 час'],['1440','1 день'],['10080','7 дней'],['0','Навсегда']]){
  const o=api.el('option','',t);o.value=v;srok.append(o)
 }
 const acts=api.el('div','acts')
 acts.append(jugador,motivo,srok,
  btn('Проверить',()=>{if(jugador.value.trim()){const id=api.pedir({op:'bloqueos_comprobar',jugador:jugador.value.trim()});if(id)svoi.add(id)}}),
  btn('Заблокировать',async()=>{
   const j=jugador.value.trim(),mot=motivo.value.trim()
   if(!j||!mot){api.estado('Укажите игрока и причину');return}
   const navsegda=srok.value==='0'
   const ok=await api.confirmar('Заблокировать '+j+'? Причина: '+mot+(navsegda?'. Навсегда.':'.'))
   if(!ok)return
   api.pedir(navsegda?{op:'bloqueos_poner',jugador:j,motivo:mot,permanente:true}:{op:'bloqueos_poner',jugador:j,motivo:mot,minutos:Number(srok.value)})
  }),
  btn('Отмена',()=>{forma=false;pintar()}))
 raiz.append(acts)
}
function pintarKart(raiz){
 const b=elegida
 raiz.append(btn('← К списку',()=>{elegida=null;pintar()}))
 const tabla=api.el('div','tabla')
 const stroka=(a,v)=>{const tr=api.el('div','tr');tr.append(api.el('span','',a),api.el('span','',v));tabla.append(tr)}
 stroka('Игрок',b.jugador)
 stroka('ID',b.id||'—')
 stroka('Причина',b.motivo||'—')
 stroka('Кто',b.por||'—')
 stroka('Когда',b.desde?new Date(b.desde).toLocaleString('ru-RU',{hour12:false}):'—')
 stroka('До',kogda(b))
 raiz.append(tabla)
 raiz.append(btn('Разблокировать',async()=>{
  if(!await api.confirmar('Разблокировать '+b.jugador+'?'))return
  api.pedir({op:'bloqueos_quitar',jugador:b.clave||b.jugador})
 }))
}
function pedir(){api?.pedir({op:'bloqueos_estado',q,pagina,porPagina:POR})}

registrarSeccionAdmin('bloqueos',{
 titulo:'Блокировки',
 montar(h,a){host=h;api=a;estilo();pintar()},
 mostrar(a){api=a;pedir()},
 ocultar(){},
 mensaje(m){
  if(!m||m.t!=='admin')return false
  if(Array.isArray(m.bloqueos)){
   filas=m.bloqueos;pagina=m.pagina||1;paginas=m.paginas||1
   if(elegida)elegida=filas.find(b=>b.clave===elegida.clave)||null
   forma=false
   pintar()
   return true
  }
  if(m.jugador&&typeof m.jugador==='object'&&m.bloqueos===undefined&&!m.bloqueo&&svoi.has(m.opId)){
   svoi.delete(m.opId)
   api?.estado('Игрок найден: '+m.jugador.nombre+' ('+m.jugador.id+')'+(m.jugador.enLinea?', в сети':', не в сети'))
   return true
  }
  if(m.bloqueo){forma=false;elegida=null;pedir();return true}
  return false
 }
})
