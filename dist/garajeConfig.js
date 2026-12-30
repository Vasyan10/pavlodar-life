// Конфигурация гаража, каталога автосалона Aster.kz и эксклюзивной машины владельца игры.
import {normalizarApodo} from './cuentas.js'
import {AVTOPARK_FICHAS,AVTOPARK_FICHAS_POR_ID,salonActual} from './avtoparkVenta.js'

// Логин владельца игры (сравнение без учёта регистра через normalizarApodo).
export const APODO_DUENO_GRANDEUR='Vasyan'

export const AUTO_DUENO={
 id:'grandeur2017',
 nombre:'Hyundai Grandeur 2017',
 motor:'3.0 L',
 color:0x0d0e11,
 placa:'697 AKJ 14',
 velocidadMaxKmh:350,
 velocidadMaxMs:97.23,
 // [vMax m/s, potencia, agarre, arrastreAero]
 rendimiento:[97.23,24,18,0.0012],
 base:'grandeur2017',
 escala:[1,1,1],
 exclusivoDueno:true,
 comprable:false,
 transferible:false,
}

// Каталог автосалона Aster.kz (ул. Торговая, 1): 5 машин из ceny.json + 1 дешёвая подержанная за 250 000 ₸.
// Кузова взяты из существующих седанов игры (dist/cars.js); Grandeur в продаже отсутствует.
const AUTOS_SALON_BAZA=[
 {
  id:'dealer_cobalt_15',
  nombre:'Chevrolet Cobalt 1.5',
  motor:'1.5 L',
  velocidadMaxKmh:150,
  precio:2450000,
  usado:false,
  base:'symbol',
  color:0xe6e8eb,
  placaSalon:'215 BKB 14',
  rendimiento:[41.7,7.2,8.2],
  puestoIdx:0,
 },
 {
  id:'dealer_sonata_20',
  nombre:'Hyundai Sonata 2.0',
  motor:'2.0 L',
  velocidadMaxKmh:150,
  precio:4950000,
  usado:false,
  base:'logan2',
  color:0x2f3b4a,
  placaSalon:'328 BKC 14',
  rendimiento:[41.7,7.8,8.5],
  puestoIdx:1,
 },
 {
  id:'dealer_k5_25',
  nombre:'Kia K5 2.5',
  motor:'2.5 L',
  velocidadMaxKmh:180,
  precio:6000000,
  usado:false,
  base:'mazda3',
  color:0x9b1c24,
  placaSalon:'451 BKD 14',
  rendimiento:[50.0,9.5,9.2],
  puestoIdx:2,
 },
 {
  id:'dealer_camry_25',
  nombre:'Toyota Camry 2.5',
  motor:'2.5 L',
  velocidadMaxKmh:180,
  precio:6900000,
  usado:false,
  base:'mazda3',
  color:0xd9dde2,
  placaSalon:'562 BKE 14',
  rendimiento:[50.0,9.8,9.4],
  puestoIdx:3,
 },
 {
  id:'dealer_camry_35',
  nombre:'Toyota Camry 3.5',
  motor:'3.5 L',
  velocidadMaxKmh:220,
  precio:8250000,
  usado:false,
  base:'mazda3',
  color:0x171a20,
  placaSalon:'777 BKF 14',
  rendimiento:[61.1,12.2,10.4],
  puestoIdx:4,
 },
 {
  id:'dealer_used_nexia_15',
  nombre:'Daewoo Nexia 1.5 (2007)',
  motor:'1.5 L',
  velocidadMaxKmh:140,
  precio:250000,
  usado:true,
  base:'corsa',
  color:0x6b7c8a,
  placaSalon:'104 BKA 14',
  rendimiento:[38.9,6.2,7.6],
  puestoIdx:5,
 },
 {
  id:'dealer_ertis_16_aqsu',
  nombre:'ERTIS Aqsu',
  motor:'1.5 L',
  velocidadMaxKmh:130,
  precio:450000,
  usado:false,
  base:'ertis-16',
  color:0xd8d8d5,
  placaSalon:'ERTIS 16',
  puesto:{x:39022.0,z:37327.7,heading:-1.57},
  rendimiento:[36.1,6.0,7.5],
 },
 {
  id:'dealer_ertis_02_saryarqa',
  nombre:'ERTIS Saryarqa',
  motor:'1.8 L',
  velocidadMaxKmh:160,
  precio:2200000,
  usado:false,
  base:'ertis-02',
  color:0xd8d8d5,
  placaSalon:'ERTIS 02',
  puesto:{x:39022.0,z:37331.5,heading:-1.57},
  rendimiento:[44.4,7.6,8.4],
 },
 {
  id:'dealer_ertis_03_alatau',
  nombre:'ERTIS Alatau',
  motor:'2.5 L',
  velocidadMaxKmh:180,
  precio:5500000,
  usado:false,
  base:'ertis-03',
  color:0xd8d8d5,
  placaSalon:'ERTIS 03',
  puesto:{x:39022.0,z:37341.0,heading:-1.57},
  rendimiento:[50.0,9.2,8.8],
 },
 {
  id:'dealer_ertis_17_sunkar',
  nombre:'ERTIS Sunkar',
  motor:'4.0 L',
  velocidadMaxKmh:220,
  precio:15000000,
  usado:false,
  base:'ertis-17',
  color:0xd8d8d5,
  placaSalon:'ERTIS 17',
  puesto:{x:39022.0,z:37345.5,heading:-1.57},
  rendimiento:[61.1,12.0,9.6],
 },
]

// Что продаётся сейчас: старые машины, пока у их класса нет замены, без ERTIS после первой партии,
// плюс новые машины автопарка с готовой моделью. Выставочных новых на площадке не больше 4.
export const AUTOS_SALON=salonActual(AUTOS_SALON_BAZA).map(a=>a.avtopark&&!a.placaSalon?{...a,placaSalon:generarPlacaKz('salon:'+a.id)}:a)

// Полный каталог для гаража, характеристик и сохранений: и снятые с продажи, и ещё не готовые новые.
const CATALOGO_POLNYI=[...AUTOS_SALON_BAZA,...AVTOPARK_FICHAS]
export {AUTOS_SALON_BAZA}

export function buscarAutoCatalogo(id){
 if(!id||typeof id!=='string')return null
 return AUTOS_SALON.find(a=>a.id===id)||CATALOGO_POLNYI.find(a=>a.id===id)||null
}

export function enVenta(id){
 return AUTOS_SALON.some(a=>a.id===id)
}

export function rendimientoPersonal(pid,ve=''){
 if(pid===AUTO_DUENO.id||esVehiculoDueno(ve))return AUTO_DUENO.rendimiento
 const cat=buscarAutoCatalogo(pid)
 return cat?.rendimiento||null
}

export function generarPlacaKz(semilla=''){
 let h=2166136261
 const s=String(semilla||'pvl')
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}
 const letras='ABCEHKMOPTXY'
 const num=String(100+(h%900))
 const l1=letras[(h>>>8)%letras.length]
 const l2=letras[(h>>>14)%letras.length]
 const l3=letras[(h>>>20)%letras.length]
 return num+' '+l1+l2+l3+' 14'
}

export function normalizarAutoGuardado(raw){
 if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||raw.id===AUTO_DUENO.id)return null
 const cat=buscarAutoCatalogo(raw.id)
 if(!cat&&!raw.base)return null
 const base=cat?.base||raw.base||'logan2'
 return {
  id:raw.id,
  nombre:cat?.nombre||raw.nombre||raw.id,
  motor:cat?.motor||raw.motor||'1.5 L',
  color:Number.isFinite(raw.color)?raw.color:(cat?.color??0xd8d8d5),
  placa:esPlacaKz(raw.placa)?raw.placa:(cat?.placaSalon||generarPlacaKz(raw.id)),
  velocidadMaxKmh:cat?.velocidadMaxKmh||raw.velocidadMaxKmh||150,
  rendimiento:cat?.rendimiento||raw.rendimiento||null,
  base,
  usado:!!(cat?.usado??raw.usado),
  compradoEn:raw.compradoEn||null,
  pokrytie:raw.pokrytie==='mat'?'mat':'glynec',
 }
}

export function claveVehiculoDueno(){
 return 'c/'+AUTO_DUENO.id+'/'+AUTO_DUENO.color.toString(16).padStart(6,'0')+'/'+AUTO_DUENO.placa+'/0'
}

export function esVehiculoDueno(ve){
 return typeof ve==='string'&&/(?:^|\/)grandeur2017(?:\/|$)/i.test(ve)
}

export function esApodoDueno(apodo,configApodo=APODO_DUENO_GRANDEUR){
 const a=normalizarApodo(apodo)
 const b=normalizarApodo(configApodo)
 return !!a&&!!b&&a===b
}

export function esPlacaKz(str){
 return typeof str==='string'&&/^\d{3}\s+[A-Z]{2,3}\s+\d{2}$/.test(str.trim())
}

export function ordenarParkovki(parkings,x,z){
 return [...(parkings||[])]
  .map(l=>({...l,dist:Math.hypot((l.x??0)-x,(l.z??0)-z)}))
  .sort((a,b)=>a.dist-b.dist)
}

export function elegirLugarParkovka(lot,ocupados=[]){
 const spots=lot?.spots||[]
 if(!spots.length)return {x:lot.x,z:lot.z,heading:0}
 for(const s of spots){
  const choca=ocupados.some(o=>o&&Math.hypot((o.x??0)-s.x,(o.z??0)-s.z)<3.2)
  if(!choca)return s
 }
 return spots[0]
}
