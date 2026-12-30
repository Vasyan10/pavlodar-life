// Управление легковыми машинами игрока в Павлодаре: повороты, занос ручником и выход из заноса.
// Модель продольного движения и руля повторяет dinamica из dist/control.js для обычного седана.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {esAuto,ritmoVolante,agarreNormal,pasoLateral,anguloZanosa,soltarManejo} from '../dist/manejo.js'
const {sin,cos,abs,hypot,min,max,exp}=Math,clip=(x,a,b)=>min(b,max(a,x))
const dt=1/60,GRAD=180/Math.PI
const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

function dinamica(p,dt,f,s,freno,nuevo,propio){
 const batalla=2.68,velocidad=abs(p.v),anterior=p.v
 const [maxSpeed,potencia]=propio
 const friccion=.95+.006*p.v*p.v
 const opuesto=f*p.v<0,detener=freno||opuesto
 const fuerza=detener?0:f*(f<0?4.6:potencia)*(1-.28*velocidad/maxSpeed)
 const retencion=freno?14:opuesto?abs(f)*10:0
 const siguiente=p.v+fuerza*dt
 p.v=clip(Math.sign(siguiente)*max(0,abs(siguiente)-(retencion+friccion)*dt),-7,maxSpeed)
 if(detener&&anterior*p.v<=0)p.v=0
 const ritmo=nuevo?ritmoVolante(s,p.steer,velocidad):s*p.steer<=0?10.6:8.7/(1+.036*velocidad)
 p.steer+=(s-p.steer)*(1-exp(-ritmo*dt))
 const agarre=nuevo?agarreNormal(propio[2]):propio[2]
 const curva=.69/batalla
 const k=p.steer*curva/hypot(1,curva*p.v*p.v/agarre)
 return k*p.v*dt
}
function correr(nuevo,plan,propio=[19,6.6,7.4]){
 const p={x:0,z:0,a:0,v:0,steer:0,vl:0},log=[]
 let t=0
 for(const fase of plan){
  const n=Math.round(fase.T/dt)
  for(let i=0;i<n;i++){
   const f=fase.f||0,s=fase.s||0,freno=!!fase.freno
   let giro=dinamica(p,dt,f,s,freno,nuevo,propio),dx,dz
   if(nuevo){const r=pasoLateral(p,dt,f,s,freno,giro);giro=r.giro;dx=r.dx;dz=r.dz}
   else{dx=sin(p.a+giro*.5)*p.v*dt;dz=-cos(p.a+giro*.5)*p.v*dt}
   p.x+=dx;p.z+=dz;p.a+=giro;t+=dt
   log.push({t,fase:fase.n,x:p.x,z:p.z,a:p.a,v:p.v,vl:p.vl||0,sp:hypot(p.v,p.vl||0),zanosa:abs(anguloZanosa(p))*GRAD})
  }
 }
 return log
}
const fase=(log,n)=>log.filter(q=>q.fase===n)
function radio(log,n){
 const L=fase(log,n)
 let d=0
 for(let i=1;i<L.length;i++)d+=hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z)
 return d/abs(L.at(-1).a-L[0].a)
}
const итог=[]
// 1. Обычный поворот: радиус меньше прежнего и на городской скорости, и на высокой; заноса почти нет.
for(const [nombre,propio] of [['седан',[19,6.6,7.4]],['быстрая машина',[97,40,9]]]){
 const plan=[{n:'acc',T:60,f:1},{n:'turn',T:2.5,f:1,s:1}]
 const viejo=correr(false,plan,propio),nuevo=correr(true,plan,propio)
 const rv=radio(viejo,'turn'),rn=radio(nuevo,'turn')
 const zanosa=Math.max(...fase(nuevo,'turn').map(q=>q.zanosa))
 const v=fase(nuevo,'acc').at(-1).sp
 assert.ok(rn<rv*.85,`${nombre}: радиус поворота не уменьшился: ${rn.toFixed(1)} м против ${rv.toFixed(1)} м`)
 assert.ok(zanosa<7,`${nombre}: в обычном повороте машину заносит на ${zanosa.toFixed(1)}°`)
 // Отклик руля: через 0,2 с после начала поворота курс меняется быстрее прежнего.
 const giro02=log=>{const L=fase(log,'turn');return L[11].a-L[0].a}
 assert.ok(giro02(nuevo)>giro02(viejo)*1.1,`${nombre}: руль откликается не быстрее`)
 итог.push(`${nombre} ${v.toFixed(0)} м/с: радиус ${rv.toFixed(1)} → ${rn.toFixed(1)} м, занос до ${zanosa.toFixed(1)}°`)
}
// 2. Ручник с поворотом: средний управляемый занос, курс расходится с направлением движения, скорость падает.
{
 const log=correr(true,[{n:'acc',T:40,f:1},{n:'hb',T:1.1,s:1,freno:true},{n:'rel',T:1.5,f:1}])
 const hb=fase(log,'hb'),rel=fase(log,'rel')
 const pico=Math.max(...hb.map(q=>q.zanosa))
 assert.ok(pico>15&&pico<40,`занос ручником не средний: ${pico.toFixed(1)}°`)
 assert.ok(hb.at(-1).a-hb[0].a>.5,'курс не доворачивает в сторону руля')
 assert.ok(hb.at(-1).sp<hb[0].sp*.6&&hb.at(-1).sp>2,`скорость в заносе: ${hb[0].sp.toFixed(1)} → ${hb.at(-1).sp.toFixed(1)} м/с`)
 // Знак: при повороте направо скорость уходит влево относительно кузова.
 assert.ok(hb.at(-1).vl<0,'занос направлен не в ту сторону')
 // 3. После отпускания машина плавно выравнивается.
 assert.ok(rel.at(-1).zanosa<3,`после ручника остался занос ${rel.at(-1).zanosa.toFixed(1)}°`)
 const tarde=rel.find(q=>q.t>rel[0].t+.8)
 assert.ok(tarde.zanosa<5,`выравнивание медленное: ${tarde.zanosa.toFixed(1)}° через 0,8 с`)
 итог.push(`ручник с поворотом: занос до ${pico.toFixed(1)}°, скорость ${hb[0].sp.toFixed(1)} → ${hb.at(-1).sp.toFixed(1)} м/с, после отпускания ${rel.at(-1).zanosa.toFixed(1)}°`)
 // Влево — зеркально.
 const izq=fase(correr(true,[{n:'acc',T:40,f:1},{n:'hb',T:1.1,s:-1,freno:true}]),'hb')
 assert.ok(izq.at(-1).vl>0&&izq.at(-1).a<0,'занос влево не зеркальный')
}
// 4. Ручник без руля только тормозит, как раньше.
{
 const plan=[{n:'acc',T:40,f:1},{n:'hb',T:1.5,freno:true}]
 const viejo=fase(correr(false,plan),'hb'),nuevo=fase(correr(true,plan),'hb')
 assert.ok(Math.max(...nuevo.map(q=>q.zanosa))<1,'ручник без руля уводит машину в занос')
 assert.ok(abs(nuevo.at(-1).sp-viejo.at(-1).sp)<.5,'ручник без руля тормозит иначе')
 assert.ok(nuevo.at(-1).sp<.5,'ручник без руля не останавливает машину')
 итог.push(`ручник без руля: ${nuevo[0].sp.toFixed(1)} → ${nuevo.at(-1).sp.toFixed(1)} м/с`)
}
// 6. Кого касается новое управление.
assert.ok(esAuto({}))
assert.ok(esAuto({sport:true})&&esAuto({taxi:true})&&esAuto({suv:true}))
for(const c of [{ride:true,tipo:'bike'},{ride:true,tipo:'moto'},{tm:true},{bus:true},{avion:true},null])assert.ok(!esAuto(c),'новое управление досталось не машине')
const control=leer('dist/control.js')
assert.match(control,/const manejo=esPavlodar&&esAuto\(c\)/,'новое управление не ограничено Павлодаром')
assert.match(leer('dist/choques.js'),/if\(p\.v===0&&!p\.vl\)return 0/,'столкновения в заносе боком не проверяются')
const p={vl:2,rueda:1,suelta:1,zanoso:1}
soltarManejo(p)
assert.deepEqual(p,{vl:0,rueda:0,suelta:0,zanoso:0})
// 7. Подсказки.
assert.match(leer('dist/juego.js'),/tr\(esPavlodar\?'Freno de mano':'Frenar'\)/,'подсказка пробела не обновлена')
for(const [f,t] of [['dist/ruso.js','Ручной тормоз'],['dist/kazajo.js','Қол тежегіші'],['dist/ingles.js','Handbrake']])assert.ok(leer(f).includes('"Freno de mano":')&&leer(f).includes(t),f+': нет перевода ручника')
assert.match(leer('dist/index.html'),/id="hand"/,'нет кнопки ручника для сенсорного экрана')
console.log('Управление машинами: '+итог.join('; '))
