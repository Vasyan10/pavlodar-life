// node source/prueba_pribory.mjs
// Спидометр, пробег, бензин и 12 АЗС.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {peredacha,blizhayshayaAzs,azsRyadom,AZS,BAK,KM_NA_BAK,LITROV_NA_METR,CENA_AI92,bezRashoda,estToplivo,lichnaya} from '../dist/pribory.js'

assert.equal(peredacha(0),'P')
assert.equal(peredacha(4),'D')
assert.equal(peredacha(-3),'R')
assert.equal(AZS.length,12)
assert.equal(BAK,50)
assert.equal(KM_NA_BAK,60)
assert.ok(Math.abs(BAK/(LITROV_NA_METR*1000)-60)<1e-9)
assert.equal(CENA_AI92,128)

const obekty=JSON.parse(readFileSync('/workspace/shared/obekty.json','utf8'))
const stations=(obekty.objects||obekty).filter(o=>o.type==='fuel_station')
assert.equal(stations.length,12)
for(const s of stations)assert.ok(AZS.some(a=>a.id===s.id),'нет АЗС '+s.id)
const ceny=JSON.parse(readFileSync('/workspace/shared/ceny.json','utf8'))
assert.equal(ceny.fuel.find(f=>f.id==='fuel_ai92').game,CENA_AI92)

assert.equal(blizhayshayaAzs(39844.2,40072.5).id,'fuel-krivenko-23-5')
assert.ok(azsRyadom(39844.2,40072.5))
assert.equal(azsRyadom(0,0),null)

assert.equal(bezRashoda({deTrabajo:'examen'}),true)
assert.equal(bezRashoda({taxiNpc:true}),true)
assert.equal(bezRashoda({deGaraje:true}),false)
assert.equal(estToplivo({ride:true,tipo:'bike'}),false)
assert.equal(estToplivo({tipo:'auto'}),true)
assert.equal(lichnaya({deGaraje:true,personalId:'logan'}),true)
assert.equal(lichnaya({deTrabajo:'taxi'}),false)

const garaje=readFileSync(new URL('../dist/garaje.js',import.meta.url),'utf8')
assert.ok(garaje.includes('limpio.pribory=o.pribory'))
const control=readFileSync(new URL('../dist/control.js',import.meta.url),'utf8')
assert.ok(control.includes('c.sinCombustible'))
const juego=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.ok(juego.includes('priboryTablero.ispolzovat()'))
assert.ok(juego.includes('priboryTablero.kadr(dt'))
console.log('prueba_pribory: ok')
