// node source/prueba_hora_kazajstan.mjs
// Время Павлодара и множители трафика по часам: подставные часы, чужие часовые пояса, переход через полночь.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
const ruta=new URL('../dist/horaKazajstan.js',import.meta.url).href
const H=await import(ruta)
const en=(iso)=>Date.parse(iso)

// 1. UTC+5 независимо от пояса игрока и от базы часовых поясов.
assert.equal(H.desfaseIANA(en('2026-12-30T00:00:00Z')),300,'Asia/Almaty должна быть UTC+5')
assert.equal(H.desfaseIANA(en('2026-07-01T00:00:00Z')),300,'летом тоже UTC+5, без перевода часов')
assert.equal(H.desfaseIANA(en('2024-02-01T00:00:00Z')),360,'до 1 марта 2024 было UTC+6')
for(const zona of ['Europe/Helsinki','America/Los_Angeles','Pacific/Kiritimati','UTC']){
 const r=spawnSync(process.execPath,['--input-type=module','-e',`
  const H=await import(${JSON.stringify(ruta)})
  H.fijarFuenteTiempo(Date.parse('2026-12-30T03:30:00Z'))
  const t=H.tiempoKazajstan()
  console.log(JSON.stringify({tz:Intl.DateTimeFormat().resolvedOptions().timeZone,local:new Date().getTimezoneOffset(),...t,f:H.factoresTiempo(t)}))
 `],{env:{...process.env,TZ:zona},encoding:'utf8'})
 assert.equal(r.status,0,r.stderr)
 const o=JSON.parse(r.stdout)
 assert.equal(o.horas,8,zona+' часы');assert.equal(o.minutos,30,zona+' минуты');assert.equal(o.dia,3,zona+' среда')
 console.log('пояс игрока',zona,'→ Павлодар',o.fecha,String(o.horas).padStart(2,'0')+':'+String(o.minutos).padStart(2,'0'))
}
// Устаревшая база: если бы Intl вернул UTC+6, всё равно берём UTC+5.
const настоящий=Intl.DateTimeFormat
globalThis.Intl={...Intl,DateTimeFormat:class extends настоящий{constructor(l,o){super(l,o?.timeZone?{...o,timeZone:'Asia/Bishkek'}:o)}}}
assert.equal(H.desfaseIANA(en('2026-12-30T00:00:00Z')),360)
assert.equal(H.desfaseKazajstan(en('2026-12-30T00:00:00Z')),300)
globalThis.Intl=Intl
globalThis.Intl={...Intl,DateTimeFormat:class{constructor(){throw new RangeError('нет зоны')}}}
assert.equal(H.desfaseKazajstan(en('2026-12-30T00:00:00Z')),300)
globalThis.Intl=Intl

// 2. Переход через полночь и смена дня недели по Павлодару, а не по UTC.
let t=H.tiempoKazajstan(en('2026-12-30T18:59:00Z')) // среда 23:59
assert.equal(t.hora>23.98&&t.dia===3,true,JSON.stringify(t))
t=H.tiempoKazajstan(en('2026-12-30T19:01:00Z')) // четверг 00:01
assert.equal(t.dia,4);assert.ok(t.hora<0.02);assert.equal(t.fecha,'2026-12-31')
t=H.tiempoKazajstan(en('2027-01-01T19:30:00Z')) // суббота 00:30 → ? 2 января 00:30 суббота
assert.equal(H.tiempoKazajstan(en('2027-01-02T18:59:00Z')).dia,6)
assert.equal(H.tiempoKazajstan(en('2027-01-02T19:00:00Z')).dia,0)

// 3. Кривые: пик > день > ночь в будни; выходные без пиков; плавность.
const f=(iso)=>H.factoresTiempo(H.tiempoKazajstan(en(iso)))
// Среда 30.12.2026: местное = UTC+5
const ср=(h)=>f(new Date(Date.UTC(2026,11,30,0,0)+Math.round(h*60)*6e4-5*36e5).toISOString())
const сб=(h)=>f(new Date(Date.UTC(2027,0,2,0,0)+Math.round(h*60)*6e4-5*36e5).toISOString())
const вс=(h)=>f(new Date(Date.UTC(2027,0,3,0,0)+Math.round(h*60)*6e4-5*36e5).toISOString())
assert.equal(H.tiempoKazajstan(Date.UTC(2026,11,30,0,0)+9*36e5-5*36e5).dia,3)
const пикУ=ср(8.75),пикВ=ср(18.75),день=ср(13),ночь=ср(3)
assert.ok(пикУ.autos>.9&&пикВ.autos>.9,'пик около 1: '+пикУ.autos+' '+пикВ.autos)
assert.ok(день.autos<пикУ.autos*.7,'днём заметно меньше пика')
assert.ok(ночь.autos<день.autos*.45,'ночью заметно меньше дня')
assert.ok(ночь.peatones<день.peatones*.4)
assert.equal(пикУ.tipo,'semana')
assert.equal(сб(13).tipo,'sabado');assert.equal(вс(13).tipo,'domingo')
assert.ok(сб(18.75).autos<пикВ.autos*.7,'в субботу вечером нет пика будней')
assert.ok(вс(13).autos<сб(13).autos,'воскресенье свободнее субботы')
assert.ok(вс(13).autos<день.autos)
// Плавность: за 5 минут множитель меняется мало, на стыке суток нет скачка.
for(const [имя,деньФ] of [['будни',ср],['суббота',сб],['воскресенье',вс]])for(const вид of ['autos','peatones']){
 let пред=деньФ(0)[вид],макс=0
 for(let m=5;m<=24*60;m+=5){const v=деньФ(m/60)[вид];макс=Math.max(макс,Math.abs(v-пред));пред=v}
 assert.ok(макс<.05,имя+' '+вид+' скачок '+макс)
 const a=деньФ(23+59/60)[вид],b=деньФ(0)[вид]
 assert.ok(Math.abs(a-b)<.02,имя+' '+вид+' полночь')
}
// Торговые центры: открыты днём, закрыты ночью.
assert.equal(ср(14).tiendas,1);assert.equal(ср(3).tiendas,0);assert.equal(сб(19.5).tiendas<1,true)
H.fijarFuenteTiempo(Date.UTC(2026,11,30,8,0)-5*36e5)
const утроТЦ=H.factorPeatonesTiempo('comercial'),утроУл=H.factorPeatonesTiempo('media')
H.fijarFuenteTiempo(Date.UTC(2026,11,30,14,0)-5*36e5)
assert.ok(H.factorPeatonesTiempo('comercial')/H.factorPeatonesTiempo('media')>утроТЦ/утроУл,'у ТЦ в часы работы людей больше')

// Таблица по часам для отчёта.
console.log('час  будни авто/пеш  суббота авто/пеш  воскресенье авто/пеш')
for(let h=0;h<24;h++)console.log(String(h).padStart(2,'0'),'  ',ср(h).autos.toFixed(2),ср(h).peatones.toFixed(2),'   ',сб(h).autos.toFixed(2),сб(h).peatones.toFixed(2),'   ',вс(h).autos.toFixed(2),вс(h).peatones.toFixed(2))
console.log('prueba_hora_kazajstan: ok')
