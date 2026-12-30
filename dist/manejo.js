// Управление легковыми машинами игрока в Павлодаре.
// Машина хранит скорость в своих осях: p.v вдоль кузова (как раньше) и p.vl
// поперёк, вправо положительна. Курс p.a растёт по часовой стрелке, поэтому
// при повороте направо скорость в осях кузова поворачивается влево.
// Постоянные не зависят от максимальной скорости: та же модель годится
// и для быстрой машины (до ~350 км/ч).
const {sin,cos,abs,hypot,min,max,exp,atan2,sign}=Math
const clip=(x,a,b)=>min(b,max(a,x))

// Легковая машина: не двухколёсная, не автобус и не самолёт.
export const esAuto=c=>!!c&&!c.ride&&!c.tm&&!c.bus&&!c.avion

// Отклик руля: быстрее прежнего и меньше слабеет со скоростью.
export function ritmoVolante(s,steer,velocidad){
 return s*steer<=0?16:14/(1+.012*velocidad)
}
// Сила рабочего тормоза, м/с², без сопротивления качению.
// На городской скорости около 15, к 200 км/ч около 24.
export function frenoServicio(velocidad){
 const v=abs(velocidad)
 return 15+22*Math.min(1,Math.max(0,(v-14)/(55.6-14)))
}
// Боковое ускорение, которое держат шины в обычном повороте.
export const agarreNormal=agarre=>agarre*1.8

const GUINADA=1.7         // добавка к скорости поворота под ручником, доля
const GUINADA_MAX=1.05     // рад/с
const RUEDA_T=.22         // с: занос набирается и сходит плавно
const BOCA_MANO=1.0       // 1/с: поперечная скорость под ручником гаснет слабо
const BOCA_NORMAL=7.5     // 1/с: шины держат дорогу
const BOCA_SUELTA=4.5     // 1/с: сразу после ручника
const VUELTA=3.2          // 1/с: после заноса кузов доворачивает по ходу движения
const VUELTA_MANO=.7
const TOPE_MANO=.56       // рад (~32°): дальше занос не растёт
const FRENO_MANO=4.2      // м/с²: полная потеря скорости в заносе, включая сопротивление
const AYUDA_GAS=2.8       // м/с²: на сколько полный газ уменьшает потерю в заносе
const CONSERVA=.85        // доля импульса, которая переходит вперёд при гашении боковой скорости

// Ручник зажат и руль повёрнут на скорости вперёд.
export const frenoDeMano=(freno,s,p)=>!!freno&&(abs(s)>.25||abs(p.steer)>.3)&&p.v>3

// Полная потеря скорости в заносе ручником. Действует сразу, с первого шага.
// Без газа машина в заносе не замедляется меньше, чем при движении накатом.
// Газ по-прежнему помогает нести занос.
export function perdidaZanosa(f,natural=0){
 const gas=clip(f||0,0,1)
 const sinGas=max(FRENO_MANO,natural)
 return sinGas+(FRENO_MANO-AYUDA_GAS-sinGas)*gas
}

// Один шаг бокового движения. giro — поворот курса из dinamica.
// Возвращает {giro, dx, dz}: итоговый поворот курса и смещение за шаг.
export function pasoLateral(p,dt,f,s,freno,giro,desliz=frenoDeMano(freno,s,p),previa=hypot(p.v,p.vl||0),limite=Infinity){
 const a0=p.a
 let u=p.v,w=p.vl||0
 const cancelar=(!!p.cancelarZanosa&&f<0)||!!p.frenoExamen
 // Основной тормоз сразу прекращает дополнительный поворот заноса.
 if(cancelar){p.rueda=0;p.suelta=0}
 const quiere=desliz&&!cancelar?1:0
 p.rueda=(p.rueda||0)+(quiere-(p.rueda||0))*(1-exp(-dt/RUEDA_T))
 const rueda=p.rueda
 // После ручника кузов ещё доворачивает по ходу; в обычной езде — нет.
 if(quiere)p.zanoso=1
 const zanoso=p.zanoso||0
 // Доворот ручником в сторону руля.
 if(rueda>.001&&u>2){
  const lado=sign(abs(s)>.25?s:p.steer)
  giro+=lado*min(GUINADA_MAX,abs(giro)/max(dt,1e-4)*GUINADA+.25)*rueda*dt
 }
 // Скорость заноса уже задана в dinamica.
 // Поворот курса: скорость в осях кузова поворачивается в обратную сторону.
 let cg=cos(giro),sg=sin(giro)
 let u1=u*cg+w*sg,w1=w*cg-u*sg
u=u1;w=w1
 // Сцепление: гасим поперечную скорость.
 const tras=clip(p.suelta||0,0,1)
 const boca=BOCA_NORMAL+(BOCA_SUELTA-BOCA_NORMAL)*tras
 let agarre=boca+(BOCA_MANO-boca)*rueda
 // На экзамене пробел не должен оставлять заметного бокового скольжения.
 if(p.frenoExamen)agarre=Math.max(agarre,12)
 const antesR=hypot(u,w)
 w*=exp(-agarre*dt)
 // В заносе и при выходе из него большая часть бокового импульса переходит вперёд.
 if(u>0&&(zanoso>0||quiere)){
  const objetivo=antesR-(antesR-hypot(u,w))*(1-CONSERVA)
  u=Math.sqrt(max(0,objetivo*objetivo-w*w))
 }
 // После заноса кузов доворачивает туда, куда едет машина.
 const rapidez=hypot(u,w)
 if(rapidez>1.5&&u>0&&(zanoso>0||rueda>0)){
  const b=atan2(w,u)
  const k=VUELTA+(VUELTA_MANO-VUELTA)*rueda
  let d=b*(1-exp(-k*dt))
  if(rueda>.5&&abs(b-d)>TOPE_MANO)d=b-sign(b)*TOPE_MANO
  giro+=d
  cg=cos(d);sg=sin(d)
  u1=u*cg+w*sg;w1=w*cg-u*sg
u=u1;w=w1
  if(!quiere&&abs(atan2(w,u))<.02)p.zanoso=0
 }
 // Ручник с поворотом доворачивает и траекторию, а не только кузов.
 if(quiere&&rueda>.001&&u>2){
  const lado=sign(abs(s)>.25?s:p.steer)
  const d=lado*Math.min(.85, .62*rueda)*dt*Math.min(1.35, hypot(u,w)/13)/(1+Math.max(0,hypot(u,w)-22)*.035)
  cg=cos(d);sg=sin(d)
  u1=u*cg-w*sg;w1=u*sg+w*cg
  u=u1;w=w1
 }
 // После отпускания остаточное скольжение отнимает лишь немного скорости.
 if(rueda>.001&&!quiere){
  const actual=hypot(u,w)
  if(actual>1e-6){
   const roce=max(0,1-.8*rueda*abs(w)/actual*dt/actual)
   u*=roce;w*=roce
  }
 }
 // Полная скорость заноса: ручник с поворотом сразу тормозит умеренно.
 if(quiere){
  const objetivo=min(limite,max(0,previa-(p.perdidaDesliz??perdidaZanosa(f))*dt))
  const actual=hypot(u,w)
  if(actual>1e-6){u*=objetivo/actual;w*=objetivo/actual}
 }
 // Сразу после ручника сцепление возвращается за доли секунды.
 p.suelta=freno?1:max(0,(p.suelta||0)-dt*1.4)
 if(!freno&&rueda<.01&&abs(w)<.05)p.zanoso=p.zanoso&&abs(w)>=.05?p.zanoso:0
 // Почти остановившись, машина больше не скользит боком.
 const resto=hypot(u,w)
 if(resto<1.2&&!f)w*=max(0,(resto-.2))
 // Основной тормоз гасит всю скорость, включая боковую составляющую.
 if(cancelar){
  const actual=hypot(u,w),objetivo=p.totalCancelado||0
  if(actual>1e-6&&objetivo>0){u*=objetivo/actual;w*=objetivo/actual}
  else{u=0;w=0}
  if(objetivo===0){p.rueda=0;p.suelta=0;p.zanoso=0}
 }
 // Предел скорости относится ко всей скорости, включая боковую.
 const completa=hypot(u,w)
 if(u>0&&completa>limite){u*=limite/completa;w*=limite/completa}
 p.v=u;p.vl=w
 const am=a0+giro*.5
 return {giro,dx:(u*sin(am)+w*cos(am))*dt,dz:(-u*cos(am)+w*sin(am))*dt}
}
export function anguloZanosa(p){
 return atan2(p.vl||0,max(.1,abs(p.v)))
}
export function soltarManejo(p){
 p.vl=0;p.rueda=0;p.suelta=0;p.zanoso=0
 delete p.cancelarZanosa
 delete p.totalCancelado
 delete p.frenoExamen
}
