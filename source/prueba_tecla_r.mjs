// Клавиша R не возвращает игрока к началу в Павлодаре. Смерть, задержание и кнопка меню работают как раньше.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const juego=leer('dist/juego.js')
const posicion=juego.indexOf("if(e.code==='KeyR'")
assert.ok(posicion>=0,'не найдена обработка клавиши R')
const inicioReal=juego.lastIndexOf("addEventListener('keydown'",posicion)
const finReal=juego.indexOf("addEventListener('keyup'",posicion)
assert.ok(inicioReal>=0&&finReal>inicioReal,'не найден обработчик клавиатуры')

function crear(esPavlodar){
 const eventos={},cuenta={volver:0,pausa:0}
 const cualquier=()=>{}
 const entorno={
  esPavlodar,cargaInicial:{hidden:true},escuela:{ocupado:false},raton:{escapeReciente:false,tomar:cualquier,escapeReciente2:0},
  viajando:false,paused:false,keys:{},tactil:false,matchMedia:()=>({matches:false}),
  p:{seat:null},jugador:{tecla:cualquier},use:cualquier,switchCam:cualquier,panorama:cualquier,
  volver(){cuenta.volver++},pause(){cuenta.pausa++},pitar:cualquier,audio:cualquier,
  camello:{alternar:cualquier},pruebas:false,
  addEventListener(nombre,f){eventos[nombre]=f},
 }
 entorno.$=selector=>{assert.equal(selector,'#reset');return entorno.boton}
 entorno.boton={}
 vm.runInNewContext(juego.slice(inicioReal,finReal),entorno)
 const reset=juego.split('\n').find(l=>l.startsWith("$('#reset').onclick="))
 assert.ok(reset,'кнопка перезапуска в меню не подключена')
 vm.runInNewContext(reset,entorno)
 return {cuenta,entorno,tecla:(code,extra={})=>entorno&&eventos.keydown({code,repeat:false,preventDefault(){},...extra})}
}

for(const seat of [null,{salud:100}]){
 const a=crear(true)
 a.entorno.p.seat=seat
 a.tecla('KeyR')
 a.tecla('KeyR',{repeat:true})
 assert.equal(a.cuenta.volver,0,'R не должна перезапускать игру в Павлодаре')
 a.entorno.boton.onclick()
 assert.equal(a.cuenta.volver,1,'кнопка меню должна оставаться рабочей')

 const b=crear(false)
 b.entorno.p.seat=seat
 b.tecla('KeyR')
 assert.equal(b.cuenta.volver,1,'в Боготе R сохраняет прежнее действие')
}

assert.match(juego,/alMorir:\(\)=>\{[^\n]*volver\(\)\}/,'возрождение после смерти должно остаться')
assert.match(juego,/alCapturar:\(\)=>\{[^\n]*volver\(\)\}/,'возрождение после задержания должно остаться')
assert.match(juego,/const volver=\(\)=>\{/,'функция volver должна остаться')
const llamadas=(juego.match(/(?<![A-Za-z0-9_$.])volver[(][)]/g)||[]).length
assert.equal(llamadas,4,'ожидаются только: смерть, задержание, кнопка меню и R в Боготе')

// Ни в справке, ни в переводах нет подсказки перезапуска клавишей R.
const palabra='(?:reinic|volver a empezar|vuelve a empezar|volver al inicio|reapare|restart|start over|respawn|заново|перезап|возрод|верн(?:уться|ёт)|қайта баста|басынан)'
const r='(?<![A-Za-zА-Яа-я0-9_])R(?![A-Za-zА-Яа-я0-9_])'
const pista=new RegExp(r+'.{0,40}'+palabra+'|'+palabra+'.{0,40}'+r,'iu')
for(const f of ['dist/index.html','dist/en.html','dist/juego.js','dist/ruso.js','dist/kazajo.js','dist/ingles.js','dist/mando.js']){
 const texto=leer(f)
 // Проверяем именно заглавную латинскую R, чтобы не ловить обычные буквы.
 for(const parte of texto.split(/\n|<br>|\. /)){
  if(parte.includes('importmap')||parte.length>3000)continue
  if(!/(?<![A-Za-zА-Яа-я0-9_])R(?![A-Za-zА-Яа-я0-9_])/.test(parte))continue
  assert.ok(!pista.test(parte),f+': подсказка перезапуска клавишей R: '+parte)
 }
}
for(const f of ['dist/index.html','dist/en.html'])assert.match(leer(f),/<button id="reset">Volver a empezar<\/button>/)
const ruso=(await import('../dist/ruso.js')).default
assert.equal(ruso['Volver a empezar'],'Начать заново')
console.log('Клавиша R: в Павлодаре не перезапускает игру; меню, смерть и задержание работают')
