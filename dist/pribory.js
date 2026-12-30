// Часть 2 HUD: круглый спидометр, передача P/D/R, состояние, бензин и пробег.
// АЗС — 12 объектов fuel_station из obekty.json, цена АИ-92 — игровое значение из ceny.json.
import {tr} from './idioma.js'
import {leerPartida,guardarPartida} from './almacenCuenta.js'
import {pesos} from './arsenal.js'

export const BAK=50
export const KM_NA_BAK=60
export const LITROV_NA_METR=BAK/(KM_NA_BAK*1000)
export const CENA_AI92=128
export const RADIUS_AZS=28

export const AZS=[
 {id:'fuel-krivenko-23-5',nombre:'АЗС Кривенко',x:39844.2,z:40072.5},
 {id:'fuel-pegas-promzona',nombre:'Пегас',x:39057.2,z:37562.4},
 {id:'fuel-rk-oil-promzona',nombre:'RK Oil',x:39089.6,z:37456.2},
 {id:'fuel-mashkhur-386',nombre:'АЗС Машхур Жусуп',x:40907.4,z:42542.2},
 {id:'fuel-torgovaya',nombre:'АЗС Торговая',x:39159.6,z:37220.9},
 {id:'fuel-qazaq-oil-kamzina',nombre:'Qazaq Oil',x:42879.9,z:40779.9},
 {id:'fuel-gelios-bayan',nombre:'Гелиос Баян',x:38874.8,z:37065.0},
 {id:'fuel-satpaeva-285',nombre:'АЗС Сатпаева',x:40498.8,z:43126.5},
 {id:'fuel-monolit-tsiolkovskogo',nombre:'Монолит Циолковского',x:42976.5,z:41484.2},
 {id:'fuel-monolit-promzona',nombre:'Монолит промзона',x:38502.3,z:36764.1},
 {id:'fuel-bip-sever',nombre:'БИП север',x:38411.9,z:36639.6},
 {id:'fuel-gelios-nazarbayeva',nombre:'Гелиос Назарбаева',x:42377.3,z:43839.1},
]

const esBici=c=>!!c?.ride&&(c.tipo==='bike'||c.tipo==='ebike')
export function bezRashoda(c){
 return !c||c.deTrabajo==='examen'||!!c.taxiNpc||!!c.pasajeroNpc
}
export function estToplivo(c){
 if(!c||c.avion||c.bus||c.tm||esBici(c))return false
 return true
}
export function lichnaya(c){
 return !!(c&&c.deGaraje&&c.personalId)
}
function sluzhebnaya(c){
 return !!(c&&c.deTrabajo&&c.deTrabajo!=='examen'&&c.deTrabajo!=='taxiNpc')
}

function chitat(){
 try{
  const o=JSON.parse(leerPartida('garaje')||'null')
  return o&&typeof o.pribory==='object'&&o.pribory?o.pribory:{}
 }catch{return {}}
}
function zapisat(mapa){
 let o={}
 try{o=JSON.parse(leerPartida('garaje')||'null')||{}}catch{o={}}
 if(!o||typeof o!=='object')o={}
 o.pribory=mapa
 if(!Array.isArray(o.autos))o.autos=[]
 if(typeof o.v!=='number')o.v=2
 guardarPartida('garaje',JSON.stringify(o))
}

export function blizhayshayaAzs(x,z){
 let luchshaya=null,d=Infinity
 for(const a of AZS){
  const dd=Math.hypot(a.x-x,a.z-z)
  if(dd<d){d=dd;luchshaya=a}
 }
 return luchshaya?{...luchshaya,dist:d}:null
}
export function azsRyadom(x,z,r=RADIUS_AZS){
 const a=blizhayshayaAzs(x,z)
 return a&&a.dist<=r?a:null
}

export function peredacha(v){
 if(!Number.isFinite(v)||Math.abs(v)<0.35)return 'P'
 return v<0?'R':'D'
}

export function pribory({p,arsenal,say,activo=true}={}){
 if(!activo||typeof document==='undefined'){
  return {kadr(){},peredShagom(){},posleShaga(){},ispolzovat:()=>false,podskazka:()=>'',sostoyanie:()=>null}
 }
 const speed=document.getElementById('speed')
 if(speed&&!document.getElementById('peredacha')){
  const g=document.createElement('b')
  g.id='peredacha'
  g.textContent='P'
  speed.appendChild(g)
  speed.classList.add('kruglyy')
 }
 let panel=document.getElementById('pribory')
 if(!panel){
  panel=document.createElement('div')
  panel.id='pribory'
  panel.hidden=true
  panel.innerHTML='<div><span data-k="sost"></span><b data-v="sost"></b></div><div data-toplivo><span data-k="topl"></span><b data-v="topl"></b></div><div><span data-k="probeg"></span><b data-v="probeg"></b></div><div data-zamok hidden><span data-k="zamok"></span><b data-v="zamok"></b></div>'
  document.getElementById('hud')?.appendChild(panel)
 }
 const podpis=(k,t)=>{const el=panel.querySelector('[data-k="'+k+'"]');if(el&&el.textContent!==t)el.textContent=t}
 podpis('sost',tr('Estado'))
 podpis('topl',tr('Combustible'))
 podpis('probeg',tr('Kilometraje'))
 podpis('zamok',tr('Cerradura'))

 const pamyat=chitat()
 let posledniy=null
 let sohraneno=0
 let preduprezhden=null

 function sostoyanieLichnoy(id){
  const s=pamyat[id]
  if(!s||typeof s!=='object')return {km:0,fuel:BAK}
  return {
   km:Number.isFinite(s.km)&&s.km>=0?s.km:0,
   fuel:Number.isFinite(s.fuel)?Math.max(0,Math.min(BAK,s.fuel)):BAK,
  }
 }
 function sohranit(c){
  if(!lichnaya(c)||!Number.isFinite(c.probegM))return
  pamyat[c.personalId]={km:c.probegM/1000,fuel:c.toplivo}
  zapisat(pamyat)
 }

 function podgotovit(c){
  if(!c||!estToplivo(c))return
  if(sluzhebnaya(c)){
   if(c._vydacha!==c.deTrabajo){
    c._vydacha=c.deTrabajo
    c.toplivo=BAK
    if(!Number.isFinite(c.probegM))c.probegM=0
   }
  }else c._vydacha=null
  if(lichnaya(c)){
   if(c._lichnyy!==c.personalId){
    c._lichnyy=c.personalId
    const s=sostoyanieLichnoy(c.personalId)
    c.probegM=s.km*1000
    c.toplivo=s.fuel
   }
  }else if(!Number.isFinite(c.toplivo)){
   c.toplivo=BAK
   if(!Number.isFinite(c.probegM))c.probegM=0
  }
  if(!Number.isFinite(c.probegM))c.probegM=0
  c.sinCombustible=estToplivo(c)&&!bezRashoda(c)&&c.toplivo<=0.001
 }

 function risovat(c){
  const vodit=!!c&&!c.avion
  // Пассажир онлайн видит только скорость: состояние, бензин и пробег скрыты.
  panel.hidden=!vodit||!!c.pasajeroOnline
  if(speed)speed.classList.toggle('bezTopliva',!!c&&!estToplivo(c))
  if(!vodit)return
  const per=document.getElementById('peredacha')
  if(per)per.textContent=peredacha(p.v)
  const sost=Math.round(c.salud??100)
  panel.querySelector('[data-v="sost"]').textContent=sost+' %'
  const stroka=panel.querySelector('[data-toplivo]')
  stroka.hidden=!estToplivo(c)
  if(estToplivo(c))panel.querySelector('[data-v="topl"]').textContent=(Math.round((c.toplivo??BAK)*10)/10).toFixed(1)+' '+tr('L')
  panel.querySelector('[data-v="probeg"]').textContent=((c.probegM||0)/1000).toFixed(1)+' '+tr('km')
  const zamok=panel.querySelector('[data-zamok]')
  if(zamok){
   const mostrar=!!(c&&(c.deGaraje||c.deGarajeAjeno||c.autoPropioDueno))
   zamok.hidden=!mostrar
   if(mostrar)panel.querySelector('[data-v="zamok"]').textContent=c.cerrado?'🔒 '+tr('Cerrado'):'🔓 '+tr('Abierto')
  }
 }

 function kadr(dt,{viajando=false}={}){
  const c=p.seat
  if(posledniy&&posledniy!==c)sohranit(posledniy)
  posledniy=c||null
  if(c)podgotovit(c)
  if(c&&c._px!=null&&!viajando&&!c.pasajeroOnline&&!c.pasajeroNpc){
   const d=Math.hypot(c.x-c._px,c.z-c._pz)
   const predel=Math.max(18,(Math.abs(p.v)||0)*Math.max(dt,0.016)*4+8)
   if(d<=predel&&d>0.01){
    c.probegM=(c.probegM||0)+d
    if(estToplivo(c)&&!bezRashoda(c)&&!c.pasajeroOnline){
     c.toplivo=Math.max(0,(c.toplivo??BAK)-d*LITROV_NA_METR)
    }
   }
  }
  if(c){c._px=c.x;c._pz=c.z}
  if(c)podgotovit(c)
  if(c?.sinCombustible&&preduprezhden!==c){
   preduprezhden=c
   const a=blizhayshayaAzs(c.x,c.z)
   if(a)say?.(tr('Sin combustible. La gasolinera más cercana: {nombre}, a {dist}',{nombre:a.nombre,dist:a.dist<1000?Math.round(a.dist)+' '+tr('m'):(a.dist/1000).toFixed(1)+' '+tr('km')}))
  }
  if(c&&!c.sinCombustible&&preduprezhden===c)preduprezhden=null
  if(lichnaya(c)){
   sohraneno+=dt
   if(sohraneno>4){sohraneno=0;sohranit(c)}
  }
  risovat(c)
 }

 function mozhnoZapravit(){
  const c=p.seat
  if(!c||!estToplivo(c)||c.pasajeroOnline||c.pasajeroNpc)return null
  if(Math.abs(p.v)>1.2)return null
  const a=azsRyadom(c.x,c.z)
  if(!a)return null
  return {c,a}
 }

 function ispolzovat(){
  const m=mozhnoZapravit()
  if(!m)return false
  const {c}=m
  podgotovit(c)
  const nuzhno=Math.max(0,BAK-(c.toplivo??BAK))
  if(nuzhno<0.05){say?.(tr('El tanque ya está lleno'));return true}
  const plata=arsenal?.plata??0
  const mozhno=Math.min(nuzhno,plata/CENA_AI92)
  if(mozhno<0.05){say?.(tr('No te alcanza para la gasolina'));return true}
  const stoimost=Math.max(1,Math.round(mozhno*CENA_AI92))
  if(!arsenal.pagar(stoimost)){say?.(tr('No te alcanza para la gasolina'));return true}
  c.toplivo=Math.min(BAK,(c.toplivo??0)+mozhno)
  c.sinCombustible=false
  sohranit(c)
  say?.(tr('Cargaste {litros} L de AI-92 por {precio}',{litros:(Math.round(mozhno*10)/10).toFixed(1),precio:pesos(stoimost)}))
  return true
 }

 function podskazka(){
  const m=mozhnoZapravit()
  if(!m)return ''
  const nuzhno=Math.max(0,BAK-(m.c.toplivo??BAK))
  if(nuzhno<0.05)return tr('Tanque lleno')
  return tr('Cargar AI-92 · {precio}/L',{precio:pesos(CENA_AI92)})
 }

 return {
  kadr,ispolzovat,podskazka,
  sostoyanie:()=>{
   const c=p.seat
   if(!c)return null
   return {fuel:c.toplivo,km:(c.probegM||0)/1000,sin:!!c.sinCombustible,gear:peredacha(p.v)}
  }
 }
}
