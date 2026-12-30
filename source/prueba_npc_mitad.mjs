// Половина населения Павлодара в течение суток и конечные переходы транспорта.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {factoresTiempo} from '../dist/horaKazajstan.js'
import {esperarSalidaNpc,avanzarTransicionNpc,fijarAlfaNpc,limpiarTransicionNpc} from '../dist/transicionNpc.js'

const leer=n=>readFileSync(new URL('../dist/'+n+'.js',import.meta.url),'utf8')
const vida=leer('vida'),transito=leer('transito'),rodantes=leer('rodantes')
function entre(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length)
 assert(i>=0&&j>i,'No se encontró '+a)
 return s.slice(i,j)
}
const codigoVida=entre(vida,' let limiteActual=','\n for(let i=0;i<cerca.length;i++){')
const codigoTransito=entre(transito,'  const calle=','\n  let cupo=')
const codigoRodantes=entre(rodantes,' const anteriorLimite=','\n let activosLigeros=')
const {min,max,floor}=Math

for(const mobile of [false,true])for(let dia=0;dia<7;dia++)for(let hora=0;hora<24;hora++){
 const f=factoresTiempo({dia,hora})
 for(const lugar of [false,true]){
  const limite=mobile?8:16
  const c={esPavlodar:true,mobile,limite,factorPeatones:.85*f.peatones,factorPeatonesTiempo:()=>f.peatones,
   cercaLugarPavl:()=>lugar,p:{x:0,z:0,atienden:0},min,max,Math,diferidos:[],cerca:[],porDistancia:()=>0}
  vm.runInNewContext(codigoVida+'\nthis.r={limiteActual,cupoFrontal,cupoTrasero}',c)
  let antes=max(2,min(mobile?14:26,Math.round(limite*c.factorPeatones)))
  if(lugar)antes=max(antes,Math.round((mobile?13:19)*f.peatones))
  assert.equal(c.r.cupoFrontal,floor(antes/2))
  assert.equal(c.r.cupoTrasero,floor(max(1,Math.round((mobile?1:3)*c.factorPeatones))/2))
  assert(c.r.cupoFrontal>=1,'La ciudad no debe quedar vacía')
 }
 const t={esPavlodar:true,traffic:{length:32},cfgDensidad:{escala:.65,locales:10},zona:{autos:1},tiempo:f.autos,min,max,floor,Math}
 vm.runInNewContext(codigoTransito+'\nthis.r={metaAutos,metaLocales,anteriorAutos,anteriorLocales}',t)
 assert.equal(t.r.metaAutos,floor(t.r.anteriorAutos/2))
 assert.equal(t.r.metaLocales,floor(t.r.anteriorLocales/2))
 assert(t.r.metaAutos>=1)
 const l={esPavlodar:true,m:{ligeros:{length:13},zona:{autos:1}},escalaRodantes:.75,factorAutosTiempo:()=>f.autos,min,max,Math}
 vm.runInNewContext(codigoRodantes+'\nthis.r={limiteLigeros,anteriorLimite}',l)
 assert.equal(l.r.limiteLigeros,floor(l.r.anteriorLimite/2))
}

const p={x:0,z:0,a:0,seat:null}
const objeto=()=>({userData:{},visible:true,matrixWorld:{elements:new Array(16).fill(0)},
 updateMatrixWorld(){},traverse(fn){fn(this)}})
const nuevo=z=>{const obj=objeto();obj.isMesh=true;return {x:0,z,obj}}
const delante=nuevo(-50),detras=nuevo(50)
assert.equal(esperarSalidaNpc(detras,p),true)
assert.equal(esperarSalidaNpc(delante,p,true),true)
fijarAlfaNpc(delante,0)
for(let i=0;i<10;i++)avanzarTransicionNpc(delante,.1)
assert.equal(delante.alfaNpc,1)
assert.equal(esperarSalidaNpc(delante,p),false)
avanzarTransicionNpc(delante,.3)
assert(delante.alfaNpc>0&&delante.alfaNpc<1)
delante.obj.updateMatrixWorld()
assert(delante.obj.matrixWorld.elements[3]>1.5)
for(let i=0;i<7;i++)avanzarTransicionNpc(delante,.1)
assert.equal(esperarSalidaNpc(delante,p),true)
limpiarTransicionNpc(delante)
delante.obj.updateMatrixWorld()
assert.equal(delante.obj.matrixWorld.elements[3],0)
console.log('Pavlodar: половина NPC днём и ночью, плавные переходы транспорта')

const {enAutodromo,cruzaAutodromo,intervaloAutodromo}=await import('../dist/zonaAutodromo.js')
const {AUTODROMO,RUTA_EXAMEN,ENTRADA_AUTOCZON}=await import('../dist/datosAutoescuela.js')
for(const [x,z] of RUTA_EXAMEN.recorrido)assert(enAutodromo(x,z),'Весь маршрут экзамена должен быть в зоне')
assert(enAutodromo(AUTODROMO.centro.x,AUTODROMO.centro.z))
assert(!enAutodromo(ENTRADA_AUTOCZON.x,ENTRADA_AUTOCZON.z))
assert(!enAutodromo(40386.84,36634.03),'Улица Космонавтов остаётся свободной')
assert(!cruzaAutodromo(40243,36630,40247,36870),'Западный проезд остаётся свободным')
assert(cruzaAutodromo(40240,36790,40380,36790))
const corte=intervaloAutodromo(40240,36790,40380,36790)
assert(corte[0]>0&&corte[1]<1)
console.log('АвтоЦОН: автодром исключён, соседние улицы свободны')
