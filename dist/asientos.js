// Вместимость и расположение мест в транспорте по ключу f.ve.
// Вместимость должна совпадать с servidor/src/asientos.js (проверяется в CI).
export const CAPACIDAD_POR_MODELO=Object.freeze({
 grandeur2017:5,logan2:5,mazda3:5,corsa:5,symbol:5,polo:5,swift:5,hb20:5,dolphin:5,grandi10:5,picanto3:5,
 duster1:5,corollacross:5,cx5:5,modely:5,ecosport:5,vitara:5,sportage4:5,tucson:5,hilux8:5,frontier:5,ranger:5,
 twingo:4,
 fortuner:7,prado150:7,spin:7,n300:7,
 kangoo:2,ducato:3,trafic:3,nhr:3,ambulancia:4,h1:9,sprinter:15,
 buseta:40,intermunicipal:45,dual:50,padron:50,padrongnv:50,
})

export const SPECS_BICI=Object.freeze(new Set([0,1,2]))
const BUSES=new Set(['buseta','intermunicipal','dual','padron','padrongnv'])
const SUVS=new Set(['duster1','corollacross','cx5','modely','ecosport','vitara','sportage4','tucson','fortuner','prado150','hilux8','frontier','ranger','h1','sprinter','ducato','trafic','nhr','ambulancia','n300','spin'])

export function capacidadVehiculo(ve){
 if(typeof ve!=='string'||!ve)return 0
 const [clase,a]=ve.split('/')
 if(clase==='a')return 2
 if(clase==='s')return 2
 if(clase==='m'){
  if(a==='bike'||a==='ebike')return 1
  const n=Number(a)
  if(a!==undefined&&a!==''&&Number.isInteger(n)&&SPECS_BICI.has(n))return 1
  return 2
 }
 if(clase==='c'){
  const key=String(a||'').toLowerCase()
  return CAPACIDAD_POR_MODELO[key]??5
 }
 return 0
}

export function tipoVehiculo(ve){
 if(typeof ve!=='string'||!ve)return {clase:'',modelo:'',moto:false,bici:false,bus:false,suv:false,sport:false,avion:false}
 const [clase,a='']=ve.split('/')
 const modelo=clase==='c'?a.toLowerCase():''
 const bici=clase==='m'&&(a==='bike'||a==='ebike'||(a!==''&&Number.isInteger(Number(a))&&SPECS_BICI.has(Number(a))))
 const moto=clase==='m'&&!bici
 const bus=clase==='c'&&BUSES.has(modelo)
 const suv=clase==='c'&&SUVS.has(modelo)
 return {clase,modelo,moto,bici,bus,suv,sport:clase==='s',avion:clase==='a'}
}

export function rangoAbordaje(ve){
 const t=tipoVehiculo(ve)
 if(t.bus)return 6.4
 if(t.moto||t.bici)return 3.4
 if(t.avion)return 5.5
 return 4.9
}

// Локальное смещение места относительно центра машины: +x вправо, +z назад, +y вверх.
export function desplazamientoAsiento(ve,asiento=1){
 const idx=Math.max(0,asiento|0)
 const t=tipoVehiculo(ve)
 if(t.moto||t.bici){
  return idx===0?{x:0,y:0,z:0}:{x:0,y:.06,z:.46}
 }
 if(t.sport||t.avion){
  return idx===0?{x:-.34,y:0,z:-.05}:{x:.34,y:0,z:-.05}
 }
 if(t.bus){
  if(idx===0)return {x:-.65,y:.4,z:-3.5}
  const fila=Math.floor((idx-1)/4),col=(idx-1)%4
  return {x:[-.85,-.35,.35,.85][col],y:.4,z:-2.2+fila*.85}
 }
 if(idx===0)return {x:-.36,y:0,z:-.15}
 if(idx===1)return {x:.36,y:0,z:-.15}
 if(idx===2)return {x:-.38,y:0,z:.72}
 if(idx===3)return {x:.38,y:0,z:.72}
 if(idx===4)return {x:0,y:0,z:.72}
 const filaExtra=Math.floor((idx-5)/2)
 return {x:idx%2?-.38:.38,y:0,z:1.45+filaExtra*.72}
}
