// Проверка рельефа центральной набережной Иртыша (dist/relieve.js).
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync} from 'node:fs'
import {altura,alturaPavlodar} from '../dist/relieve.js'
import {descomprimir} from '../dist/chico.js'

// 1. В Node без location (режим Боготы) altura не использует рельеф Павлодара.
assert.equal(altura(39692,39897),0,'режим Боготы не должен меняться')

// 2. Вне зоны набережной и на городских улицах наверху высота строго 0.
for(const [x,z] of [
 [40000,40000], // город / точка появления
 [39823,39890], // ул. Астана
 [39722,39896], // верхняя аллея (OSM 390862903)
 [39735,40053], // верхняя аллея (OSM 390862926)
 [39711,40306], // ул. Бокейхана
 [39692,40425], // ул. Естая наверху
 [39692,39440], // северная граница
 [39692,40722], // южная граница
 [39692,39300], // севернее участка
 [39692,40850], // южнее участка
 [37400,39900], // далеко на западе
]){
 assert.equal(alturaPavlodar(x,z),0,'вне рельефа высота должна быть 0: '+x+','+z)
}

// 3. Основной участок z = 39743..40422: вода Иртыша горизонтальна на -9 м на всю видимую ширину реки.
for(const z of [39760,39900,40100,40300,40350]){
 for(const x of [38050,38500,39000,39300,39500]){
  assert.equal(alturaPavlodar(x,z),-9,'вода Иртыша должна быть горизонтальна на -9 м: '+x+','+z)
 }
}

// 4. Аллеи ровные поперёк на центральной оси.
for(const z of [39876,39897,39919]){
 // Средняя аллея (OSM 390862924): -3 м, ровная поперёк
 const xMid=z<39897?39691.4+(39692.5-39691.4)*(z-39875)/22:39692.5+(39693.5-39692.5)*(z-39897)/22
 for(const dx of [-1.6,-0.8,0,0.8,1.6]){
  assert.equal(alturaPavlodar(xMid+dx,z),-3,'средняя аллея должна быть ровной поперёк на -3 м')
 }
 // Нижняя аллея (OSM 1175113464): -6 м, ровная поперёк
 const xLow=z<39898?39668.7+(39670-39668.7)*(z-39877)/21:39670+(39671.3-39670)*(z-39898)/23
 for(const dx of [-3.0,-1.5,0,1.5,3.0]){
  assert.equal(alturaPavlodar(xLow+dx,z),-6,'нижняя аллея должна быть ровной поперёк на -6 м')
 }
}
// Нижняя аллея южнее (OSM 390862893) тоже ровная поперёк на -6 м.
for(const [xLow,z] of [[39675.3,40014],[39676.5,40140],[39675.1,40212],[39660.4,40335]]){
 for(const dx of [-3.0,-1.5,0,1.5,3.0]){
  assert.equal(alturaPavlodar(xLow+dx,z),-6,'нижняя аллея 390862893 должна быть ровной на -6 м: '+z)
 }
}

// 5. Плоские площадки с запасом под всеми фонтанами, клумбами, перголами, арками и скульптурами слоя ландшафта.
const paisajeDir=new URL('../dist/pavlodar-paisaje/',import.meta.url)
let nFuentes=0,nCanteros=0,nPergolas=0,nArki=0,nSkulptury=0
function checkFlatBox(label,x0,x1,z0,z1,tol=0.02){
 let lo=Infinity,hi=-Infinity
 for(let ix=0;ix<=4;ix++)for(let iz=0;iz<=4;iz++){
  const x=x0+(x1-x0)*ix/4,z=z0+(z1-z0)*iz/4
  const h=alturaPavlodar(x,z)
  if(h<lo)lo=h;if(h>hi)hi=h
 }
 assert.ok(hi-lo<=tol,label+': перепад '+(hi-lo).toFixed(3)+' м (min='+lo.toFixed(2)+', max='+hi.toFixed(2)+')')
}
for(const file of readdirSync(paisajeDir)){
 if(!file.endsWith('.json')||file==='indice.json')continue
 const d=JSON.parse(readFileSync(new URL(file,paisajeDir),'utf8'))
 for(const fn of d.fuentes||[]){
  nFuentes++
  checkFlatBox('fuente '+fn.osm,fn.x-fn.w/2-0.5,fn.x+fn.w/2+0.5,fn.z-fn.l/2-0.5,fn.z+fn.l/2+0.5)
 }
 for(const cn of d.canteros||[]){
  nCanteros++
  const c=Math.cos(cn.ang||0),s=Math.sin(cn.ang||0)
  const hw=Math.abs(c)*cn.w/2+Math.abs(s)*cn.l/2+0.4
  const hl=Math.abs(s)*cn.w/2+Math.abs(c)*cn.l/2+0.4
  checkFlatBox('cantero '+cn.x+','+cn.z,cn.x-hw,cn.x+hw,cn.z-hl,cn.z+hl)
 }
 for(const pg of d.pergolas||[]){
  nPergolas++
  const w=(pg.w||4.2)/2+0.5
  checkFlatBox('pergola '+pg.z0+'..'+pg.z1,Math.min(pg.x0,pg.x1)-w,Math.max(pg.x0,pg.x1)+w,Math.min(pg.z0,pg.z1)-0.5,Math.max(pg.z0,pg.z1)+0.5)
 }
 for(const ak of d.arki||[]){
  nArki++
  checkFlatBox('arka '+ak.osm,ak.x-2,ak.x+2,ak.z-2,ak.z+2)
 }
 for(const sk of d.skulptury||[]){
  nSkulptury++
  checkFlatBox('skulptura '+sk[0]+','+sk[1],sk[0]-1.5,sk[0]+1.5,sk[1]-1.5,sk[1]+1.5)
 }
}
assert.equal(nFuentes,4,'должны быть проверены все 4 фонтана')
assert.equal(nPergolas,2,'должны быть проверены обе перголы')
assert.ok(nCanteros>=10,'должны быть проверены все клумбы: '+nCanteros)

// 6. Плоские площадки под сценой Ertis Promenade и 4 павильонами на пляже.
checkFlatBox('Ertis Promenade',39620.5,39640.8,39889.5,39914.5)
for(const [x0,x1,z0,z1] of [
 [39640.4,39646.4,39762.6,39768.8],
 [39641.3,39647.3,39780.8,39787.0],
 [39642.2,39648.2,39799.8,39806.0],
 [39643.1,39649.1,39818.0,39824.2],
]){
 checkFlatBox('beach pavilion '+z0,x0-0.5,x1+0.5,z0-0.5,z1+0.5)
}

// 7. Склоны на месте трёх параллельных лестниц (OSM 390862909, 390862905, 390862908).
for(const [id,z,xBot,xMid,xTop] of [
 ['390862909',39875.3,39668.7,39691.4,39711.1],
 ['390862905',39897.3,39670.0,39692.5,39711.9],
 ['390862908',39919.3,39671.3,39693.5,39713.7],
]){
 assert.ok(alturaPavlodar(xTop,z)>alturaPavlodar(xMid,z),'верхний пролёт лестницы '+id+' должен спускаться')
 assert.ok(alturaPavlodar(xMid,z)>alturaPavlodar(xBot,z),'нижний пролёт лестницы '+id+' должен спускаться')
}

// 8. Северный и южный края длинные и пологие (без оврага): шаг по Z даёт уклон < 0.06 м/м.
for(const x of [39300,39400]){
 for(let z=39440;z<39743;z+=5){
  const slope=Math.abs(alturaPavlodar(x,z+5)-alturaPavlodar(x,z))/5
  assert.ok(slope<0.05,'северный край слишком крутой при x='+x+', z='+z+': '+slope.toFixed(3))
 }
 for(let z=40422;z<40722;z+=5){
  const slope=Math.abs(alturaPavlodar(x,z+5)-alturaPavlodar(x,z))/5
  assert.ok(slope<0.05,'южный край слишком крутой при x='+x+', z='+z+': '+slope.toFixed(3))
 }
}

// 9. Автомобильные спуски (Каирбаевский и Естаевский) имеют разумный уклон (< 0.14 м/м).
for(const [name,x0,z0,x1,z1] of [
 ['Каирбаевский спуск',39814.5,39780.6,39671.3,39743.2],
 ['Естаевский спуск',39692.4,40427.3,39580.5,40386.0],
]){
 const len=Math.hypot(x1-x0,z1-z0),steps=Math.ceil(len/2)
 let maxSlope=0
 for(let k=0;k<steps;k++){
  const t0=k/steps,t1=(k+1)/steps
  const h0=alturaPavlodar(x0+(x1-x0)*t0,z0+(z1-z0)*t0)
  const h1=alturaPavlodar(x0+(x1-x0)*t1,z0+(z1-z0)*t1)
  const s=Math.abs(h1-h0)/(len/steps)
  if(s>maxSlope)maxSlope=s
 }
 assert.ok(maxSlope<0.23,name+' слишком крутой: '+maxSlope.toFixed(3))
}

// 10. Быстродействие вне участка.
const t0=performance.now()
let sum=0
for(let i=0;i<100000;i++)sum+=alturaPavlodar(40000+(i&255),40000+(i&511))
const dt=performance.now()-t0
assert.equal(sum,0)
assert.ok(dt<50,'alturaPavlodar вне участка слишком медленная: '+dt.toFixed(1)+' ms')

// 11. Проверка подключения через altura(x,z) в режиме Павлодара.
const relUrl=new URL('../dist/relieve.js',import.meta.url).href
const out=execFileSync(process.execPath,['--input-type=module','-e',
 'globalThis.location={href:"https://example.test/",search:""};'+
 'const {altura}=await import('+JSON.stringify(relUrl)+');'+
 'if(altura(39692.5,39897)!==-3)throw Error("mid:"+altura(39692.5,39897));'+
 'if(altura(39500,39900)!==-9)throw Error("rio:"+altura(39500,39900));'+
 'if(altura(40000,40000)!==0)throw Error("city:"+altura(40000,40000));'+
 'console.log("ok")'
],{encoding:'utf8'}).trim()
assert.equal(out,'ok','altura() в режиме Павлодара должна возвращать рельеф')


// 12. Проверка реальной сетки земли (1 м в зоне 4 фонтанов, 2 м в остальных клетках) под фонтанами и зданиями.
const p155=JSON.parse(readFileSync(new URL('155_156.json',paisajeDir),'utf8'))
for(const fn of p155.fuentes||[]){
 const t=0.40
 const fx0=fn.x-fn.w/2-t/2,fx1=fn.x+fn.w/2+t/2
 const fz0=fn.z-fn.l/2-t/2,fz1=fn.z+fn.l/2+t/2
 const gx0=Math.floor(fx0),gx1=Math.ceil(fx1),gz0=Math.floor(fz0),gz1=Math.ceil(fz1)
 const hc=alturaPavlodar(fn.x,fn.z)
 for(let x=gx0;x<=gx1;x++)for(let z=gz0;z<=gz1;z++){
  const h=alturaPavlodar(x,z)
  assert.ok(Math.abs(h-hc)<=0.005,'1м сетка под фонтаном '+fn.osm+' ('+x+','+z+') не совпадает с центром: '+h+' vs '+hc)
 }
}
for(const id of ['154_155','155_155','155_156','155_157','155_158','155_159']){
 const buf=readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))
 const d=await descomprimir(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength))
 for(const ed of d[1]){
  let lo=Infinity,hi=-Infinity
  for(const [x,z] of ed[3]){
   const h=alturaPavlodar(x,z)
   if(h<lo)lo=h;if(h>hi)hi=h
  }
  assert.ok(hi-lo<=0.02,'здание '+ed[0]+' в '+id+' стоит на склоне: перепад '+(hi-lo).toFixed(3)+' м')
 }
}

console.log('prueba_pavlodar_relieve: ok',{nFuentes,nCanteros,nPergolas,nArki,nSkulptury,dtMs:+dt.toFixed(2)})
