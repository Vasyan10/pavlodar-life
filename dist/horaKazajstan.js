// Время Павлодара и суточный ритм трафика.
// Весь Казахстан с 1 марта 2024 года живёт по единому времени UTC+5 без перевода часов
// (постановление Правительства РК от 19.01.2024 № 20). Часовой пояс игрока не используется.
const {floor,min,max,cos,PI}=Math
export const ZONA='Asia/Almaty'
const HORA=36e5,DESFASE=5*HORA

// Источник времени: настоящие часы, ?ahora=<ISO> для проверки или подмена в тестах.
let fuente=()=>Date.now()
try{
 const v=globalThis.location?.search&&new URLSearchParams(globalThis.location.search).get('ahora')
 const t=v?Date.parse(v):NaN
 if(Number.isFinite(t)){const inicio=t,real=Date.now();fuente=()=>inicio+(Date.now()-real)}
}catch{}
export function fijarFuenteTiempo(f){fuente=typeof f==='function'?f:typeof f==='number'?()=>f:()=>Date.now()}
export const ahora=()=>fuente()

// Смещение зоны IANA в минутах на этот момент, по полям Intl (не зависит от пояса игрока).
export function desfaseIANA(ms=ahora(),zona=ZONA){
 try{
  const p=new Intl.DateTimeFormat('en-US',{timeZone:zona,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms))
  const o={};for(const x of p)o[x.type]=x.value
  return Math.round((Date.UTC(+o.year,+o.month-1,+o.day,+o.hour%24,+o.minute,+o.second)-Math.floor(ms/1000)*1000)/6e4)
 }catch{return null}
}
// Если база часовых поясов устарела (до 2024 года Asia/Almaty была UTC+6) или Intl недоступен, берём жёстко UTC+5.
export function desfaseKazajstan(ms=ahora()){const d=desfaseIANA(ms);return d===300?d:300}

// Местные дата и время Павлодара. dia: 0 воскресенье … 6 суббота.
export function tiempoKazajstan(ms=ahora()){
 const d=new Date(ms+desfaseKazajstan(ms)*6e4)
 const hora=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600
 return {hora,horas:d.getUTCHours(),minutos:d.getUTCMinutes(),dia:d.getUTCDay(),fecha:d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0'),ms}
}
export const horaKazajstan=(ms=ahora())=>tiempoKazajstan(ms).hora

// Суточные кривые, множитель к плотности из №9 (уровень игрока × район).
// Часы пик: данных по часам для Павлодара в открытых источниках нет. Взята картина Яндекс Пробок для Алматы
// (Forbes.kz, 12.01.2018): будни — рост после 7:00, утренний пик около 9:00, 10:00 свободнее, 12:00–17:00 умеренно,
// вечерний пик 18:30–19:30 сильнее и дольше утреннего; суббота 12:00–19:00 умеренно, воскресенье свободно, без пиков.
// Начало рабочего дня в госучреждениях Павлодара 8:00 (Ulysmedia, 23.10.2025), обычное — 9:00.
// Сами множители — допущение, подобранное так, чтобы вне пиков было заметно свободнее, чем в №9, а в пик не плотнее №9.
const CURVAS={
 autos:{
  semana:[[0,.2],[5,.2],[6.5,.38],[7.5,.7],[8.75,1],[10,.66],[12,.6],[14,.6],[16,.68],[17.5,.86],[18.75,1],[20,.72],[21.5,.46],[23,.26],[24,.2]],
  sabado:[[0,.18],[6,.18],[8,.3],[10,.44],[13,.58],[16,.58],[19,.48],[21,.36],[23,.26],[24,.18]],
  domingo:[[0,.16],[7,.16],[10,.3],[13,.42],[16,.42],[19,.34],[21,.26],[23,.2],[24,.16]]
 },
 peatones:{
  semana:[[0,.15],[5.5,.15],[7,.4],[8.5,.85],[10,.72],[13,.8],[15,.75],[17.5,.9],[18.75,1],[20.5,.62],[22,.35],[24,.15]],
  sabado:[[0,.14],[7,.14],[10,.4],[13,.7],[16,.72],[19,.55],[21,.38],[23,.22],[24,.14]],
  domingo:[[0,.12],[8,.12],[11,.32],[14,.48],[17,.45],[20,.3],[22,.2],[24,.12]]
 }
}
// Работа торговых центров: City Centre на Сатпаева, 130 открыт 10:00–20:00, в выходные до 19:00.
function horarioTiendas(t){
 const cierre=t.dia===0||t.dia===6?19:20,h=t.hora
 if(h>=10&&h<=cierre)return 1
 if(h>cierre&&h<cierre+1.5)return 1-(h-cierre)/1.5
 if(h>=8.5&&h<10)return (h-8.5)/1.5
 return 0
}
function curva(puntos,h){
 if(h<=puntos[0][0])return puntos[0][1]
 for(let i=1;i<puntos.length;i++){
  const [h1,v1]=puntos[i]
  if(h<=h1){const [h0,v0]=puntos[i-1],k=(1-cos((h-h0)/(h1-h0)*PI))/2;return v0+(v1-v0)*k}
 }
 return puntos.at(-1)[1]
}
const tipoDia=d=>d===0?'domingo':d===6?'sabado':'semana'
export function factoresTiempo(t=tiempoKazajstan()){
 const tipo=tipoDia(t.dia)
 return {
  autos:curva(CURVAS.autos[tipo],t.hora),
  peatones:curva(CURVAS.peatones[tipo],t.hora),
  tiendas:horarioTiendas(t),
  tipo
 }
}
export const CURVAS_TIEMPO=CURVAS

// Текущие множители, обновляются не чаще раза в несколько секунд.
let cache=null,cacheMs=-Infinity,cacheFuente=null
export function factoresActuales(){
 const ms=ahora()
 if(!cache||ms<cacheMs||ms-cacheMs>5000||cacheFuente!==fuente){cache=factoresTiempo(tiempoKazajstan(ms));cacheMs=ms;cacheFuente=fuente}
 return cache
}
// Пешеходы: у торговых центров в часы работы людей больше, после закрытия меньше.
export function factorPeatonesTiempo(zona){
 const f=factoresActuales()
 if(zona==='comercial')return f.peatones*(.7+.5*f.tiendas)
 return f.peatones
}
export function factorAutosTiempo(){return factoresActuales().autos}
export const periodo=(h)=>h<6?'noche':h<11?'manana':h<17?'dia':h<22?'tarde':'noche'
