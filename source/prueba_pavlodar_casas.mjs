// Жилые дома Павлодара, первая партия: выбор типа устойчив, совпадает с этажностью, исключения соблюдены.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {tipDoma} from '../dist/casasPavlodar.js'
import {HITOS} from '../dist/pavlodarDatos.js'
import {ARCOS} from '../dist/arcosDatos.js'
const ARKI=new Set(ARCOS.map(a=>a.osm%100000000))
const sArkoy=id=>{const o=(id-2000000000)%100000000;return ARKI.has(o)}

const dir=new URL('../dist/pavlodar/',import.meta.url)
const predios=[]
for(const f of readdirSync(dir)){
 if(!f.endsWith('.bin')||f.startsWith('arcos'))continue
 let d;try{d=JSON.parse(gunzipSync(readFileSync(new URL(f,dir))))}catch{continue}
 if(Array.isArray(d)&&Array.isArray(d[1]))for(const p of d[1])if(p?.[3]?.length>=3)predios.push(p)
}
const osobye=new Set(HITOS.map(h=>h.id))
const schet={1:0,4:0,5:0,9:0}
for(const p of predios){
 const tip=tipDoma(p),plantas=Math.round(p[1])
 assert.equal(tipDoma(p),tip,'выбор типа должен быть устойчивым')
 assert.equal(tipDoma(JSON.parse(JSON.stringify(p))),tip,'выбор типа не зависит от порядка обхода')
 if(!tip)continue
 schet[tip]++
 if(tip===1)assert.equal(plantas,5)
 if(tip===4||tip===5)assert.equal(plantas,9)
 if(tip===9)assert.equal(plantas,1)
 if(tip===5)assert.ok((p[5]?.[0]||'').includes('Назарбаева'),'тип 5 только вдоль Назарбаева')
 assert.ok(!osobye.has(p[0]),'HITOS не перекрашивается: '+p[0])
 assert.ok(!sArkoy(p[0]),'здание с аркой не перекрашивается: '+p[0])
 assert.ok([0,1,5].includes(p[2]),'профиль '+p[2])
}
// Дома другой этажности остаются как есть.
for(const p of predios)if(![1,5,9].includes(Math.round(p[1])))assert.equal(tipDoma(p),0)
for(const id of [2071587381,2035572061]){const p=predios.find(q=>q[0]===id);assert.ok(p,'нет дома '+id);assert.equal(tipDoma(p),5,'подтверждённый дом типа 5: '+id)}
const naz=predios.filter(p=>Math.round(p[1])===9&&(p[5]?.[0]||'').includes('Назарбаева')).map(tipDoma).filter(Boolean)
assert.ok(naz.includes(4)&&naz.includes(5),'на Назарбаева должны быть и тип 4, и тип 5')
for(const t of [1,4,5,9])assert.ok(schet[t]>0,'нет домов типа '+t)
// Пример: пятиэтажка получает тип 1, торговый центр — нет.
assert.equal(tipDoma([2033043091,4,3,[[0,0],[1,0],[1,1]]]),0)
console.log('Типы домов Павлодара:',JSON.stringify(schet),'из',predios.length,'зданий')
