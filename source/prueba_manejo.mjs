// Управление легковыми машинами игрока в Павлодаре: повороты, занос ручником и выход из заноса.
// Модель продольного движения и руля повторяет dinamica из dist/control.js для обычного седана.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {esAuto,frenoServicio,ritmoVolante,agarreNormal,pasoLateral,anguloZanosa,soltarManejo,frenoDeMano,perdidaZanosa} from '../dist/manejo.js'
const {sin,cos,abs,hypot,min,max,exp}=Math,clip=(x,a,b)=>min(b,max(a,x))
const dt=1/60,GRAD=180/Math.PI
const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

function dinamica(p,dt,f,s,freno,nuevo,propio){
 const batalla=2.68,velocidad=abs(p.v),anterior=p.v
 const [maxSpeed,potencia]=propio
 const friccion=.95+(propio[3]??.006)*p.v*p.v
 const opuesto=f*p.v<0,detener=freno||opuesto
 const fuerza=detener?0:f*(f<0?4.6:potencia)*(1-.28*velocidad/maxSpeed)
 const retencion=freno?14:opuesto?abs(f)*10:0
 const siguiente=p.v+fuerza*dt
 p.v=clip(Math.sign(siguiente)*max(0,abs(siguiente)-(retencion+friccion)*dt),-7,maxSpeed)
 if(detener&&anterior*p.v<=0)p.v=0
 if(nuevo){
  const previa=hypot(anterior,p.vl||0)
  const mano=frenoDeMano(freno,s,{v:anterior,steer:p.steer})
  p.desliz=f>=0&&anterior>3&&mano
  p.rapidezPrevia=previa
  p.cancelarZanosa=anterior>0&&f<0&&(!!p.cancelarZanosa||!!p.zanoso||(p.rueda||0)>0||mano)
  if(p.cancelarZanosa){
   const total=max(0,previa-(retencion+.95+(propio[3]??.006)*previa*previa)*dt)
   p.totalCancelado=total
   p.v=previa>0?total*anterior/previa:0
   if(previa>0)p.vl=(p.vl||0)*total/previa
  }else if(p.desliz){
   p.perdidaDesliz=perdidaZanosa(f,.95+(propio[3]??.006)*previa*previa)
   const total=min(maxSpeed,max(0,previa-p.perdidaDesliz*dt))
   p.v=previa>0?total*anterior/previa:0
   if(previa>0)p.vl=(p.vl||0)*total/previa
  }
 }
 const ritmo=nuevo?ritmoVolante(s,p.steer,velocidad):s*p.steer<=0?10.6:8.7/(1+.036*velocidad)
 p.steer+=(s-p.steer)*(1-exp(-ritmo*dt))
 const agarre=nuevo?agarreNormal(propio[2]):propio[2]
 const curva=.69/batalla
 const k=p.steer*curva/hypot(1,curva*p.v*p.v/agarre)
 return k*p.v*dt
}
function correr(nuevo,plan,propio=[19,6.6,7.4],v0=0){
 const p={x:0,z:0,a:0,v:v0,steer:0,vl:0},log=[]
 let t=0
 for(const fase of plan){
  const n=Math.round(fase.T/dt)
  for(let i=0;i<n;i++){
   const f=fase.f||0,s=fase.s||0,freno=!!fase.freno
   let giro=dinamica(p,dt,f,s,freno,nuevo,propio),dx,dz
   if(nuevo){const r=pasoLateral(p,dt,f,s,freno,giro,!!p.desliz,p.rapidezPrevia,propio[0]);giro=r.giro;dx=r.dx;dz=r.dz}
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
 assert.ok(hb[0].sp-hb.at(-1).sp>3&&hb[0].sp-hb.at(-1).sp<6&&hb.at(-1).sp>2,`скорость в заносе: ${hb[0].sp.toFixed(1)} → ${hb.at(-1).sp.toFixed(1)} м/с`)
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
// 5. Занос сохраняет скорость: 3–5 м/с² с первого шага, газ помогает нести занос.
{
 for(const [nombre,propio,v0] of [['седан',[19,6.6,7.4],18.7],['SUV',[20,5.7,6.4],14],['быстрая',[97,40,9],60]]){
  const sinGas=correr(true,[{n:'hb',T:1.1,s:1,freno:true},{n:'rel',T:.6}],propio,v0)
  const gas=correr(true,[{n:'hb',T:1.1,f:1,s:1,freno:true},{n:'rel',T:.6,f:1}],propio,v0)
  const hb=fase(sinGas,'hb')
  let previa=v0
  for(const q of hb){
   const perdida=(previa-q.sp)/dt
   const natural=.95+(propio[3]??.006)*previa*previa
   assert.ok(perdida>=max(3,natural)-1e-6&&perdida<=max(5,natural)+1e-6,nombre+': потеря скорости в заносе '+perdida.toFixed(2)+' м/с²')
   previa=q.sp
  }
  const fin=hb.at(-1),finGas=fase(gas,'hb').at(-1)
  assert.ok(finGas.sp>fin.sp+1,nombre+': газ не помогает нести занос')
  assert.ok(Math.max(...gas.map(q=>q.zanosa))>10,nombre+': с газом занос не начинается')
  const despuesGas=correr(true,[{n:'hb',T:1.1,s:1,freno:true},{n:'rel',T:.6,f:1}],propio,v0)
  const relGas=despuesGas.at(-1),rel=sinGas.at(-1)
  assert.ok(relGas.sp>rel.sp+1,nombre+': газ после заноса не помогает')
  
  // При выравнивании без газа теряется не больше, чем обычное сопротивление плюс немного.
  const natural=.95+(propio[3]??.006)*fin.sp*fin.sp
  const perdidaRel=(fin.sp-rel.sp)/(.6)
  assert.ok(perdidaRel<natural+2.5,nombre+': при выравнивании теряется слишком много скорости: '+perdidaRel.toFixed(2))
  
  итог.push(nombre+' занос: '+v0+' → '+fin.sp.toFixed(1)+' м/с ('+((v0-fin.sp)/1.1).toFixed(1)+' м/с²), с газом '+finGas.sp.toFixed(1)+' м/с')
 }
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
assert.ok(leer('dist/juego.js').includes("tr(esPavlodar&&p.seat.deTrabajo!=='examen'?'Freno de mano':'Frenar')"),'подсказка пробела не обновлена')
for(const [f,t] of [['dist/ruso.js','Ручной тормоз'],['dist/kazajo.js','Қол тежегіші'],['dist/ingles.js','Handbrake']])assert.ok(leer(f).includes('"Freno de mano":')&&leer(f).includes(t),f+': нет перевода ручника')
assert.match(leer('dist/index.html'),/id="hand"/,'нет кнопки ручника для сенсорного экрана')

// 8. Grandeur: настоящий step из dist/control.js, с подшагами столкновений.
{
 const vm=(await import('node:vm')).default
 const manejo=await import('../dist/manejo.js')
 const {AUTO_DUENO}=await import('../dist/garajeConfig.js')
 const inicio=control.indexOf('function dinamica(')
 const fin=control.lastIndexOf(' return hit\n}')
 assert.ok(inicio>=0&&fin>inicio,'не найден код управления')
 const codigo=control.slice(inicio,fin)+' return hit\n}\nglobalThis.ejecutar=step\nglobalThis.jugador=actor\n'

 const {PAGO_GRUZCHIK}=await import('../dist/datosGruzchik.js')
 function crear(v0=AUTO_DUENO.rendimiento[0],extra={}){
  const llamadas=[]
  const estado={modo:'libre'}
  const ctx=vm.createContext({
   ...manejo,PAGO_GRUZCHIK,Math,esPavlodar:true,inercia(){},poseRide(){},
   ubicarAuto(c,x,z,a){c.x=x;c.z=z;c.a=a;c.obj.rotation.x=0;c.obj.rotation.z=0},
   conducir(p,x,z,a,piso,h){
    p.desvio=null
    llamadas.push({desdeX:p.x,desdeZ:p.z,x,z,a,d:hypot(x-p.x,z-p.z),v:p.v,vl:p.vl||0})
    if(estado.modo==='choque')return 1
    if(estado.modo==='empuje')p.v*=.8
    if(estado.modo==='roce'){p.desvio={x,z,a};p.v*=.9}
    return 0
   }
  })
  vm.runInContext('const {cos,sin,abs,hypot,min,max}=Math,clip=(x,a,b)=>min(b,max(a,x));const actor={x:0,z:0,a:0,v:0,steer:0,seat:null};'+codigo.replace('export function step','function step').replace('export const carga=','const carga='),ctx)
  const p=ctx.jugador
  const c={rendimiento:[...AUTO_DUENO.rendimiento],salud:100,obj:{scale:{x:1,y:1,z:1},rotation:{x:0,z:0}},...extra}
  Object.assign(p,{x:0,z:0,a:0,v:v0,steer:0,seat:c,vehiculoPrevio:c,balance:0,empuje:0,arrastre:0,vl:0})
  return {p,c,llamadas,estado,step:ctx.ejecutar}
 }

 for(const h of [1/120,1/60,1/30]){
  const resultados=[]
  for(const gas of [0,1]){
   const t=crear()
   const inicioV=AUTO_DUENO.rendimiento[0]
   let normal=0,pico=0,maxSub=0,subpasos=0
   const run=(T,f,s,freno,cb)=>{
    const n=Math.round(T/h)
    for(let i=0;i<n;i++){
     const antes={x:t.p.x,z:t.p.z,sp:hypot(t.p.v,t.p.vl||0)}
     t.llamadas.length=0
     t.step(h,f,s,freno,false,{})
     for(const k of ['x','z','a','v','vl','steer'])assert.ok(Number.isFinite(t.p[k]??0),'Grandeur: не число в '+k)
     const sp=hypot(t.p.v,t.p.vl||0)
     assert.ok(sp<=AUTO_DUENO.rendimiento[0]+.1,'Grandeur превысила максимальную скорость: '+sp)
     for(const l of t.llamadas)maxSub=max(maxSub,l.d)
     if(t.llamadas.length>1)subpasos++
     // Фактическое перемещение идёт туда же, куда указывает полная скорость.
     const dx=t.p.x-antes.x,dz=t.p.z-antes.z,d=hypot(dx,dz)
     if(d>1e-6&&sp>1){
      const rumbo=Math.atan2(dx,-dz)
      const esperado=t.p.a+Math.atan2(t.p.vl||0,abs(t.p.v))
      const dif=Math.atan2(sin(rumbo-esperado),cos(rumbo-esperado))
      // За один шаг с подшагами направление немного расходится; проверяем грубо ниже точным смещением.
      assert.ok(abs(dif)<.08,'Grandeur: перемещение не совпадает со скоростью, разница '+(dif*GRAD).toFixed(1)+'°')
      assert.ok(d<=(sp*h)+.05,'Grandeur: перемещение больше скорости')
     }
     cb?.(antes,sp)
    }
   }
   run(1,1,.5,false,()=>{normal=max(normal,abs(anguloZanosa(t.p))*GRAD)})
   assert.ok(normal<7,'Grandeur: обычный поворот на 350 км/ч нестабилен: '+normal.toFixed(1))
   // Снова задаём максимальную скорость для заноса.
   Object.assign(t.p,{v:inicioV,vl:0})
   run(1.5,gas,1,true,(antes,sp)=>{
    pico=max(pico,abs(anguloZanosa(t.p))*GRAD)
    const perdida=(antes.sp-sp)/h
    const natural=.95+AUTO_DUENO.rendimiento[3]*antes.sp*antes.sp
    if(!gas)assert.ok(perdida>=max(3,natural)-1e-6&&perdida<=max(5,natural)+1e-6,'Grandeur: потеря скорости в заносе '+perdida.toFixed(2))
   })
   const tras=hypot(t.p.v,t.p.vl||0)
   assert.ok(pico>12&&pico<40,'Grandeur: угол заноса '+pico.toFixed(1)+'°')
   if(h>=1/60)assert.ok(subpasos>0,'Grandeur не использовала подшаги')
   assert.ok(maxSub<=1.25,'Grandeur: слишком длинный подшаг '+maxSub.toFixed(2))
   run(1.5,1,0,false)
   const finAng=abs(anguloZanosa(t.p))*GRAD
   assert.ok(finAng<3,'Grandeur не выровнялась: '+finAng.toFixed(1)+'°')
   resultados.push({tras,pico,finAng,fin:hypot(t.p.v,t.p.vl||0),normal})
  }
  assert.ok(resultados[1].tras>resultados[0].tras+2,'Grandeur: газ не поддерживает занос')
  const t=crear()
  run()
  function run(){
   for(let i=0;i<Math.round(2/h);i++)t.step(h,0,0,true,false,{})
   assert.ok(abs(t.p.a)<1e-9&&abs(t.p.vl||0)<1e-9,'Grandeur: ручник без руля уводит в сторону')
   const espera=t.p.v
   let base=AUTO_DUENO.rendimiento[0]
   for(let i=0;i<Math.round(2/h);i++)base=max(0,base-(frenoServicio(base)+.95+AUTO_DUENO.rendimiento[3]*base*base)*h)
   assert.ok(abs(espera-base)<.01,'Grandeur: ручник без руля тормозит иначе: '+espera+' вместо '+base)
  }
  const [a,b]=resultados
  итог.push('Grandeur '+Math.round(1/h)+' Гц: обычный поворот до '+a.normal.toFixed(1)+'°, занос до '+a.pico.toFixed(1)+'°, 97.2 → '+a.tras.toFixed(1)+' м/с за 1.5 с (с газом '+b.tras.toFixed(1)+'), после отпускания '+a.finAng.toFixed(1)+'°')
 }

 // Занос без газа не замедляет машину меньше, чем накат с той же скоростью.
 {
  const casos=[
   ['Grandeur 350 км/ч',[...AUTO_DUENO.rendimiento],97.23],
   ['Grandeur 20 м/с',[...AUTO_DUENO.rendimiento],20],
   ['седан',[19,6.6,7.4],18.7],
   ['седан 10 м/с',[19,6.6,7.4],10],
  ]
  for(const [nombre,propio,v0] of casos){
   const h=1/60
   const d=crear(v0,{rendimiento:[...propio]}),n=crear(v0,{rendimiento:[...propio]})
   const primero=[]
   for(let i=0;i<72;i++){
    const vd=hypot(d.p.v,d.p.vl||0),vn=hypot(n.p.v,n.p.vl||0)
    // Накат ещё одной машины с точно той же скоростью, что у машины в заносе.
    const igual=crear(vd,{rendimiento:[...propio]})
    d.step(h,0,1,true,false,{})
    n.step(h,0,0,false,false,{})
    igual.step(h,0,0,false,false,{})
    const pd=(vd-hypot(d.p.v,d.p.vl||0))/h
    const pn=(vd-hypot(igual.p.v,igual.p.vl||0))/h
    assert.ok(pd>=pn-1e-6,nombre+': занос замедляет слабее наката: '+pd.toFixed(2)+' < '+pn.toFixed(2))
    if(pn<4.2)assert.ok(pd>=3-1e-6&&pd<=5+1e-6,nombre+': потеря на обычной скорости '+pd.toFixed(2))
    else assert.ok(abs(pd-pn)<1e-6,nombre+': потеря на высокой скорости '+pd.toFixed(2)+', накат '+pn.toFixed(2))
    if(i===0)primero.push(pd,pn)
   }
   const sd=hypot(d.p.v,d.p.vl||0),sn=hypot(n.p.v,n.p.vl||0)
   assert.ok(sd<=sn+1e-6,nombre+': после заноса скорость выше, чем после наката')
   итог.push(nombre+': занос '+primero[0].toFixed(2)+' м/с², накат '+primero[1].toFixed(2)+' м/с²; за 1,2 с '+v0+' → '+sd.toFixed(1)+' м/с (накат '+sn.toFixed(1)+')')
  }
 }

 // Одиночный шаг с подшагами: все части идут по направлению с боковой скоростью.
 {
  const t=crear(97.23)
  Object.assign(t.p,{a:0,v:80,vl:-45,steer:1,rueda:1,zanoso:1})
  t.step(1/30,0,1,true,false,{})
  const p=t.p,d=hypot(p.x,p.z)
  assert.ok(t.llamadas.length>1)
  const esperado=hypot(p.v,p.vl)/30
  assert.ok(abs(d-esperado)<.03,'боковое движение потеряно в подшагах: '+d.toFixed(3)+' вместо пути '+esperado.toFixed(3))
  assert.ok(p.x<-.3,'боковое смещение Grandeur потеряно: x='+p.x.toFixed(3))

  const e=crear(97.23)
  Object.assign(e.p,{a:0,v:80,vl:-45,steer:1,rueda:1,zanoso:1})
  e.estado.modo='empuje'
  e.step(1/30,0,1,true,false,{})
  assert.ok(abs(e.p.vl)<45*.8+.01,'толчок не уменьшил боковую скорость')

  const r=crear(97.23)
  Object.assign(r.p,{a:0,v:80,vl:-45,steer:1,rueda:1,zanoso:1})
  r.estado.modo='roce'
  r.step(1/30,0,1,true,false,{})
  assert.equal(r.p.vl,0,'после касания стены осталась боковая скорость')

  const c=crear(97.23)
  Object.assign(c.p,{a:0,v:80,vl:-45,steer:1,rueda:1,zanoso:1})
  c.estado.modo='choque'
  assert.equal(c.step(1/30,0,1,true,false,{}),1)
  assert.equal(c.p.v,0);assert.equal(c.p.vl,0)
  assert.equal(c.p.x,0);assert.equal(c.p.z,0)
 }
 // 9. S отменяет занос и тормозит в полную силу, даже если зажаты пробел и руль.
 {
  const coches=[['седан',[19,6.6,7.4,.006],18.7],['Grandeur',[...AUTO_DUENO.rendimiento],AUTO_DUENO.rendimiento[0]],['Grandeur 60 км/ч',[...AUTO_DUENO.rendimiento],60/3.6]]
  const parar=(t,h,f,s,freno,comprobar)=>{
   let d=0,n=0
   const limite=Math.ceil(30/h)
   while(n<limite){
    const x=t.p.x,z=t.p.z,antes=hypot(t.p.v,t.p.vl||0)
    t.step(h,f,s,freno,false,{})
    n++
    d+=hypot(t.p.x-x,t.p.z-z)
    const ahora=hypot(t.p.v,t.p.vl||0)
    comprobar?.(antes,ahora)
    if(ahora<1e-8)break
   }
   assert.ok(n<limite,'машина не остановилась')
   assert.ok(t.p.v===0);assert.ok(t.p.vl===0)
   return {d,tiempo:n*h}
  }
  for(const [nombre,rend,v0] of coches)for(const h of [1/120,1/60,1/30]){
   const arrastre=rend[3]??.006
   for(const lado of [-1,1])for(const gas of [0,1]){
    let linea=''
    for(const mano of [true,false]){
     const t=crear(v0,{rendimiento:[...rend]})
     for(let i=0;i<Math.round(.8/h);i++)t.step(h,gas,lado,true,false,{})
     assert.ok(t.p.desliz&&t.p.rueda>0,nombre+': занос не начался')
     const inicio=hypot(t.p.v,t.p.vl)
     const r=parar(t,h,-1,lado,mano,(antes,ahora)=>{
      assert.equal(t.p.desliz,false,nombre+': S не отменяет занос')
      assert.equal(t.p.rueda,0,nombre+': после S остался занос')
      const fuerza=Math.max(mano?14:10,frenoServicio(antes))
      const esperado=max(0,antes-(fuerza+.95+arrastre*antes*antes)*h)
      if(ahora>1e-6&&antes>1.2)assert.ok(abs(ahora-esperado)<1e-6,nombre+': торможение S не в полную силу: '+antes+' → '+ahora+', ожидалось '+esperado)
      else if(ahora>1e-6)assert.ok(ahora<antes,nombre+': S не замедляет у остановки')
     })
     const recta=crear(inicio,{rendimiento:[...rend]})
     const ref=parar(recta,h,-1,0,mano)
     assert.ok(abs(r.d-ref.d)<.05,nombre+': тормозной путь из заноса '+r.d.toFixed(2)+' м, с прямой '+ref.d.toFixed(2)+' м')
     assert.ok(abs(r.tiempo-ref.tiempo)<1e-8,nombre+': время торможения отличается')
     const sigue=crear(v0,{rendimiento:[...rend]})
     for(let i=0;i<Math.round(.8/h);i++)sigue.step(h,gas,lado,true,false,{})
     const drift=parar(sigue,h,0,lado,true)
     assert.ok(r.d<drift.d,nombre+': S не сокращает тормозной путь')
     if(h===1/60&&lado===1)linea+=(mano?'S+пробел':'только S')+' '+r.d.toFixed(1)+' м ('+r.tiempo.toFixed(2)+' с), '
     if(h===1/60&&lado===1&&!mano)итог.push(nombre+' занос'+(gas?' с газом':' без газа')+', торможение с '+inicio.toFixed(1)+' м/с: '+linea+'продолжение заноса '+drift.d.toFixed(1)+' м')
    }
   }
  }

  // S вместе с ручником и рулём с самого начала не даёт начаться заносу.
  {
   const t=crear(18.7,{rendimiento:[19,6.6,7.4]})
   parar(t,1/60,-1,1,true,()=>assert.ok(!t.p.desliz&&!t.p.rueda,'занос начался при зажатой S'))
   // Отпустили S, удерживая ручник и руль: занос снова возможен.
   const q=crear(18.7,{rendimiento:[19,6.6,7.4]})
   for(let i=0;i<20;i++)q.step(1/60,0,1,true,false,{})
   q.step(1/60,-1,1,true,false,{})
   assert.equal(q.p.desliz,false)
   q.step(1/60,0,1,true,false,{})
   assert.equal(q.p.desliz,true,'после отпускания S ручник не возвращает занос')
   // После полной остановки удерживаемая S, как раньше, включает задний ход.
   const z=crear(18.7,{rendimiento:[19,6.6,7.4]})
   for(let i=0;i<20;i++)z.step(1/60,0,1,true,false,{})
   parar(z,1/60,-1,1,false)
   for(let i=0;i<10;i++)z.step(1/60,-1,0,false,false,{})
   assert.ok(z.p.v<0,'после остановки S не включает задний ход')
  }

  // 10. Экзаменационная машина: пробел тормозит как обычно, даже с поворотом руля.
  for(const h of [1/120,1/60,1/30])for(const lado of [-1,0,1])for(const gas of [0,-1,1]){
   const props=[15.5,4.9,7.2]
   const e=crear(15,{rendimiento:[...props],deTrabajo:'examen'})
   const r=parar(e,h,gas,lado,true,(antes,ahora)=>{
    assert.equal(e.p.desliz,false,'экзаменационная машина ушла в занос')
    assert.ok(!e.p.rueda&&!e.p.zanoso,'у экзаменационной машины остался занос')
    assert.ok(abs(anguloZanosa(e.p))*GRAD<8,'экзаменационную машину заносит: '+(abs(anguloZanosa(e.p))*GRAD).toFixed(1))
    const esperado=max(0,antes-(Math.max(14,frenoServicio(antes))+.95+.006*antes*antes)*h)
    if(ahora>1e-6&&antes>1.2)assert.ok(abs(ahora-esperado)<1e-6,'экзамен: пробел тормозит не в полную силу: '+antes+' → '+ahora+' вместо '+esperado)
   })
   const ref=parar(crear(15,{rendimiento:[...props]}),h,0,0,true)
   assert.ok(abs(r.d-ref.d)<.05,'экзамен: тормозной путь '+r.d.toFixed(2)+' м, обычный '+ref.d.toFixed(2)+' м')
   assert.ok(r.tiempo<=ref.tiempo+.05,'экзамен: пробел тормозит дольше обычного')
   if(h===1/60&&lado===1&&gas===0)итог.push('экзаменационная машина с 15 м/с, пробел и руль: '+r.d.toFixed(1)+' м ('+r.tiempo.toFixed(2)+' с); пробел по прямой: '+ref.d.toFixed(1)+' м ('+ref.tiempo.toFixed(2)+' с)')
  }
  // Другие рабочие машины заносятся как обычно.
  {
   const t=crear(18.7,{rendimiento:[19,6.6,7.4],deTrabajo:'taxi'})
   t.step(1/60,0,1,true,false,{})
   assert.equal(t.p.desliz,true)
  }
 }

 // 11. Подсказка тормоза на четырёх языках, только для легковых машин в Павлодаре.
 {
  const juego=leer('dist/juego.js')
  const lineas=juego.split('\n')
  const espacio=lineas.find(l=>l.includes('const espacio=tr('))
  const controles=lineas.find(l=>l.includes('const controles=on?'))
  assert.ok(espacio&&controles,'не найдена подсказка вождения')
  const idiomas=[['ru',(await import('../dist/ruso.js')).default,'Тормоз'],['kk',(await import('../dist/kazajo.js')).default,'Тежегіш'],['en',(await import('../dist/ingles.js')).default,'Brake'],['es',{},'Freno']]
  const mostrar=(seat,pavlodar,dic)=>{
   const p={seat}
   const ctx={p,on:!!seat,esPavlodar:pavlodar,esAuto,tr:t=>dic[t]??t,botonPito:{textContent:''}}
   return vm.runInNewContext(espacio+'\n'+controles+'\ncontroles',ctx)
  }
  for(const [idioma,dic,texto] of idiomas){
   const marca='<kbd>S</kbd><span>'+texto+'</span>'
   for(const seat of [{},{rendimiento:AUTO_DUENO.rendimiento},{deTrabajo:'examen'}]){
    assert.ok(mostrar(seat,true,dic).includes(marca),idioma+': нет подсказки S в '+seat)
    assert.ok(!mostrar(seat,false,dic).includes('<kbd>S</kbd>'),idioma+': подсказка S вне Павлодара')
   }
   assert.ok(mostrar({deTrabajo:'examen'},true,dic).includes('<kbd>'+(dic['Espacio']??'Espacio')+'</kbd><span>'+(dic['Frenar']??'Frenar')+'</span>'),idioma+': подсказка пробела на экзамене')
   assert.ok(mostrar({},true,dic).includes(dic['Freno de mano']??'Freno de mano'),idioma+': нет подсказки ручника')
   for(const seat of [null,{ride:true,tipo:'bike'},{ride:true,tipo:'moto'},{bus:true},{tm:true}])assert.ok(!mostrar(seat,true,dic).includes('<kbd>S</kbd>'),idioma+': лишняя подсказка S')
  }
 }
// 12. До и после: торможение, радиус и ручник в повороте на настоящем step.
{
 const {AUTO_DUENO}=await import('../dist/garajeConfig.js')
 const H=1/60
 const parar=(t,f,freno)=>{
  let d=0,n=0
  while(n<60*40){
   const x=t.p.x,z=t.p.z
   t.step(H,f,0,freno,false,{})
   n++
   d+=hypot(t.p.x-x,t.p.z-z)
   if(hypot(t.p.v,t.p.vl||0)<1e-6)break
  }
  return {d,t:n*H}
 }
 const rumbo=p=>p.a+Math.atan2(p.vl||0,Math.max(.1,abs(p.v)))
 const giro90=(extra,v,mano)=>{
  const t=crear(v,extra)
  const a0=rumbo(t.p)
  let n=0
  while(n<60*12){
   t.step(H,mano?0:1,1,mano,false,{})
   n++
   let da=rumbo(t.p)-a0
   da=Math.atan2(Math.sin(da),Math.cos(da))
   if(abs(da)>=Math.PI/2)break
  }
  return n*H
 }
 const radio=(extra,v)=>{
  const t=crear(v,extra)
  let acc=0,dang=0
  for(let i=0;i<Math.round(6/H);i++){
   const x=t.p.x,z=t.p.z,a=rumbo(t.p)
   const sp=hypot(t.p.v,t.p.vl||0)
   const f=sp<v-.3?1:sp>v+.3?-.15:.15
   t.step(H,f,1,false,false,{})
   if(i>Math.round(2.5/H)){
    acc+=hypot(t.p.x-x,t.p.z-z)
    let da=rumbo(t.p)-a
    dang+=abs(Math.atan2(Math.sin(da),Math.cos(da)))
   }
  }
  return acc/Math.max(1e-6,dang)
 }
 const taxi={taxi:true,rendimiento:[17.5,5.6,7.2,.006]}
 const grandeur={rendimiento:[...AUTO_DUENO.rendimiento]}
 const filas=[]
 const fila=(nombre,antes,ahora,лучше)=>filas.push(nombre+': '+antes+' → '+ahora+(лучше?'':''))
 const taxiS=parar(crear(60/3.6,taxi),-1,false)
 const taxiH=parar(crear(60/3.6,taxi),0,true)
 assert.ok(taxiS.d<10&&taxiS.d<11.7*.8,'такси: S с 60 км/ч '+taxiS.d.toFixed(1)+' м')
 assert.ok(taxiS.d<=taxiH.d+.05,'S слабее ручника по прямой')
 assert.ok(taxiH.d<8.7,'ручник по прямой не стал короче')
 fila('такси 60 км/ч, S','11,7 м / 1,47 с',taxiS.d.toFixed(1)+' м / '+taxiS.t.toFixed(2)+' с')
 fila('такси 60 км/ч, ручник прямо','8,7 м / 1,08 с',taxiH.d.toFixed(1)+' м / '+taxiH.t.toFixed(2)+' с')
 for(const [kmh,antesD,antesT] of [[60,12.4,1.52],[100,33.6,2.48],[200,120.8,4.60],[350,295.0,6.93]]){
  const r=parar(crear(kmh/3.6,grandeur),-1,false)
  const hb=parar(crear(kmh/3.6,grandeur),0,true)
  assert.ok(r.d<antesD*.85,'Grandeur S с '+kmh+' км/ч не стал заметно короче: '+r.d.toFixed(1))
  assert.ok(r.d<=hb.d+.08,'Grandeur: S слабее ручника по прямой на '+kmh)
  fila('Grandeur '+kmh+' км/ч, S',antesD.toFixed(1)+' м / '+antesT.toFixed(2)+' с',r.d.toFixed(1)+' м / '+r.t.toFixed(2)+' с')
 }
 const g200=parar(crear(200/3.6,grandeur),-1,false)
 assert.ok(g200.d<60&&g200.t<2.7,'Grandeur с 200 км/ч: '+g200.d.toFixed(1)+' м / '+g200.t.toFixed(2)+' с')
 const rt=radio(taxi,60/3.6)
 assert.ok(rt<24&&rt>18,'радиус такси на 60 км/ч '+rt.toFixed(1))
 fila('такси 60 км/ч, радиус','26,8 м',rt.toFixed(1)+' м')
 const tg=giro90(taxi,60/3.6,false), th=giro90(taxi,60/3.6,true)
 assert.ok(th<th*0+tg*.75,'ручник в повороте не ускоряет разворот на 90°: '+th.toFixed(2)+' против '+tg.toFixed(2))
 assert.ok(th>tg*.55,'ручник в повороте слишком резко разворачивает')
 fila('такси 60 км/ч, 90° газ / ручник','2,97 с / 2,75 с',tg.toFixed(2)+' с / '+th.toFixed(2)+' с')
 итог.push('до → после: '+filas.join('; '))
}
}

console.log('Управление машинами: '+итог.join('; '))
