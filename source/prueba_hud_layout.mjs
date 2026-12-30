// HUD, часть 1: чат сверху слева, часы над миникартой, адрес под ней, оружие и здоровье справа сверху.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {tiempoKazajstan} from '../dist/horaKazajstan.js'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const html=leer('dist/index.html')
const css=leer('dist/hudLayout.css')
const js=leer('dist/hudLayout.js')
const juego=leer('dist/juego.js')

assert.ok(html.includes('href="hudLayout.css"'))
assert.ok(juego.includes("import './hudLayout.js'"))
assert.match(css,/#chat\{[^}]*top:var\(--top\)!important/)
assert.match(css,/#place\{[^}]*bottom:var\(--bot\)!important/)
assert.match(css,/#place \.micro\{display:none!important\}/)
assert.match(css,/#road\{font-size:13px!important/)
assert.match(css,/#horaHud\{/)
assert.match(css,/#vida\{[^}]*right:max\(22px/)
assert.match(css,/#plata\{top:calc\(var\(--top\) \+ 108px\)/)
assert.match(css,/#equipo\{top:calc\(var\(--top\) \+ 52px\)/)
assert.match(js,/tiempoKazajstan/)
assert.match(js,/horaHud/)

// Выбор оружия уже есть: 1, 2, 3 и колесо пешком.
const accion=leer('dist/accion.js')
assert.match(accion,/Digit\[123\]/)
assert.match(accion,/addEventListener\('wheel'/)
assert.match(accion,/p\.seat/)

const t=tiempoKazajstan(Date.UTC(2026,11,30,18,19))
assert.equal(t.horas,23)
assert.equal(t.minutos,19)
assert.equal(t.fecha,'2026-12-30')
console.log('prueba_hud_layout: ok')
