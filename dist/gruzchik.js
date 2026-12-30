// Работа грузчика в торговых центрах Павлодара. Без водительских прав.
// Точки взяты из /workspace/shared/obekty.json: loaderFrom и три loaderTargets.
import {T,scene,camera} from './render.js'
import {altura} from './relieve.js'
import {etiquetaLugar,marcarLugar} from './lugaresJuego.js'
import {MALLS_GRUZCHIK,PAGO_GRUZCHIK,pagoCaja,cicloMinimo,mallGruzchikCercano} from './datosGruzchik.js'
export {MALLS_GRUZCHIK,PAGO_GRUZCHIK,pagoCaja,cicloMinimo,mallGruzchikCercano,VELOCIDAD_CON_CAJA} from './datosGruzchik.js'
import {arsenal,pesos} from './arsenal.js'
import {tr} from './idioma.js'
import {segun} from './leyendas.js'

const RADIO=3.2
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

function cajaMalla(color=0xc48a3a){
 const g=new T.Group()
 const cuerpo=new T.Mesh(new T.BoxGeometry(.52,.38,.42),new T.MeshLambertMaterial({color}))
 cuerpo.position.y=.19
 const cinta=new T.Mesh(new T.BoxGeometry(.54,.06,.44),new T.MeshLambertMaterial({color:0x8a5a22}))
 cinta.position.y=.22
 g.add(cuerpo,cinta)
 return g
}

export function gruzchik({p,altura:alto=altura,say,hud,activo=true,ocupado=()=>false}){
 if(!activo)return {usar:()=>false,actualizar(){},get lleva(){return false},estado:()=>({activo:false})}

 const tactil=!!globalThis.matchMedia?.('(pointer:coarse)').matches
 const estilo=document.createElement('style')
 estilo.textContent=`#gruzchik{position:absolute;right:max(22px,env(safe-area-inset-right));top:calc(var(--top) + 168px);width:min(280px,60vw);pointer-events:auto;
  background:#1a1208e6;border:1px solid #f59e0b88;border-radius:16px;padding:10px 14px;text-align:left;box-shadow:0 3px 13px #0005;font-size:14px;line-height:1.35;color:#fff6e8}
  #gruzchik b{display:block;font-size:15px;color:#ffd089}
  #gruzchik .obj{margin-top:4px}
  #hud:has(#trabajo:not([hidden])) #gruzchik{top:calc(var(--top) + 250px)}
  @media(pointer:coarse),(max-width:730px){
   #gruzchik{right:var(--mx);top:calc(var(--top) + 196px);max-width:calc(100vw - 166px);width:min(250px,calc(100vw - 166px));font-size:12px;padding:8px 10px}}`
 document.head.appendChild(estilo)
 const panel=document.createElement('button')
 panel.id='gruzchik';panel.hidden=true
 panel.onclick=e=>{
  e.stopPropagation()
  const tomarCaja=!turno||(!lleva&&!esperaPago&&cercaDe(mall.desde))
  const general=document.querySelector('#action')
  if(tomarCaja&&general)general.click()
  else tocar()
 }
 hud.appendChild(panel)

 const suelo=MALLS_GRUZCHIK.map(m=>{
  const g=cajaMalla()
  g.position.set(m.desde.x,alto(m.desde.x,m.desde.z),m.desde.z)
  scene.add(g)
  return g
 })
 const enManos=cajaMalla(0xd9a24a)
 enManos.visible=false
 scene.add(enManos)
 const meta=new T.Mesh(new T.CylinderGeometry(1.6,.2,1.1,16),new T.MeshLambertMaterial({color:0xf59e0b}))
 meta.visible=false
 scene.add(meta)

 let turno=false,lleva=false,mall=null,destino=null,inicio=0,pagado=false,confirmar=0,esperaPago=null
 let ganancia=0,cajas=0

 const cercaDe=q=>!p.seat&&dist(p,q)<RADIO
 function mallCercano(){
  let mejor=null,d=RADIO
  for(const m of MALLS_GRUZCHIK){
   const n=dist(p,m.desde)
   if(n<d){d=n;mejor=m}
  }
  return mejor
 }

 function ponerMeta(q){
  meta.visible=!!q
  if(q)meta.position.set(q.x,alto(q.x,q.z)+.7,q.z)
 }

 function siguienteCaja(){
  const opciones=mall.destinos
  destino=opciones[Math.floor(Math.random()*opciones.length)]
  lleva=false
  pagado=false
  ponerMeta(null)
  for(let i=0;i<MALLS_GRUZCHIK.length;i++)suelo[i].visible=MALLS_GRUZCHIK[i]===mall
  say(tr('Toma la caja en el punto de carga: {lugar}.',{lugar:etiquetaLugar(mall.id)}))
 }

 function tomar(){
  if(p.seat||ocupado())return false
  const m=mallCercano()
  if(!turno){
   if(!m)return false
   turno=true;mall=m;ganancia=0;cajas=0;confirmar=0;esperaPago=null
   siguienteCaja()
  }
  if(lleva||!mall||!cercaDe(mall.desde))return turno
  lleva=true
  inicio=performance.now()
  pagado=false
  suelo[MALLS_GRUZCHIK.indexOf(mall)].visible=false
  ponerMeta(destino)
  marcarLugar({x:destino.x,z:destino.z,nombre:mall.nombre,direccion:mall.direccion})
  say(tr('Lleva la caja al punto marcado de este mismo centro comercial. Con la caja te mueves más despacio.'))
  return true
 }

 function pagar(){
  if(!destino||pagado)return
  pagado=true
  const d=Math.hypot(destino.x-mall.desde.x,destino.z-mall.desde.z)
  const pago=pagoCaja(d)
  arsenal.sumar(pago)
  ganancia+=pago
  cajas++
  lleva=false
  enManos.visible=false
  ponerMeta(null)
  say('+'+pesos(pago)+' · '+tr('Caja entregada'))
  esperaPago=null
  if(turno)siguienteCaja()
 }

 function entregar(){
  if(!lleva||!destino||pagado)return
  const transcurrido=(performance.now()-inicio)/1000
  const min=cicloMinimo(Math.hypot(destino.x-mall.desde.x,destino.z-mall.desde.z))
  lleva=false
  enManos.visible=false
  ponerMeta(null)
  if(transcurrido+0.05<min){
   esperaPago={hasta:inicio+min*1000}
   say(tr('La caja está en su sitio. El pago llegará al cumplirse el tiempo mínimo.'))
   return
  }
  pagar()
 }

 function soltar(motivo){
  if(!lleva&&!esperaPago)return
  lleva=false
  esperaPago=null
  enManos.visible=false
  ponerMeta(null)
  if(mall)suelo[MALLS_GRUZCHIK.indexOf(mall)].visible=true
  say(motivo||tr('Dejaste la caja. Una caja no entregada no se paga.'))
 }

 function terminar(){
  if(esperaPago&&!pagado)esperaPago=null
  const ganadoAntes=ganancia
  turno=false;lleva=false;mall=null;destino=null;confirmar=0;pagado=false;esperaPago=null
  enManos.visible=false
  ponerMeta(null)
  for(const g of suelo)g.visible=true
  say(tr('Terminaste el turno de carga.')+(ganadoAntes?' · '+pesos(ganadoAntes):''))
 }

 function tocar(){
  if(!turno){tomar();return}
  if(!lleva&&!esperaPago&&cercaDe(mall.desde)){tomar();return}
  if(confirmar<=0){
   confirmar=5
   say(tr('Pulsa de nuevo para terminar el turno de carga. Una caja no entregada no se paga.'))
   return
  }
  terminar()
 }

 function usar(){
  if(p.seat)return false
  if(turno&&lleva&&destino&&cercaDe(destino)){entregar();return true}
  if(!lleva&&mallCercano()&&(!turno||!lleva)){
   if(!turno||cercaDe(mall.desde))return tomar()
  }
  return false
 }

 function actualizar(dt){
  if(confirmar>0)confirmar=Math.max(0,confirmar-dt)
  if(p.seat&&(lleva||esperaPago))soltar(tr('No puedes ir en un vehículo con la caja. La caja quedó en el suelo y no se paga.'))
  if(esperaPago&&performance.now()>=esperaPago.hasta){
   if(turno)pagar()
   else esperaPago=null
  }
  if(lleva&&destino&&cercaDe(destino))entregar()

  enManos.visible=lleva&&!p.seat
  if(enManos.visible){
   const u=Math.sin(p.a),w=-Math.cos(p.a)
   if(Math.hypot(camera.position.x-p.x,camera.position.z-p.z)<.8){
    // De frente: la caja queda en la parte inferior de la vista.
    const v=new T.Vector3(.16,-.62,-1.45).applyQuaternion(camera.quaternion)
    enManos.position.copy(camera.position).add(v)
    enManos.rotation.y=-p.a
   }else{
    enManos.position.set(p.x+.48*u,alto(p.x,p.z)+.95,p.z+.48*w)
    enManos.rotation.y=-p.a
   }
  }
  for(let i=0;i<suelo.length;i++){
   const m=MALLS_GRUZCHIK[i]
   suelo[i].visible=!(turno&&mall===m&&(lleva||esperaPago))
   suelo[i].position.y=alto(m.desde.x,m.desde.z)
  }

  let html='',ver=false
  if(!turno){
   const m=mallCercano()
   if(m&&!p.seat){
    ver=true
    html='<b>📦 '+tr('Cargador')+'</b><div class="obj">'+segun(tr('{tecla}: tomar la caja',{tecla:document.querySelector('#action kbd.solo-teclas')?.textContent.trim()||'E'}),tr('Toca para tomar la caja'))+'</div>'
   }
  }else{
   ver=true
   const куда=lleva&&destino?tr('Lleva la caja: {lugar}',{lugar:etiquetaLugar(mall.id)}):tr('Toma la siguiente caja en el punto de carga')
   const aviso=confirmar>0?'<div class="obj">'+tr('Pulsa de nuevo para terminar el turno de carga. Una caja no entregada no se paga.')+'</div>':''
   html='<b>📦 '+etiquetaLugar(mall.id)+'</b><div class="obj">'+куда+'</div>'+aviso+'<div class="obj">'+pesos(ganancia)+'</div>'
  }
  panel.hidden=!ver
  if(ver&&panel.innerHTML!==html)panel.innerHTML=html
 }

 function alternar(){
  if(!turno)return
  if(confirmar<=0){
   confirmar=5
   say(tr('Pulsa de nuevo para terminar el turno de carga. Una caja no entregada no se paga.'))
   return
  }
  terminar()
 }
 const api={usar,actualizar,tocar,alternar,get lleva(){return lleva},get activo(){return turno},
  estado:()=>({turno,lleva,cajas,ganancia,mall:mall?.id||null,destino,espera:!!esperaPago,pagado})}
 globalThis.__gruzchik=api
 return api
}

