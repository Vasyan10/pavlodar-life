// Вкладка «Руководители». Подключается каркасом через dist/adminApi.js.
import {registrarSeccionAdmin} from './adminApi.js'

const POR=5
let host=null,api=null
let pagina=1,q=''
let filas=[]
let elegida=null
let vista='lista'
let akim=null

function estilo(){
 if(document.getElementById('cssAdminLideres'))return
 const s=document.createElement('style')
 s.id='cssAdminLideres'
 s.textContent=`
 #menuAdmin .wbLid{display:flex;flex-direction:column;gap:6px;min-height:0;height:100%;overflow:hidden}
 #menuAdmin .wbLid .bar{display:flex;gap:6px;align-items:center}
 #menuAdmin .wbLid input[type=search],#menuAdmin .wbLid input[type=text],#menuAdmin .wbLid input[type=number]{flex:1;min-width:0;background:#121a22;color:#f2f5f7;border:1px solid #ffffff33;border-radius:8px;padding:6px 8px}
 #menuAdmin .wbLid .tabla{border:1px solid #ffffff28;border-radius:10px;overflow:hidden}
 #menuAdmin .wbLid .tr{display:grid;grid-template-columns:1.4fr 1.2fr .7fr .9fr;gap:6px;align-items:center;min-height:30px;padding:0 8px;border-top:1px solid #ffffff18;font-size:12.5px}
 #menuAdmin .wbLid .tr.cab{border-top:0;color:#c9d3da;font-size:11.5px}
 #menuAdmin .wbLid .tr.sel{background:#3a2e10}
 #menuAdmin .wbLid .pto{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px}
 #menuAdmin .wbLid .ok{background:#3dcc7a} #menuAdmin .wbLid .vac{background:#e0b33a}
 #menuAdmin .wbLid .acts{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
 #menuAdmin .wbLid label{display:flex;gap:5px;align-items:center;font-size:12px}
 #menuAdmin .wbLid .pag{display:flex;gap:8px;align-items:center;justify-content:center;font-size:12px}
 #menuAdmin .wbLid button{flex:0 0 auto}
 #menuAdmin .wbLid .nazad{align-self:flex-start;width:auto}
 #menuAdmin .wbLid .tr>span{min-width:0;overflow-wrap:anywhere}
 @media(max-width:710px){
  #menuAdmin .wbLid .bar,#menuAdmin .wbLid .acts{flex-wrap:wrap}
  #menuAdmin .wbLid .acts input{flex:1 1 100%;width:100%}
  #menuAdmin .wbLid .tr{grid-template-columns:1.2fr 1fr;font-size:11px}
 }
 `
 document.head.appendChild(s)
}

function btn(texto,fn,cls=''){
 const b=api.el('button',cls,texto);b.type='button';b.onclick=fn;return b
}

function pintar(){
 if(!host)return
 host.replaceChildren()
 const raiz=api.el('div','wbLid')
 if(vista==='akim'){pintarAkim(raiz);host.append(raiz);return}
 const bar=api.el('div','bar')
 const buscar=api.el('input');buscar.type='search';buscar.placeholder='Должность или игрок';buscar.value=q
 buscar.onkeydown=e=>{if(e.key==='Enter'){q=buscar.value.trim();pagina=1;pedir()}}
 bar.append(buscar,btn('Обновить',()=>{q=buscar.value.trim();pedir()}),btn('Выборы акима',()=>{vista='akim';api.pedir({op:'akim_estado'})}))
 raiz.append(bar)
 const tabla=api.el('div','tabla')
 const cab=api.el('div','tr cab')
 for(const t of ['Должность','Игрок','ID','Статус'])cab.append(api.el('span','',t))
 tabla.append(cab)
 const desde=(pagina-1)*POR
 for(const f of filas.slice(desde,desde+POR)){
  const tr=api.el('div','tr'+(elegida&&elegida.empresa===f.empresa?' sel':''))
  tr.append(api.el('span','',f.puesto||f.empresa))
  tr.append(api.el('span','',f.jugador||'—'))
  tr.append(api.el('span','',f.id||'—'))
  const st=api.el('span')
  const p=api.el('i','pto '+(f.estado==='asignado'?'ok':'vac'))
  st.append(p,document.createTextNode(f.estado==='asignado'?(f.enLinea?'Назначен':'Назначен, не в сети'):'Вакантно'))
  tr.append(st)
  tr.onclick=()=>{elegida=f;pintar()}
  tabla.append(tr)
 }
 if(!filas.length)tabla.append(api.el('div','tr','Должностей нет'))
 raiz.append(tabla)
 const paginas=Math.max(1,Math.ceil(filas.length/POR))
 const pag=api.el('div','pag')
 const atras=btn('‹ Назад',()=>{pagina=Math.max(1,pagina-1);pintar()});atras.disabled=pagina<=1
 const vpered=btn('Вперёд ›',()=>{pagina=Math.min(paginas,pagina+1);pintar()});vpered.disabled=pagina>=paginas
 pag.append(atras,api.el('span','','Страница '+pagina+' из '+paginas),vpered)
 raiz.append(pag)
 const acts=api.el('div','acts')
 const nick=api.el('input');nick.type='text';nick.maxLength=24;nick.placeholder='Ник или ID игрока'
 const chk=api.el('input');chk.type='checkbox';chk.checked=!!elegida?.requiereAprobacion
 chk.onchange=()=>{if(elegida)api.pedir({op:'lideres_aprobacion',empresa:elegida.empresa,valor:chk.checked})}
 const lab=api.el('label');lab.append(chk,document.createTextNode('Требовать одобрение'))
 acts.append(api.el('span','',elegida?('Должность: '+elegida.puesto):'Выберите должность для управления'),nick,
  btn('Одобрить',()=>{if(elegida&&nick.value.trim())api.pedir({op:'lideres_aprobar',empresa:elegida.empresa,jugador:nick.value.trim(),valor:true})}),
  btn('Отозвать одобрение',()=>{if(elegida&&nick.value.trim())api.pedir({op:'lideres_aprobar',empresa:elegida.empresa,jugador:nick.value.trim(),valor:false})}),
  btn('Назначить',()=>{if(elegida&&nick.value.trim())api.pedir({op:'lideres_nombrar',empresa:elegida.empresa,jugador:nick.value.trim()})}),
  btn('Снять руководителя',()=>{if(elegida)api.pedir({op:'lideres_quitar',empresa:elegida.empresa})}),
  lab)
 raiz.append(acts)
 if(elegida?.aprobados?.length){
  raiz.append(api.el('div','','Одобрены: '+elegida.aprobados.map(a=>a.nombre+' ('+a.id+')').join(', ')))
 }
 host.append(raiz)
}

function pintarAkim(raiz){
 const nazad=btn('← К должностям',()=>{vista='lista';pintar()});nazad.classList.add('nazad');raiz.append(nazad)
 const e=akim||{}
 raiz.append(api.el('div','',e.abierta?'Выборы открыты':(e.ganador?'Победитель ждёт назначения: '+e.ganador.nombre:'Выборы не открыты')))
 if(e.akim)raiz.append(api.el('div','','Аким: '+e.akim.nombre+' ('+e.akim.id+')'))
 const tabla=api.el('div','tabla')
 for(const c of e.candidatos||[]){
  const tr=api.el('div','tr')
  tr.append(api.el('span','',c.nombre),api.el('span','',c.id||''),api.el('span','',String(c.golosov??0)),api.el('span','',''))
  tabla.append(tr)
 }
 raiz.append(tabla)
 const inp=api.el('input');inp.type='text';inp.placeholder='Кандидаты через запятую'
 const acts=api.el('div','acts')
 acts.append(inp,
  btn('Открыть выборы',()=>{
   const candidatos=inp.value.split(',').map(s=>s.trim()).filter(Boolean)
   if(candidatos.length)api.pedir({op:'akim_abrir',candidatos})
  }),
  btn('Закрыть выборы',()=>api.pedir({op:'akim_cerrar'})),
  btn('Назначить победителя',()=>api.pedir({op:'akim_nombrar'})))
 raiz.append(acts)
}

function pedir(){api?.pedir({op:'lideres_estado',q,pagina:1,porPagina:50})}

registrarSeccionAdmin('lideres',{
 titulo:'Руководители',
 montar(h,a){host=h;api=a;estilo();pintar()},
 mostrar(a){api=a;pedir()},
 ocultar(){},
 mensaje(m){
  if(!m||m.t!=='admin')return false
  if(Array.isArray(m.lideres)){
   filas=m.lideres
   if(elegida)elegida=filas.find(f=>f.empresa===elegida.empresa)||elegida
   if(vista==='lista')pintar()
   api?.estado(m.ok===false?'Не удалось загрузить руководителей':'')
   return true
  }
  if(m.lider){
   const i=filas.findIndex(f=>f.empresa===m.lider.empresa)
   if(i>=0)filas[i]=m.lider;else filas.push(m.lider)
   elegida=m.lider
   if(vista==='lista')pintar()
   return true
  }
  if(m.akim!==undefined||Array.isArray(m.candidatos)&&m.abierta!==undefined){
   akim=m
   if(vista==='akim')pintar()
   return true
  }
  return false
 }
})
