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

// Kazajo: los grupos prioritarios para Pavlodar no deben quedarse sin traducción
// (si falta la clave, el kazajo muestra el inglés). Bogotá, el avión y los créditos no entran.
import kazajo from '../dist/kazajo.js'
const gruposKK={
 'armerías y armas':['armeria.js','arsenal.js','accion.js'],
 'ropa':['ropa.js','ropero.js'],
 'casas y garaje':['casas.js'],
 'dinero, multas, policía':['economia.js','policia.js','salud.js'],
 'inicio de sesión y registro':['pantallaCuenta.js','cuentas.js','almacenCuenta.js'],
 'misiones y trabajos':['misiones.js','trabajos.js','pavlodarJugable.js'],
}
const LITERAL_KK=/\b(?:tr|habla)\(\s*(?:'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`((?:\\.|[^`\\$])*)`)/g
const limpiarKK=s=>s.replace(/\\(u\{?[0-9a-fA-F]+\}?|.)/g,(m,c)=>c==='n'?'\n':c[0]==='u'&&c.length>1?String.fromCodePoint(parseInt(c.replace(/[u{}]/g,''),16)):c)
const faltanKK=[]
for(const [grupo,archivos] of Object.entries(gruposKK))for(const f of archivos){
 const s=readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
 for(const m of s.matchAll(LITERAL_KK)){
  const t=limpiarKK(m[1]??m[2]??m[3])
  if(t in ingles&&!(t in kazajo))faltanKK.push(grupo+': '+f+': '+t)
 }
}
// Textos de Pavlodar que se traducen al prepararlos, y el título de la armería.
for(const t of ['Armería de {nombre}','Armería','Chaleco antibalas','Subametralladora','Ropa de Pavlodar','Vivienda en Pavlodar','Entrar','Crear cuenta','Conoce Pavlodar: camina hasta {lugar} y vuelve a disfrutar de la ciudad.'])
 if(!(t in kazajo))faltanKK.push('prioritario: '+t)
assert.deepEqual([...new Set(faltanKK)],[],'faltan traducciones al kazajo')
const marcasKK=s=>[...s.matchAll(/\{\w+\}|<\/?\w+/g)].map(m=>m[0]).sort().join()
for(const [es,kk] of Object.entries(kazajo)){
 assert.ok(typeof kk==='string'&&kk.trim(),'traducción kazaja vacía: '+es)
 assert.equal(marcasKK(kk),marcasKK(es),'huecos distintos en kazajo: '+es+' → '+kk)
}
assert.equal(kazajo['Armería de {nombre}'],'{nombre} қару дүкені')
console.log(Object.keys(kazajo).length+' textos kazajos; grupos prioritarios completos')
