import assert from 'node:assert/strict'
globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
const {crearMovilidad,fase,planSemaforo}=await import('../dist/movilidad.js')
const {SERVICIOS}=await import('../dist/pavlodarServicios.js')
const {adaptarMisiones}=await import('../dist/pavlodarJugable.js')
const x=40000,z=40000,m=crearMovilidad([],[])
const entradas=[[1,0],[-1,0],[0,1],[0,-1]].map(([u,v])=>({u,v,ancho:7.04,tipo:2,nombre:'Сатпаева'}))
m.reconstruir(new Map([['cruce',{x,z,entradas}]]))
m.avanzar({x,z},1)
assert.equal(m.cruces.length,1,'el cruce de Pavlodar debe tener semáforos')
const cruce=m.cruces[0],colores=new Set()
assert.equal(cruce.entradas.length,4)
for(let t=0;t<planSemaforo(cruce).ciclo;t++){
 const a=fase(t,cruce,true),b=fase(t,cruce,false)
 assert.ok(!(a===2&&b===2),'verde simultáneo en vías transversales')
 colores.add(a);colores.add(b)
}
assert.equal(colores.size,3,'rojo, amarillo y verde')
const lugares={},encargos=Array.from({length:10},(_,i)=>({id:'m'+i,personaje:{},pasos:[{lugar:'parque93',limite:75}]}))
adaptarMisiones(lugares,encargos)
assert.equal(Object.keys(lugares).length,10)
for(const [i,m] of encargos.entries()){
 assert.equal(m.personaje.x,SERVICIOS.misiones[i].x)
 assert.ok(m.frase&&!/Bogot|Chicó|Calle 100|Parque de la 93/.test(m.frase))
 assert.ok(m.pasos[0].texto.includes(lugares.parque93.nombre))
}
console.log('Pavlodar: semáforo compartido con el tráfico, tres fases y diez encargos reubicados')
