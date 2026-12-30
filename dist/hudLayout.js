// Часы и дата Павлодара над миникартой. Время берётся из общих часов Казахстана.
import {tiempoKazajstan} from './horaKazajstan.js'

const caja=document.createElement('div')
caja.id='horaHud'
caja.innerHTML='<b class="hora"></b><span class="fecha"></span>'
document.getElementById('hud')?.appendChild(caja)
const horaEl=caja.querySelector('.hora'),fechaEl=caja.querySelector('.fecha')
const dos=n=>String(n).padStart(2,'0')
let anterior=''
export function actualizarHoraHud(){
 const t=tiempoKazajstan()
 const texto=dos(t.horas)+':'+dos(t.minutos)
 const [y,m,d]=t.fecha.split('-')
 const fecha=d+'.'+m+'.'+y
 const clave=texto+' '+fecha
 if(clave===anterior)return
 anterior=clave
 horaEl.textContent=texto
 fechaEl.textContent=fecha
}
actualizarHoraHud()
setInterval(actualizarHoraHud,15000)
