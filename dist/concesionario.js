// Автосалон Aster.kz (ул. Торговая, 1): показ 6 машин на площадке и покупка в гараж.
import {tr} from './idioma.js'
import {registrarLugar,marcarLugar} from './lugaresJuego.js'
import {AVTOSALON_ASTER} from './avtosalonAster.js'
import {AUTOS_SALON,buscarAutoCatalogo,enVenta} from './garajeConfig.js'
import {CLASES_AVTOPARK} from './avtoparkCatalogo.js'
import {pesos} from './arsenal.js'
import {avisoSinLicencia} from './accesoVehiculo.js'

export const LUGAR_AVTOSALON={
 id:AVTOSALON_ASTER.id,
 nombre:AVTOSALON_ASTER.nombre,
 direccion:AVTOSALON_ASTER.direccion,
 x:39005.3,
 z:37341.6,
 a:-1.6025,
 color:'#38bdf8',
 palabrasClave:[
  'автосалон','машины','купить авто','купить машину','aster','астер','торговая',
  'chevrolet','шевроле','cobalt','кобальт','hyundai','хендай','sonata','соната',
  'kia','киа','k5','toyota','тойота','camry','камри','daewoo','дэу','nexia','нексия',
  'авто','подержанная','көлік','автосалон aster','car dealer','buy car','concesionario','ertis','эртис','aqsu','saryarqa','alatau','sunkar',
 ],
}

registrarLugar(LUGAR_AVTOSALON)

const RADIO_CARGA=160
const RADIO_DESCARGA=220
const RADIO_AUTO=3.1
const RADIO_PUNTO=6.5

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}

export function concesionario({
 p,hud,say,arsenal,garaje,liberar,
 tieneLicencia=()=>true,
 crearExhibicion=null,
 activo=true,
}){
 if(!activo){
  const vacio={abrir(){},cerrar(){},usar:()=>false,etiqueta:()=>'',actualizar(){},comprar:()=>({ok:false,motivo:'inactivo'}),catalogo:()=>AUTOS_SALON,estado:()=>({abierto:false,cargados:0})}
  return vacio
 }

 let abierto=false
 let elegidoId=AUTOS_SALON[AUTOS_SALON.length-1]?.id||''
 let vkladka='vse'
 let pokrytie='glynec'
 let comprando=false
 let cargados=false
 const exhibicion=[]

 const puestos=AUTOS_SALON.map(auto=>({
  auto,
  spot:auto.puesto||(Number.isInteger(auto.puestoIdx)?AVTOSALON_ASTER.display[auto.puestoIdx]:null),
 })).filter(x=>!!x.spot)

 // CSS компактного окна в стиле #menuGaraje
 if(hud&&typeof document!=='undefined'&&!document.getElementById('cssConcesionario')){
  const st=document.createElement('style')
  st.id='cssConcesionario'
  st.textContent=`
   #menuSalon{position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(460px,93vw);max-height:84vh;
    background:#10171af2;border:1px solid #ffffff26;border-radius:16px;color:#edf2f0;z-index:26;
    display:flex;flex-direction:column;box-shadow:0 22px 60px #000a;backdrop-filter:blur(10px);
    font:13.5px/1.4 system-ui,-apple-system,sans-serif;pointer-events:auto}
   #menuSalon[hidden]{display:none}
   #menuSalon header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 15px;border-bottom:1px solid #ffffff1a}
   #menuSalon header h3{margin:0;font-size:15px;font-weight:700}
   #menuSalon header small{display:block;color:#a8bbb6;font-size:12px;font-weight:400}
   #menuSalon .saldo{font-weight:700;color:#8cf2a7;font-size:13px;white-space:nowrap}
   #menuSalon .cerrar{background:none;border:0;color:#a8bbb6;font-size:22px;cursor:pointer;line-height:1;padding:2px 6px}
   #menuSalon .lista{overflow:auto;padding:10px 14px 14px;display:flex;flex-direction:column;gap:8px}
   #menuSalon .card{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:11px;
    background:#ffffff0a;border:1px solid #ffffff1c;cursor:pointer}
   #menuSalon .card.activo{border-color:#38bdf8;background:#38bdf81a}
   #menuSalon .card b{display:block;font-size:13.5px}
   #menuSalon .card small{display:block;color:#a8bbb6;font-size:12px}
   #menuSalon .badge{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:999px;font-size:10.5px;font-weight:700;
    background:#e8c23a29;color:#f5d55c;border:1px solid #e8c23a66;vertical-align:middle}
   #menuSalon .precio{font-weight:700;color:#eef6f4;font-size:13px;margin-top:2px}
   #menuSalon .btnComprar{background:#1b8b5a;border:0;color:#fff;border-radius:9px;padding:7px 12px;font-weight:700;cursor:pointer;white-space:nowrap;font-size:12.5px}
   #menuSalon .btnComprar:hover{background:#22a36a}
   #menuSalon .btnComprar:disabled{background:#ffffff1a;color:#93a6a1;cursor:default}
   #menuSalon .aviso{padding:8px 14px 0;color:#f5c26b;font-size:12px}
   #menuSalon .vkladki{display:flex;gap:6px;overflow-x:auto;padding:8px 14px 2px;-webkit-overflow-scrolling:touch;scrollbar-width:thin;flex:0 0 auto}
   #menuSalon .vkladka{flex:0 0 auto;border:1px solid #ffffff26;background:#ffffff0d;color:#d5e2de;border-radius:999px;padding:6px 12px;font-weight:600;font-size:12.5px;cursor:pointer;white-space:nowrap}
   #menuSalon .vkladka.activo{background:#38bdf833;border-color:#38bdf8;color:#fff}
   #menuSalon .lista{min-height:0;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
   @media (max-width:520px),(max-height:480px){
    #menuSalon{width:96vw;max-height:92dvh;border-radius:12px}
    #menuSalon header{padding:9px 12px}
    #menuSalon .card{padding:8px 9px}
    #menuSalon .btnComprar{padding:8px 10px}
   }
  `
  document.head.appendChild(st)
 }

 let caja=null
 if(hud&&typeof document!=='undefined'){
  caja=document.createElement('div')
  caja.id='menuSalon'
  caja.setAttribute('role','dialog')
  caja.setAttribute('aria-modal','true')
  caja.hidden=true
  for(const ev of ['pointerdown','click'])caja.addEventListener(ev,e=>e.stopPropagation())
  for(const ev of ['keydown','keyup'])caja.addEventListener(ev,e=>{
   e.stopPropagation()
   if(ev==='keydown'&&e.key==='Escape'){e.preventDefault();cerrar()}
  })
  hud.appendChild(caja)
 }

 function montarExhibicion(){
  if(cargados||!crearExhibicion)return
  cargados=true
  for(const {auto,spot} of puestos){
   const m=crearExhibicion(auto,spot)
   if(m)exhibicion.push(m)
  }
 }

 function ocultarExhibicion(visible){
  for(const m of exhibicion)m.mostrar(visible)
 }

 function actualizar(){
  if(!p)return
  const d=Math.hypot(p.x-AVTOSALON_ASTER.sign.x,p.z-AVTOSALON_ASTER.sign.z)
  if(d<RADIO_CARGA){
   if(!cargados)montarExhibicion()
   ocultarExhibicion(true)
  }else if(cargados&&d>RADIO_DESCARGA){
   ocultarExhibicion(false)
  }
 }

 function objetivoCercano(){
  if(!p||p.seat||abierto||globalThis.__kabinety?.adentro)return null
  const propio=garaje?.estado?.().autoActivo
  const dPropio=propio&&propio.obj?.visible?Math.hypot(p.x-propio.x,p.z-propio.z):Infinity
  if(dPropio<3.5)return null
  let mejor=null
  for(const {auto,spot} of puestos){
   const d=Math.hypot(p.x-spot.x,p.z-spot.z)
   if(d<=RADIO_AUTO&&(!mejor||d<mejor.dist))mejor={auto,dist:d,spot}
  }
  if(mejor)return mejor
  const dSign=Math.hypot(p.x-AVTOSALON_ASTER.sign.x,p.z-AVTOSALON_ASTER.sign.z)
  const dEnt=Math.hypot(p.x-LUGAR_AVTOSALON.x,p.z-LUGAR_AVTOSALON.z)
  const dMin=Math.min(dSign,dEnt)
  if(dMin<=RADIO_PUNTO)return {auto:null,dist:dMin,spot:null}
  return null
 }

 function comprar(id){
  if(comprando)return {ok:false,motivo:'ocupado'}
  const auto=buscarAutoCatalogo(id)
  if(!auto||!enVenta(id))return {ok:false,motivo:'invalido'}
  if(garaje?.tieneAuto?.(auto.id)){
   say?.(tr('Ya tienes este vehículo en el garaje'))
   return {ok:false,motivo:'ya_tiene'}
  }
  if(!tieneLicencia()){
   const msg=avisoSinLicencia({conducir:true})
   say?.(msg)
   return {ok:false,motivo:'sin_licencia'}
  }
  const saldo=arsenal?.plata??0
  if(saldo<auto.precio){
   say?.(tr('Te faltan {plata}',{plata:pesos(auto.precio-saldo)}))
   return {ok:false,motivo:'sin_fondos'}
  }
  comprando=true
  try{
   if(!arsenal.pagar(auto.precio)){
    say?.(tr('Te faltan {plata}',{plata:pesos(auto.precio-(arsenal?.plata??0))}))
    return {ok:false,motivo:'sin_fondos'}
   }
   const entrega={
    id:LUGAR_AVTOSALON.id,
    nombre:LUGAR_AVTOSALON.nombre,
    direccion:LUGAR_AVTOSALON.direccion,
    x:AVTOSALON_ASTER.delivery.x,
    z:AVTOSALON_ASTER.delivery.z,
    heading:AVTOSALON_ASTER.delivery.heading,
   }
   const res=garaje?.agregarAuto?.({...auto,pokrytie},entrega)
   if(!res?.ok){
    arsenal.sumar(auto.precio)
    say?.(tr('No se pudo entregar el vehículo ahora'))
    return {ok:false,motivo:res?.motivo||'error_entrega'}
   }
   marcarLugar({id:LUGAR_AVTOSALON.id,nombre:LUGAR_AVTOSALON.nombre,direccion:LUGAR_AVTOSALON.direccion,x:entrega.x,z:entrega.z})
   say?.(tr('{auto} comprada y entregada en la zona de entrega ({lugar}, {direccion})',{auto:auto.nombre,lugar:LUGAR_AVTOSALON.nombre,direccion:LUGAR_AVTOSALON.direccion}))
   cerrar()
   return {ok:true,auto:res.auto,q:res.q}
  }finally{
   comprando=false
  }
 }

 function pintar(){
  if(!caja)return
  const saldo=arsenal?.plata??0
  const conLic=!!tieneLicencia()
  const klassOf=a=>a.clase||({dealer_used_nexia_15:'bich',dealer_cobalt_15:'norm',dealer_sonata_20:'komfort',dealer_k5_25:'komfort',dealer_camry_25:'biznes',dealer_camry_35:'biznes',dealer_ertis_16_aqsu:'bich',dealer_ertis_02_saryarqa:'norm',dealer_ertis_03_alatau:'komfort',dealer_ertis_17_sunkar:'biznes'}[a.id])||''
  const clasesVidnye=CLASES_AVTOPARK.filter(c=>AUTOS_SALON.some(a=>klassOf(a)===c.id))
  if(vkladka!=='vse'&&!clasesVidnye.some(c=>c.id===vkladka))vkladka='vse'
  const poryadokKlassa=k=>{const i=['biznes','komfort','norm','bich','sport'].indexOf(k);return i<0?9:i}
  const orden=[...AUTOS_SALON].filter(a=>vkladka==='vse'||klassOf(a)===vkladka).sort((a,b)=>(vkladka==='vse'?poryadokKlassa(klassOf(a))-poryadokKlassa(klassOf(b)):0)||a.precio-b.precio)
  const vkladki=clasesVidnye.length?'<div class="vkladki" role="tablist"><button type="button" class="vkladka'+(vkladka==='vse'?' activo':'')+'" data-vkladka="vse">'+esc(tr('Все'))+'</button>'+[...clasesVidnye].sort((a,b)=>poryadokKlassa(a.id)-poryadokKlassa(b.id)).map(c=>'<button type="button" class="vkladka'+(vkladka===c.id?' activo':'')+'" data-vkladka="'+esc(c.id)+'">'+esc(c.nombre)+'</button>').join('')+'</div>':''
  const avisoLic=!conLic
   ?`<div class="aviso">${esc(tr('Para comprar y conducir un vehículo necesitas licencia de conducir (АвтоЦОН, ул. Космонавтов, 2)'))}</div>`
   :''
  const cards=orden.map(a=>{
   const propio=!!garaje?.tieneAuto?.(a.id)
   const alcanza=saldo>=a.precio
   const activoCard=a.id===elegidoId
   const etiquetaBtn=propio?tr('En el garaje'):tr('Comprar')
   const deshab=propio||!conLic||!alcanza
   return `
    <div class="card${activoCard?' activo':''}" data-auto="${esc(a.id)}">
     <div>
      <b>${esc(a.nombre)}${a.usado?'<span class="badge">'+esc(tr('Usado'))+'</span>':''}</b>
      <small>${esc(a.motor)} · ${esc(tr('Máx. {v} km/h',{v:a.velocidadMaxKmh}))}</small>
      <div class="precio">${esc(pesos(a.precio))}</div>
     </div>
     <button type="button" class="btnComprar" data-comprar="${esc(a.id)}"${deshab?' disabled':''}>${esc(etiquetaBtn)}</button>
    </div>`
  }).join('')
  caja.innerHTML=`
   <header>
    <div>
     <h3>🚗 ${esc(LUGAR_AVTOSALON.nombre)}</h3>
     <small>${esc(LUGAR_AVTOSALON.direccion)}</small>
    </div>
    <span class="saldo">${esc(pesos(saldo))}</span>
    <button type="button" class="cerrar" aria-label="${esc(tr('Cerrar'))}">×</button>
   </header>
   ${avisoLic}
   ${vkladki}
   <div class="vkladki pokrytie" role="radiogroup" aria-label="Покрытие кузова"><button type="button" class="vkladka${pokrytie==='glynec'?' activo':''}" data-pokrytie="glynec">Глянцевая</button><button type="button" class="vkladka${pokrytie==='mat'?' activo':''}" data-pokrytie="mat">Матовая</button></div>
   <div class="lista">${cards}</div>
  `
  caja.querySelector('.cerrar').onclick=cerrar
  for(const b of caja.querySelectorAll('.vkladka')){
   b.onclick=()=>{
    vkladka=b.dataset.vkladka||'vse'
    pintar()
    const nueva=caja.querySelector('.lista')
    if(nueva)nueva.scrollTop=0
   }
  }
  for(const el of caja.querySelectorAll('.card')){
   el.onclick=e=>{
    if(e.target.closest('.btnComprar'))return
    elegidoId=el.dataset.auto
    const y=caja.querySelector('.lista')?.scrollTop||0
    pintar()
    const lista=caja.querySelector('.lista')
    if(lista)lista.scrollTop=y
   }
  }
  for(const b of caja.querySelectorAll('[data-pokrytie]')){
   b.onclick=()=>{
    pokrytie=b.dataset.pokrytie==='mat'?'mat':'glynec'
    const y=caja.querySelector('.lista')?.scrollTop||0
    pintar()
    const lista=caja.querySelector('.lista')
    if(lista)lista.scrollTop=y
   }
  }
  for(const b of caja.querySelectorAll('.btnComprar')){
   b.onclick=()=>{
    elegidoId=b.dataset.comprar
    comprar(b.dataset.comprar)
    if(abierto)pintar()
   }
  }
 }

 function abrir(autoId=null){
  if(autoId&&buscarAutoCatalogo(autoId))elegidoId=autoId
  liberar?.()
  abierto=true
  pintar()
  if(caja)caja.hidden=false
 }

 function cerrar(){
  abierto=false
  if(caja)caja.hidden=true
 }

 function usar(){
  const obj=objetivoCercano()
  if(!obj)return false
  abrir(obj.auto?.id||null)
  return true
 }

 function etiqueta(){
  const obj=objetivoCercano()
  if(!obj)return ''
  return obj.auto
   ?tr('Comprar {auto} ({precio})',{auto:obj.auto.nombre,precio:pesos(obj.auto.precio)})
   :tr('Abrir concesionario {lugar}',{lugar:LUGAR_AVTOSALON.nombre})
 }

 const api={
  abrir,cerrar,usar,etiqueta,actualizar,comprar,
  catalogo:()=>AUTOS_SALON,
  estado:()=>({abierto,cargados:exhibicion.length,elegidoId}),
 }
 globalThis.__salon=api
 return api
}
