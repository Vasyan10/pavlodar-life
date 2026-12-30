// АвтоЦОН и автодром: ни один твёрдый объект ландшафта (ограждение, фонари, знаки, деревья) и его коллизия
// не стоят на проездах автодрома и маршруте экзамена; в ограждении есть проём у входа.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Все секторы ландшафта собираются по настоящим данным; коллизии сверяются с построенными мешами.
{
 const {readdirSync}=await import('node:fs')
 const {gunzipSync}=await import('node:zlib')
 const {register}=await import('node:module')
 const {performance}=await import('node:perf_hooks')
 const T=await import('../dist/three.module.min.js')
 const names=new Set()
 for(const f of readdirSync(new URL('../dist/',import.meta.url)).filter(f=>f.endsWith('.js')&&!f.startsWith('three.'))){
  const s=readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
  for(const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*render[.]js['"]/g))
   for(const part of m[1].split(',')){const n=part.trim().split(/\s+as\s+/)[0];if(n)names.add(n)}
 }
 names.delete('T');names.delete('scene')
 const three=new URL('../dist/three.module.min.js',import.meta.url).href
 const stub='import * as T from '+JSON.stringify(three)+';\nexport {T};\nexport const scene=new T.Group();\n'+
  'const px=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:px,apply:()=>px,construct:()=>px,set:()=>true});\n'+
  [...names].map(n=>'export const '+n+'=px;').join('\n')
 const hook='export async function resolve(s,c,next){if(/render[.]js$/.test(s))return {url:"stub:kolizii-render",shortCircuit:true};return next(s,c)}\n'+
  'export async function load(u,c,next){if(u==="stub:kolizii-render")return {format:"module",shortCircuit:true,source:'+JSON.stringify(stub)+'};return next(u,c)}'
 register('data:text/javascript,'+encodeURIComponent(hook))
 globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
 globalThis.fetch=async f=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../dist/'+String(f).split('?')[0],import.meta.url),'utf8'))})
 const E=await import('../dist/espacio.js')
 const L=await import('../dist/paisajePavlodar.js')
 const dir=new URL('../dist/',import.meta.url)
 const leer=(f)=>JSON.parse(readFileSync(new URL(f,dir),'utf8'))
 const city=(id)=>{
  try{const raw=readFileSync(new URL('pavlodar/'+id+'.bin',dir));return JSON.parse((raw[0]===31&&raw[1]===139?gunzipSync(raw):raw).toString())}catch{return [[],[],[],[],[],[],[],[],[]]}
 }
 for(let a=156;a<=158;a++)for(let b=143;b<=145;b++){const key=a+'_'+b;E.registrar(key,[city(key)[0],[],[],[]])}
 const hit=(x,z,r=0)=>E.bloqueo(x,z,r,null,false)!==0
 L.prepararPaisaje('157_144')
 await new Promise(r=>setTimeout(r,100))
 const g=new T.Group();new T.Group().add(g)
 L.montarPaisaje({id:'157_144'},city('157_144'),2,g)
 // Занятые места PR #111 (/workspace/shared/avtoczon-zona.json), копия для проверки без внешнего файла.
 const Z111={"props":[{"id":"entrance-portal","name":"Входной портал АвтоЦОН","x":40325.35,"z":36650.25,"radius":5.8,"collision":true,"polygon":[[40323,36644.95],[40327.7,36644.95],[40327.7,36655.55],[40323,36655.55]],"note":"Проход под навесом открыт; опоры отдельно в collisionProps."},{"id":"examiner-kiosk","name":"Киоск экзаменатора","x":40323.95,"z":36642.65,"radius":1.85,"collision":true,"polygon":[[40323,36641.08],[40324.9,36641.08],[40324.9,36644.23],[40323,36644.23]]},{"id":"examiner-sign","name":"Экзаменатор · Права","x":40327.78,"z":36650.2,"radius":2.9,"collision":false,"height":3.72},{"id":"wayfinding-1","name":"Автодром","x":40324,"z":36661,"heading":0.79,"radius":2.05,"collision":true},{"id":"wayfinding-2","name":"Автодром","x":40330.5,"z":36695,"heading":0,"radius":2.05,"collision":true},{"id":"wayfinding-3","name":"Автодром","x":40316,"z":36725,"heading":0,"radius":2.35,"collision":true},{"id":"wayfinding-4","name":"Автодром","x":40279.2,"z":36841,"heading":0.79,"radius":2.45,"collision":true},{"id":"start-finish","name":"Старт / Финиш","x":40316.5,"z":36849.504,"radius":4.8,"collision":true,"note":"Проезд под воротами открыт."}],"collisionProps":[{"id":"solid-1","x":40327.6,"z":36655.25,"radius":0.2,"width":0.28,"depth":0.28,"rotation":-1.5707963267948968,"collision":true},{"id":"solid-2","x":40323.2,"z":36655.25,"radius":0.2,"width":0.28,"depth":0.28,"rotation":-1.5707963267948968,"collision":true},{"id":"solid-3","x":40327.6,"z":36645.25,"radius":0.2,"width":0.28,"depth":0.28,"rotation":-1.5707963267948968,"collision":true},{"id":"solid-4","x":40323.2,"z":36645.25,"radius":0.2,"width":0.28,"depth":0.28,"rotation":-1.5707963267948968,"collision":true},{"id":"solid-5","x":40323.95,"z":36642.65,"radius":1.66,"width":2.9,"depth":1.6,"rotation":-1.5707963267948968,"collision":true},{"id":"solid-6","x":40325.08,"z":36662.11,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-2.356194490192345,"collision":true},{"id":"solid-7","x":40322.89,"z":36659.92,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-2.356194490192345,"collision":true},{"id":"solid-8","x":40332.05,"z":36695.02,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-3.141592653589793,"collision":true},{"id":"solid-9","x":40328.95,"z":36695.02,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-3.141592653589793,"collision":true},{"id":"solid-10","x":40317.85,"z":36725.02,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-3.141592653589793,"collision":true},{"id":"solid-11","x":40314.15,"z":36725.02,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-3.141592653589793,"collision":true},{"id":"solid-12","x":40280.56,"z":36842.39,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-2.356194490192345,"collision":true},{"id":"solid-13","x":40277.81,"z":36839.64,"radius":0.14,"width":0.2,"depth":0.2,"rotation":-2.356194490192345,"collision":true},{"id":"solid-14","x":40316.5,"z":36844.95,"radius":0.23,"width":0.32,"depth":0.32,"rotation":1.5707963267948968,"collision":true},{"id":"solid-15","x":40316.5,"z":36854.05,"radius":0.23,"width":0.32,"depth":0.32,"rotation":1.5707963267948968,"collision":true}],"cones":[{"id":"cone-1","x":40281.5,"z":36832.1,"radius":0.35,"collision":false},{"id":"cone-2","x":40281.5,"z":36837.9,"radius":0.35,"collision":false},{"id":"cone-3","x":40314.58,"z":36846.19,"radius":0.35,"collision":false},{"id":"cone-4","x":40314.7,"z":36852.89,"radius":0.35,"collision":false},{"id":"cone-5","x":40334.67,"z":36845.81,"radius":0.35,"collision":false},{"id":"cone-6","x":40334.79,"z":36852.51,"radius":0.35,"collision":false},{"id":"cone-7","x":40344.41,"z":36841.01,"radius":0.35,"collision":false},{"id":"cone-8","x":40343.91,"z":36823.02,"radius":0.35,"collision":false},{"id":"cone-9","x":40343.41,"z":36805.02,"radius":0.35,"collision":false},{"id":"cone-10","x":40344.51,"z":36844.51,"radius":0.35,"collision":false},{"id":"cone-11","x":40350.01,"z":36840.86,"radius":0.35,"collision":false},{"id":"cone-12","x":40349.51,"z":36822.86,"radius":0.35,"collision":false},{"id":"cone-13","x":40349.01,"z":36804.87,"radius":0.35,"collision":false},{"id":"cone-14","x":40350.19,"z":36847.35,"radius":0.35,"collision":false},{"id":"cone-15","x":40345.98,"z":36851.76,"radius":0.35,"collision":false},{"id":"cone-16","x":40350.1,"z":36844.35,"radius":0.35,"collision":false},{"id":"cone-17","x":40342.98,"z":36851.81,"radius":0.35,"collision":false},{"id":"cone-18","x":40342.79,"z":36782.42,"radius":0.35,"collision":false},{"id":"cone-19","x":40342.28,"z":36764.43,"radius":0.35,"collision":false},{"id":"cone-20","x":40341.78,"z":36746.44,"radius":0.35,"collision":false},{"id":"cone-21","x":40348.38,"z":36782.26,"radius":0.35,"collision":false},{"id":"cone-22","x":40347.88,"z":36764.27,"radius":0.35,"collision":false},{"id":"cone-23","x":40347.38,"z":36746.28,"radius":0.35,"collision":false},{"id":"cone-24","x":40340.61,"z":36735.65,"radius":0.35,"collision":false},{"id":"cone-25","x":40344.92,"z":36732.07,"radius":0.35,"collision":false},{"id":"cone-26","x":40346.65,"z":36735.2,"radius":0.35,"collision":false},{"id":"cone-27","x":40333.9,"z":36735.62,"radius":0.35,"collision":false},{"id":"cone-28","x":40337.4,"z":36735.62,"radius":0.35,"collision":false},{"id":"cone-29","x":40333.9,"z":36730.02,"radius":0.35,"collision":false},{"id":"cone-30","x":40340.4,"z":36730.02,"radius":0.35,"collision":false},{"id":"cone-31","x":40337.4,"z":36730.02,"radius":0.35,"collision":false},{"id":"cone-32","x":40323.78,"z":36740.74,"radius":0.35,"collision":false},{"id":"cone-33","x":40323.68,"z":36737.24,"radius":0.35,"collision":false},{"id":"cone-34","x":40318.18,"z":36740.9,"radius":0.35,"collision":false},{"id":"cone-35","x":40317.99,"z":36734.4,"radius":0.35,"collision":false},{"id":"cone-36","x":40322.25,"z":36730.02,"radius":0.35,"collision":false},{"id":"cone-37","x":40318.08,"z":36737.4,"radius":0.35,"collision":false},{"id":"cone-38","x":40323.98,"z":36747.99,"radius":0.35,"collision":false},{"id":"cone-39","x":40322.83,"z":36755.36,"radius":0.35,"collision":false},{"id":"cone-40","x":40318.47,"z":36751.15,"radius":0.35,"collision":false},{"id":"cone-41","x":40318.38,"z":36748.15,"radius":0.35,"collision":false},{"id":"cone-42","x":40337.86,"z":36760.42,"radius":0.35,"collision":false},{"id":"cone-43","x":40337.99,"z":36778.42,"radius":0.35,"collision":false},{"id":"cone-44","x":40337.81,"z":36753.92,"radius":0.35,"collision":false},{"id":"cone-45","x":40333.47,"z":36749.65,"radius":0.35,"collision":false},{"id":"cone-46","x":40337.83,"z":36756.92,"radius":0.35,"collision":false},{"id":"cone-47","x":40330.47,"z":36749.68,"radius":0.35,"collision":false},{"id":"cone-48","x":40332.26,"z":36760.46,"radius":0.35,"collision":false},{"id":"cone-49","x":40332.39,"z":36778.46,"radius":0.35,"collision":false},{"id":"cone-50","x":40332.23,"z":36756.96,"radius":0.35,"collision":false},{"id":"cone-51","x":40333.82,"z":36793.3,"radius":0.35,"collision":false},{"id":"cone-52","x":40338.07,"z":36788.96,"radius":0.35,"collision":false},{"id":"cone-53","x":40330.94,"z":36793.33,"radius":0.35,"collision":false},{"id":"cone-54","x":40338.05,"z":36785.96,"radius":0.35,"collision":false},{"id":"cone-55","x":40330.86,"z":36787.74,"radius":0.35,"collision":false},{"id":"cone-56","x":40317.21,"z":36794.07,"radius":0.35,"collision":false},{"id":"cone-57","x":40317.12,"z":36787.37,"radius":0.35,"collision":false},{"id":"cone-58","x":40297.56,"z":36794.33,"radius":0.35,"collision":false},{"id":"cone-59","x":40279.56,"z":36794.57,"radius":0.35,"collision":false},{"id":"cone-60","x":40297.47,"z":36787.63,"radius":0.35,"collision":false},{"id":"cone-61","x":40279.47,"z":36787.87,"radius":0.35,"collision":false},{"id":"cone-62","x":40262.84,"z":36789.92,"radius":0.35,"collision":false},{"id":"cone-63","x":40267.19,"z":36794.18,"radius":0.35,"collision":false},{"id":"cone-64","x":40262.81,"z":36786.92,"radius":0.35,"collision":false},{"id":"cone-65","x":40270.19,"z":36794.14,"radius":0.35,"collision":false},{"id":"cone-66","x":40268.41,"z":36786.88,"radius":0.35,"collision":false},{"id":"cone-67","x":40262.67,"z":36771.95,"radius":0.35,"collision":false},{"id":"cone-68","x":40268.27,"z":36771.89,"radius":0.35,"collision":false},{"id":"cone-69","x":40263.98,"z":36763.12,"radius":0.35,"collision":false},{"id":"cone-70","x":40262.63,"z":36767.49,"radius":0.35,"collision":false},{"id":"cone-71","x":40268.56,"z":36766.34,"radius":0.35,"collision":false},{"id":"cone-72","x":40269.63,"z":36759.53,"radius":0.35,"collision":false},{"id":"cone-73","x":40273.67,"z":36760.56,"radius":0.35,"collision":false},{"id":"cone-74","x":40280.65,"z":36761.66,"radius":0.35,"collision":false},{"id":"cone-75","x":40277.64,"z":36761.49,"radius":0.35,"collision":false},{"id":"cone-76","x":40283.59,"z":36766.43,"radius":0.35,"collision":false},{"id":"cone-77","x":40278.92,"z":36767.36,"radius":0.35,"collision":false},{"id":"cone-78","x":40282.98,"z":36759.79,"radius":0.35,"collision":false},{"id":"cone-79","x":40287.71,"z":36762.78,"radius":0.35,"collision":false},{"id":"cone-80","x":40284.21,"z":36757.13,"radius":0.35,"collision":false},{"id":"cone-81","x":40289.81,"z":36757.29,"radius":0.35,"collision":false},{"id":"cone-82","x":40283.96,"z":36753.14,"radius":0.35,"collision":false},{"id":"cone-83","x":40289.21,"z":36751.19,"radius":0.35,"collision":false},{"id":"cone-84","x":40283.13,"z":36747.84,"radius":0.35,"collision":false},{"id":"cone-85","x":40288.73,"z":36748.22,"radius":0.35,"collision":false},{"id":"cone-86","x":40285.41,"z":36742.82,"radius":0.35,"collision":false},{"id":"cone-87","x":40290.34,"z":36739.86,"radius":0.35,"collision":false},{"id":"cone-88","x":40291.39,"z":36745.36,"radius":0.35,"collision":false},{"id":"cone-89","x":40294.5,"z":36739.96,"radius":0.35,"collision":false},{"id":"cone-90","x":40300.18,"z":36742.72,"radius":0.35,"collision":false},{"id":"cone-91","x":40302.18,"z":36744.95,"radius":0.35,"collision":false},{"id":"cone-92","x":40296.01,"z":36746.46,"radius":0.35,"collision":false},{"id":"cone-93","x":40298.01,"z":36748.69,"radius":0.35,"collision":false},{"id":"cone-94","x":40307.71,"z":36759.96,"radius":0.35,"collision":false},{"id":"cone-95","x":40307.59,"z":36753.47,"radius":0.35,"collision":false},{"id":"cone-96","x":40305.84,"z":36749.03,"radius":0.35,"collision":false},{"id":"cone-97","x":40307.65,"z":36756.47,"radius":0.35,"collision":false},{"id":"cone-98","x":40302.11,"z":36760.07,"radius":0.35,"collision":false},{"id":"cone-99","x":40301.99,"z":36753.57,"radius":0.35,"collision":false},{"id":"cone-100","x":40302.05,"z":36756.57,"radius":0.35,"collision":false},{"id":"cone-101","x":40308.18,"z":36784.01,"radius":0.35,"collision":false},{"id":"cone-102","x":40302.58,"z":36784.12,"radius":0.35,"collision":false},{"id":"cone-103","x":40309.01,"z":36798.8,"radius":0.35,"collision":false},{"id":"cone-104","x":40309.36,"z":36816.8,"radius":0.35,"collision":false},{"id":"cone-105","x":40302.31,"z":36798.93,"radius":0.35,"collision":false},{"id":"cone-106","x":40302.66,"z":36816.93,"radius":0.35,"collision":false},{"id":"cone-107","x":40309.86,"z":36842.82,"radius":0.35,"collision":false},{"id":"cone-108","x":40303.16,"z":36842.95,"radius":0.35,"collision":false}],"interactionAreas":[{"id":"examiner","name":"Экзаменатор и вход","x":40325,"z":36650.2,"radius":4},{"id":"courier-bike-1","x":40331,"z":36655,"radius":1.2},{"id":"courier-bike-2","x":40331,"z":36656.8,"radius":1.2},{"id":"taxi-dropoff","x":40386.84,"z":36634.03,"radius":3},{"id":"taxi-passenger","x":40383.89,"z":36634.07,"radius":2},{"id":"training-car-1","x":40284,"z":36835,"radius":3.2},{"id":"training-car-2","x":40287.2,"z":36835,"radius":3.2},{"id":"training-car-3","x":40290.4,"z":36835,"radius":3.2},{"id":"training-car-4","x":40293.6,"z":36835,"radius":3.2}],"paths":[{"id":"entrance-to-lot","radius":1.5,"points":[[40325,36650.2],[40325.4,36656.5],[40327,36660],[40327,36724],[40314,36729],[40314,36829],[40298,36829],[40296,36831.6],[40296,36833]]},{"id":"taxi-to-entrance","radius":1.5,"points":[[40383.89,36634.07],[40330,36650.2],[40325,36650.2]]},{"id":"courier-bikes-exit","radius":1.5,"points":[[40331,36655.9],[40340,36655.9]]},{"id":"exam-route","radius":6,"points":[[40306.64,36849.69],[40326.73,36849.31],[40347.43,36848.93],[40345.81,36790.34],[40344.32,36737.14],[40343.63,36734.9],[40341.9,36732.82],[40324.76,36732.82],[40320.75,36732.82],[40321.31,36752.57],[40324.76,36752.54],[40335,36752.44],[40335.28,36790.48],[40326.52,36790.59],[40325.16,36790.61],[40305.51,36790.87],[40265.65,36791.4],[40265.55,36779.92],[40265.41,36765.96],[40268.01,36762.26],[40271.15,36762.4],[40273.57,36763.68],[40280.84,36764.83],[40284.54,36762.55],[40286.97,36758.71],[40287.11,36753.57],[40285.68,36749.73],[40286.25,36745.88],[40289.39,36742.89],[40292.38,36742.32],[40297.09,36743.47],[40304.76,36752.02],[40305.22,36776.07],[40305.51,36790.87],[40306.35,36834.89],[40306.64,36849.69]]},{"id":"lot-exit","radius":3,"points":[[40297,36835],[40306.35,36834.89],[40306.64,36849.69]]},{"id":"training-car-exit-1","radius":2.2,"points":[[40284,36835],[40306.35,36834.89]]},{"id":"training-car-exit-2","radius":2.2,"points":[[40287.2,36835],[40306.35,36834.89]]},{"id":"training-car-exit-3","radius":2.2,"points":[[40290.4,36835],[40306.35,36834.89]]},{"id":"training-car-exit-4","radius":2.2,"points":[[40293.6,36835],[40306.35,36834.89]]}],"areas":[{"id":"training-lot","x":40289,"z":36835,"radius":8.75,"polygon":[[40281,36831.6],[40297,36831.6],[40297,36838.4],[40281,36838.4]]},{"id":"autodrome","x":40305.79,"z":36791.59,"polygon":[[40352.49,36854.04],[40349.51,36727.55],[40309.9,36728.68],[40259.61,36728.86],[40261.4,36854.81]],"note":"Все дороги автодрома и разметку оставить свободными; озеленение только вне проездов и проходов."}]}
 const A=g.userData.avtodrom
 assert.ok(A,'автодром не построен в клетке 157_144')
 assert.ok(A.ograda>70,'мало секций ограждения: '+A.ograda)
 assert.ok(A.fonari>=8,'мало фонарей: '+A.fonari)
 assert.ok(A.znaki>=3,'мало знаков: '+A.znaki)
 assert.equal(A.konusy,0,'свои конусы дублируют конусы PR #111')
 assert.ok(A.kust.length>=10,'мало кустов: '+A.kust.length)
 assert.ok(g.children.some(o=>o.name==='avtodrom-gazon'),'нет газона')

 // Маршрут экзамена и выезд с учебной площадки: полоса шириной 3,5 м (радиус 1,75 м) свободна от коллизий.
 const DA=await import('../dist/datosAutoescuela.js')
 const J={route:{path:DA.RUTA_EXAMEN.recorrido},lot:{exit:{path:DA.AREA_ESTACIONAMIENTO.salida}}}
 const linii=[J.route.path,J.lot.exit.path]
 let prob=0,tochek=0
 for(const pts of linii)for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l
  for(let t=0;t<=l;t+=.5){
   const x=a[0]+(b[0]-a[0])*t/l,z=a[1]+(b[1]-a[1])*t/l
   for(const s of [-1.75,-.9,0,.9,1.75]){
    tochek++
    if(hit(x+nx*s,z+nz*s,.05)){prob++;if(prob<6)console.error('препятствие на маршруте',(x+nx*s).toFixed(2),(z+nz*s).toFixed(2))}
   }
  }
 }
 assert.equal(prob,0,'на маршруте экзамена есть препятствия: '+prob)

 // Все записанные твёрдые объекты: запас до края проезда не меньше 1 м, и у каждого есть коллизия.
 for(const o of A.tverdye){
  const zap=L.avtodromZapas(o.x,o.z)-o.r
  assert.ok(zap>=(o.tip==='ograda'?.8:1.0)-1e-6,o.tip+' близко к проезду: '+o.x.toFixed(2)+','+o.z.toFixed(2)+' запас '+zap.toFixed(2))
  assert.ok(hit(o.x,o.z,.01),'нет коллизии '+o.tip+' '+o.x+','+o.z)
 }
 for(const [x,z] of A.kust)assert.ok(L.avtodromZapas(x,z)-.9>=.8,'куст близко к проезду '+x+','+z)

 // Проём в северном ограждении: точки проёма проходимы, рядом ограждение держит.
 for(let x=40312;x<=40321.5;x+=.5)assert.ok(!hit(x,36728.4,.2),'проём закрыт у '+x)
 // Сдвинутое ограждение остаётся с обеих сторон от проёмов.
 const sever=A.tverdye.filter(o=>o.tip==='ograda'&&o.z<36732),yug=A.tverdye.filter(o=>o.tip==='ograda'&&o.z>36850)
 assert.ok(sever.some(o=>o.x<40312&&o.x>40305)&&sever.some(o=>o.x>40324&&o.x<40335),'нет ограждения рядом с северным проёмом')
 for(const o of [...sever,...yug]){
  for(const [lo,hi] of [[40312,40321]])if((o.z<36732&&Math.min(o.x1,o.x2)<hi&&Math.max(o.x1,o.x2)>lo)||(o.z>36850&&Math.min(o.x1,o.x2)<40320&&Math.max(o.x1,o.x2)>40313))
   assert.fail('ограждение перекрывает проём '+o.x+','+o.z)
 }
 // Пеший проход от входа (ширина 3 м) проходит через проём.
 const wp=Z111.paths.find(q=>q.id==='entrance-to-lot')
 for(let i=1;i<wp.points.length;i++){
  const a=wp.points[i-1],b=wp.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l
  for(let t=0;t<=l;t+=.5)for(const s of [-1.3,0,1.3]){
   const x=a[0]+(b[0]-a[0])*t/l+nx*s,z=a[1]+(b[1]-a[1])*t/l+nz*s
   if(z>36700)assert.ok(!hit(x,z,.05),'пеший проход перекрыт '+x.toFixed(2)+','+z.toFixed(2))
  }
 }
 // Проём у стартовых ворот World Builder на южной стороне.
 for(let x=40313;x<=40320;x+=.5)assert.ok(!hit(x,36854.4,.2),'южный проём закрыт у '+x)
 // Ничего из ландшафта не стоит на занятых местах PR #111. Проверяются все отображаемые объекты с полными радиусами коридоров.
 const dz=(p,a,b)=>{const dx=b[0]-a[0],dd=b[1]-a[1],l=dx*dx+dd*dd,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dd)/l)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dd)}
 assert.equal(Z111.paths.find(q=>q.id==='exam-route').radius,6)
 const lot=Z111.areas.find(q=>q.id==='training-lot').polygon
 const vLot=(x,z)=>{
  const xs=lot.map(q=>q[0]),zs=lot.map(q=>q[1])
  return x>=Math.min(...xs)&&x<=Math.max(...xs)&&z>=Math.min(...zs)&&z<=Math.max(...zs)
 }
 // Примечание к areas/autodrome: внутри автодрома свободны дороги и разметка, озеленение допустимо вне проездов и проходов.
 const zanyato=(x,z)=>{
  for(const q of [...Z111.props,...Z111.collisionProps,...Z111.interactionAreas])if(Math.hypot(q.x-x,q.z-z)<q.radius)return q.id
  for(const q of Z111.cones)if(Math.hypot(q.x-x,q.z-z)<q.radius)return q.id
  for(const q of Z111.paths)for(let i=1;i<q.points.length;i++)if(dz([x,z],q.points[i-1],q.points[i])<q.radius)return q.id
  if(vLot(x,z)||lot.some((a,i)=>dz([x,z],a,lot[(i+1)%lot.length])<1e-9))return 'training-lot'
  return null
 }
 let oshibki=[]
 let provereno=0
 const proverit=(name,x,z)=>{
  provereno++
  const why=zanyato(x,z)
  if(why)oshibki.push(name+' '+x.toFixed(2)+','+z.toFixed(2)+' в зоне '+why)
 }
 for(const o of g.children){
  if(!o.isInstancedMesh||!o.name?.startsWith('avtodrom-'))continue
  o.geometry.computeBoundingBox()
  const box=o.geometry.boundingBox
  const m=new T.Matrix4()
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m)
   for(let u=0;u<=4;u++)for(let v=0;v<=4;v++)for(let w=0;w<=4;w++){
    const pt=new T.Vector3(box.min.x+(box.max.x-box.min.x)*u/4,box.min.y+(box.max.y-box.min.y)*v/4,box.min.z+(box.max.z-box.min.z)*w/4).applyMatrix4(m)
    proverit(o.name+'#'+i,pt.x,pt.z)
   }
  }
 }
 assert.equal(oshibki.length,0,'объекты в запретных зонах ('+oshibki.length+'): '+oshibki.slice(0,8).join('; '))
 assert.ok(provereno>1000)

 // Коллизии: сам коридор маршрута радиусом 6 м свободен около объектов ландшафта.
 const exam=Z111.paths.find(q=>q.id==='exam-route')
 for(const o of A.tverdye){
  for(let i=1;i<exam.points.length;i++){
   const a=exam.points[i-1],b=exam.points[i]
   for(const [x,z] of o.tip==='ograda'?[[o.x1,o.z1],[o.x,o.z],[o.x2,o.z2]]:[[o.x,o.z]])
    assert.ok(dz([x,z],a,b)>=exam.radius+o.r-.05,o.tip+': коллизия в коридоре маршрута '+x.toFixed(2)+','+z.toFixed(2))
  }
 }
 assert.equal(A.znaki,5)
 for(const o of A.tverdye.filter(o=>o.tip==='znak'))assert.ok(o.simvol,'знак без символа')
 for(const tip of ['krug','treug','siniy']){
  const mesh=g.children.find(o=>o.name==='avtodrom-znak-'+tip)
  assert.ok(mesh&&mesh.material.map,'нет символа на знаке '+tip)
 }
 console.log('OK avtodrom:',{ograda:A.ograda,fonari:A.fonari,znaki:A.znaki,konusy:A.konusy,kust:A.kust.length,derevya:A.derevya.length,tochekMarshruta:tochek})
}
