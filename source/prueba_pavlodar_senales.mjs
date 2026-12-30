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
assert.ok(poTipu.zapret>20,'мало знаков 3.1: '+poTipu.zapret)
for(const z of znaki)assert.ok(['ceder','odna','zapret'].includes(z.tip),'лишний тип знака '+z.tip)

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
  assert.ok(Math.hypot(x-39942.7,zz-40036.7)>=3.5,'знак у точки появления игрока')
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
 }else if(z.tip==='zapret'){
  const s=n.inc.find(s=>s.unico&&s.kb===n.k&&s.nombre===z.nombre&&s.tipo===z.tipoDorogi&&Math.abs(-s.u-z.ux)<1e-6&&Math.abs(-s.v-z.uz)<1e-6)
  assert.ok(s,'3.1 не в конце одностороннего отрезка: '+z.nudo+' '+z.nombre)
  const dalee=n.inc.some(t=>t!==s&&t.unico&&t.ka===n.k&&t.nombre===s.nombre)
  assert.ok(!dalee||n.inc.length>=3,'3.1 повторяется на промежуточной точке: '+z.nudo)
  for(const [x,zz] of z.mesta){
   const dx=x-z.nudo[0],dz=zz-z.nudo[1]
   assert.ok(dx*z.ux+dz*z.uz>0,'3.1 стоит за концом участка')
   assert.ok(-dx*z.uz+dz*z.ux>0,'3.1 не справа от водителя, едущего против движения: '+z.nudo)
  }
  assert.ok(z.fx*s.u+z.fz*s.v>.99,'3.1 повёрнут не к водителю: '+z.nudo)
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

// Часть 3: светофоры из общего источника и знак 3.1.
const rasksrc=readFileSync(new URL('../dist/rasstanovkaKz.js',import.meta.url),'utf8')
assert.match(rasksrc,/import \{haySemaforo\} from '\.\/semaforosDatos\.js'/)
assert.match(rasksrc,/from '\.\/movilidad\.js'/)
assert.doesNotMatch(rasksrc,/enZonaSemaforovKz/)

{
 const X=47104,Z=46973
 const yach=Math.round(X/256)+'_'+Math.round((Z+115)/256)
 const count=(zs,tip)=>zs.filter(z=>z.tip===tip).length
 const P=(x,z)=>[X+x,Z+z]
 const main=[700,3,'Тестовая главная',[P(-60,0),P(0,0),P(60,0)],0]
 const minor=[300,1,'Тестовая боковая',[P(0,-60),P(0,0)],0]
 const cross=[700,3,'Тестовая поперечная',[P(0,0),P(0,60)],0]
 const vias=[main,minor,cross]
 const node=rk.grafoKz(vias).nodos.get(kl(X,Z))
 assert.equal(rk.svetoforKz(node),false)
 assert.equal(count(rk.rasstanovkaKz(vias,[],[],yach),'ceder'),1,'до добавления светофора должен быть 2.4')
 const added=(x,z)=>Math.hypot(x-X,z-Z)<1
 assert.equal(rk.svetoforKz(node,added),true,'новый светофор не распознан')
 assert.equal(count(rk.rasstanovkaKz(vias,[],[],yach,added),'ceder'),0,'новый светофор не убрал 2.4')
 const small=[[300,1,'А',[P(-60,0),P(0,0),P(60,0)],0],minor]
 assert.equal(rk.svetoforKz(rk.grafoKz(small).nodos.get(kl(X,Z)),()=>true),false,'не учтено условие трафика')

 // Изменение модулей только в памяти дочернего процесса, файлы на диске не меняются.
 const {spawnSync}=await import('node:child_process')
 const child=[
  "import {registerHooks} from 'node:module';",
  "globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'};",
  "registerHooks({load(url,ctx,next){const r=next(url,ctx);if(!url.endsWith('/dist/'+process.argv[2]))return r;",
  "let source=String(r.source);",
  "if(process.argv[2]==='semaforosDatos.js'){source=source.replace('export const haySemaforo=(x,z)=>{','const originalHaySemaforo=(x,z)=>{')+String.fromCharCode(10)+'export const haySemaforo=(x,z)=>(Math.hypot(x-47104,z-46973)<1)||originalHaySemaforo(x,z)'+String.fromCharCode(10);}",
  "else source=source.replace('if(!regulado(n.x,n.z))continue','if(!regulado(n.x,n.z)||true)continue');",
  "return {...r,source}}});",
  "const rk=await import(process.argv[1]);",
  "const v=JSON.parse(process.argv[3]);",
  "const n=rk.grafoKz(v).nodos.get(process.argv[4]);",
  "console.log(JSON.stringify({light:rk.svetoforKz(n),ceder:rk.rasstanovkaKz(v,[],[],process.argv[5]).filter(z=>z.tip==='ceder').length}));",
 ].join('\n')
 const run=(file,central)=>{
  const x=central?40000:X,z=central?40000:Z
  const v=central?[
   [700,3,'Тестовая главная',[[x-60,z],[x,z],[x+60,z]],0],
   [300,1,'Тестовая боковая',[[x,z-60],[x,z]],0],
   [700,3,'Тестовая поперечная',[[x,z],[x,z+60]],0]]:vias
  const id=Math.round(x/256)+'_'+Math.round((z+115)/256)
  const r=spawnSync(process.execPath,['--no-warnings','--input-type=module','-e',child,
   new URL('../dist/rasstanovkaKz.js',import.meta.url).href,file,JSON.stringify(v),kl(x,z),id],{encoding:'utf8'})
  assert.equal(r.status,0,r.stderr)
  return JSON.parse(r.stdout.trim().split('\n').pop())
 }
 assert.deepEqual(run('semaforosDatos.js',false),{light:true,ceder:0},'светофор, добавленный в semaforosDatos.js, не убрал 2.4')
 assert.deepEqual(run('none.js',true),{light:true,ceder:0},'в центре должен быть светофор')
 assert.deepEqual(run('movilidad.js',true),{light:false,ceder:1},'знаки не повторяют изменённое условие трафика')

 // 3.1 в обоих направлениях движения.
 for(const dir of [1,-1]){
  const pts=[P(-90*dir,0),P(-45*dir,0),P(0,0),P(45*dir,0)]
  const one=[
   [350,1,'Односторонняя',pts,1],
   [350,1,'Поперечная',[P(0,-50),P(0,0),P(0,50)],0],
   [350,1,'Выход',[P(45*dir,0),P(80*dir,0)],0],
  ]
  const ends=rk.kontsyOdnostoronnihKz(rk.grafoKz(one))
  assert.deepEqual(ends.map(p=>p.n.k).sort(),[kl(...P(0,0)),kl(...P(45*dir,0))].sort(),'3.1: конец и промежуточный перекрёсток')
  const placed=rk.rasstanovkaKz(one,[],[],yach)
  const no=placed.filter(z=>z.tip==='zapret')
  assert.equal(no.length,2,'должны стоять два знака 3.1')
  for(const z of no){
   // Водитель против движения едет в направлении (-dir,0), его правая сторона (0,-dir).
   assert.ok((z.z-Z)*(-dir)>3.5,'3.1 не с той стороны')
   assert.ok(z.fx*dir>.99,'3.1 смотрит не навстречу водителю')
   for(const q of placed)if(q!==z)assert.ok(Math.hypot(q.x-z.x,q.z-z.z)>=2.5,'столбики 3.1 перекрываются')
  }
  const two=one.map((v,i)=>i===0?[...v.slice(0,4),0]:v)
  assert.equal(rk.kontsyOdnostoronnihKz(rk.grafoKz(two)).length,0,'3.1 на двусторонней дороге')
  const divided=[...one,[350,1,'Односторонняя',[P(45*dir,25),P(-90*dir,25)],1]]
  assert.ok(!rk.kontsyOdnostoronnihKz(rk.grafoKz(divided)).some(p=>p.s.a[1]===Z),'3.1 на разделённой дороге')
  const block=[[1,1,5,[[X-120,Z-120],[X+120,Z-120],[X+120,Z+120],[X-120,Z+120]]]]
  assert.equal(rk.rasstanovkaKz(one,block,[],yach).length,0,'знак внутри здания')
 }
 const ring=[[350,1,'Кольцо',[P(-20,-20),P(20,-20),P(20,20),P(-20,20),P(-20,-20)],1],
  [350,1,'Въезд на кольцо',[P(-20,-50),P(-20,-20)],1],
  [350,1,'Выезд с кольца',[P(20,20),P(20,55)],0]]
 assert.ok(!rk.kontsyOdnostoronnihKz(rk.grafoKz(ring)).some(p=>p.s.nombre==='Кольцо'),'3.1 на кольце')
}

// Разделённые дороги и перекрытия 3.1 на данных города.
for(const [id,d] of celdasDatos){
 const local=znaki.filter(z=>Math.round(z.x/256)+'_'+Math.round((z.z+115)/256)===id)
 if(!local.some(z=>z.tip==='zapret'))continue
 const g=rk.grafoKz(d[0])
 for(const z of local)if(z.tip==='zapret'){
  const n=g.nodos.get(kl(...z.nudo))
  const s=n.inc.find(s=>s.kb===n.k&&s.unico&&s.nombre===z.nombre&&Math.abs(-s.u-z.ux)<1e-6&&Math.abs(-s.v-z.uz)<1e-6)
  const mx=(s.a[0]+s.b[0])/2,mz=(s.a[1]+s.b[1])/2
  for(const t of g.tramos){
   if(t===s||!t.unico||t.nombre!==s.nombre||s.u*t.u+s.v*t.v>-.8)continue
   const tx=(t.a[0]+t.b[0])/2,tz=(t.a[1]+t.b[1])/2
   const lat=Math.abs((tx-mx)*s.v-(tz-mz)*s.u),lon=Math.abs((tx-mx)*s.u+(tz-mz)*s.v)
   assert.ok(!(Math.abs(tx-mx)<=80&&Math.abs(tz-mz)<=80&&lat<65&&lat>1&&lon<(s.l+t.l)/2+5),'3.1 на разделённой дороге')
  }
  for(const q of local)if(q!==z)assert.ok(Math.hypot(q.x-z.x,q.z-z.z)>=2.5,'3.1 перекрывает другой знак')
 }
}

// Рисунок 3.1 и его установка только в ветке Павлодара.
{
 assert.ok(kz.CELDAS_KZ.noEntrar&&kz.tableroKz.noEntrar,'нет рисунка 3.1')
 const ops=[]
 const g=new Proxy({},{get(t,k){
  if(k in t)return t[k]
  return (...args)=>{
   if(k==='measureText')return {width:String(args[0]).length*20}
   if(['arc','fill','fillRect'].includes(k))ops.push({k,args,c:t.fillStyle})
  }
 },set(t,k,v){t[k]=v;return true}})
 kz.pintarAtlasKz({getContext:()=>g})
 const [X,Y,W,H]=kz.CELDAS_KZ.noEntrar
 let red=false,bar=false,lastArc=null,active=false
 for(const o of ops){
  if(o.k==='arc'){lastArc=o;active=o.args[0]>=X&&o.args[0]<=X+W&&o.args[1]>=Y&&o.args[1]<=Y+H}
  if(o.k==='fill'&&active&&lastArc.args[2]>=115&&o.c==='#d71920')red=true
  if(o.k==='fillRect'&&active&&o.c==='#f7f7f4'&&o.args[2]>3*o.args[3])bar=true
 }
 assert.ok(red&&bar,'3.1 должен быть красным кругом с белой горизонтальной полосой')
 const start=arbZnakov.indexOf('// Павлодар: 2.4 на уступающих подъездах')
 assert.ok(start>=0)
 const hook=arbZnakov.slice(start,arbZnakov.indexOf('// Bolardos',start))
 assert.match(hook,/if\(esPavlodar\)/)
 assert.match(hook,/tableroVia\.noEntrar/)
 assert.match(hook,/dorsosKz\.circulo/)
 assert.match(hook,/puestos\.some/)
 assert.equal((arbZnakov.match(/noEntrar/g)||[]).length,(hook.match(/noEntrar/g)||[]).length,'3.1 используется вне ветки Павлодара')
}
console.log('3.1 и общие данные светофоров: проверено')

// 3.1: промежуточные выезды из дворов и направления подъезда к узлу.
{
 const X=47104,Z=46973
 const yach=Math.round(X/256)+'_'+Math.round((Z+115)/256)
 const P=(x,z)=>[X+x,Z+z]
 for(const dir of [1,-1]){
  const road=tail=>[350,1,'Односторонняя',[P(-60*dir,0),P(0,0),...(tail?[P(60*dir,0)]:[])],1]
  const two=(name,x=0,z=50)=>[300,1,name,[P(x*dir,z),P(0,0)],0]
  const toward=name=>[300,1,name,[P(0,50),P(0,0)],1]
  const away=(name='Выход')=>[300,1,name,[P(0,0),P(0,-50)],1]
  const has=(vias,tip='zapret')=>rk.rasstanovkaKz(vias,[],[],yach).some(z=>z.tip===tip&&z.nombre==='Односторонняя'&&kl(...z.nudo)===kl(X,Z))
  const graph=(vias,tip='zapret')=>(tip==='zapret'?rk.kontsyOdnostoronnihKz(rk.grafoKz(vias)):[]).some(p=>p.s.nombre==='Односторонняя'&&p.n.k===kl(X,Z))
  const check=(vias,expected,message)=>{
   assert.equal(graph(vias),expected,'3.1: '+message)
   assert.equal(has(vias),expected,'3.1 установлен: '+message)
  }
  const mid=road(true),end=road(false)
  check([mid,two('Проезд')],false,'промежуточный выезд из двора не перекрёсток')
  check([mid,two('Проезд'),two('Проезд',0,-50)],false,'два дворовых проезда не перекрёсток')
  check([mid,toward('Проезд')],false,'односторонний дворовый проезд к промежуточному узлу')
  check([end,two('Проезд')],true,'в конце улицы знак остаётся у дворового проезда')
  check([end,toward('Проезд')],true,'в конце улицы знак остаётся у входящего проезда')

  check([mid,two('Поперечная')],true,'двусторонняя улица на промежуточном узле')
  check([mid,toward('Поперечная')],true,'односторонняя улица входит в промежуточный узел')
  check([mid,away()],false,'из промежуточного узла можно только уехать')
  const fork=[300,1,'Односторонняя',[P(0,0),P(0,50)],1]
  check([mid,away('Односторонняя'),fork],false,'развилка односторонней улицы без подъезда')
  check([mid,away(),two('Проезд')],false,'на промежуточном узле подъехать можно только из двора')
  check([mid,two('Проезд',0,-30),toward('Поперечная')],true,'двор рядом с настоящей входящей улицей')
  check([mid,two('Дорога')],true,'безымянная обычная дорога не считается двором')

  check([end,two('Поперечная')],true,'двусторонняя улица в конце участка')
  check([end,toward('Поперечная')],true,'односторонняя улица входит в конец участка')
  check([end,away()],false,'из конца участка можно только уехать')
  check([end,away('Проезд')],false,'из конца участка можно уехать только во двор')
  check([end],false,'тупик')

  // Другой входящий проезд не должен делаться подходящим из-за самого участка.
  const selfMid=[350,1,'Проезд',[P(-60*dir,0),P(0,0),P(60*dir,0)],1]
  const selfEnd=[350,1,'Проезд',[P(-60*dir,0),P(0,0)],1]
  const own=vias=>rk.kontsyOdnostoronnihKz(rk.grafoKz(vias)).some(p=>p.s.nombre==='Проезд'&&p.n.k===kl(X,Z)&&p.s.ka===kl(...P(-60*dir,0)))
  assert.equal(own([selfMid,toward('Квартал')]),true,'3.1 у самого проезда перед входящей улицей')
  assert.equal(own([selfMid,two('Проезд')]),false,'3.1 у промежуточного пересечения двух проездов')
  assert.equal(own([selfEnd,two('Проезд')]),true,'3.1 в конце самого проезда')

  // 5.5 сохраняет прежнее правило на промежуточных дворовых выездах.
  const five=rk.rasstanovkaKz([mid,two('Проезд')],[],[],yach)
  assert.ok(five.some(z=>z.tip==='odna'&&z.nombre==='Односторонняя'&&kl(...z.nudo)===kl(X,Z)),'5.5 у дворового выезда не должен измениться')
 }
 // На улице Кривенко четыре дворовых выезда больше не получают 3.1.
 for(const [x,z] of [[40062.34,39986],[40133.26,39980.43],[40164.19,39978],[40185.36,39976.34]]){
  assert.ok(!znaki.some(q=>q.tip==='zapret'&&q.nombre==='улица Кривенко'&&kl(...q.nudo)===kl(x,z)),'3.1 у дворового выезда на улице Кривенко: '+[x,z])
 }
 assert.ok(znaki.some(q=>q.tip==='zapret'&&q.nombre==='улица Кривенко'&&kl(...q.nudo)===kl(40430.22,39957.13)),'нет 3.1 в конце улицы Кривенко')

 // Проверка каждого установленного 3.1 по данным его ячейки.
 let koncyUProezdov=0
 for(const [id,d] of celdasDatos){
  const list=znaki.filter(z=>z.tip==='zapret'&&Math.round(z.x/256)+'_'+Math.round((z.z+115)/256)===id)
  if(!list.length)continue
  for(const [graphName,g] of [['ячейка',rk.grafoKz(d[0])],['город',G]])for(const z of list){
   const n=g.nodos.get(kl(...z.nudo))
   const s=n.inc.find(s=>s.unico&&s.kb===n.k&&s.nombre===z.nombre&&s.tipo===z.tipoDorogi&&Math.abs(-s.u-z.ux)<1e-6&&Math.abs(-s.v-z.uz)<1e-6)
   assert.ok(s)
   const dalee=n.inc.some(t=>t!==s&&t.unico&&t.ka===n.k&&t.nombre===s.nombre)
   const podjezdy=n.inc.filter(t=>t!==s&&((!t.unico&&(t.ka===n.k||t.kb===n.k))||(t.unico&&t.kb===n.k)))
   assert.ok(podjezdy.length,'3.1 без подъезда к узлу ('+graphName+'): '+z.nudo)
   if(dalee)assert.ok(podjezdy.some(t=>t.nombre!=='Проезд'),'промежуточный 3.1 без подъезда с улицы ('+graphName+'): '+z.nudo)
   else if(graphName==='ячейка'&&podjezdy.every(t=>t.nombre==='Проезд'))koncyUProezdov++
  }
 }
 assert.ok(koncyUProezdov>0,'должны сохраниться конечные 3.1, к которым ведёт только «Проезд»')
 console.log('3.1: дворовые выезды и направления подъезда проверены; конечных знаков только у «Проезд»:',koncyUProezdov)
}
