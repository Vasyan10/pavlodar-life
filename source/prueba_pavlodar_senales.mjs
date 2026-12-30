// Дорожные знаки и таблички улиц Павлодара: каждая буква названий улиц есть в наборе,
// ячейки атласа не перекрываются, казахские названия берутся только из данных адресов.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
const {esPavlodar}=await import('../dist/pavlodarMundo.js')
assert.equal(esPavlodar,true,'тест должен идти в режиме Павлодара')
const kz=await import('../dist/senalesKz.js')

const dir=new URL('../dist/pavlodar/',import.meta.url)
const nombres=new Set(), pares=new Map()
for(const f of readdirSync(dir)){
 if(!f.endsWith('.bin')||f==='atlas.bin')continue
 const raw=readFileSync(new URL(f,dir))
 const d=JSON.parse(raw[0]===31&&raw[1]===139?gunzipSync(raw):raw)
 for(const v of d[0])if(v[2])nombres.add(v[2])
 for(const o of d[1]??[])for(const e of o){
  if(Array.isArray(e)&&e.length===5&&typeof e[0]==='string'&&typeof e[4]==='string'&&e[4]){
   if(!pares.has(e[0]))pares.set(e[0],new Set())
   pares.get(e[0]).add(e[4])
  }
 }
}
assert.ok(nombres.size>100,'названия улиц не прочитаны')

const набор=new Set(kz.LETRAS_KZ)
const faltan=new Set()
for(const n of nombres)for(const c of n)if(!набор.has(c))faltan.add(c)
for(const ks of pares.values())for(const n of ks)for(const c of n)if(!набор.has(c))faltan.add(c)
assert.equal(faltan.size,0,'нет букв в наборе табличек: '+[...faltan].join(''))
for(const c of 'ӘҒҚҢӨҰҮҺІәғқңөұүһі')assert.ok(набор.has(c),'нет казахской буквы '+c)

// Ячейки атласа: знаки, фоны и буквы внутри холста и без пересечений.
const celdas=[...Object.entries(kz.CELDAS_KZ).map(([n,[x,y,w,h]])=>({n,x,y,w,h})),
 ...kz.CELDAS_LETRAS_KZ.map(q=>({n:'буква '+q.c,...q}))]
for(const c of celdas)assert.ok(c.x>=0&&c.y>=0&&c.x+c.w<=kz.ANCHO_KZ&&c.y+c.h<=kz.ALTO_KZ,'ячейка вне атласа: '+c.n)
for(let i=0;i<celdas.length;i++)for(let j=i+1;j<celdas.length;j++){
 const a=celdas[i],b=celdas[j]
 const cruz=a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h
 assert.ok(!cruz,'ячейки перекрываются: '+a.n+' и '+b.n)
}

// Казахское название только там, где оно записано в адресах, и без выдуманных пар.
for(const [ru,ks] of kz.NOMBRES_KK){
 assert.ok(pares.has(ru)&&pares.get(ru).has(ks),'казахское название не из данных: '+ru+' → '+ks)
 assert.equal(pares.get(ru).size,1,'неоднозначное казахское название: '+ru)
}
for(const n of nombres){
 const l=kz.lineasPlaca(n)
 if(pares.has(n)&&[...pares.get(n)][0]!==n.replace(/\s+/g,' ').trim())assert.deepEqual(l,[[...pares.get(n)][0],n.replace(/\s+/g,' ').trim()])
 else assert.equal(l.length,1,'лишняя строка у '+n)
}

// Павлодар подключает новый атлас, Богота рисует прежний.
const arbZnakov=readFileSync(new URL('../dist/arborizacion.js',import.meta.url),'utf8')
assert.match(arbZnakov,/from '\.\/senalesKz\.js'/)
assert.match(arbZnakov,/if\(esPavlodar\)\{nombreViaKz/)
assert.match(arbZnakov,/const juego='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz/,'набор букв Боготы изменён')

const conKk=[...nombres].filter(n=>pares.has(n)).length
console.log('Pavlodar señales: '+nombres.size+' названий улиц, все буквы есть в наборе из '+kz.LETRAS_KZ.length+'; '+celdas.length+' ячеек без перекрытий; казахское название есть у '+conKk+' улиц')

// Часть 2: расстановка по данным дорог.
const rk=await import('../dist/rasstanovkaKz.js')
const celdasDatos=[]
for(const f of readdirSync(dir)){
 if(!f.endsWith('.bin')||f==='atlas.bin')continue
 const raw=readFileSync(new URL(f,dir))
 celdasDatos.push([f.replace(/\.bin$/,''),JSON.parse(raw[0]===31&&raw[1]===139?gunzipSync(raw):raw)])
}
// Общий граф всех ячеек, без повторов.
const vseVias=celdasDatos.flatMap(([,d])=>d[0])
const G=rk.grafoKz(vseVias)
const kl=(x,z)=>Math.round(x*10)+'_'+Math.round(z*10)

// Независимый повтор правила transito.js: уступает подъезжающий, чей тип дороги
// меньше наибольшего типа дорог узла.
const ustupayut=new Set(), odnostoronnie=[]
for(const n of G.nodos.values()){
 if(n.inc.length<3)continue
 const mayor=Math.max(...n.inc.map(s=>s.tipo))
 for(const s of n.inc){
  const desdeA=s.ka===n.k
  if(s.unico&&desdeA)continue
  if(s.tipo<mayor)ustupayut.add(n.k+'|'+kl(...(desdeA?s.b:s.a))+'|'+s.tipo)
 }
}
for(const s of G.tramos)if(s.unico)odnostoronnie.push(s)

const znaki=[]
for(const [id,d] of celdasDatos)for(const z of rk.rasstanovkaKz(d[0],d[1],d[2],id))znaki.push(z)
const poTipu={}
for(const z of znaki)poTipu[z.tip]=(poTipu[z.tip]||0)+1
assert.ok(poTipu.ceder>100,'мало знаков 2.4: '+poTipu.ceder)
assert.ok(poTipu.odna>20,'мало знаков 5.5: '+poTipu.odna)
for(const z of znaki)assert.ok(z.tip==='ceder'||z.tip==='odna','лишний тип знака '+z.tip)

const naOtrezke=(s,x,z)=>{
 const t=Math.max(0,Math.min(s.l,(x-s.a[0])*s.u+(z-s.a[1])*s.v))
 return Math.hypot(x-s.a[0]-t*s.u,z-s.a[1]-t*s.v)
}
// сетка отрезков для проверки проезжей части
const setka=new Map(),SH=40
for(const s of G.tramos){
 const x0=Math.min(s.a[0],s.b[0])-12,x1=Math.max(s.a[0],s.b[0])+12,z0=Math.min(s.a[1],s.b[1])-12,z1=Math.max(s.a[1],s.b[1])+12
 for(let i=Math.floor(x0/SH);i<=Math.floor(x1/SH);i++)for(let j=Math.floor(z0/SH);j<=Math.floor(z1/SH);j++){
  const k=i+'_'+j; if(!setka.has(k))setka.set(k,[]); setka.get(k).push(s)
 }
}
const ryadom=(x,z)=>setka.get(Math.floor(x/SH)+'_'+Math.floor(z/SH))||[]

let svetofornyh=0
for(const z of znaki){
 for(const [x,zz] of z.mesta){
  for(const s of ryadom(x,zz))assert.ok(naOtrezke(s,x,zz)>=s.r+.3,'столбик на проезжей части: '+z.tip+' '+x.toFixed(1)+','+zz.toFixed(1))
  assert.ok(Math.hypot(x-39999,zz-39987.2)>=3.5,'знак у точки появления игрока')
 }
 const n=G.nodos.get(kl(...z.nudo))
 assert.ok(n,'узел знака не найден')
 if(z.tip==='ceder'){
  // подъезжающий едет против (ux,uz): дальний конец подъезда
  const pod=n.inc.find(s=>s.tipo===z.tipoDorogi&&s.nombre===z.nombre&&((s.ka===n.k&&Math.abs(s.u-z.ux)<1e-6&&Math.abs(s.v-z.uz)<1e-6)||(s.kb===n.k&&Math.abs(-s.u-z.ux)<1e-6&&Math.abs(-s.v-z.uz)<1e-6)))
  assert.ok(pod,'подъезд знака 2.4 не найден')
  const dalniy=pod.ka===n.k?pod.b:pod.a
  assert.ok(ustupayut.has(n.k+'|'+kl(...dalniy)+'|'+pod.tipo),'2.4 стоит там, где транспорт не уступает: '+z.nudo)
  assert.ok(!rk.svetoforKz(n),'2.4 на подъезде к светофору: '+z.nudo)
  // справа от водителя: водитель едет к узлу, его правая сторона (uz,-ux)
  const dx=z.x-z.nudo[0],dz=z.z-z.nudo[1]
  assert.ok(dx*z.uz-dz*z.ux>0,'2.4 не справа от водителя: '+z.nudo)
  // лицом к водителю: лицевая сторона смотрит от узла навстречу подъезжающему
  assert.ok(z.fx*z.ux+z.fz*z.uz>.99,'2.4 повёрнут не к водителю')
 }else{
  const s=n.inc.find(s=>s.unico&&s.ka===n.k&&s.nombre===z.nombre&&Math.abs(s.u-z.ux)<1e-6&&Math.abs(s.v-z.uz)<1e-6)
  assert.ok(s,'5.5 не в начале одностороннего отрезка по ходу движения: '+z.nudo+' '+z.nombre)
  const dx=z.x-z.nudo[0],dz=z.z-z.nudo[1]
  assert.ok(dx*z.ux+dz*z.uz>0,'5.5 стоит до начала участка')
  assert.ok(-dx*z.uz+dz*z.ux>0,'5.5 не справа от водителя: '+z.nudo)
  assert.ok(z.fx*z.ux+z.fz*z.uz<-.99,'5.5 повёрнут не навстречу въезжающему')
 }
}

// Выезды со служебных проездов («Проезд» — highway=service без имени) знака 2.4 не получают.
for(const z of znaki)if(z.tip==='ceder')assert.notEqual(z.nombre,'Проезд','2.4 на выезде со служебного проезда: '+z.nudo)
assert.ok(znaki.some(z=>z.tip==='ceder'&&z.nombre!=='Дорога'),'нет 2.4 на именованных улицах')

// В Павлодаре нет знаков скорости, стоянки, STOP и перехода; в Боготе старая расстановка цела.
assert.match(arbZnakov,/if\(!esPavlodar\)for\(const s of calles\)\{/,'знаки скорости и стоянки не отключены в Павлодаре')
assert.match(arbZnakov,/if\(!esPavlodar&&!regulado&&brazos\.length>2\)/,'STOP не отключён в Павлодаре')
assert.match(arbZnakov,/tableroVia\.ceder/,'нет установки 2.4')
assert.doesNotMatch(arbZnakov,/tableroVia\.paso|tableroKz\.paso/,'знак перехода не должен ставиться')
assert.match(arbZnakov,/if\(!regulado&&brazos\.length>2\)for|if\(!esPavlodar&&!regulado/,'расстановка Боготы изменена')
const kzsrc=readFileSync(new URL('../dist/senalesKz.js',import.meta.url),'utf8')
assert.match(kzsrc,/\.72\/ancho/,'нет бокового отступа на табличках')
console.log('Расстановка Павлодара:',poTipu,'светофорных узлов пропущено:',[...G.nodos.values()].filter(n=>n.inc.length>=3&&rk.svetoforKz(n)).length)
