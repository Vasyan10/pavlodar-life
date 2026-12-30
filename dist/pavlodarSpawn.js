// Здания у точки появления в Павлодаре, сделанные по фотографиям улицы.
// Фото служат только образцом: вывески нарисованы здесь на canvas.
// Модуль заменяет типовую коробку здания своей моделью по полному id OSM.
import {T,mats,addMat} from './render.js'

export const CITY_CENTRE=2005206128
const PROPIOS=new Set([CITY_CENTRE])
export const propioSpawn=id=>PROPIOS.has(id)

const BAJO=-.4

// ---------- вывески ----------
// Атлас 2048×1024. Прямоугольники в пикселях.
const A={}
function lienzoLetreros(){
 const c=document.createElement('canvas');c.width=2048;c.height=1664
 const g=c.getContext('2d')
 g.clearRect(0,0,2048,1664)
 const texto=(t,x,y,font,color,extra={})=>{
  g.save();g.font=font;g.fillStyle=color;g.textBaseline='middle';g.textAlign=extra.align||'left'
  if(extra.spacing)g.letterSpacing=extra.spacing
  if(extra.stroke){g.lineWidth=extra.stroke[1];g.strokeStyle=extra.stroke[0];g.lineJoin='round';g.strokeText(t,x,y)}
  g.fillText(t,x,y);g.restore()
 }
 // DNS: красные объёмные буквы.
 A.dns=[16,16,760,250]
 g.save();g.translate(0,0)
 for(let k=10;k>=1;k--)texto('DNS',60+k*2.2,140+k*2.2,'900 210px Arial, sans-serif','#7a0d0d')
 texto('DNS',60,140,'900 210px Arial, sans-serif','#e2231a',{stroke:['#ff5a4a',4]})
 g.restore()
 // Экран DNS: тёмно-синий фон и яркая абстрактная фигура.
 A.pantalla=[800,16,520,760]
 {
  const [x,y,w,h]=A.pantalla
  const grd=g.createLinearGradient(x,y,x+w,y+h);grd.addColorStop(0,'#0b2a6b');grd.addColorStop(.5,'#123d8f');grd.addColorStop(1,'#071a45')
  g.fillStyle=grd;g.fillRect(x,y,w,h)
  const cols=['#f2c230','#e8453c','#3fbf6a','#f07ac0','#f5f1e6','#39a7e0']
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
  for(let i=0;i<26;i++){
   g.fillStyle=cols[i%cols.length];g.globalAlpha=.85
   g.save();g.translate(x+w*(.2+.6*((i*37)%100)/100),y+h*(.15+.7*((i*53)%100)/100));g.rotate(i*.7)
   g.fillRect(-30-i%4*12,-12,60+i%5*14,24);g.restore()
  }
  g.globalAlpha=1
  g.fillStyle='#f4d35e';g.beginPath();g.arc(x+w*.55,y+h*.36,95,0,Math.PI*2);g.fill()
  g.fillStyle='#1d2b4f';g.beginPath();g.arc(x+w*.55,y+h*.36,60,0,Math.PI*2);g.fill()
  g.fillStyle='#e8453c';g.fillRect(x+w*.2,y+h*.62,w*.6,40)
  g.restore()
  texto('pavlodar',x+30,y+h-40,'bold 44px Arial','#ffffff')
 }
 // FIX price: зелёная вывеска.
 A.fix=[16,290,760,150]
 {
  const [x,y,w,h]=A.fix
  g.fillStyle='#1f9a3c';g.fillRect(x,y,w,h)
  // Надпись по центру плашки с полями.
  g.font='900 100px Arial';const wF=g.measureText('FIX').width
  g.font='bold 76px Arial';const wP=g.measureText('price').width
  const x0=x+(w-90-(wF+30+wP))/2
  texto('FIX',x0,y+h/2,'900 100px Arial','#ffffff')
  texto('price',x0+wF+30,y+h/2+6,'bold 76px Arial','#ffffff')
  g.fillStyle='#ffffff'
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){g.beginPath();g.arc(x+w-70+i*22,y+40+j*32,6,0,Math.PI*2);g.fill()}
 }
 // YAYA PARK: разноцветные объёмные буквы.
 A.yaya=[16,1040,1100,250]
 {
  g.fillStyle='#23272b';g.fillRect(16,1040,1100,250)
  // Буквы подгоняются по ширине плашки с полями, чтобы последняя K не обрезалась.
  const letras=[...'YAYA PARK'],cols=['#2f6fd6','#f2c21a','#e0342b','#3fae49','#ffffff','#f08a1e','#2f9fd6','#d63f8f','#f2c21a']
  const [yx,yy,yw,yh]=A.yaya
  const ширина=t=>{g.font='900 '+t+'px Arial, sans-serif';let w=0;for(const l of letras)w+=l===' '?t*.35:g.measureText(l).width+t*.05;return w+t*.1}
  let tam=170
  while(tam>40&&ширина(tam)>yw*.86)tam-=4
  g.font='900 '+tam+'px Arial, sans-serif';g.textBaseline='middle'
  let x=yx+(yw-ширина(tam))/2
  const cy=yy+yh/2
  letras.forEach((l,i)=>{
   if(l===' '){x+=tam*.35;return}
   for(let k=8;k>=1;k--){g.fillStyle='#3a3a3a';g.fillText(l,x+k*1.6,cy+k*1.8)}
   g.fillStyle=cols[i];g.fillText(l,x,cy)
   x+=g.measureText(l).width+tam*.05
  })
 }
 // CITY C CENTRE: белые буквы, между словами круглый знак.
 // Ниже YAYA PARK: на y 730–980 прямоугольник заходил на низ экрана DNS (A.pantalla, до y 776),
 // и над CENTRE была синяя полоса.
 A.city=[16,1310,1300,250]
 {
  g.font='700 150px Arial, sans-serif';g.textBaseline='middle';g.fillStyle='#ffffff'
  g.letterSpacing='6px'
  g.fillText('CITY',40,1435)
  const wC=g.measureText('CITY').width
  const cx=40+wC+120,cy=1435
  g.lineWidth=12;g.strokeStyle='#ffffff';g.beginPath();g.arc(cx,cy,72,Math.PI*.25,Math.PI*1.75);g.stroke()
  g.beginPath();g.arc(cx+10,cy,34,Math.PI*.3,Math.PI*1.7);g.stroke()
  g.fillText('CENTRE',cx+120,1435)
  g.letterSpacing='0px'
 }
 // Ламели: вертикальные коричневые полосы.
 A.lamas=[1360,16,660,480]
 {
  const [x,y,w,h]=A.lamas,cols=['#6b4a33','#8a6244','#4e3526','#9a7050','#5c3f2c','#7a563c','#3f2c20']
  for(let i=0,xx=x;xx<x+w;i++){const ww=10+(i*7)%16;g.fillStyle=cols[i%cols.length];g.fillRect(xx,y,ww,h);xx+=ww}
 }
 // Серый камень цоколя.
 A.piedra=[1360,520,660,480]
 {
  const [x,y,w,h]=A.piedra
  g.fillStyle='#8d8f90';g.fillRect(x,y,w,h)
  for(let r=0;r<8;r++)for(let k=0;k<6;k++){
   const xx=x+k*110+(r%2)*55,yy=y+r*60
   g.fillStyle=['#9a9b9b','#848687','#939595','#7d7f80'][(r*3+k)%4];g.fillRect(xx+2,yy+2,106,56)
  }
 }
 return c
}
function materialLetreros(){
 if(mats.spawnLetreros)return
 if(typeof document==='undefined')return
 const c=lienzoLetreros(),t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 mats.spawnLetreros=new T.MeshPhongMaterial({map:t,vertexColors:true,side:T.DoubleSide,specular:0x111111,transparent:true,alphaTest:.35})
 mats.spawnLuz=new T.MeshBasicMaterial({map:t,vertexColors:true,side:T.DoubleSide,transparent:true,alphaTest:.35})
}
function uv(rect,espejo=false){
 const [x,y,w,h]=rect,u0=x/2048,u1=(x+w)/2048,v1=1-y/1664,v0=1-(y+h)/1664
 // порядок вершин: низ-начало, верх-начало, верх-конец, низ-конец
 return espejo?[u1,v0,u1,v1,u0,v1,u0,v0]:[u0,v0,u0,v1,u1,v1,u1,v0]
}

// ---------- геометрия ----------
function area(r){let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2}
function marco(r,i,ccw){
 const [x,z]=r[i],[X,Z]=r[(i+1)%r.length],L=Math.hypot(X-x,Z-z),u=(X-x)/L,v=(Z-z)/L
 // Наружу: для обхода против часовой стрелки справа от направления ребра.
 const nx=ccw?v:-v,nz=ccw?-u:u
 return {x,z,L,u,v,nx,nz,p:(s,y,d=0)=>[x+u*s+nx*d,y,z+v*s+nz*d]}
}
// Вертикальная панель на ребре. Начало отсчёта s — от точки i.
function panel(b,f,a,e,y0,y1,d,color,mat='cement',uvs){
 if(e-a<.02||y1-y0<.02)return
 const P=f.p
 const q=[P(a,y0,d),P(a,y1,d),P(e,y1,d),P(e,y0,d)]
 // Нормаль должна смотреть наружу.
 const A=q[0],B=q[1],C=q[2]
 const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2]
 const nx=uy*vz-uz*vy,nz=ux*vy-uy*vx
 const fuera=nx*f.nx+nz*f.nz>=0
 b.face(mat,fuera?q:q.slice().reverse(),color,uvs?(fuera?uvs:uvs):undefined)
}
function letrero(b,f,a,e,y0,y1,d,rect,luz=false){
 const P=f.p
 let q=[P(a,y0,d),P(a,y1,d),P(e,y1,d),P(e,y0,d)]
 const A=q[0],B=q[1],C=q[2]
 const nx=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),nz=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])
 const fuera=nx*f.nx+nz*f.nz>=0
 // Если порядок вершин развёрнут, зеркалим u, чтобы текст читался.
 // Ребро идёт так, что s растёт влево для смотрящего снаружи: зеркалим.
 let uvs
 if(!fuera){q=q.slice().reverse();uvs=uv(rect)}
 else uvs=uv(rect,true)
 // Надпись должна идти слева направо для смотрящего снаружи: проверим направление s.
 b.face(luz?'spawnLuz':'spawnLetreros',q,0xffffff,uvs)
}
function cajaEje(b,f,s,y,d,ancho,alto,prof,color,mat='solid'){
 const P=f.p
 const c=(ds,dy,dd)=>P(s+ds,y+dy,d+dd)
 const a0=-ancho/2,a1=ancho/2,h0=-alto/2,h1=alto/2,p0=-prof/2,p1=prof/2
 const v=[c(a0,h0,p1),c(a1,h0,p1),c(a1,h1,p1),c(a0,h1,p1),c(a0,h0,p0),c(a1,h0,p0),c(a1,h1,p0),c(a0,h1,p0)]
 const caras=[[0,1,2,3],[5,4,7,6],[1,5,6,2],[4,0,3,7],[3,2,6,7],[4,5,1,0]]
 for(const k of caras)b.face(mat,k.map(i=>v[i]),color)
}
function techo(b,r,y,color){
 const pts=r.map(([x,z])=>new T.Vector2(x,z)),tris=T.ShapeUtils.triangulateShape(pts,[])
 const ccw=area(r)>0
 for(const t of tris){const q=t.map(i=>[r[i][0],y,r[i][1]]);b.face('cement',ccw?q.reverse():q,color)}
}

// ---------- City Centre ----------
const GRIS=0xdfe1e2,GRIS_T=0xcfd2d4,BLANCO=0xe9e9e6,VIDRIO=0x2a3a48,MARCO=0x2b2f33,PIEDRA=0x8d8f90

function muroLiso(b,f,alto,color=GRIS,mat='solid'){
 panel(b,f,0,f.L,BAJO,alto,0,color,mat)
}

function cityCentre(b,ring,nivel){
 materialLetreros()
 const ccw=area(ring)>0
 const F=ring.map((_,i)=>marco(ring,i,ccw))
 const detalle=nivel===2
 const H=13.6,HC=15.4,HR=12.8
 techo(b,ring,H,0x9a9c9e)
 // Ребро 5: северная часть восточного фасада — блок DNS и скруглённый объём YAYA PARK.
 // Ребро 3: южная часть — стеклянный фасад CITY CENTRE и стеклянный куб.
 const e5=F[5],e3=F[3],e4=F[4]
 // --- DNS: северный конец ребра 5 (конец ребра — север) ---
 {
  const f=e5,L=f.L
  const sD=L-10.5 // начало блока DNS
  muroLiso(b,f,H)
  // тёмная вертикальная полоса остекления у северного края
  panel(b,f,L-2.2,L-.3,BAJO,H-.6,.04,VIDRIO,'glass')
  // экран
  panel(b,f,sD+1.2,L-3.0,4.6,11.6,.06,0x111a2e,'solid')
  if(mats.spawnLetreros)letrero(b,f,sD+1.4,L-3.2,4.8,11.4,.09,A.pantalla,true)
  // FIX price
  if(mats.spawnLetreros)letrero(b,f,sD+1.2,L-3.0,3.0,4.3,.09,A.fix)
  // серая нижняя часть под экраном
  panel(b,f,sD+.6,L-2.4,BAJO,2.9,.05,0xd5d7d8,'solid')
  // рамка светло-серая по краям уже есть как стена; верхняя перемычка
  panel(b,f,sD,L,11.8,H,.05,0xe6e8e9,'solid')
  if(mats.spawnLetreros)letrero(b,f,sD+1.6,L-3.4,H-.1,H+2.3,.12,A.dns)
  // --- YAYA PARK: южная часть ребра 5, скруглённая ---
  const N=detalle?14:6
  const s0=.2,s1=sD-.1,bulge=2.4
  const arco=t=>{const s=s0+(s1-s0)*t;return [s,bulge*Math.sin(Math.PI*t)]}
  const curva=(t0,t1,y0,y1,dd,color,mat)=>{
   const [sa,da]=arco(t0),[se,de]=arco(t1)
   const P=f.p
   let q=[P(sa,y0,da+dd),P(sa,y1,da+dd),P(se,y1,de+dd),P(se,y0,de+dd)]
   b.face(mat,q,color)
   // обратная сторона не нужна: дуга выпуклая наружу
  }
  // закрыть стену за дугой не нужно: дуга стоит перед стеной, торцы закрываем
  for(let k=0;k<N;k++){
   const t0=k/N,t1=(k+1)/N
   curva(t0,t1,BAJO,HR,.0,GRIS,'cement')
   // два пояса окон
   curva(t0,t1,4.3,7.3,.05,0x6d7c84,'glass')
   curva(t0,t1,8.2,11.2,.05,0x6d7c84,'glass')
   // первый этаж: стекло между колоннами
   curva(t0,t1,.3,3.6,.05,0x3b4a52,'glass')
  }
  // пояса перекрытий
  for(let k=0;k<N;k++){
   const t0=k/N,t1=(k+1)/N
   curva(t0,t1,3.6,4.3,.12,GRIS_T,'cement')
   curva(t0,t1,7.3,8.2,.12,BLANCO,'cement')
   curva(t0,t1,11.2,HR,.12,GRIS,'cement')
  }
  // крыша дуги
  for(let k=0;k<N;k++){
   const [sa,da]=arco(k/N),[se,de]=arco((k+1)/N),P=f.p
   b.face('cement',[P(sa,HR,0),P(sa,HR,da),P(se,HR,de),P(se,HR,0)],0x9a9c9e)
  }
  // колонны входа
  for(const t of [.18,.38,.62,.82]){
   const [s,d]=arco(t)
   cajaEje(b,f,s,1.8,d+.35,.55,4.0,.55,0xd9d9d6,'cement')
  }
  // козырёк над входом
  {
   const [sa,da]=arco(.3),[se,de]=arco(.7),P=f.p
   b.face('cement',[P(sa,3.75,da+.1),P(sa,3.75,da+1.9),P(se,3.75,de+1.9),P(se,3.75,de+.1)],BLANCO)
   b.face('cement',[P(sa,3.55,da+1.9),P(sa,3.75,da+1.9),P(se,3.75,de+1.9),P(se,3.55,de+1.9)],BLANCO)
  }
  if(mats.spawnLetreros){
   // вывеска на кромке крыши, по дуге, центральная часть
   const t0=.2,t1=.8
   const [sa,da]=arco(t0),[se,de]=arco(t1)
   letrero(b,f,sa,se,HR+.05,HR+2.1,Math.max(da,de)+.25,A.yaya)
  }

 }
 // --- ребро 4: торец выступа ---
 muroLiso(b,e4,H,GRIS_T)
 // --- ребро 3: стеклянный фасад и куб ---
 {
  const f=e3,L=f.L
  const sC=12.5 // южнее — куб
  muroLiso(b,f,H,0x3a4650)
  // цоколь из серого камня
  panel(b,f,sC,L,BAJO,3.3,.05,PIEDRA)
  if(detalle&&mats.spawnLetreros)letrero(b,f,sC,L,BAJO,3.3,.07,A.piedra)
  // белая горизонтальная полоса
  panel(b,f,sC-.2,L+.0,3.3,4.6,.25,BLANCO)
  cajaEje(b,f,(sC+L)/2,3.95,.2,L-sC+.2,1.3,.5,BLANCO,'cement')
  // тёмное стекло
  panel(b,f,sC,L,4.6,11.3,.06,VIDRIO,'glass')
  if(detalle){
   for(let s=sC+1.6;s<L-.5;s+=1.9)cajaEje(b,f,s,7.95,.1,.08,6.7,.12,0x1b2329,'solid')
   for(const y of [6.3,8.0,9.7])cajaEje(b,f,(sC+L)/2,y,.1,L-sC,.07,.12,0x1b2329,'solid')
  }
  // ламели с вывеской
  panel(b,f,sC,L,11.3,H+.3,.12,0x6b4a33)
  if(mats.spawnLetreros)letrero(b,f,sC,L,11.3,H+.3,.15,A.lamas)
  if(mats.spawnLetreros){
   const c=(sC+L)/2
   letrero(b,f,c-9,c+9,11.55,H+.05,.6,A.city,true)
  }
  // вход и ступени
  panel(b,f,L-16,L-12.5,.0,3.0,.08,0x1d262c,'glass')
  for(let k=0;k<4;k++)cajaEje(b,f,L-14.2,.12+k*.0,1.0+k*.45,6,.25+ (3-k)*.0,.45,0xa3a5a6,'cement')
  // куб
  panel(b,f,0,sC,BAJO,HC,.04,0x3d5568,'glass')
  for(let y=3.4;y<HC-.4;y+=3.1)cajaEje(b,f,sC/2,y,.07,sC,.12,.1,0x0d1318,'solid')
  for(let s=1.8;s<sC-.5;s+=2.2)cajaEje(b,f,s,HC/2,.07,.1,HC,.1,0x0d1318,'solid')
  if(detalle)for(let y=3.2;y<HC-.5;y+=3.1)cajaEje(b,f,sC/2,y,.08,sC,.1,.12,0x11181d,'solid')
  cajaEje(b,f,sC/2,HC+.1,.02,sC+.2,.3,.3,0x23292d,'solid')
  // поднять крышу куба отдельной плитой
  {
   const P=f.p
   const fondo=11
   b.face('cement',[P(0,HC,.04),P(0,HC,-fondo),P(sC,HC,-fondo),P(sC,HC,.04)],0x2a3034)
  }

 }
 // остальные стороны
 for(const i of [0,1,2,6,7]){
  const f=F[i]
  muroLiso(b,f,i===2?HC:H,i===2?0x3d5568:GRIS,i===2?'glass':'solid')
  if(i===2)panel(b,f,0,f.L,BAJO,HC,.04,0x3d5568,'glass')
  if((i===6||i===7)&&detalle){
   for(let y=4.6;y<H-1;y+=3.6)panel(b,f,.6,f.L-.6,y,y+2.2,.04,0x8fa0aa,'glass')
  }
  if(i===6){
   // Южный фасад: пока ровная светлая стена. Скруглённое стекло и вывеска CITY CENTRE по 07.jpg — следующая часть.
   panel(b,f,0,f.L,BAJO,3.4,.03,0xc9cbcc,'solid')
   panel(b,f,0,f.L,H-.9,H,.05,0xe6e8e9,'solid')
  }
 }
}

export function dibujarSpawn(b,id,ring,nivel){
 if(!PROPIOS.has(id)||ring.length<3)return false
 if(id===CITY_CENTRE){cityCentre(b,ring,nivel);return true}
 return false
}

// ---------- карточка City Centre на карте ----------
// Карточка здания рисует mapa.js (из №12). Её файлы не трогаем: для одного здания
// дописываем в уже открытую карточку тип, этажность и арендаторов.
// Арендаторы только те, что видны на фото 2GIS или стоят точками внутри контура.
const АРЕНДАТОРЫ=['DNS','FIX price','YAYA PARK','Nike','SAVAGE','Гардероб','ELIS','O’STIN','Крендель','Toy Joy','Lusso Jewellery','ВТБ Банк']
function карточкаCityCentre(){
 if(typeof document==='undefined'||typeof MutationObserver==='undefined')return
 const применить=()=>{
  const ficha=document.querySelector('.fichaAtlas')
  if(!ficha||ficha.hidden)return
  const titulo=ficha.querySelector('.fichaInfo b')
  if(!titulo||titulo.textContent.trim()!=='City Centre')return
  const tipo=ficha.querySelector('.fichaTipo')
  if(tipo&&tipo.textContent!=='Торговый дом')tipo.textContent='Торговый дом'
  const dir=ficha.querySelector('.fichaDir')
  if(dir){
   const текст='улица Академика Сатпаева, 130 · 1–3 этаж'
   if(dir.textContent!==текст)dir.textContent=текст
   dir.hidden=false
  }
  let список=ficha.querySelector('.spawnArendatory')
  if(!список){
   список=document.createElement('small')
   список.className='spawnArendatory'
   список.style.display='block'
   ;(dir||titulo).after(список)
  }
  const t='Арендаторы: '+АРЕНДАТОРЫ.join(', ')
  if(список.textContent!==t)список.textContent=t
 }
 const старт=()=>{
  new MutationObserver(применить).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']})
  применить()
 }
 if(document.body)старт();else document.addEventListener('DOMContentLoaded',старт)
}
карточкаCityCentre()
