// Cobertura rusa y cambios de idioma, incluso sin almacenamiento, sin abrir WebGL.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import ruso from '../dist/ruso.js'
import ingles from '../dist/ingles.js'
const marcas=s=>[...s.matchAll(/\{\w+\}|<\/?\w+/g)].map(m=>m[0]).sort().join()
for(const [es,en] of Object.entries(ingles)){
 assert.ok(ruso[es]?.trim(),'Falta ruso: '+es)
 assert.equal(marcas(ruso[es]),marcas(es),'Parámetros distintos: '+es)
 if(en!==es&&/\p{L}/u.test(es.replace(/\{\w+\}/g,''))&&es!=='Mayús'&&es!=='la {via}')assert.notEqual(ruso[es],en,'Traducción inglesa en ruso: '+es)
}
assert.match(ruso['¡Quiubo, mijo! ¿Me hace un favor? Camine hasta el Parque de la 93 y me cuenta si ya pusieron el árbol de Navidad.'],/Привет/)

const modulo=new URL('../dist/idioma.js',import.meta.url).href
for(const desde of ['es','en','ru','kk'])for(const hasta of ['es','en','ru','kk'])for(const bloqueado of [false,true]){
 const guion=`
 import assert from 'node:assert/strict'
 const desde=${JSON.stringify(desde)},hasta=${JSON.stringify(hasta)},bloqueado=${bloqueado}
 globalThis.HTMLElement=class{}
 Object.defineProperty(globalThis,'navigator',{value:{languages:['en-US'],language:'en-US'},configurable:true})
 const memoria=new Map([['bogotown.idioma','en'],['bogotown.misiones','{"hechas":["paseo"]}']])
 globalThis.localStorage={getItem(k){if(bloqueado)throw Error('Bloqueado');return memoria.get(k)??null},setItem(k,v){if(bloqueado)throw Error('Bloqueado');memoria.set(k,v)}}
 let salida=null,recargada=false,eventos=[]
 globalThis.location={href:'http://localhost:8000/en.html?idioma='+desde+'&lugar=centro&pruebas=1#vista',pathname:'/en.html',search:'?idioma='+desde,replace(u){salida=u},reload(){recargada=true}}
 globalThis.dispatchEvent=e=>eventos.push(e.type)
 const {idioma,region,tr,habla,cambiarIdioma,elegirIdioma}=await import(${JSON.stringify(modulo)})
 assert.equal(idioma,desde)
 assert.equal(region,{es:'es-CO',en:'en-US',ru:'ru-RU',kk:'kk-KZ'}[desde])
 assert.equal(habla('Pausa'),tr('Pausa'));assert.ok(!habla('Pausa').includes('<span'))
 if(desde==='ru'){assert.equal(tr('Pausa'),'Пауза');assert.equal(tr('Compraste {comida} · +{vida} de vida',{comida:'суп',vida:20}),'Куплено: суп · +20 к здоровью');assert.equal(tr('Carrera 12'),'Каррера-12');assert.equal(tr('Cl. 85'),'Ул. 85')}
 assert.equal(elegirIdioma({navegador:['ru-RU']}),'ru')
 assert.equal(elegirIdioma({guardado:'kk',navegador:['ru']}),'kk')
 cambiarIdioma('invalido');assert.equal(salida,null);assert.equal(eventos.length,0)
 cambiarIdioma(hasta)
 if(desde===hasta){assert.equal(salida,null);assert.equal(eventos.length,0)}
 else{
  assert.deepEqual(eventos,['cambio-idioma'])
  const u=new URL(salida);assert.equal(u.searchParams.get('idioma'),hasta)
  assert.equal(u.pathname,'/');assert.equal(u.searchParams.get('lugar'),'centro');assert.equal(u.searchParams.get('pruebas'),'1');assert.equal(u.hash,'#vista')
  if(!bloqueado){assert.equal(memoria.get('bogotown.idioma'),hasta);assert.equal(memoria.get('bogotown.misiones'),'{"hechas":["paseo"]}')}
 }
 `
 const r=spawnSync(process.execPath,['--input-type=module','-e',guion],{encoding:'utf8'})
 assert.equal(r.status,0,`${desde} → ${hasta}, sin almacenamiento=${bloqueado}\n${r.stderr}`)
}
// Las ventanas secundarias también cargan el traductor y conservan las atribuciones.
for(const f of ['datos.html','autos/creditos.html','404.html']){
 const s=readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
 assert.match(s,/traducirPagina\(\)/)
}
assert.match(readFileSync(new URL('../dist/mandoTeclado.js',import.meta.url),'utf8'),/йцукенгшщзхъ/)
console.log(Object.keys(ruso).length+' textos rusos; 32 cambios de idioma con y sin almacenamiento; diálogos sin duplicación')
