import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const juego=leer('dist/juego.js')
const inicio=juego.indexOf("addEventListener('keydown',e=>{\n if(!cargaInicial.hidden||escuela.ocupado)return")
const fin=juego.indexOf("addEventListener('keyup',e=>keys[e.code]=false)",inicio)
assert(inicio>=0&&fin>inicio,'Se encontró el manejador del teclado')

let handler,acciones=0
const camara=[]
const ctx={
 addEventListener(tipo,f){assert.equal(tipo,'keydown');handler=f},
 cargaInicial:{hidden:true},escuela:{ocupado:false},raton:{tomar(){}},viajando:false,paused:false,
 pause(){},keys:{},tactil:false,matchMedia(){return {matches:false}},p:{seat:null},
 jugador:{tecla(){}},use(){acciones++},switchCam(){camaras++},panorama(){},volver(){},
 pitar(){},audio(){},camello:{alternar(){}},pruebas:false
}
let camaras=0
vm.runInNewContext(juego.slice(inicio,fin),ctx)
const cuerpo={tagName:'BODY',closest(){return null}}
const campo=tagName=>({tagName,closest(){return null}})
function pulsar(code,key,extra={}){
 let ev={code,key,repeat:false,target:cuerpo,defaultPrevented:false,preventDefault(){this.defaultPrevented=true},...extra}
 handler(ev)
 return ev
}

pulsar('KeyE','e');pulsar('KeyE','у')
assert.equal(acciones,0,'E ya no realiza acciones')
pulsar('KeyF','f')
pulsar('KeyF','а')
assert.equal(acciones,2,'F funciona con cualquier distribución')
pulsar('KeyF','f',{repeat:true})
assert.equal(acciones,2,'Mantener F no repite la acción')
pulsar('KeyA','f')
assert.equal(acciones,2,'Se usa la posición física de la tecla')
pulsar('KeyF','f',{ctrlKey:true})
pulsar('KeyF','f',{metaKey:true})
pulsar('KeyF','f',{altKey:true})
pulsar('KeyF','Process',{isComposing:true})
assert.equal(acciones,2)

for(const target of [
 campo('INPUT'),campo('TEXTAREA'),campo('SELECT'),
 {tagName:'DIV',isContentEditable:true},
 {tagName:'SPAN',closest(){return {}}}
]){
 const ev=pulsar('KeyF','а',{target})
 assert.equal(acciones,2,'Escribir F en un campo no realiza acciones')
 assert.equal(ev.defaultPrevented,false,'El campo conserva la escritura')
}
pulsar('KeyF','f',{target:{tagName:'DIV'},composedPath:()=>[campo('INPUT')]})
assert.equal(acciones,2,'También se ignoran los campos dentro de otros componentes')
pulsar('KeyC','c')
assert.equal(camaras,1)
assert.match(juego,/\$\('#action'\)\.onclick=use/,'La acción táctil sigue disponible')

for(const f of ['dist/index.html','dist/en.html']){
 const html=leer(f)
 assert.match(html,/<button id="action"><kbd class="solo-teclas">F<\/kbd><kbd class="solo-mando" data-b="Y">/)
 assert.match(html,/Hablar, comprar, subir o bajar <b>F<\/b>/)
}
const claves=['Salir (F)','Cerrar (F)','Acepto (F)','Consigue un carro (F junto a uno)']
for(const idioma of ['ruso','kazajo','ingles']){
 const d=(await import('../dist/'+idioma+'.js')).default
 for(const k of claves){
  assert.equal(typeof d[k],'string',idioma+': '+k)
  assert(d[k].includes('F'),idioma+': '+d[k])
  assert.equal(d[k.replace('F','E')],undefined)
 }
}
console.log('OK prueba_tecla_f')
