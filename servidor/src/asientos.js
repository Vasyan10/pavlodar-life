// Вместимость транспорта (водитель + пассажиры) по ключу f.ve.
// Должен совпадать с dist/asientos.js (проверяется тестом в CI).
export const CAPACIDAD_POR_MODELO=Object.freeze({
 // Личная машина владельца и седаны / хэтчбеки / кроссоверы / пикапы (5 мест)
 grandeur2017:5,logan2:5,mazda3:5,corsa:5,symbol:5,polo:5,swift:5,hb20:5,dolphin:5,grandi10:5,picanto3:5,
 duster1:5,corollacross:5,cx5:5,modely:5,ecosport:5,vitara:5,sportage4:5,tucson:5,hilux8:5,frontier:5,ranger:5,
 // Компактные 4-местные
 twingo:4,
 // 7-местные внедорожники и минивэны
 fortuner:7,prado150:7,spin:7,n300:7,
 // Коммерческие фургоны, грузовики и спецтранспорт
 kangoo:2,ducato:3,trafic:3,nhr:3,ambulancia:4,h1:9,sprinter:15,
 // Автобусы (ограничивается вместимостью комнаты CUPO=50)
 buseta:40,intermunicipal:45,dual:50,padron:50,padrongnv:50,
})

// Спеки велосипедов в dist/rides.js: 0 Urbana paseo, 1 MTB, 2 Bicicleta de reparto.
export const SPECS_BICI=Object.freeze(new Set([0,1,2]))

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
