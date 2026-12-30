// Торговые центры Павлодара с собственной моделью, по фотографиям улицы.
// Фото служат только образцом: все вывески нарисованы здесь на canvas.
//
// Бронзовый корпус с вывеской «ЦУМ» (фото 1 и 2: тот же дом, сменилась только
// вывеска) — ЦУМ, дом 63, северный контур OSM. Синий корпус с золотыми арками
// (фото 4 и 5) — соседний Новый ЦУМ, дом 63/1, южный контур. Связь синего
// корпуса с 63/1 выведена по контурам OSM, а не прочитана на вывеске: на фото
// у него вывески не видно, поэтому и в игре её нет. Поменять дома местами —
// поменять значения в FACHADA.
// Предположения: высоты в метрах, ширина пролётов и экрана, остальные стены,
// вход с востока по точке из HITOS.
//
// Модели заменяют обычную коробку из edificios.js: стены отодвинуты наружу на
// FUERA, крыша выше прежней коробки. Столкновения остаются по контурам зданий.
// Вблизи (уровень 2) подробную модель рисует edificios.js, независимо от locales.js.
// На среднем и дальнем уровнях (1 и 0) edificios.js рисует простую коробку цвета
// фасада и крупную вывеску «ЦУМ».
import {T,mats} from './render.js'

export const TSUM=2033043091,NUEVO_TSUM=2003478866
export const BATYR=2039298150,GREENWICH=2023431775,TULPAR=2069855909
export const ARTUR=2069713818
export const KVAZAR=2010406190
export const BAYANMALL=2090830955
export const FACHADA={[TSUM]:'bronce',[NUEVO_TSUM]:'azul',[BATYR]:'batyr',[GREENWICH]:'greenwich',[TULPAR]:'tulpar',[ARTUR]:'artur',[KVAZAR]:'kvazar',[BAYANMALL]:'bayanmall'}
export const centroPropio=id=>Object.hasOwn(FACHADA,id)
// Обычная коробка торгового центра: .16+3.65*4+.27 = 15.03 м, на 30 см от контура — её облицовка.
const FUERA=.34
// Входы из HITOS (pavlodarDatos.js): двери ставятся напротив этих точек.
const ACCESO={[TSUM]:[40045.08,40178.08],[NUEVO_TSUM]:[40094.86,40245.66],[BATYR]:[43316.76,41135.63],[GREENWICH]:[43283.0,40900.62],[TULPAR]:[41634.59,39967.5]}

const BAJO=-.4

// ---------- вывески: один атлас 1024×1024 на все здания модуля; ниже 768 — Bayanmall ----------
const ATLAS_H=1024
const ATLAS={
 tsum:[0,0,640,208],nuevo:[0,208,1024,80],casa:[0,288,1024,72],
 batyr:[0,368,520,140],super:[540,368,300,70],green:[540,440,484,70],ice:[848,368,174,70],greenRow:[648,8,368,64],tulpar:[648,84,368,112],tulparGlass:[8,520,368,112],artur:[400,520,368,112],kvazar:[8,640,400,128],bayan:[8,772,768,248],bayanLenta:[784,772,232,120]
}
function letreros(){
 if(mats.centrosLetreros||typeof document==='undefined')return
 const c=document.createElement('canvas');c.width=1024;c.height=ATLAS_H
 const g=c.getContext('2d')
 const texto=(t,[x,y,w,h],estilo,cara,canto,grosor)=>{
  let n=h*.92
  const fuente=()=>{g.font=estilo+' '+n+'px Arial, "Noto Sans", "DejaVu Sans", sans-serif'}
  fuente()
  const ancho=g.measureText(t).width,max=w-grosor*2-12
  if(ancho>max){n*=max/ancho;fuente()}
  g.textAlign='center';g.textBaseline='middle'
  const X=x+w/2,Y=y+h/2+n*.04
  // Объёмные буквы: тёмный торец под лицевой стороной.
  g.fillStyle=canto
  for(let k=grosor;k>0;k--)g.fillText(t,X+k*.8,Y+k*.6)
  g.fillStyle=cara;g.fillText(t,X,Y)
 }
 texto('ЦУМ',ATLAS.tsum,'900','#f7f7f4','#77787a',9)
 texto('NEW TSUM PAVLODAR',ATLAS.nuevo,'900','#f7f7f4','#77787a',4)
 texto('САУДА ҮЙІ     ТОРГОВЫЙ ДОМ',ATLAS.casa,'700','#fbf8ee','#94866a',4)
 // Batyr mall и Greenwich: надписи нарисованы здесь, без файлов логотипов.
 {
  const [x,y,w,h]=ATLAS.batyr
  g.save();g.textAlign='left';g.textBaseline='alphabetic'
  g.font='900 italic 104px Arial, "Noto Sans", sans-serif'
  g.fillStyle='#6e0d14';g.fillText('Batyr',x+22,y+92)
  g.fillStyle='#fbfbf8';g.fillText('Batyr',x+16,y+86)
  // Солнце вместо «о» в логотипе: круг и лучи.
  const cx=x+318,cy=y+52
  g.fillStyle='#f5c518'
  for(let k=0;k<12;k++){const a=k*Math.PI/6;g.beginPath();g.moveTo(cx+Math.cos(a-.09)*30,cy+Math.sin(a-.09)*30);g.lineTo(cx+Math.cos(a)*50,cy+Math.sin(a)*50);g.lineTo(cx+Math.cos(a+.09)*30,cy+Math.sin(a+.09)*30);g.fill()}
  g.beginPath();g.arc(cx,cy,30,0,Math.PI*2);g.fill()
  g.font='700 italic 40px Arial, "Noto Sans", sans-serif'
  g.fillStyle='#fbfbf8';g.fillText('mall',x+300,y+128)
  g.restore()
 }
 // Надписи на крыше Greenwich заполняют свою область атласа до нижнего края,
 // поэтому стоят прямо на краю крыши.
 const techoTexto=(t,[x,y,w,h],peso)=>{
  g.save()
  const n=60
  g.font=peso+' '+n+'px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
  g.textAlign='left';g.textBaseline='alphabetic'
  const m=g.measureText(t)
  const asc=m.actualBoundingBoxAscent??n*.76,desc=m.actualBoundingBoxDescent??n*.21
  const izq=m.actualBoundingBoxLeft??0
  const tw=(m.actualBoundingBoxRight??m.width)+izq
  const grosor=peso==='900'?2.4:1.2
  const sx=(w-8-grosor*2-2)/tw,sy=(h-4-grosor*2-2)/(asc+desc)
  g.translate(x+4+grosor,y+h-1-desc*sy-grosor-2)
  g.scale(sx,sy)
  // Объёмный торец и утолщённые лицевые буквы.
  g.fillStyle='#8f3b06'
  for(let k=2;k>0;k--)g.fillText(t,izq+k*2/sx,k*2/sy)
  g.fillStyle='#f07810'
  const pasos=peso==='900'?[[-1,0],[1,0],[0,-1],[0,1],[-.7,-.7],[.7,.7],[-.7,.7],[.7,-.7]]:[[0,0]]
  for(const [dx,dy] of pasos)g.fillText(t,izq+dx*grosor/sx,dy*grosor/sy)
  g.fillStyle='#ff8615';g.fillText(t,izq,0)
  g.restore()
 }
 techoTexto('гипермаркет',ATLAS.super,'700')
 techoTexto('Greenwich',ATLAS.green,'900')
 // Ряд цветных плакатов у краёв: одна панель для дальнего вида.
 {
  const [x,y,w,h]=ATLAS.greenRow
  const cols=['#e7c65a','#6d8fbf','#c96d64','#6aa9a4','#d59a62','#9a86b5','#78a878','#6d8fbf']
  cols.forEach((c,i)=>{
   const cw=w/cols.length,X=x+i*cw
   g.fillStyle=c;g.fillRect(X+cw*.12,y,cw*.76,h)
   g.fillStyle=cols[(i+2)%cols.length];g.beginPath();g.arc(X+cw*.5,y+h*.43,Math.min(cw,h)*.27,0,Math.PI*2);g.fill()
   g.fillStyle='#fff5cf';g.fillRect(X+cw*.15,y+h*.78,cw*.7,h*.08)
  })
 }
 // Ice Arena: серый блок на юге западного фасада Батыра (ba03). Овал и надпись нарисованы здесь.
 {
  const [x,y,w,h]=ATLAS.ice
  g.save()
  g.strokeStyle='#f4f5f6';g.lineWidth=5
  g.beginPath();g.ellipse(x+w/2,y+h/2,w/2-6,h/2-5,0,0,Math.PI*2);g.stroke()
  g.restore()
  texto('ICE ARENA',ATLAS.ice,'900','#f4f5f6','#8a8f95',2)
 }


 // Тулпар: пологая тёмная арка и золотая надпись, нарисованы здесь.
 {
  const [x,y,w,h]=ATLAS.tulpar
  const верх=t=>{const u=(t-.5)/.5;return 23-19*(1-u*u)}
  g.save()
  g.fillStyle='#1c1e20'
  // Ступенчатая нижняя часть, как на фото.
  g.fillRect(x+22,y+68,w-44,h-70)
  g.beginPath()
  g.moveTo(x+3,y+87)
  for(let i=0;i<=16;i++){const t=i/16;g.lineTo(x+3+(w-6)*t,y+верх(t))}
  g.lineTo(x+w-3,y+87)
  g.lineTo(x+3,y+87)
  g.fill()
  g.fillStyle='#e6c65f'
  g.textAlign='center';g.textBaseline='middle'
  g.font='italic 700 53px "DejaVu Serif", "Noto Serif", serif'
  g.fillText('Тулпар',x+w/2,y+61)
  g.font='600 12px "DejaVu Sans", sans-serif'
  g.fillStyle='#dcc064'
  g.fillText('ТОРГОВЫЙ ДОМ',x+w/2,y+95)
  const star=(cx,cy,r)=>{
   g.beginPath()
   for(let k=0;k<10;k++){
    const a=-Math.PI/2+k*Math.PI/5,rr=k%2?r*.43:r
    const px=cx+Math.cos(a)*rr,py=cy+Math.sin(a)*rr
    if(k===0)g.moveTo(px,py);else g.lineTo(px,py)
   }
   g.lineTo(cx,cy-r)
   g.fill()
  }
  g.fillStyle='#edcc68'
  for(let i=0;i<7;i++){const t=.29+i*.07;star(x+w*t,y+29-Math.sin(i/6*Math.PI)*7,6.5)}
  g.restore()

  // Золотая надпись на стеклянном торце, без подложки.
  const [gx,gy,gw,gh]=ATLAS.tulparGlass
  g.save()
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#e8ca70'
  g.font='italic 700 62px "DejaVu Serif", "Noto Serif", serif'
  g.fillText('Тулпар',gx+gw/2,gy+gh*.43)
  g.font='600 19px "DejaVu Sans", sans-serif'
  g.fillText('ТОРГОВЫЙ ДОМ',gx+gw/2,gy+gh*.82)
  g.restore()
 }

 // ТД «Артур»: прямая жирная жёлтая надпись с точками по сторонам.
 {
  const [x,y,w,h]=ATLAS.artur
  g.save()
  g.beginPath();g.rect(x,y,w,h);g.clip()
  g.textAlign='left';g.textBaseline='alphabetic'
  g.font='900 100px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
  const t='ARTUR',m=g.measureText(t)
  const asc=m.actualBoundingBoxAscent??72,desc=m.actualBoundingBoxDescent??0
  const left=m.actualBoundingBoxLeft??0,right=m.actualBoundingBoxRight??m.width
  const tw=left+right,cx=x+w/2,cy=y+h/2
  const sy=(h-22)/(asc+desc),sx=Math.min(sy*.76,(w-88)/tw)
  g.fillStyle='#ffd923'
  g.save()
  g.translate(cx,cy);g.scale(sx,sy)
  g.fillText(t,-tw/2+left,(asc-desc)/2)
  g.restore()
  for(const dir of [-1,1]){
   g.beginPath();g.arc(cx+dir*(tw*sx/2+23),cy,7,0,Math.PI*2);g.fill()
  }
  g.restore()
 }

 // ТЦ «Квазар»: жёлтая надпись и две звезды слева, нарисованы здесь.
 {
  const [x,y,w,h]=ATLAS.kvazar
  g.save()
  const star=(cx,cy,r)=>{
   g.beginPath()
   for(let k=0;k<8;k++){
    const a=-Math.PI/2+k*Math.PI/4,rr=k%2?r*.36:r
    const px=cx+Math.cos(a)*rr,py=cy+Math.sin(a)*rr
    if(k===0)g.moveTo(px,py);else g.lineTo(px,py)
   }
   g.fill()
  }
  g.fillStyle='#f0cc35'
  star(x+w*.145,y+h*.24,h*.22)
  star(x+w*.085,y+h*.68,h*.28)
  g.font='900 100px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
  g.textAlign='left';g.textBaseline='middle'
  const tw=g.measureText('Квазар').width
  g.save()
  g.translate(x+w*.235,y+h*.62)
  g.scale(w*.745/tw,h*.90/100)
  g.fillStyle='#7a6410';g.fillText('Квазар',2,3)
  g.fillStyle='#f0cc35';g.fillText('Квазар',0,0)
  g.restore()
  g.restore()
 }

 // Bayanmall: белый щит, бордовая надпись «Баян» с подчёркиванием и зелёный блок «MALL».
 {
  const [x,y,w,h]=ATLAS.bayan
  g.save()
  g.beginPath();g.rect(x,y,w,h);g.clip()
  g.fillStyle='#fafaf7';g.fillRect(x,y,w,h)
  g.fillStyle='#c9c9c3';g.fillRect(x+3,y+3,w-6,5);g.fillRect(x+3,y+h-8,w-6,5);g.fillRect(x+3,y+3,5,h-6);g.fillRect(x+w-8,y+3,5,h-6)
  g.textAlign='left';g.textBaseline='middle'
  g.font='italic 900 150px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
  const tw=g.measureText('Баян').width
  g.save()
  g.translate(x+38,y+h*.39)
  g.scale((w-76)/tw,1)
  g.fillStyle='#8b1e46';g.fillText('Баян',0,0)
  g.restore()
  // Подчёркивание, повторяющее наклон букв.
  g.fillStyle='#8b1e46'
  g.beginPath()
  g.moveTo(x+30,y+h*.70);g.lineTo(x+w-62,y+h*.66);g.lineTo(x+w-68,y+h*.715);g.lineTo(x+25,y+h*.755);g.fill()
  const bw=112,bh=39,bx=x+w-bw-34,by=y+h*.76
  g.fillStyle='#287a43';g.fillRect(bx,by,bw,bh)
  g.font='900 25px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
  g.fillStyle='#ffffff';g.textAlign='center'
  g.fillText('MALL',bx+bw/2,by+bh/2+1)
  g.restore()
 }
 {
  const [x,y,w,h]=ATLAS.bayanLenta
  const t='КИІМ АЯҚ КИІМ ӘЛЕМІ'
  g.save()
    g.beginPath();g.rect(x,y,w,h);g.clip()
  g.font='900 64px Arial, "Noto Sans", "DejaVu Sans", sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#8b1e46'
  const tw=g.measureText(t).width
  g.translate(x+w/2,y+h/2)
  // Физическая полоса широко растягивает этот участок атласа.
  g.scale((w-16)/tw,1)
  g.fillText(t,0,0)
  g.restore()
 }
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 // Как у остальных вывесок (locales.js): освещается солнцем, ночью слегка светится.
 mats.centrosLetreros=new T.MeshPhongMaterial({map:t,emissiveMap:t,emissive:0x5a5a58,specular:0x111111,transparent:true,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4})
}

// ---------- геометрия ----------
// Система фасада: s слева направо для смотрящего с улицы, y вверх, d наружу.
// Лицевая сторона b.face — против часовой стрелки, нормаль (B-A)×(C-A) смотрит на d>0.
// Контур, обойдённый так, что нормаль (-v,u) смотрит наружу, и раздвинутый на d метров.
export function contorno(ring,d=0){
 let area=0
 for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];area+=a[0]*b[1]-b[0]*a[1]}
 const r=area>0?[...ring].reverse():ring,n=r.length
 if(!d)return r
 const normal=i=>{const a=r[i],b=r[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/L,(b[0]-a[0])/L]}
 return r.map((p,i)=>{
  const m=normal((i+n-1)%n),q=normal(i),k=Math.max(.35,1+m[0]*q[0]+m[1]*q[1])
  return [p[0]+d*(m[0]+q[0])/k,p[1]+d*(m[1]+q[1])/k]
 })
}
export function fachadas(ring){
 const r=contorno(ring)
 return r.map((A,i)=>{
  const B=r[(i+1)%r.length]
  const L=Math.hypot(B[0]-A[0],B[1]-A[1]),u=(B[0]-A[0])/L,v=(B[1]-A[1])/L
  return {L,nx:-v,nz:u,s:(x,z)=>(x-A[0])*u+(z-A[1])*v,p:(s,y,d=0)=>[A[0]+u*s-v*d,y,A[1]+v*s+u*d]}
 })
}
function pincel(b,f){
 const P=f.p
 const lamina=(s0,s1,y0,y1,d,c,m='solid',uv)=>{
  if(s1-s0>.01&&y1-y0>.01)b.face(m,[P(s0,y0,d),P(s1,y0,d),P(s1,y1,d),P(s0,y1,d)],c,uv)
 }
 // Объём; задняя грань только если её видно (atras).
 const pieza=(s0,s1,y0,y1,d0,d1,c,m='solid',atras=false,sinFondo=false)=>{
  lamina(s0,s1,y0,y1,d1,c,m)
  b.face(m,[P(s0,y0,d0),P(s0,y0,d1),P(s0,y1,d1),P(s0,y1,d0)],c)
  b.face(m,[P(s1,y0,d1),P(s1,y0,d0),P(s1,y1,d0),P(s1,y1,d1)],c)
  b.face(m,[P(s0,y1,d1),P(s1,y1,d1),P(s1,y1,d0),P(s0,y1,d0)],c)
  if(y0>BAJO+.01&&!sinFondo)b.face(m,[P(s0,y0,d0),P(s1,y0,d0),P(s1,y0,d1),P(s0,y0,d1)],c)
  if(atras)b.face(m,[P(s1,y0,d0),P(s0,y0,d0),P(s0,y1,d0),P(s1,y1,d0)],c)
 }
 // Текст идёт по s, то есть слева направо для смотрящего снаружи: не зеркалится.
 const letrero=(s0,s1,y0,y1,d,[x,y,w,h])=>{
  if(!mats.centrosLetreros)return
  const a=x/1024,e=(x+w)/1024,t=1-y/ATLAS_H,q=1-(y+h)/ATLAS_H
  lamina(s0,s1,y0,y1,d,0xffffff,'centrosLetreros',[a,q,e,q,e,t,a,t])
 }
 return {P,lamina,pieza,letrero}
}
const tono=(c,k)=>{
 const f=n=>Math.max(0,Math.min(255,Math.round(n*k)))
 return f(c>>16)<<16|f(c>>8&255)<<8|f(c&255)
}
// У координат ~40 км шаг Float32 составляет ~4 мм. Накладные слои
// фасадов разнесены, чтобы они не мерцали с расстояния и под углом.
// Стекло с сеткой: вблизи отдельные листы, вдали одна плоскость. Цвет листов
// одинаковый: шейдер стекла берёт из него «комнату», и разные тона дают пёструю шахматку.
function reticula(q,s0,s1,y0,y1,d,cols,filas,c,junta,detalle,m='glass'){
 if(!detalle){q.lamina(s0,s1,y0,y1,d,c,m);return}
 q.lamina(s0,s1,y0,y1,d-.07,junta)
 const w=(s1-s0)/cols,h=(y1-y0)/filas,j=.035
 for(let i=0;i<cols;i++)for(let k=0;k<filas;k++){
  // Матовым листам лёгкая разница тона не мешает: так видна сетка, как на фото 1.
  const n=m==='glass'?1:.94+.12*(((i*73+k*151+i*k*31)%17)/16)
  q.lamina(s0+i*w+j,s0+(i+1)*w-j,y0+k*h+j,y0+(k+1)*h-j,d,tono(c,n),m)
 }
}
// Плоская крыша на уровне верха стен: без невидимого изнутри парапета.
function techo(b,ring,y,c){
 const tris=T.ShapeUtils.triangulateShape(ring.map(([x,z])=>new T.Vector2(x,z)),[])
 for(const t of tris){
  const [A,B,C]=t.map(i=>ring[i])
  // Нормаль (B-A)×(C-A) вверх, когда этот определитель отрицательный.
  const abajo=(B[1]-A[1])*(C[0]-A[0])-(B[0]-A[0])*(C[1]-A[1])<0
  b.face('solid',(abajo?[A,C,B]:[A,B,C]).map(([x,z])=>[x,y,z]),c)
 }
}
// Самое длинное ребро, которое смотрит в сторону (x,z).
const hacia=(F,x,z)=>F.reduce((m,f)=>f.L>6&&f.nx*x+f.nz*z>.9&&(!m||f.L>m.L)?f:m,null)
// Ребро, ближайшее к точке входа, и положение входа на нём.
function frenteDe(F,[x,z]){
 let mejor=null
 for(const f of F){
  const s=Math.max(2,Math.min(f.L-2,f.s(x,z))),p=f.p(s,0),d=Math.hypot(p[0]-x,p[2]-z)
  if(f.L>6&&(!mejor||d<mejor.d))mejor={f,s,d}
 }
 return mejor
}

// ---------- Новый ЦУМ, Сатпаева 63/1 ----------
function bronce(b,id,ring,nivel){
 const PIEDRA=0xd9cdb4,JUNTA=0xb9ab90,BRONCE=0x5e4636,PERFIL=0x2c2826,PANEL=0x3f4650,GRANITO=0x8b857e
 const detalle=nivel===2,lejos=nivel===0,F=fachadas(contorno(ring,FUERA)),oeste=hacia(F,-1,0),sur=hacia(F,0,1)
 const H=18.4,Y0=5,Y1=17.6
 const entrada=frenteDe(F,ACCESO[id])
 techo(b,contorno(ring,FUERA),H,0x7d8083)
 for(const f of F){
  if(f===oeste)continue
  const q=pincel(b,f),gris=f===sur||f.nx>.9
  q.lamina(0,f.L,BAJO,H,0,gris?PANEL:PIEDRA)
  if(lejos)continue
  q.lamina(0,f.L,BAJO,.5,.08,GRANITO)
  // Вход с востока по точке из HITOS; как он выглядит, на фото не видно.
  if(entrada?.f===f){
   const s=entrada.s
   q.pieza(s-2,s+2,BAJO,3.4,0,.2,0x2b2724)
   q.lamina(s-1.7,s+1.7,0,3.1,.28,0x4b4236,'glass')
  }
  if(!detalle||f.L<8)continue
  // Стыки: у металла крупные кассеты, у камня горизонтальные ряды.
  for(let y=gris?1.7:2;y<H-.3;y+=gris?1.2:2)q.lamina(0,f.L,y,y+.035,.08,gris?0x2f353d:JUNTA)
  if(gris)for(let s=6;s<f.L-1;s+=6)q.lamina(s,s+.06,.5,H,.14,0x2a3037)
 }
 if(!oeste)return
 const q=pincel(b,oeste),L=oeste.L
 // Слева (север) каменный пилон, справа (юг) тёмный экран и узкий каменный край.
 // Ниша входа не глубже облицовки коробки: ступени выходят на тротуар.
 const A=3,D=L-9.5,R0=10.2,R1=Math.max(R0+6,D-1.5),FONDO=.08-FUERA,PISO=.62,DINTEL=3.75
 letreros()
 const c=(A+D)/2
 if(lejos){
  q.lamina(0,A,BAJO,H+.9,.45,PIEDRA)
  q.lamina(A,L,BAJO,Y0,.02,PIEDRA)
  q.lamina(R0,R1,PISO,DINTEL,.03,0x2a2420)
  q.lamina(A,D,Y0,Y1,.2,BRONCE)
  q.lamina(D,L,Y0,H,.02,0x1d2022)
  q.lamina(A,D,Y1,H,0,0x8f9aa1)
  q.letrero(c-4.6,c+4.6,11.4,14.4,.5,ATLAS.tsum)
  return
 }
 q.pieza(0,A,BAJO,H+.9,-.3,.45,PIEDRA,'solid',true)
 q.lamina(A,R0,BAJO,Y0,.02,PIEDRA)
 q.lamina(R1,L,BAJO,Y0,.02,PIEDRA)
 q.lamina(R0,R1,DINTEL,Y0,.02,PIEDRA)
 q.lamina(L-.8,L,Y0,H,.02,PIEDRA)
 q.lamina(A,L-.8,Y1,H,0,0x8f9aa1)
 q.lamina(0,A,BAJO,.5,.53,GRANITO)
 q.lamina(A,R0,BAJO,.5,.09,GRANITO)
 // Бронзовое зеркальное стекло: шейдер стекла рисует за ним офисы, поэтому
 // листы матовые бронзовые, как на фото 1.
 reticula(q,A,D,Y0,Y1,.2,Math.round((D-A)/2.3),11,BRONCE,PERFIL,detalle,'solid')
 q.pieza(A,D,Y0-.12,Y0,0,.28,PERFIL)
 // Тёмный экран выступает на 30 см, как на фото 2.
 q.pieza(D,L-.8,Y0,Y1+.3,0,.3,0x1d2022)
 // Глубокий вход: ступени внутри контура дома, за колоннами стекло.
 const {P}=q
 b.face('solid',[P(R0,BAJO,FONDO),P(R0,BAJO,0),P(R0,DINTEL,0),P(R0,DINTEL,FONDO)].reverse(),PIEDRA)
 b.face('solid',[P(R1,BAJO,0),P(R1,BAJO,FONDO),P(R1,DINTEL,FONDO),P(R1,DINTEL,0)].reverse(),PIEDRA)
 b.face('solid',[P(R0,DINTEL,FONDO),P(R1,DINTEL,FONDO),P(R1,DINTEL,0),P(R0,DINTEL,0)],0xe9dfc8)
 const escalones=detalle?4:2
 for(let k=0;k<escalones;k++)q.pieza(R0,R1,k?PISO*k/escalones:BAJO,PISO*(k+1)/escalones,FONDO,1-k*1.2/escalones,k%2?0x8a6f66:0x957a70,'solid',false,k>0)
 const n=Math.max(3,Math.round((R1-R0)/4.4)),w=(R1-R0)/n
 q.lamina(R0,R1,PISO,DINTEL,FONDO+.02,0x231f1c)
 for(let k=0;k<n;k++){
  const a=R0+k*w+.4,e=R0+(k+1)*w-.4
  if(detalle)for(let i=0;i<4;i++)q.lamina(a+(e-a)*i/4+.04,a+(e-a)*(i+1)/4-.04,PISO+.08,DINTEL-.1,FONDO+.11,k===1?0x7d6a4e:0x57493a,'glass')
  else q.lamina(a,e,PISO,DINTEL,FONDO+.11,0x57493a,'glass')
  if(k)q.pieza(R0+k*w-.33,R0+k*w+.33,PISO,DINTEL,FONDO,0,PIEDRA)
 }
 if(detalle){
  for(const y of [1.5,2.5,3.5])for(const [a,e] of [[A,R0],[R1,L]])q.lamina(a,e,y,y+.03,.10,JUNTA)
  for(let y=2;y<H;y+=1)q.lamina(0,A,y,y+.03,.53,JUNTA)
  // Гранитный парапет со стеклянным ограждением справа от входа.
  q.pieza(R1+.1,L-.1,BAJO,.95,.02,.32,GRANITO)
  q.lamina(R1+.1,L-.1,.98,1.85,.28,0x9fb9b6,'glass')
  q.pieza(R1+.1,L-.1,1.85,1.91,.25,.31,0xb9bcbd)
  // Прожекторы на крыше над стеклом.
  for(let s=A+2;s<D;s+=6.2)q.pieza(s,s+.1,H,H+.14,-.2,1.1,0xc9cbc8)
 }
 q.letrero(c-4.6,c+4.6,11.4,14.4,.5,ATLAS.tsum)
 q.letrero(c-5.6,c+5.6,10.1,10.98,.45,ATLAS.nuevo)
 q.letrero(R0+(R1-R0)/2-5.4,R0+(R1-R0)/2+5.4,4.1,4.83,.12,ATLAS.casa)
}

// ---------- ЦУМ, Сатпаева 63 ----------
function azul(b,id,ring,nivel){
 const CREMA=0xece8da,ORO=0xb9a25c,CELESTE=0x2f86b8,AZUL=0x27509a,NOCHE=0x141c33,BANDA=0x26344f
 const detalle=nivel===2,lejos=nivel===0,F=fachadas(contorno(ring,FUERA)),oeste=hacia(F,-1,0),norte=hacia(F,0,-1),sur=hacia(F,0,1)
 const H=16.4,Z=4.4,V=5.5,C=13.4
 const entrada=frenteDe(F,ACCESO[id])
 techo(b,contorno(ring,FUERA),H,0x85898c)
 for(const f of F){
  const q=pincel(b,f),L=f.L
  if(f!==oeste&&f!==norte&&f!==sur){
   // Дворовая сторона не видна на фото: простая светлая стена.
   q.lamina(0,L,BAJO,H,0,0xcfd2cf)
   if(detalle&&L>8)for(let y=5.4;y<H-2;y+=3.6)q.lamina(1,L-1,y,y+1.3,.10,0x4a5d70,'glass')
   // Вход по точке из HITOS; как он выглядит, на фото не видно.
   if(!lejos&&entrada?.f===f){
    q.pieza(entrada.s-2,entrada.s+2,BAJO,3.4,0,.2,0x2b211c)
    q.lamina(entrada.s-1.7,entrada.s+1.7,0,3.1,.28,0x57534a,'glass')
   }
   continue
  }
  const vanos=Math.max(1,Math.round(L/5.26)),w=L/vanos
  const vidrio=f===sur?NOCHE:AZUL
  q.lamina(0,L,BAJO,H,0,NOCHE)
  // Южная стена почти вся закрыта соседним домом: ей хватает крупных плоскостей.
  if(lejos||f===sur){
   // Дальний вид: зеркальный низ, козырёк, синее стекло, голубой верх, пилястры.
   q.lamina(0,L,BAJO,Z,.12,0x1a2440)
   b.face('solid',[q.P(0,Z,.87),q.P(L,Z,.87),q.P(L,V,.12),q.P(0,V,.12)],BANDA)
   q.lamina(0,L,V,C,.12,vidrio,'glass')
   q.lamina(0,L,C,H,.14,CELESTE)
   for(let i=0;i<=vanos;i++){const s=Math.max(.5,Math.min(L-.5,i*w));q.lamina(s-.5,s+.5,V,H-.55,.42,CREMA)}
   continue
  }
  // Первый этаж: зеркальное тёмно-синее стекло на гранитном цоколе.
  // Шейдер стекла показал бы за витриной коричневые комнаты: низ матовый тёмно-синий.
  reticula(q,0,L,.85,Z,detalle?.17:.12,vanos*4,2,0x1a2440,0x0d1220,detalle,'solid')
  q.pieza(0,L,BAJO,.85,0,.16,0x4b4a4c)
  // Выпуклый тёмный козырёк над первым этажом.
  const arco=detalle?5:2
  for(let k=0;k<arco;k++){
   const t0=k/arco*Math.PI/2,t1=(k+1)/arco*Math.PI/2
   const d0=.12+.75*Math.cos(t0),d1=.12+.75*Math.cos(t1),y0=Z+(V-Z)*Math.sin(t0),y1=Z+(V-Z)*Math.sin(t1),P=q.P
   b.face('solid',[P(0,y0,d0),P(L,y0,d0),P(L,y1,d1),P(0,y1,d1)],tono(BANDA,.85+.3*k/arco))
  }
  b.face('solid',[q.P(0,Z,.1),q.P(L,Z,.1),q.P(L,Z,.87),q.P(0,Z,.87)],0x10151f)
  // Голубой верх, золотой карниз, над каждым пролётом золотая арка.
  q.lamina(0,L,C,H,.14,CELESTE)
  q.pieza(0,L,H-.22,H+.06,0,.3,ORO)
  for(let i=0;i<vanos;i++){
   const a=i*w+.45,e=(i+1)*w-.45,m=(a+e)/2,r=(e-a)/2
   reticula(q,a,e,V,C,detalle?.17:.12,3,5,vidrio,0x101a34,detalle)
   const n=detalle?10:4
   for(let k=0;k<n;k++){
    const x0=-Math.cos(k/n*Math.PI),x1=-Math.cos((k+1)/n*Math.PI),h0=1.35*Math.sin(k/n*Math.PI),h1=1.35*Math.sin((k+1)/n*Math.PI)
    b.face('solid',[q.P(m+x0*r,C-.02,.22),q.P(m+x1*r,C-.02,.22),q.P(m+x1*r,C+h1,.22),q.P(m+x0*r,C+h0,.22)],ORO)
   }
  }
  // Кремовые пилястры с золотой полосой и двумя голубыми поясками.
  for(let i=0;i<=vanos;i++){
   const s=Math.max(.5,Math.min(L-.5,i*w))
   q.pieza(s-.5,s+.5,V,H-.55,0,.42,CREMA)
   q.lamina(s-.17,s+.17,V,C-.6,.50,ORO)
   for(const y of [C-.35,C+.25])q.pieza(s-.52,s+.52,y,y+.26,0,.57,CELESTE)
   if(detalle&&i<vanos)q.pieza(i*w+w/2,i*w+w/2+.1,H,H+.12,-.2,.95,0x55595c)
  }
  // Входы в тёмно-коричневых рамах: на улицу Сатпаева и напротив точки входа из HITOS.
  const puertas=f===oeste?[w*1.5,w*5.2]:entrada?.f===f?[entrada.s]:[]
  for(const s of puertas){
   if(s-1.7<0||s+1.7>L)continue
   q.pieza(s-1.7,s+1.7,BAJO,Z-.05,.05,.24,0x2b211c)
   for(const l of [-1,1])q.lamina(s+l*.78-.7,s+l*.78+.7,.12,2.75,.32,0x6f6a5e,'glass')
   q.lamina(s-1.48,s+1.48,2.95,Z-.25,.32,0x57534a,'glass')
  }
 }
}


// ---------- Батыр молл и Greenwich, Камзина 67/1 ----------
// Фото ba02 и ba11: вид с пруда (с запада) на западные фасады. Слева (север)
// зелёный Greenwich с белой полосой, оранжевой надписью «Greenwich» и
// «гипермаркет», двумя решётчатыми лестничными башнями; справа красный
// Батыр с тёмным экраном и белой надписью «Batyr mall», между ними серая
// вставка. Фото ba03: красный блок с надписью, стеклянная башня входа,
// стеклянная галерея с красной полосой и серый блок «Arista». С какой
// стороны снят ba03, не установлено; стеклянная башня поставлена у точки
// входа Батыра (южная ниша) — это предположение.
// Предположения: высоты (коробка Greenwich — 4 этажа, 15.03 м, коробка
// Батыра — 2 этажа, 7.73 м; крыши подняты до 15.4 и 14.6 м), северный,
// восточный и южные фасады, вход Greenwich с севера.
const ALTO_BATYR=17.2,ALTO_GREEN=12.2
const ROJO=0xb3121f,ROJO_OSC=0x7c0d16,GRIS=0x9a9ea3,GRIS_OSC=0x6d7176,PANTALLA=0x2a2d31
const VERDE=0x2f9a3c,VERDE_OSC=0x237a2e,BLANCO=0xe9ece8,VIDRIO=0x6f8ea3,MARCO=0xd5d9dc

// Стены по всем рёбрам; общая стена двух центров тоже закрывается, её не видно.
function muros(b,F,H,color,zocalo){
 for(const f of F){
  const q=pincel(b,f)
  q.lamina(0,f.L,BAJO,H,0,color)
  if(zocalo!=null)q.lamina(0,f.L,BAJO,1.1,.08,zocalo)
 }
}

function puerta(q,s,ancho=2.2){
 if(s-ancho<0||s+ancho>q.L)return
 q.pieza(s-ancho,s+ancho,BAJO,3.3,0,.2,0x2b2f33)
 q.lamina(s-ancho+.25,s+ancho-.25,.05,3.0,.28,0x8fb0c4,'glass')
}

function batyr(b,id,ring,nivel){
 const detalle=nivel===2,lejos=nivel===0
 const fuera=contorno(ring,FUERA),F=fachadas(fuera),H=ALTO_BATYR
 letreros()
 techo(b,fuera,H,0x8d9094)
 muros(b,F,H,ROJO,0x4a4d52)
 zapadBatyr(b,F,H,nivel)
 // Точка входа из HITOS в южной нише: дверь на ближайшей стене.
 const entrada=frenteDe(F,ACCESO[id])
 if(entrada){const q=pincel(b,entrada.f);q.L=entrada.f.L;puerta(q,entrada.s,2.4)}
}

// Западный фасад Батыра к пруду, от севера к югу (ba03, ba11):
// серая вставка у Greenwich, красный блок с экраном и «Batyr mall»,
// стеклянная башня входа, стеклянная галерея с красной полосой, серый Ice Arena.
// Границы участков в метрах от северного угла (ребро 63 м + ребро 83 м).
const BATYR_Z=[0,9,62,84,110,146.1]
function zapadBatyr(b,F,H,nivel,tolkoDaleko=false){
 const detalle=nivel===2&&!tolkoDaleko
 const oeste=F.filter(f=>f.nx<-.9&&f.L>40&&f.p(0,0)[0]<43260).sort((a,c)=>a.p(0,0)[2]-c.p(0,0)[2])
 let g0=0
 const [Z0,Z1,Z2,Z3,Z4,Z5]=BATYR_Z
 for(const f of oeste){
  const q=pincel(b,f),L=f.L
  // Отрезок участка [a,c] на этом ребре; cb — отступ слоёв.
  const kusok=(a,c,fn)=>{const s0=Math.max(a,g0)-g0,s1=Math.min(c,g0+L)-g0;if(s1-s0>.3)fn(s0,s1)}
  // Серая вставка.
  kusok(Z0,Z1,(s0,s1)=>{
   q.lamina(s0,s1,BAJO,H,.08,GRIS)
   if(detalle)for(let y=2.4;y<H;y+=2.4)q.lamina(s0,s1,y,y+.07,.15,GRIS_OSC)
  })
  // Красный блок: тёмный экран слева (север), надпись справа.
  kusok(Z1,Z2,(s0,s1)=>{})
  kusok(Z1+4,Z1+24,(s0,s1)=>q.pieza(s0,s1,5.2,H-2.2,.02,.26,PANTALLA))
  kusok(Z1+31,Z1+50,(s0,s1)=>q.letrero(s0,s1,6.4,6.4+19*(140/520),.34,ATLAS.batyr))
  if(detalle)kusok(Z1,Z2,(s0,s1)=>{for(let y=3.4;y<H-.4;y+=3.4)q.lamina(s0,s1,y,y+.06,.08,ROJO_OSC)})
  // Стеклянная башня входа, чуть выше и выступает вперёд.
  kusok(Z2,Z3,(s0,s1)=>{
   q.pieza(s0,s1,BAJO,H+.5,0,.8,MARCO)
   q.lamina(s0+.5,s1-.5,.3,H+.1,.88,VIDRIO,'glass')
   if(detalle){
    for(let y=3.6;y<H;y+=3.6)q.lamina(s0+.5,s1-.5,y,y+.14,.96,MARCO)
    for(let x=s0+3.2;x<s1-.6;x+=3.2)q.lamina(x,x+.14,.3,H+.1,.96,MARCO)
   }
   // Вход в башне.
   const m=(s0+s1)/2
   if(s1-s0>6){q.pieza(m-2.4,m+2.4,BAJO,3.4,.88,1.12,0x2b2f33);q.lamina(m-2.1,m+2.1,.05,3.1,1.2,0x8fb0c4,'glass')}
  })
  // Стеклянная галерея с красной полосой и светлыми зонтиками над ней.
  kusok(Z3,Z4,(s0,s1)=>{
   q.lamina(s0,s1,.2,H-4.2,.08,VIDRIO,'glass')
   if(detalle){
    for(let y=3.6;y<H-4.2;y+=3.6)q.lamina(s0,s1,y,y+.12,.15,MARCO)
    for(let x=s0+2.6;x<s1-.4;x+=2.6)q.lamina(x,x+.12,.2,H-4.2,.15,MARCO)
   }
   q.pieza(s0,s1,H-4.2,H-1.6,.02,.4,0x8e1420)
   if(!tolkoDaleko&&nivel>0){
    const n=Math.max(1,Math.round((s1-s0)/5.2)),w=(s1-s0)/n
    for(let k=0;k<n;k++){const m=s0+(k+.5)*w;q.pieza(m-1.5,m+1.5,H-1.6,H-.7,.1,.9,0xe8dcc0)}
   }
  })
  // Серый Ice Arena.
  kusok(Z4,Z5,(s0,s1)=>{
   q.lamina(s0,s1,BAJO,H,.08,0x8d9196)
   if(detalle)for(let y=2.6;y<H;y+=2.6)q.lamina(s0,s1,y,y+.06,.15,0x74787d)
  })
  kusok(Z4+7,Z4+29,(s0,s1)=>q.letrero(s0,s1,H-8.2,H-8.2+22*(70/174),.24,ATLAS.ice))
  g0+=L
 }
}

function greenwich(b,id,ring,nivel){
 const fuera=contorno(ring,FUERA),F=fachadas(fuera),H=ALTO_GREEN
 letreros()
 techo(b,fuera,H,0x8d9094)
 muros(b,F,H,VERDE,0x3a3d40)
 const oeste=hacia(F,-1,0)
 if(oeste)fachadaGreenwich(b,oeste,H,nivel,false)
 // Северный вход по точке доступа.
 const entrada=frenteDe(F,ACCESO[id])
 if(entrada&&entrada.f!==oeste){const q=pincel(b,entrada.f);q.L=entrada.f.L;puerta(q,entrada.s,2.6)}
}

// Западный фасад Greenwich к пруду (ba02, ba11): зелёная стена, белый низ
// первого этажа, вертикальные плакаты, две решётчатые лестничные башни,
// надписи «гипермаркет» и «Greenwich» стоят на крыше.
function fachadaGreenwich(b,oeste,H,nivel,daleko){
 const detalle=nivel===2&&!daleko,lejos=nivel===0||daleko
 const q=pincel(b,oeste),L=oeste.L,P=q.P
 const ancho=L*.15,torres=[L*.27,L*.74]
 const t1a=torres[0]-ancho/2,t1e=torres[0]+ancho/2,t2a=torres[1]-ancho/2,t2e=torres[1]+ancho/2
 // Белый низ первого этажа, поверх тёмного цоколя.
 q.lamina(0,L,BAJO,2.65,.14,0xe6e8e4)
 if(detalle)for(const y of [.65,1.35,2.05])q.lamina(0,L,y,y+.05,.20,0xc9cdc8)
 // Вертикальные швы зелёных панелей.
 if(detalle)for(let s=4;s<L-2;s+=6.3)q.lamina(s,s+.06,2.75,H-.15,.14,VERDE_OSC)

 // Цветные вертикальные плакаты между башнями.
 const colores=[0xe6d48a,0x8aa4c4,0xd08a82,0x86b59a,0xe7e1d4]
 const acentos=[0xc47a72,0xd8c98a,0xe4d7a4,0xc47a72,0x8aa4c4]
 {
  const izq=t1e+2.0,der=t2a-2.0,n=5,paso=(der-izq)/n
  for(let i=0;i<n;i++){
   const a=izq+i*paso+1.15,e=izq+(i+1)*paso-1.15
   q.lamina(a,e,3.05,11.15,.22,colores[i])
   if(!lejos){
    q.lamina(a+.55,e-.55,7.3,10.0,.28,acentos[i])
    q.lamina(a+.55,e-.55,3.65,4.3,.28,acentos[i])
   }
  }
 }
 // Края снаружи башен: сплошной ряд плакатов под крышей, серая полоса
 // и застеклённые входы первого этажа.
 const extremos=[[.8,t1a-.8],[t2e+.8,L-.8]]
 extremos.forEach(([a,e],j)=>{
  if(lejos)q.letrero(a,e,8.75,11.25,.22,ATLAS.greenRow)
  else{
   const n=5,paso=(e-a)/n
   const cols=j?[0x8aa4c4,0xe6d48a,0x86b59a,0xd08a82,0xd7b48a]:[0xd08a82,0xe6d48a,0x86b59a,0x8aa4c4,0xd7b48a]
   for(let i=0;i<n;i++){
    const x=a+i*paso
    q.lamina(x+paso*.14,x+paso*.86,8.75,11.25,.22,cols[i])
    if(detalle)q.lamina(x+paso*.32,x+paso*.68,9.5,10.5,.28,i%2?0xb7a8c4:0xf3ead2)
   }
  }
  q.lamina(a,e,5.55,6.65,.22,0x8e9398)
  // Застеклённый вход ближе к башне.
  const anchoV=Math.min(10,(e-a)*.62)
  const va=j?a+.7:e-.7-anchoV,ve=va+anchoV
  q.lamina(va-.25,ve+.25,0,3.55,.26,0x343c43)
  q.lamina(va,ve,.08,3.3,.32,0x315f78,'glass')
  if(!lejos){
   for(let k=1;k<4;k++){const x=va+anchoV*k/4;q.lamina(x-.07,x+.07,.08,3.3,.38,0xd5d9dc)}
   q.lamina(va,ve,2.45,2.58,.38,0xd5d9dc)
  }
 })

 // Надписи стоят прямо на переднем крае крыши.
 const arriba=H+3.35
 q.letrero(L*.365,L*.635,H,arriba,.08,ATLAS.green)
 q.letrero(L*.025,L*.17,H,H+2.35,.08,ATLAS.super)

 // Две широкие лестничные башни с тёмной внутренней частью и частыми ламелями.
 for(const c of torres){
  const a=c-ancho/2,e=c+ancho/2,d1=1.15
  const metal=0xd5dadd,marco=0xb7bec2
  // Без глухой подложки: между светлыми ламелями видна зелёная стена.
  const paso=detalle?.34:lejos?3.7:1.05
  for(let y=detalle?.35:lejos?1.5:.5;y<arriba-.25;y+=paso)q.lamina(a,e,y,y+(lejos?.23:.15),d1+.08,metal)
  // Рама и средний вертикальный профиль.
  for(const [x0,x1] of [[a,a+.25],[(a+e)/2-.09,(a+e)/2+.09],[e-.25,e]]){
   if(lejos&&x0>a&&x1<e)continue
   q.lamina(x0,x1,BAJO,arriba,d1+.15,marco)
  }
  q.lamina(a,e,arriba-.22,arriba+.02,d1+.15,marco)
  if(detalle)for(let y=1.2;y<arriba-.3;y+=.86){
   b.face('solid',[P(a-.07,y,0),P(a-.07,y,d1),P(a-.07,y+.13,d1),P(a-.07,y+.13,0)],metal)
   b.face('solid',[P(e+.07,y,d1),P(e+.07,y,0),P(e+.07,y+.13,0),P(e+.07,y+.13,d1)],metal)
  }
 }
}


// ---------- ТД «Тулпар», Назарбаева 30 ----------
// Фото Commons 17.11.2017: серая облицовка, ленточные окна, тёмная арка
// с золотой надписью «Тулпар», справа зеленоватый стеклянный скруглённый торец,
// слева тёмный вход. Уличная сторона — юго-восточная диагональ и восточный
// скруглённый выступ, обращённые к проспекту Назарбаева.
const ALTO_TULPAR=9.4
const TULPAR_GRIS=0xa7aaa8,TULPAR_VIDRIO=0x263033,TULPAR_VERDE=0x244f4b,TULPAR_OSCURO=0x24282a

function tulpar(b,id,ring,nivel){
 const fuera=contorno(ring,FUERA),F=fachadas(fuera),H=ALTO_TULPAR
 letreros()
 techo(b,fuera,H,0x8a8d8c)
 muros(b,F,H,TULPAR_GRIS,0x6e7270)
 fachadaTulpar(b,F,H,nivel,false)
 const entrada=frenteDe(F,ACCESO[id])
 if(entrada){const q=pincel(b,entrada.f);q.L=entrada.f.L;puerta(q,entrada.s,2.2)}
}

// Окна: светлая рама, тёмное стекло и светлые переплёты.
function ventanaTulpar(q,a,e,y0,y1,detalle){
 if(e-a<.4)return
 q.lamina(a,e,y0,y1,.10,0xd8dad5)
 q.lamina(a+.11,e-.11,y0+.11,y1-.11,.16,TULPAR_VIDRIO)
 if(detalle){
  const n=Math.max(1,Math.round((e-a)/2.1))
  for(let k=1;k<n;k++){const x=a+(e-a)*k/n;q.lamina(x-.045,x+.045,y0+.11,y1-.11,.22,0xd8dad5)}
 }
}
const TULPAR_DVER=0x477181,TULPAR_RAMA_DVER=0xe6e7df
// Главные входы на контуре OSM: 11101853849 под вывеской и 2481219565 на северном скруглении.
const TULPAR_VHODY=[[41647.8,40018.2],[41675.4,39936.9]]

// Оба входа стоят на стыках рёбер: каждая половина двери лежит на соседнем ребре.
function vhodyTulpar(f){
 const out=[]
 for(const [x,z] of TULPAR_VHODY){
  const s=f.s(x,z),c=Math.max(0,Math.min(f.L,s)),p=f.p(c,0)
  if(Math.hypot(p[0]-x,p[2]-z)>1.2)continue
  const a=Math.max(0,c-1.8),e=Math.min(f.L,c+1.8)
  if(e-a>.1)out.push({a,e,c,levo:c-1.8>=-.001,pravo:c+1.8<=f.L+.001})
 }
 return out
}

// Две створки в светлой раме; фрагменты состыкованы без рамок поперёк стыка.
function dverTulpar(q,a,e,levo,pravo){
 q.lamina(a,e,.04,3.65,.24,TULPAR_RAMA_DVER,'solid')
 q.lamina(a+(levo?.14:0),e-(pravo?.14:0),.10,3.48,.30,TULPAR_DVER,'solid')
 q.lamina(a+(levo?.14:0),e-(pravo?.14:0),2.78,2.90,.35,TULPAR_RAMA_DVER,'solid')
}

function cintaTulpar(q,L,detalle,desde=.4,dveri=[]){
 const a=Math.max(.4,desde),e=L-.4
 if(e-a<1)return
 // Верхний ряд сплошной, нижний разбит на группы и обходит двери.
 ventanaTulpar(q,a,e,4.15,5.85,detalle)
 if(!dveri.length){
  const n=Math.max(1,Math.round((e-a)/6.2)),paso=(e-a)/n
  for(let k=0;k<n;k++)ventanaTulpar(q,a+k*paso+.35,a+(k+1)*paso-.35,1.15,2.65,detalle)
  return
 }
 let kuski=[[a,e]]
 for(const d of dveri){
  const u0=d.a-.45,u1=d.e+.45,next=[]
  for(const [v0,v1] of kuski){
   if(u1<=v0||u0>=v1){next.push([v0,v1]);continue}
   if(u0>v0)next.push([v0,u0])
   if(u1<v1)next.push([u1,v1])
  }
  kuski=next
 }
 for(const [v0,v1] of kuski){
  if(v1-v0<1.5)continue
  const n=Math.max(1,Math.round((v1-v0)/6.2)),paso=(v1-v0)/n
  for(let k=0;k<n;k++)ventanaTulpar(q,v0+k*paso+.35,v0+(k+1)*paso-.35,1.15,2.65,detalle)
 }
}

function fachadaTulpar(b,F,H,nivel,daleko){
 const detalle=nivel===2&&!daleko,lejos=daleko||nivel===0
 // Юго-восточная диагональ к проспекту и южный скруглённый выступ.
 const diagonal=F.filter(f=>f.nx>.55&&f.nz>.45&&f.L>10&&f.p(f.L/2,0)[0]>41630)
 const curva=F.filter(f=>f.p(f.L/2,0)[0]>41658&&f.p(f.L/2,0)[2]>39974&&f.p(f.L/2,0)[2]<40010&&f.nx>.3)
 const este=F.filter(f=>f.nx>.9&&f.L>10&&f.p(f.L/2,0)[0]>41660)
 for(const f of este)cintaTulpar(pincel(b,f),f.L,detalle)

 // Слева направо для смотрящего с юго-востока: от юго-запада к северо-востоку.
 const tramos=diagonal.slice().sort((a,c)=>c.p(c.L/2,0)[2]-a.p(a.L/2,0)[2])
 const largo=tramos.reduce((n,f)=>n+f.L,0)
 const tramo=(a,e,fn)=>{
  let base=0
  for(const f of tramos){
   const s0=Math.max(a,base),s1=Math.min(e,base+f.L)
   if(s1-s0>.01)fn(pincel(b,f),s0-base,s1-base,s0,s1)
   base+=f.L
  }
 }
 let base=0
 for(const f of tramos){
  const q=pincel(b,f)
  cintaTulpar(q,f.L,detalle,.4,vhodyTulpar(f))
  q.lamina(0,f.L,6.55,H-.08,.08,0xaeb1ae)
  base+=f.L
 }
 // Тёмный вход в нише 5,3 м у юго-западного конца, как на фото Commons 2017.
 for(const f of F){
  const p=f.p(f.L/2,0)
  if(f.nx>.55&&f.nz>.45&&Math.hypot(p[0]-41624.89,p[2]-40034.55)<1.5){
   const q=pincel(b,f),c=f.L/2
   q.lamina(0,f.L,BAJO,H-.15,.10,TULPAR_OSCURO,'solid')
   dverTulpar(q,c-1.8,c+1.8,true,true)
   q.lamina(c-.06,c+.06,.10,3.48,.36,TULPAR_RAMA_DVER,'solid')
   q.pieza(c-2.05,c+2.05,3.75,4.10,.10,.65,0xb5523a,'solid')
  }
  const vh=vhodyTulpar(f)
  for(const d of vh){
   const q=pincel(b,f)
   dverTulpar(q,d.a,d.e,true,true)
  }
 }

 if(tramos.length){
  // Широкая пологая арка переходит между двумя участками одной плоскости.
  const ancho=Math.min(largo*.40,15.5)
  const centro=largo- ancho/2-4.5
  const a=centro-ancho/2,e=centro+ancho/2
  const [x,y,w,h]=ATLAS.tulpar
  tramo(a,e,(q,s0,s1,g0,g1)=>{
   const x0=x+w*(g0-a)/ancho,x1=x+w*(g1-a)/ancho
   q.letrero(s0,s1,6.45,10.25,.22,[x0,y,x1-x0,h])
  })
  // Простые приглушённые рекламные щиты, свои рисунки.
  const щит=(g0,g1,fondo,acento)=>{
   tramo(g0,g1,(q,s0,s1,u0,u1)=>{
    q.lamina(s0,s1,6.65,9.05,.16,fondo)
    const v0=Math.max(u0,g0+.45),v1=Math.min(u1,g1-.45)
    if(v1>v0)q.lamina(s0+v0-u0,s0+v1-u0,6.95,7.35,.22,acento)
   })
  }
  const l0=8.2,l1=a-.8,medio=(l0+l1)/2
  щит(l0,medio-.3,0xa18b7b,0x765f55)
  щит(medio+.3,l1,0x3f607f,0xa9b8bf)
  щит(e+.8,largo-.9,0x85877b,0xb7aa8d)
 }
 let надпись=null
 for(const f of curva)if(!надпись||f.L>надпись.L)надпись=f
 for(const f of curva){
  const q=pincel(b,f),L=f.L
  q.lamina(0,L,BAJO,H-.1,.10,TULPAR_VERDE)
  if(!lejos){
   for(const y of [3.2,6.4])q.lamina(0,L,y,y+.045,.16,0x345f59)
   if(detalle){
    const n=Math.max(1,Math.round(L/2.2))
    for(let k=1;k<n;k++){const x=L*k/n;q.lamina(x-.025,x+.025,.05,H-.15,.16,0x345f59)}
   }
  }
  if(f===надпись&&!lejos){
   const w=Math.min(6.5,L-.6)
   q.letrero((L-w)/2,(L+w)/2,6.55,8.55,.22,ATLAS.tulparGlass)
  }
 }
}

// ---------- ТЦ «Артур», Назарбаева 41 ----------
// Кадры 2021 года (0:40–0:56, взгляд на северо-восток, слева север): западный фасад
// после переделки. Высокий тёмный портал с тёмным стеклом и жёлтой надписью «ARTUR»
// на главном входе (OSM node 5240565212), крупные белые панели по обе стороны,
// вертикальные полосы тёмного стекла, кремовых и золотисто-коричневых вставок,
// тёмный цоколь и большой изогнутый экран на юго-западном скруглённом углу.
// Синие соты на северо-западном скруглённом углу сохранены.
// z растёт с севера на юг. Сквозные проезды вырезает arcos.js из всех граней.
const ALTO_ARTUR=11.6
const ARTUR_GRIS=0xd8d9d3,ARTUR_AZUL=0x1f4f86
const ARTUR_VHOD=[41822.6,39893.3]
const ARTUR_RAMA_T=0x171b1e,ARTUR_STEKLO=0x243c4e,ARTUR_BELY=0xf4f5f6,ARTUR_KREM=0xd9d2c4
const ARTUR_ZOLOTO=0x8d6b3c,ARTUR_COKOL=0x1b2024,ARTUR_EKRAN_NIZ=0x1a1d20,ARTUR_KAMEN=0xcfc8ba

function artur(b,id,ring,nivel){
 const fuera=contorno(ring,FUERA),F=fachadas(fuera),H=ALTO_ARTUR
 letreros()
 techo(b,fuera,H,0x8e9190)
 for(const f of F){
  const q=pincel(b,f)
  q.lamina(0,f.L,BAJO,H,0,ARTUR_GRIS,'solid')
 }
 fachadaArtur(b,F,H,nivel,false)
}

function fachadaArtur(b,F,H,nivel,daleko){
 const detalle=nivel===2&&!daleko,lejos=daleko||nivel===0
 const ulica=F.filter(f=>f.nx<-.8&&f.L>3&&f.p(f.L/2,0)[0]<41836&&f.p(f.L/2,0)[2]>39816&&f.p(f.L/2,0)[2]<39986)
 const tramo=(a,e,fn)=>{
  for(const f of ulica){
   const za=f.p(0,0)[2],ze=f.p(f.L,0)[2]
   const lo=Math.max(a,Math.min(za,ze)),hi=Math.min(e,Math.max(za,ze))
   if(hi-lo<.01)continue
   const s0=Math.max(0,Math.min(f.L,(lo-za)/(ze-za)*f.L))
   const s1=Math.max(0,Math.min(f.L,(hi-za)/(ze-za)*f.L))
   fn(pincel(b,f),Math.min(s0,s1),Math.max(s0,s1),f)
  }
 }
 const vhod=ARTUR_VHOD[1]
 // Портал около 15 м, белая панель севернее уже, южнее шире. Размеры по кадрам 0:50 и 0:56.
 const p0=vhod-7.6,p1=vhod+7.6
 const wN0=p0-8.4,wS1=p1+15.2
 const cokol=1.55

 // Тёмный цоколь по всей западной стене.
 tramo(39819.2,39981.6,(q,s0,s1)=>q.lamina(s0,s1,BAJO,cokol,.09,ARTUR_COKOL,'solid'))

 // Полосы: [начало, конец, вид] вид: k крем, g золотисто-коричневая вставка, d тёмное стекло, v белая панель, s второй тёмный проём.
 const polosy=[
  // севернее портала
  [39819.6,39823.4,'k'],[39823.4,39826.2,'d'],[39826.2,39829.6,'k'],[39829.6,39832.6,'g'],
  [39832.6,39836.0,'k'],[39836.0,39838.6,'d'],[39838.6,39842.2,'k'],[39842.2,39845.4,'d'],
  [39845.4,39848.6,'k'],[39848.6,39851.8,'g'],[39851.8,39855.2,'k'],[39855.2,39858.0,'d'],
  [39858.0,39861.6,'k'],[39861.6,39864.8,'d'],[39864.8,39868.2,'k'],[39868.2,39871.4,'g'],
  [39871.4,39874.6,'k'],[39874.6,wN0,'d'],
  [wN0,p0,'v'],
  // южнее портала
  [p1,wS1,'v'],
  [39916.6,39920.0,'k'],[39920.0,39923.8,'g'],[39923.8,39925.6,'d'],[39925.6,39928.8,'k'],
  [39928.8,39932.2,'d'],[39932.2,39935.0,'k'],[39935.0,39938.6,'g'],[39938.6,39941.6,'k'],
  [39941.6,39943.4,'d'],[39943.4,39946.8,'k'],[39946.8,39951.0,'d'],[39951.0,39954.6,'g'],
  [39954.6,39963.4,'s'],[39963.4,39966.8,'g'],[39966.8,39971.2,'v'],[39971.2,39974.6,'g'],
  [39974.6,39978.4,'k']
 ]
 for(const [a,e,vid] of polosy){
  if(vid==='v'){
   tramo(a,e,(q,s0,s1)=>q.lamina(s0,s1,cokol,H,.12,ARTUR_BELY,'solid'))
  }else if(vid==='s'){
   tramo(a,e,(q,s0,s1)=>{
    q.lamina(s0,s1,cokol,H,.12,ARTUR_RAMA_T,'solid')
    q.lamina(s0+.7,s1-.7,cokol+.15,H-.7,.18,ARTUR_STEKLO,'solid')
   })
  }else{
   const c=vid==='k'?ARTUR_KREM:vid==='g'?ARTUR_ZOLOTO:ARTUR_STEKLO
   tramo(a,e,(q,s0,s1)=>{
    q.lamina(s0,s1,cokol,H,.11,c,'solid')
    if(vid==='g'&&detalle){
     // Перфорация золотистой вставки: редкие тёмные точки.
     for(let y=cokol+.6;y<H-.5;y+=1.15)q.lamina(s0+.25,s1-.25,y,y+.12,.15,0x6a4e28,'solid')
    }
    if(vid==='d'&&!lejos){
     q.lamina(s0,s0+.08,cokol,H,.15,0x0e1418,'solid')
     q.lamina(s1-.08,s1,cokol,H,.15,0x0e1418,'solid')
    }
   })
  }
 }

 // Прямоугольный плоский портал поверх скруглённого контура главного входа.
 const verh=H+1.45
 {
  const ux=.0492,uz=Math.sqrt(1-ux*ux),nx=-uz,nz=ux
  const plano={p:(s,yy,d=0)=>[ARTUR_VHOD[0]+ux*s+nx*d,yy,ARTUR_VHOD[1]+uz*s+nz*d]}
  const q=pincel(b,plano)
  const pol=(p1-p0)/2,bok=2.7,g0=-pol+bok,g1=pol-bok
  const niz=0.05,verhSteklo=verh-1.45
  const zad=-2.8,pered=1.6,steklo=.70
  // Толстые боковины и верхняя балка уходят назад до стены.
  q.pieza(-pol,g0,BAJO,verh,zad,pered,ARTUR_RAMA_T,'solid',true)
  q.pieza(g1,pol,BAJO,verh,zad,pered,ARTUR_RAMA_T,'solid',true)
  q.pieza(g0,g1,verhSteklo,verh,zad,pered,ARTUR_RAMA_T,'solid',true)

  // Утопленное сине-серое отражающее стекло и единая сетка переплётов.
  q.lamina(g0,g1,niz,verhSteklo,steklo,0x6c8799,'glass')
  // Двери главного входа.
  q.lamina(-1.7,1.7,.08,3.15,.75,0x243844,'solid')
  if(!lejos){
   q.lamina(-1.7,-.04,.16,3.03,.79,0x527080,'glass')
   q.lamina(.04,1.7,.16,3.03,.79,0x527080,'glass')
  }
  const pereplet=0x293a45
  const cols=lejos?3:6
  for(let k=1;k<cols;k++){
   const x=g0+(g1-g0)*k/cols
   q.lamina(x-.055,x+.055,niz,verhSteklo,.84,pereplet,'solid')
  }
  for(const y of [3.15,5.95,8.25])
   q.lamina(g0,g1,y-.055,y+.055,.84,pereplet,'solid')
  // Одна плоская вывеска в верхней трети стекла.
  const sw=7.4,sh=sw*ATLAS.artur[3]/ATLAS.artur[2],cy=9.65
  q.letrero(-sw/2,sw/2,cy-sh/2,cy+sh/2,.96,ATLAS.artur)
 }

 // Лестница перед порталом. Выступ около 3,2 м, до дороги далеко.
 {
  const ux=.0492,uz=Math.sqrt(1-ux*ux),nx=-uz,nz=ux
  const ploskost={p:(s,yy,d=0)=>[ARTUR_VHOD[0]+ux*s+nx*d,yy,ARTUR_VHOD[1]+uz*s+nz*d]}
  const q=pincel(b,ploskost)
  const local=(xx,zz)=>[(xx-ARTUR_VHOD[0])*ux+(zz-ARTUR_VHOD[1])*uz,(xx-ARTUR_VHOD[0])*nx+(zz-ARTUR_VHOD[1])*nz]
  const sZ=z=>local(ARTUR_VHOD[0]+(z-ARTUR_VHOD[1])*ux/uz,z)[0]
  const s0=sZ(vhod-4.3),s1=sZ(vhod+4.3)
  const stupeni=lejos?2:4
  for(let k=0;k<stupeni;k++){
   const y1=.38*(k+1)
   const d1=3.3-k*(2.4/stupeni)
   q.pieza(s0,s1,BAJO,y1,.7,d1,0x6d7074,'solid',false,k>0)
  }
  if(!lejos){
   for(const s of [s0+.15,s1-.15])q.pieza(s-.05,s+.05,.9,1.85,1.1,3.15,0x2a2e31,'solid')
  }
 }

 // Юго-западный скруглённый угол: большой изогнутый экран.
 const ekran=F.filter(f=>{
  const p=f.p(f.L/2,0)
  const zapad=f.nx<-.75&&p[0]<41836&&p[2]>39968&&p[2]<39983
  const ugol=p[2]>39980&&p[0]<41846&&p[2]<39988&&(f.nx<-.15||f.nz>.5)
  const yug=f.nz>.85&&p[2]>39980&&p[0]>41838&&p[0]<41863
  return zapad||ugol||yug
 })
 const granEkran=f=>{
  let sA=0,sB=f.L
  const za=f.p(0,0)[2],ze=f.p(f.L,0)[2]
  if(f.nx<-.75&&Math.min(za,ze)<39972){
   const s=(39972-za)/(ze-za)*f.L
   if(za<ze)sA=Math.max(0,s); else sB=Math.min(f.L,s)
  }
  return [sA,sB]
 }
 const smesh=new Map()
 let dlinaEkrana=0
 for(const f of ekran){
  const [sA,sB]=granEkran(f)
  smesh.set(f,dlinaEkrana)
  dlinaEkrana+=Math.max(0,sB-sA)
 }
 // Общий градиент по всей длине экрана: соседние сегменты стыкуются без швов.
 const palitra=[0x6d4c7d,0x9473ad,0xc79ac0,0xa995cb,0x6f8fc4,0x9c83bd]
 const cvetEkrana=(u,v)=>{
  const t=Math.max(0,Math.min(1,.72*u+.28*v))
  const k=t*(palitra.length-1),i=Math.min(palitra.length-2,Math.floor(k))
  const f=k-i,f1=f*f*(3-2*f)
  const A=palitra[i],B=palitra[i+1]
  const ch=sh=>{const a=A>>sh&255,b=B>>sh&255;return Math.round(a+(b-a)*f1)<<sh}
  return ch(16)|ch(8)|ch(0)
 }
 for(const f of ekran){
  let q=pincel(b,f)
  const [sA,sB]=granEkran(f)
  const L=sB
  q.lamina(sA,sB,BAJO,3.15,.10,ARTUR_KAMEN,'solid')
  q.lamina(sA,L,3.15,5.15,.14,ARTUR_EKRAN_NIZ,'solid')
  // Спокойная абстрактная картинка: без рекламы и логотипов.
  const cols=Math.max(1,Math.ceil((sB-sA)/(detalle?5:lejos?22:11)))
  const rows=detalle?3:lejos?1:2
  const nizE=5.2,verhE=H+.35
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const a=sA+(sB-sA)*i/cols,e=sA+(sB-sA)*(i+1)/cols
   const y0=nizE+(verhE-nizE)*j/rows,y1=nizE+(verhE-nizE)*(j+1)/rows
   if(e-a<.01)continue
   const corners=[[a,y0],[e,y0],[e,y1],[a,y1]]
   const colors=corners.map(([ss,yy])=>cvetEkrana((smesh.get(f)+ss-sA)/dlinaEkrana,(yy-nizE)/(verhE-nizE)))
   b.face('solid',corners.map(([ss,yy])=>f.p(ss,yy,.18)),colors)
  }
  q.lamina(sA,L,H+.15,H+.55,.12,0x2a2428,'solid')
 }

 // Северо-западный скруглённый угол: синее стекло сотами, как раньше.
 const krug=F.filter(f=>{const p=f.p(f.L/2,0);return p[0]<41862&&p[2]<39819.8&&p[2]>39784&&(f.nx<-.05||f.nz<-.05)})
 for(const f of krug){
  const q=pincel(b,f),L=f.L
  q.lamina(0,L,BAJO,H-.1,.10,ARTUR_AZUL,'solid')
  if(!lejos&&L>1.2){
   const n=Math.max(1,Math.round(L/4.8)),peso=L/n
   const rows=detalle?2:1
   for(let r=0;r<rows;r++)for(let k=0;k<n;k++){
    const rx=Math.min(1.6,peso*.36),ry=1.65
    const cx=(k+.5)*peso+(r%2?(k<n-1?peso*.10:-peso*.10):0)
    const cy=6.8+r*2.8
    const hex=[[-rx,0],[-rx/2,ry],[rx/2,ry],[rx,0],[rx/2,-ry],[-rx/2,-ry]]
    const inner=hex.map(([u,v])=>[cx+u*.78,cy+v*.78])
    const split=(pts,c,d)=>{
      const P=i=>f.p(pts[i][0],pts[i][1],d)
      b.face('solid',[P(0),P(1),P(2),P(3)].reverse(),c)
      b.face('solid',[P(0),P(3),P(4),P(5)].reverse(),c)
    }
    split(hex,0xa9bac5,.16)
    split(inner,0x2877bd,.21)
   }
  }
 }
}


// ---------- ТЦ «Квазар», улица Естая, 81 (2010406190, OSM relation 10406190) ----------
// Северная стена смотрит на улицу Естая. s идёт с востока на запад, то есть
// слева направо для зрителя с улицы: слева арки и панель между ними, затем полосатый
// козырёк, белый навес, центральная бежевая башенка с окнами, вывеска «Квазар»,
// правый полосатый козырёк и правое крыло с арками.
const ALTO_KVAZAR=12.4,VOLNA_KVAZAR=1.7
const KV_BEZH=0xc9b28f,KV_BEZH_T=0xb59c7a,KV_STEKLO=0x6f8286,KV_NIZ=0x4b595c,KV_ARKA=0x1d2223
const KV_RAMA=0xd9d2c4,KV_BELY=0xe9e7df,KV_POLOSA=0xd2a24c,KV_TEMNY=0x3b332b,KV_DVER=0x6f8f9c,KV_JELS=0x2b2d2e
const KV_VHOD=[41280.04,40354.72]

function kvazar(b,id,ring,nivel){
 const fuera=contorno(ring,FUERA),F=fachadas(fuera),H=ALTO_KVAZAR
 letreros()
 techo(b,fuera,H,0x8f918e)
 for(const f of F){
  const q=pincel(b,f)
  q.lamina(0,f.L,BAJO,H,0,KV_BEZH,'solid')
  q.lamina(0,f.L,BAJO,.55,.07,KV_BEZH_T,'solid')
 }
 fachadaKvazar(b,F,H,nivel,false)
}

function severKvazar(F){
 return F.filter(f=>f.nz<-.9&&f.L>60)
}

function fachadaKvazar(b,F,H,nivel,daleko){
 const detalle=nivel===2&&!daleko
 const sever=severKvazar(F)
 if(!sever.length)return
 const f=sever[0],q=pincel(b,f),L=f.L,P=f.p
 // Доли длины северной стены по кадрам 2021 года.
 const X=t=>t*L
 // Башенка шириной 8 м по центру северной стены (по спутниковому снимку).
 const centro=L/2,bashnya=[centro-4,centro+4]
 const arki=[0,X(.24)],polosa=[X(.24),X(.355)],bely=[X(.355),bashnya[1]+5.2]
 const pravoe=[X(.765),L],znak=[bashnya[1]+.2,pravoe[0]],polosa2=[bashnya[1]+6.2,pravoe[0]-.3]
 const verh0=4.35
 // Плавная волна парапета: вершина над центральной башенкой, спуск над вывеской.
 const coseno=t=>(1-Math.cos(Math.PI*Math.max(0,Math.min(1,t))))/2
 const top=s=>{
  let v
  if(s<=centro)v=coseno((s-X(.20))/(centro-X(.20)))
  else if(s<=pravoe[0])v=1-.72*coseno((s-centro)/(pravoe[0]-centro))
  else v=.28-.06*coseno((s-pravoe[0])/(L-pravoe[0]))
  return H+VOLNA_KVAZAR*v
 }
 const pasos=detalle?24:12
 const nodos=new Set([0,L,X(.01),X(.20),X(.99),centro,...arki,...polosa,...bely,...bashnya,...znak,...polosa2,...pravoe,bashnya[0]-.2,bashnya[1]+.2])
 for(let k=0;k<=pasos;k++)nodos.add(X(.20+.80*k/pasos))
 const cortes=[...nodos].sort((a,e)=>a-e)
 const polos=(a,e)=>cortes.filter(s=>s>a+.001&&s<e-.001)
 const tira=(a,e,y0,y1,d,c)=>{
  const ss=[a,...polos(a,e),e]
  for(let k=0;k<ss.length-1;k++){
   const u=ss[k],v=ss[k+1]
   if(v-u<.005)continue
   const A=typeof y0==='function'?y0(u):y0,B=typeof y0==='function'?y0(v):y0
   const C=typeof y1==='function'?y1(v):y1,D=typeof y1==='function'?y1(u):y1
   b.face('solid',[P(u,A,d),P(v,B,d),P(v,C,d),P(u,D,d)],c)
  }
 }
 const nizParapeta=s=>top(s)-1.0
 // Верхний ярус: серо-голубое стекло с двумя мягкими тонами отражения.
 const steklo=(a,e)=>{
  if(e-a<1)return
  const medio=s=>verh0+(nizParapeta(s)-verh0)*.48
  tira(a,e,verh0,medio,.09,KV_STEKLO)
  tira(a,e,medio,s=>verh0+(nizParapeta(s)-verh0)*.70,.09,KV_STEKLO)
  // Светлая верхняя полоса остаётся одинаковой на всех уровнях.
  tira(a,e,s=>verh0+(nizParapeta(s)-verh0)*.70,nizParapeta,.115,0x819397)
  if(detalle){
   const n=Math.max(1,Math.round((e-a)/3.2))
   for(let k=1;k<n;k++){const s=a+(e-a)*k/n;q.lamina(s-.045,s+.045,verh0,nizParapeta(s),.15,0x92968b,'solid')}
   q.lamina(a,e,8.15,8.24,.15,0x92968b,'solid')
  }
 }
 steklo(polosa[0],bashnya[0]-.2)
 steklo(bashnya[1]+.2,pravoe[0])

 // Левая часть: бежевая облицовка и небольшие окна над арками.
 tira(0,polosa[0],0,nizParapeta,.10,KV_BEZH)
 const aw=arki[1]-arki[0],A=t=>arki[0]+aw*t
 const okno=(c,w,y0,y1)=>{
  if(!daleko)q.lamina(c-w/2-.10,c+w/2+.10,y0-.10,y1+.10,.16,KV_BEZH_T,'solid')
  q.lamina(c-w/2,c+w/2,y0,y1,.22,KV_STEKLO,'solid')
 }
 okno(A(.165),aw*.15,5.65,8.35)
 okno(A(.815),aw*.15,5.65,8.35)
 // Пилястры и две гладкие многоугольные арки.
 const arka=(a,e)=>{
  const w=e-a,c=(a+e)/2,spring=3.05,rise=1.95
  const n=detalle?14:daleko?8:10
  for(let k=0;k<n;k++){
   const t0=Math.PI-Math.PI*k/n,t1=Math.PI-Math.PI*(k+1)/n
   const u=k===0?a:c+w/2*Math.cos(t0),v=k===n-1?e:c+w/2*Math.cos(t1)
   const yu=spring+rise*Math.sin(t0),yv=spring+rise*Math.sin(t1)
   b.face('solid',[P(u,0,.18),P(v,0,.18),P(v,yv,.18),P(u,yu,.18)],KV_ARKA)
  }
 }
 arka(A(.04),A(.29))
 arka(A(.69),A(.94))
 q.lamina(A(.405),A(.575),0,8.35,.18,KV_JELS,'solid')
 for(const [a,e] of [[A(.005),A(.04)],[A(.29),A(.405)],[A(.575),A(.69)],[A(.94),A(.995)]]){
  if(daleko)q.lamina(a,e,0,5.25,.16,KV_BEZH_T,'solid')
  else q.pieza(a,e,0,5.25,.10,.38,KV_BEZH,'solid')
 }

 // Правое крыло: три арки под коричневым поясом и вертикальные тёмные переплёты.
 {
  const a=pravoe[0],e=X(.99), konec=e-2.2
  const n=3,w=(konec-a)/n
  steklo(a,konec)
  tira(konec,L,0,nizParapeta,.10,KV_BEZH)
  tira(a,konec,0,5.35,.13,0xb8956c)
  for(let i=0;i<n;i++){
   const c=a+w*(i+.5),rw=w*.68
   arka(c-rw/2,c+rw/2)
  }
  for(let i=0;i<=n;i++){
   const c=a+w*i
   const c0=Math.max(a,c-.32),c1=Math.min(konec,c+.32)
   if(daleko)q.lamina(c0,c1,0,5.35,.20,KV_BEZH_T,'solid')
   else q.pieza(c0,c1,0,5.35,.13,.36,KV_BEZH_T,'solid')
   const d=Math.min(konec-.15,Math.max(a+.15,c))
   q.lamina(d-.11,d+.11,5.35,nizParapeta(d),.17,KV_TEMNY,'solid')
  }
 }

 // Башенка: бежевая, два ряда по три узких окна.
 tira(bashnya[0],bashnya[1],verh0-.1,nizParapeta,.06,KV_BEZH)
 {
  const w=bashnya[1]-bashnya[0],cols=3,ow=w*.15
  for(let k=0;k<cols;k++){
   const c=bashnya[0]+w*(k+.5)/cols
   for(const [y0,y1] of [[5.55,7.65],[8.65,10.85]]){
    q.lamina(c-ow/2-.08,c+ow/2+.08,y0-.08,y1+.08,.11,KV_RAMA,'solid')
    q.lamina(c-ow/2,c+ow/2,y0,y1,.16,KV_STEKLO,'solid')
   }
  }
 }

 // Волнистый парапет объёмом: лицо, верх, задняя сторона и торцы.
 tira(0,L,nizParapeta,top,.26,0xd2bd9c)
 for(let k=0;k<cortes.length-1;k++){
  const u=cortes[k],v=cortes[k+1]
  if(v-u<.005)continue
  b.face('solid',[P(u,top(u),.26),P(v,top(v),.26),P(v,top(v),-.35),P(u,top(u),-.35)],KV_BEZH_T)
  b.face('solid',[P(v,H,-.35),P(u,H,-.35),P(u,top(u),-.35),P(v,top(v),-.35)],KV_BEZH)
 }
 b.face('solid',[P(0,H,-.35),P(0,H,.26),P(0,top(0),.26),P(0,top(0),-.35)],KV_BEZH_T)
 b.face('solid',[P(L,H,.26),P(L,H,-.35),P(L,top(L),-.35),P(L,top(L),.26)],KV_BEZH_T)

 // Вход напротив точки доступа: светлая рама и стеклянные створки.
 const sv=Math.max(0,Math.min(L,f.s(KV_VHOD[0],KV_VHOD[1])))
 const d0=sv-1.7,d1=sv+1.7
 // Нижний ярус: витрины, разделённые входом.
 for(const [a,e] of [[polosa[0],d0-.18],[d1+.18,pravoe[0]]]){
  q.lamina(a,e,.55,4.05,.08,KV_NIZ,'solid')
  if(detalle){
   const n=Math.max(1,Math.round((e-a)/3.0))
   for(let k=1;k<n;k++){const s=a+(e-a)*k/n;q.lamina(s-.04,s+.04,.55,4.05,.12,0x778380,'solid')}
  }
 }
 q.lamina(d0-.18,d1+.18,.0,3.55,.16,KV_RAMA,'solid')
 q.lamina(d0,d1,.05,3.35,.22,KV_DVER,'solid')
 q.lamina(sv-.06,sv+.06,.05,3.35,.27,KV_RAMA,'solid')

 // Два полосатых козырька: слева от центра и справа под вывеской.
 const polosaty=([a,e],dep,y0,y1)=>{
  q.pieza(a,e,y0,y1,.05,dep,KV_POLOSA,'solid',true)
  const n=Math.max(2,Math.round((e-a)/1.9))
  for(let k=0;k<n;k+=2){
   const s0=a+(e-a)*k/n,s1=a+(e-a)*(k+1)/n
   q.lamina(s0,s1,y0+.16,y1-.16,dep+.045,KV_TEMNY,'solid')
   b.face('solid',[P(s0,y1+.025,dep),P(s1,y1+.025,dep),P(s1,y1+.025,.05),P(s0,y1+.025,.05)],KV_TEMNY)
  }
  if(!daleko)for(const s of [a+.3,e-.3])q.pieza(s-.19,s+.19,.0,y0+.05,dep-.48,dep-.10,0x6b4933,'solid')
 }
 polosaty(polosa,3.0,3.55,5.15)
 polosaty(polosa2,2.2,3.45,4.65)
 // Белый навес над входом.
 {
  const [a,e]=bely,dep=2.6
  q.pieza(a,e,3.45,4.05,.05,dep,KV_BELY,'solid',true)
  q.lamina(a,e,3.25,3.45,dep-.06,0xd5d3cb,'solid')
  if(detalle)for(const s of [a+.4,d0-.8,d1+.8,e-.4])q.pieza(s-.08,s+.08,.0,3.5,dep-.4,dep-.24,0x8d8a82,'solid')
 }
 // Вывеска «Квазар» со звёздами: на стекле сразу справа от башенки.
 {
  const [a,e]=znak
  const w=Math.min(16.5,e-a-2),h=w*ATLAS.kvazar[3]/ATLAS.kvazar[2]
  const c=a+.8+w/2
  q.letrero(c-w/2,c+w/2,5.35,5.35+h,.23,ATLAS.kvazar)
 }
}

// ---------- Bayanmall, проспект Назарбаева, 36 (2090830955, OSM way 390830955) ----------
// Главный фасад смотрит на восток, на площадь с фонтаном и проспект Назарбаева.
// s идёт с юга на север: слева направо для зрителя с площади.
// Слева скруглённый юго-восточный угол, затем две ленты остекления на подиуме,
// широкая лестница и вход у узла OSM 6622552606, справа белый рельеф.
const ALTO_BAYAN=10.2
const BY_SVET=0xe6e4de,BY_SERY=0xd3d5d3,BY_SERY_T=0xb5bbbd,BY_STEKLO=0x8fb4c4,BY_STEKLO_N=0x7ea6b8
const BY_RAMA=0xf2f1ec,BY_STEP=0xcfc8ba,BY_STEP_T=0xb3aa9c,BY_DVER=0x5d7f8e,BY_REL=0xf4f3ef,BY_COKOL=0x8f8a84
const BY_KAMEN=0xe0dacb,BY_PERILA=0x343638,BY_POD=1.65
const BY_OSM_VHOD=[41757.29,40669.58]

function bayanmall(b,id,ring,nivel){
 const fuera=contorno(ring,FUERA),F=fachadas(fuera),H=ALTO_BAYAN
 letreros()
 techo(b,fuera,H,0xb9bab6)
 for(const f of F){
  const q=pincel(b,f)
  q.lamina(0,f.L,BAJO,H,0,BY_SVET,'solid')
  q.lamina(0,f.L,BAJO,.45,.06,BY_COKOL,'solid')
 }
 fachadaBayan(b,F,H,nivel,false)
}

function fachadaBayan(b,F,H,nivel,daleko){
 const detalle=nivel===2&&!daleko
 const vost=F.filter(f=>f.nx>.9&&f.L>8)
 if(!vost.length)return
 const koncy=vost.flatMap(f=>[f.p(0,0),f.p(f.L,0)])
 const yug=koncy.reduce((a,e)=>e[2]>a[2]?e:a),sever=koncy.reduce((a,e)=>e[2]<a[2]?e:a)
 const L=Math.hypot(sever[0]-yug[0],sever[2]-yug[2])
 const ux=(sever[0]-yug[0])/L,uz=(sever[2]-yug[2])/L
 const f={L,nx:-uz,nz:ux,
  s:(x,z)=>(x-yug[0])*ux+(z-yug[2])*uz,
  p:(s,y,d=0)=>[yug[0]+ux*s-uz*d,y,yug[2]+uz*s+ux*d]}
 const P=f.p,q=pincel(b,f)

 // Грань с заданным направлением наружу.
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const gran=(pts,c,n)=>{
  let nn=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))
  if(Math.hypot(...nn)<1e-8&&pts.length>3)nn=cross(sub(pts[2],pts[0]),sub(pts[3],pts[0]))
  b.face('solid',dot(nn,n)<0?pts.slice().reverse():pts,c)
 }
 const balk=(a,e,r,c)=>{
  const v=sub(e,a),len=Math.hypot(...v)
  if(len<.001)return
  const t=v.map(x=>x/len)
  let s=cross(t,Math.abs(t[1])>.9?[f.nx,0,f.nz]:[0,1,0])
  const sl=Math.hypot(...s);s=s.map(x=>x/sl)
  const w=cross(t,s)
  const ug=[
   [1,1],[-1,1],[-1,-1],[1,-1]
  ].map(([i,j])=>[0,1,2].map(k=>(s[k]*i+w[k]*j)*r))
  for(let k=0;k<4;k++){
   const o=ug[k],z=ug[(k+1)%4]
   gran([a.map((x,i)=>x+o[i]),e.map((x,i)=>x+o[i]),e.map((x,i)=>x+z[i]),a.map((x,i)=>x+z[i])],c,
    [0,1,2].map(i=>o[i]+z[i]))
  }
 }
 const vpravo=[ux,0,uz],vlevo=[-ux,0,uz],naruzhu=[f.nx,0,f.nz],vverh=[0,1,0]

 // Скруглённый угол огибает юго-восточный угол здания и плавно соединяется с фасадом.
 const cu=3.2,cd=-2.6,ru=4.6,rd=4.3
 let nachalo=0
 {
  const aSouth=2*Math.PI-Math.acos((0-cu)/ru)
  const aEast=Math.asin((0-cd)/rd)
  const n=detalle?20:daleko?10:14
  const tochka=(t,extra=0)=>{
   const a=aSouth+(aEast-aSouth)*t
   const u=cu+(ru+extra)*Math.cos(a),d=cd+(rd+extra)*Math.sin(a)
   return [u,d]
  }
  // Верх плавно поднимается с южной стены, проходит через угол и сходит к кровле главного фасада.
  const verh=t=>H+.03+1.05*Math.pow(Math.sin(Math.PI*Math.pow(t,.82)),1.35)
  const W=(t,y,extra=0)=>{const [u,d]=tochka(t,extra);return P(u,y,d)}
  nachalo=tochka(1)[0]
  for(let k=0;k<n;k++){
   const t0=k/n,t1=(k+1)/n
   const mid=(aSouth+(aEast-aSouth)*(t0+t1)/2)
   const mu=Math.cos(mid)/ru,md=Math.sin(mid)/rd
   const nrm=[ux*mu+f.nx*md,0,uz*mu+f.nz*md]
   const h0=verh(t0),h1=verh(t1)
   gran([W(t0,BAJO),W(t1,BAJO),W(t1,h1),W(t0,h0)],BY_SERY,nrm)
   // Крышка от наружного края к углу основной кровли.
   gran([P(0,H,0),W(t0,h0),W(t1,h1)],BY_SERY,vverh)
   for(const y of [1.65,3.35,5.05,6.75,8.45]){
    if(h0>y+.12&&h1>y+.12)gran([W(t0,y,.025),W(t1,y,.025),W(t1,y+.08,.025),W(t0,y+.08,.025)],BY_SERY_T,nrm)
   }
   // Светлая полоса по плавному верхнему краю.
   gran([W(t0,h0-.22,.03),W(t1,h1-.22,.03),W(t1,h1,.03),W(t0,h0,.03)],BY_RAMA,nrm)
  }
 }

 const sv=f.s(BY_OSM_VHOD[0],BY_OSM_VHOD[1])
 const dw=2.2
 const relC=Math.min(L-4,sv+13.4),relA=relC-1.7,relE=relC+1.7
 const gl0=nachalo+.25,gl1=L-.4
 const n0=BY_POD+.12,n1=4.85,v0=5.85,v1=8.95

 const kuski=(y0,y1,c,razryvy)=>{
  const rr=razryvy.slice().sort((p,e)=>p[0]-e[0])
  const chasti=[]
  let a=gl0
  for(const [r0,r1] of rr){chasti.push([a,Math.min(r0,gl1)]);a=Math.max(a,r1)}
  chasti.push([a,gl1])
  for(const [a0,e0] of chasti){
   if(e0-a0<.5)continue
   q.lamina(a0,e0,y0,y1,.08,c,'solid')
   // Белые импосты делят каждую ленту на равные панели.
   const n=Math.max(1,Math.round((e0-a0)/1.8))
   for(let k=0;k<=n;k++){
    const s=a0+(e0-a0)*k/n
    const s0=k===0?s:s-.055,s1=k===n?s:s+.055
    if(daleko&&k%2===1&&k!==n)continue
    q.lamina(s0,s1,y0,y1,.14,BY_RAMA,'solid')
   }
   q.lamina(a0,e0,y0,y0+.1,.15,BY_RAMA,'solid')
   q.lamina(a0,e0,y1-.1,y1,.15,BY_RAMA,'solid')
  }
 }
 kuski(n0,n1,BY_STEKLO_N,[[sv-dw-.2,sv+dw+.2],[relA-.15,relE+.15]])
 kuski(v0,v1,BY_STEKLO,[[relA-.15,relE+.15]])
 q.lamina(nachalo,L,n1,v0,.1,BY_SVET,'solid')
 q.lamina(nachalo,L,v1,H,.08,BY_SVET,'solid')
 q.lamina(nachalo,L,H-.28,H,.14,BY_RAMA,'solid')

 // Бордовая надпись между лентами.
 {const bw=Math.min(relA-gl0-1.5,14.5),bc=(gl0+relA)/2;q.letrero(bc-bw/2,bc+bw/2,v0-.88,v0-.12,.18,ATLAS.bayanLenta)}

 // Вход на уровне подиума.
 q.lamina(sv-dw-.2,sv+dw+.2,BY_POD,n1,.16,BY_RAMA,'solid')
 q.lamina(sv-dw,sv+dw,BY_POD,n1-.2,.22,BY_DVER,'solid')
 q.lamina(sv-.055,sv+.055,BY_POD,n1-.2,.26,BY_RAMA,'solid')
 q.lamina(sv-dw,sv+dw,n1-.65,n1-.55,.26,BY_RAMA,'solid')

 // Подиум со светлым каменным фасадом.
 const pod0=Math.max(0,nachalo-.4),pod1=L-.25,DL=2.05
 q.pieza(pod0,pod1,BAJO,BY_POD,0,DL,BY_KAMEN,'solid')
 q.pieza(pod0,pod1,BY_POD-.12,BY_POD+.02,0,DL+.08,BY_RAMA,'solid')
 if(!daleko){
  for(let s=pod0+2.4;s<pod1-.5;s+=2.4)q.lamina(s-.025,s+.025,.05,BY_POD-.14,DL+.025,0xbdb5a5,'solid')
 }

 // Широкая лестница к входу.
 const sa=Math.max(gl0,sv-6.6),se=Math.min(relA-.5,sv+11.0)
 const steps=detalle?9:daleko?4:6
 const T=detalle?.42:(9*.42)/steps
 const depth=(steps-1)*T
 for(let k=1;k<steps;k++){
  // k=1 — верхняя ступень рядом с площадкой.
  const y=BY_POD*(steps-k)/steps
  const d0=DL+(k-1)*T,d1=DL+k*T
  const prev=BY_POD*(steps-k+1)/steps
  gran([P(sa,y,d0),P(se,y,d0),P(se,y,d1),P(sa,y,d1)],BY_STEP,vverh)
  gran([P(sa,y,d0),P(se,y,d0),P(se,prev,d0),P(sa,prev,d0)],BY_STEP_T,naruzhu)
  gran([P(sa,BAJO,d0),P(sa,BAJO,d1),P(sa,y,d1),P(sa,y,d0)],BY_KAMEN,vlevo)
  gran([P(se,BAJO,d0),P(se,BAJO,d1),P(se,y,d1),P(se,y,d0)],BY_KAMEN,vpravo)
 }
 {
  const y=BY_POD/steps,d=DL+depth
  gran([P(sa,BAJO,d),P(se,BAJO,d),P(se,y,d),P(sa,y,d)],BY_STEP_T,naruzhu)
 }

 // Тёмные перила по краям лестницы и вдоль подиума.
 const verhD=DL,nizD=DL+depth
 for(const s of [sa-.1,se+.1]){
  const a=P(s,BY_POD+1.0,verhD),e=P(s,1.0,nizD)
  balk(a,e,.065,BY_PERILA)
  if(!daleko)balk(P(s,BY_POD+.5,verhD),P(s,.5,nizD),.04,BY_PERILA)
  const posts=daleko?2:5
  for(let k=0;k<posts;k++){
   const t=k/(posts-1),d=verhD+(nizD-verhD)*t,y=BY_POD*(1-t)
   balk(P(s,y,d),P(s,y+1.0,d),.05,BY_PERILA)
  }
 }
 for(const [a,e] of [[pod0+.15,sa-.1],[se+.1,pod1-.15]]){
  if(e-a<.6)continue
  balk(P(a,BY_POD+1,DL-.08),P(e,BY_POD+1,DL-.08),.06,BY_PERILA)
  if(!daleko)balk(P(a,BY_POD+.48,DL-.08),P(e,BY_POD+.48,DL-.08),.035,BY_PERILA)
  const n=Math.max(1,Math.round((e-a)/(daleko?6:3.2)))
  for(let k=0;k<=n;k++){
   const s=a+(e-a)*k/n
   balk(P(s,BY_POD,DL-.08),P(s,BY_POD+1,DL-.08),.045,BY_PERILA)
  }
 }

 // Белый рельеф с выступающими вертикальными фигурами.
 {
  q.pieza(relA,relE,BY_POD,H-.45,.08,.38,BY_REL,'solid')
  const figury=[
   [-1.18,.38,2.15,6.9,.62],
   [-.68,.46,3.0,8.55,.78],
   [-.12,.52,2.35,9.05,.9],
   [.5,.42,3.55,8.25,.74],
   [1.02,.34,2.7,7.35,.6]
  ]
  for(const [o,w,y0,y1,d] of figury)
   q.pieza(relC+o-w/2,relC+o+w/2,y0,y1,.36,d,o>-.3&&o<.3?0xffffff:0xe9e6dc,'solid')
  if(!daleko){
   // Наклонные складки соединяют вертикальные элементы.
   balk(P(relC-1.05,5.1,.66),P(relC-.1,7.65,.94),.16,0xffffff)
   balk(P(relC+.05,4.25,.92),P(relC+1.05,6.25,.65),.14,0xffffff)
   balk(P(relC-.65,3.25,.72),P(relC+.48,3.8,.72),.13,0xffffff)
   q.pieza(relA-.12,relE+.12,H-.55,H-.25,.06,.55,BY_RAMA,'solid')
  }
 }

 // Щит «Баян MALL» на крыше.
 {
  const w=11.4,h=w*ATLAS.bayan[3]/ATLAS.bayan[2]
  const c=Math.max(gl0+w/2,sv+2.0)
  const y0=H+.2
  q.pieza(c-w/2-.12,c+w/2+.12,y0-.1,y0+h+.12,-.2,.2,0xdeded8,'solid',true)
  q.letrero(c-w/2,c+w/2,y0,y0+h,.25,ATLAS.bayan)
  if(!daleko)for(const s of [c-w*.32,c+w*.32])q.pieza(s-.07,s+.07,H-.15,y0,-.1,.1,0xb0b0aa,'solid')
 }
}

export function dibujarCentro(b,id,ring,nivel){
 const modelo={azul,bronce,batyr,greenwich,tulpar,artur,kvazar,bayanmall}[FACHADA[id]]
 if(!modelo||ring.length<3)return false
 modelo(b,id,ring,nivel)
 return true
}

// Средний и дальний вид: стены цвета главного фасада, крыша и одна вывеска.
export function dibujarCentroLejos(b,id,ring,nivel){
 if(!centroPropio(id)||ring.length<3||nivel>=2)return false
 if(id===BATYR||id===GREENWICH||id===TULPAR||id===ARTUR||id===KVAZAR||id===BAYANMALL)return lejosMall(b,id,ring)
 const bronce=id===TSUM,H=bronce?18.4:16.4,color=bronce?0x5e4636:0x27509a
 const cont=contorno(ring,FUERA),F=fachadas(cont)
 techo(b,cont,H,bronce?0x7d8083:0x85898c)
 for(const f of F)pincel(b,f).lamina(0,f.L,BAJO,H,0,color)
 if(bronce){
  const oeste=hacia(F,-1,0)
  if(oeste){
   letreros()
   const s=(3+oeste.L-9.5)/2,w=Math.min(22,oeste.L-4),h=w*ATLAS.tsum[3]/ATLAS.tsum[2]
   pincel(b,oeste).letrero(s-w/2,s+w/2,12.3-h/2,12.3+h/2,.2,ATLAS.tsum)
  }
 }
 return true
}

// Батыр молл и Greenwich вдали: стены цвета фасада и крупные надписи на западной стороне (к пруду).
function lejosMall(b,id,ring){
 const batyr=id===BATYR,H=batyr?ALTO_BATYR:id===TULPAR?ALTO_TULPAR:id===ARTUR?ALTO_ARTUR:id===KVAZAR?ALTO_KVAZAR:id===BAYANMALL?ALTO_BAYAN:ALTO_GREEN
 const cont=contorno(ring,FUERA),F=fachadas(cont)
 letreros()
 techo(b,cont,H,0x8d9094)
 for(const f of F)pincel(b,f).lamina(0,f.L,BAJO,H,0,batyr?ROJO:id===TULPAR?TULPAR_GRIS:id===ARTUR?ARTUR_GRIS:id===KVAZAR?KV_BEZH:id===BAYANMALL?BY_SVET:VERDE,'solid')
 if(batyr)zapadBatyr(b,F,H,0,true)
 else if(id===ARTUR)fachadaArtur(b,F,H,0,true)
 else if(id===KVAZAR)fachadaKvazar(b,F,H,0,true)
 else if(id===BAYANMALL)fachadaBayan(b,F,H,0,true)
 else if(id===GREENWICH){
  const oeste=hacia(F,-1,0)
  if(oeste)fachadaGreenwich(b,oeste,H,0,true)
 }else{
  fachadaTulpar(b,F,H,0,true)
 }
 return true
}
