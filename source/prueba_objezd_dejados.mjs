// Объезд оставленных игроками машин: список, выбор стороны и обход пешехода.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const cars=[],traffic=[]
const codigo=readFileSync(new URL('../dist/autosDejados.js',import.meta.url),'utf8')
const modulo=new vm.SourceTextModule(codigo,{identifier:'autosDejados.js'})
await modulo.link(async spec=>{
 if(spec!=='./cars.js')throw new Error(spec)
 const stub=new vm.SourceTextModule('export const cars=globalThis.__cars;export const traffic=globalThis.__traffic',{identifier:'cars.js'})
 return stub
})
globalThis.__cars=cars
globalThis.__traffic=traffic
await modulo.evaluate()
const {registrarFuenteAutosDejados,autosDejados,elegirDesvioLateral,rodeoPeaton,solapaHuella}=modulo.namespace

const seat={x:0,z:0,desplazado:true,obj:{visible:true}}
const dejado={x:10,z:0,a:0,desplazado:true,obj:{visible:true},contorno:{ancho:.95,largo:2.24}}
const lejos={x:400,z:0,a:0,desplazado:true,obj:{visible:true}}
const normal={x:12,z:0,a:0,desplazado:false,obj:{visible:true}}
traffic.push(seat,dejado,lejos)
cars.push(normal)

const lista=autosDejados(seat)
assert.ok(lista.includes(dejado),'локальная оставленная машина попадает в список')
assert.ok(!lista.includes(seat),'машина под игроком не считается оставленной')
assert.ok(!lista.includes(normal),'обычная машина без desplazado не считается оставленной')

const общая={x:14,z:1,a:0,obj:{visible:true},contorno:{ancho:.95,largo:2.2}}
const снять=registrarFuenteAutosDejados(()=>[общая,dejado])
const сОбщей=autosDejados(seat)
assert.equal(сОбщей.filter(q=>q===dejado).length,1,'повтор из внешнего списка не дублируется')
assert.ok(сОбщей.includes(общая),'внешний источник общих машин подключается')
снять()
assert.ok(!autosDejados(seat).includes(общая),'после отключения источник больше не читается')

const справа=elegirDesvioLateral({latObs:1.6,holgura:2.5,base:1.6,anchoVia:6.5,unico:true})
assert.ok(справа&&справа.shift>0,'на односторонней широкой улице объезд справа')
const узко=elegirDesvioLateral({latObs:0,holgura:2.6,base:1.7,anchoVia:3.2,unico:false,contraOcupado:true})
assert.equal(узко,null,'если обе стороны закрыты, объезда нет')
const встречка=elegirDesvioLateral({latObs:1.7,holgura:2.4,base:1.7,anchoVia:7,unico:false,contraOcupado:false})
assert.ok(встречка,'на свободной встречной полосе объезд разрешён')
const занята=elegirDesvioLateral({latObs:1.7,holgura:2.4,base:1.7,anchoVia:7,unico:false,contraOcupado:true})
assert.ok(!занята||!занята.contra,'занятую встречную полосу не выбираем')

assert.ok(solapaHuella(dejado,10,0,.3))
const обход=rodeoPeaton(10,0,0,1,seat)
assert.ok(обход&&обход.dx,'пешеход получает боковое смещение вокруг следа')
assert.ok(!solapaHuella(dejado,обход.x,обход.z,.38),'смещение выводит из следа машины')

const transito=readFileSync(new URL('../dist/transito.js',import.meta.url),'utf8')
assert.match(transito,/planearObjezd/)
assert.match(transito,/maniobra\?\.dejado/)
const taxi=readFileSync(new URL('../dist/taxiNpc.js',import.meta.url),'utf8')
assert.match(taxi,/planTaxi/)
const vida=readFileSync(new URL('../dist/vida.js',import.meta.url),'utf8')
assert.match(vida,/rodeoPeaton/)
console.log('prueba_objezd_dejados: ok')
