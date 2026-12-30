// Стоящие мотоциклы и велосипеды: в Павлодаре, на тротуаре, не в зданиях и не друг в друге.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MONTURAS} from '../dist/monturasPavlodar.js'
import {PAVLODAR} from '../dist/pavlodarDatos.js'
import {lector,estorbo} from './pavlodar/monturas.mjs'
globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
const {enPavlodar,esPavlodar}=await import('../dist/pavlodarMundo.js')
assert.equal(esPavlodar,true)
const celda=lector(new URL('../dist/',import.meta.url))
const modelos=readFileSync(new URL('../dist/rides.js',import.meta.url),'utf8').match(/^ \{nombre:/gm).length
assert.equal(MONTURAS.length,modelos,'у каждой модели должно быть своё место')
MONTURAS.forEach(([x,z,a],i)=>{
 assert.ok(enPavlodar(x,z)&&Number.isFinite(a),'вне города: '+i)
 assert.equal(estorbo(celda,x,z),'','место '+i+' ('+x+', '+z+')')
 for(let j=0;j<i;j++)assert.ok(Math.hypot(x-MONTURAS[j][0],z-MONTURAS[j][1])>2,'слишком близко: '+i+' и '+j)
})
const [x,z]=PAVLODAR.spawn,d=Math.min(...MONTURAS.map(q=>Math.hypot(q[0]-x,q[1]-z)))
assert.ok(d<60,'рядом с местом появления ничего нет: '+d)
// Пешеход с переходом из Боготы не должен останавливать игру.
const {crearMovilidad}=await import('../dist/movilidad.js')
const q={cruce:0,f:0,len:10,vel:1,x:0,u:1,z:0}
crearMovilidad([],[]).cruzar(q,.1,{})
assert.equal(q.espera,true)
console.log('Pavlodar monturas: '+MONTURAS.length+' мест свободны, ближайшее к появлению в '+d.toFixed(1)+' м')
