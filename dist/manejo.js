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
 return s*steer<=0?13:11/(1+.016*velocidad)
}
// Боковое ускорение, которое держат шины в обычном повороте.
export const agarreNormal=agarre=>agarre*1.4

const GUINADA=1.3         // добавка к скорости поворота под ручником, доля
const GUINADA_MAX=.75     // рад/с
const RUEDA_T=.45         // с: занос набирается и сходит плавно
const BOCA_MANO=1.0       // 1/с: поперечная скорость под ручником гаснет слабо
const BOCA_NORMAL=7.5     // 1/с: шины держат дорогу
const BOCA_SUELTA=4.5     // 1/с: сразу после ручника
const VUELTA=3.2          // 1/с: после заноса кузов доворачивает по ходу движения
const VUELTA_MANO=.7
const TOPE_MANO=.56       // рад (~32°): дальше занос не растёт
const FRENO_MANO=2.6      // м/с²: ручник с поворотом тормозит слабее полного
const FRENO_BASE=14       // м/с²: столько снимает ручник без поворота в dinamica

// Ручник зажат и руль повёрнут на скорости вперёд.
export const frenoDeMano=(freno,s,p)=>!!freno&&(abs(s)>.25||abs(p.steer)>.3)&&p.v>3

// Один шаг бокового движения. giro — поворот курса из dinamica.
// Возвращает {giro, dx, dz}: итоговый поворот курса и смещение за шаг.
export function pasoLateral(p,dt,f,s,freno,giro){
 const a0=p.a
 let u=p.v,w=p.vl||0
 const quiere=frenoDeMano(freno,s,p)?1:0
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
 // Ручник с поворотом тормозит умеренно, иначе занос гаснет слишком быстро.
 if(freno&&rueda>.001&&u>0)u=max(0,u+(FRENO_BASE-FRENO_MANO)*rueda*dt)
 // Поворот курса: скорость в осях кузова поворачивается в обратную сторону.
 let cg=cos(giro),sg=sin(giro)
 let u1=u*cg+w*sg,w1=w*cg-u*sg
u=u1;w=w1
 // Сцепление: гасим поперечную скорость.
 const tras=clip(p.suelta||0,0,1)
 const boca=BOCA_NORMAL+(BOCA_SUELTA-BOCA_NORMAL)*tras
 const agarre=boca+(BOCA_MANO-boca)*rueda
 w*=exp(-agarre*dt)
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
 // Скольжение боком под ручником отнимает немного скорости.
 if(rueda>.001){
  const roce=max(0,1-.9*abs(w)/max(rapidez,1)*dt)
  u*=roce;w*=roce
 }
 // Сразу после ручника сцепление возвращается за доли секунды.
 p.suelta=freno?1:max(0,(p.suelta||0)-dt*1.4)
 if(!freno&&rueda<.01&&abs(w)<.05)p.zanoso=p.zanoso&&abs(w)>=.05?p.zanoso:0
 // Почти остановившись, машина больше не скользит боком.
 const resto=hypot(u,w)
 if(resto<1.2&&!f)w*=max(0,(resto-.2))
 p.v=u;p.vl=w
 const am=a0+giro*.5
 return {giro,dx:(u*sin(am)+w*cos(am))*dt,dz:(-u*cos(am)+w*sin(am))*dt}
}
export function anguloZanosa(p){
 return atan2(p.vl||0,max(.1,abs(p.v)))
}
export function soltarManejo(p){
 p.vl=0;p.rueda=0;p.suelta=0;p.zanoso=0
}
