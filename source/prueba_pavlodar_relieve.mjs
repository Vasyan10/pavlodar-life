// Проверка пробного участка рельефа центральной набережной Иртыша (dist/relieve.js).
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {altura,alturaPavlodar} from '../dist/relieve.js'

// В Node без location (режим Боготы) altura не использует рельеф Павлодара.
assert.equal(altura(39692,39897),0,'режим Боготы не должен меняться')

// Вне пробного участка высота строго 0.
for(const [x,z] of [
 [40000,40000], // город / точка появления
 [39823,39890], // ул. Астана
 [39722,39896], // верхняя аллея (OSM 390862903)
 [39692,39850], // северная граница
 [39692,39950], // южная граница
 [39692,39840], // севернее участка
 [39692,39960], // южнее участка
 [39280,39900], // западнее участка
]){
 assert.equal(alturaPavlodar(x,z),0,'вне участка высота должна быть 0: '+x+','+z)
}

// На основном плато z = 39872..39923: перепад к реке, террасы ровные поперёк под аллеями.
for(const z of [39876,39897,39919]){
 const xMid=39692.46+0.0491*(z-39897.26)
 const xLow=39670.03+0.0572*(z-39898.3)
 // Верхняя аллея (x ~ 39722): 0 м
 assert.equal(alturaPavlodar(39722,z),0)
 // Средняя аллея (OSM 390862924, ширина 3.2 м): ровная поперёк на -4 м
 const hMid=alturaPavlodar(xMid,z)
 assert.equal(hMid,-4,'средняя терраса должна быть -4 м')
 for(const dx of [-2.0,-1.0,1.0,2.0]){
  assert.equal(alturaPavlodar(xMid+dx,z),hMid,'средняя аллея должна быть ровной поперёк')
 }
 // Нижняя аллея (OSM 1175113464, ширина 5.0 м): ровная поперёк на -8 м
 const hLow=alturaPavlodar(xLow,z)
 assert.equal(hLow,-8,'нижняя терраса должна быть -8 м')
 for(const dx of [-3.0,-1.5,1.5,3.0]){
  assert.equal(alturaPavlodar(xLow+dx,z),hLow,'нижняя аллея должна быть ровной поперёк')
 }
 // Терраса Ertis Promenade / велодорожки (x = 39615..39640): ровная на -10.5 м
 for(const x of [39615,39625,39638]){
  assert.equal(alturaPavlodar(x,z),-10.5,'терраса пляжа должна быть ровной на -10.5 м')
 }
 // Вода Иртыша (x = 39500): -12 м (в пределах оценки 8–15 м)
 const hRio=alturaPavlodar(39500,z)
 assert.equal(hRio,-12,'уровень реки на участке должен быть -12 м')
 assert.ok(hRio<=-8&&hRio>=-15,'перепад должен быть в пределах 8–15 м')
}

// Склоны на месте трёх параллельных лестниц (OSM 390862909, 390862905, 390862908).
for(const [id,z,xBot,xMid,xTop] of [
 ['390862909',39875.3,39668.7,39691.4,39711.1],
 ['390862905',39897.3,39670.0,39692.5,39711.9],
 ['390862908',39919.3,39671.3,39693.5,39713.7],
]){
 assert.ok(alturaPavlodar(xTop,z)>alturaPavlodar(xMid,z),'верхний пролёт лестницы '+id+' должен спускаться')
 assert.ok(alturaPavlodar(xMid,z)>alturaPavlodar(xBot,z),'нижний пролёт лестницы '+id+' должен спускаться')
}

// Плавность и непрерывность: без ступенек на переходах по X и по Z (шаг 1 м).
for(const z of [39855,39865,39897,39935,39945]){
 for(let x=39540;x<=39725;x++){
  const dh=Math.abs(alturaPavlodar(x+1,z)-alturaPavlodar(x,z))
  assert.ok(dh<0.5,'слишком резкий перепад по X при x='+x+', z='+z+': '+dh)
 }
}
for(const x of [39630,39670,39692,39702]){
 for(let z=39848;z<=39952;z++){
  const dh=Math.abs(alturaPavlodar(x,z+1)-alturaPavlodar(x,z))
  assert.ok(dh<0.8,'слишком резкий перепад по Z при x='+x+', z='+z+': '+dh)
 }
}

// Проверка подключения через altura(x,z) в режиме Павлодара (отдельный процесс с location).
const relUrl=new URL('../dist/relieve.js',import.meta.url).href
const out=execFileSync(process.execPath,['--input-type=module','-e',
 'globalThis.location={href:"https://example.test/",search:""};'+
 'const {altura}=await import('+JSON.stringify(relUrl)+');'+
 'if(altura(39692.46,39897.26)!==-4)throw Error("mid:"+altura(39692.46,39897.26));'+
 'if(altura(40000,40000)!==0)throw Error("city:"+altura(40000,40000));'+
 'console.log("ok")'
],{encoding:'utf8'}).trim()
assert.equal(out,'ok','altura() в режиме Павлодара должна возвращать рельеф')

console.log('prueba_pavlodar_relieve: ok')
