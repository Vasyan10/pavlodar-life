// Оформление таксопарка Region (ул. Естая, 150/1): коммерческий фасад и вход в кабинет,
// а также парковка рядом со зданием из готовых элементов Bogotown (cerramientos.js, clinicasPiezas.js, Batch).
import {T,scene,camera,mats,Batch} from './render.js'
import {altura} from './relieve.js'
import {solidoSuelto} from './espacio.js'
import {cara,lad,con,sol,vid} from './clinicasPiezas.js'
import {porteria,solidosPorteria,prepararCerca} from './cerramientos.js'
import {registrarKabinet,puntoOficinaDe} from './kabinety.js'

export const REGION_KABINET={
 id:'taxi-region',
 nombre:'Таксопарк Region · Кабинет',
 titulo:'ТАКСОПАРК REGION',
 subtitulo:'ул. Естая, 150/1 · Диспетчерская и лицензии',
 // Вход на восточной стене здания OSM 240180269 (лицом на восток, к диспетчеру и площадке выдачи).
 entrada:{x:42500.2,z:39741.2,a:-Math.PI/2,r:2.3,etiqueta:'Войти в кабинет · Таксопарк Region'},
 salida:{x:42500.6,z:39741.2,a:Math.PI/2},
 // Пятиэтажное здание (~16 м): комната над крышей на высоте 24 м.
 sitio:{x:42490.0,z:39736.0,sobre:24},
 oficina:{u:3.0,v:2.45,r:2.2,a:Math.PI,etiqueta:'Стол диспетчера'},
}
registrarKabinet(REGION_KABINET)

export const REGION_LUGAR={
 id:'taxi-region',
 nombre:'Таксопарк Region',
 direccion:'ул. Естая, 150/1',
 buildingId:2040180269,
 entrance:REGION_KABINET.entrada,
 office:puntoOficinaDe(REGION_KABINET),
 parking:{x:42510.5,z:39755.5,width:22,depth:14},
}

const ALCANCE=380

function lienzoTexto(lineas,{fondo='#12263a',borde='#f5b82e',tinta='#ffffff',acento='#ffd873',ancho=1024,alto=256}={}){
 const c=document.createElement('canvas');c.width=ancho;c.height=alto
 const g=c.getContext('2d')
 g.fillStyle=fondo;g.fillRect(0,0,ancho,alto)
 g.strokeStyle=borde;g.lineWidth=10;g.strokeRect(10,10,ancho-20,alto-20)
 g.textAlign='center';g.textBaseline='middle'
 const n=lineas.length
 lineas.forEach((linea,i)=>{
  let sz=n===1?110:i===0?102:56
  g.font='bold '+sz+'px "PT Sans", "DejaVu Sans", Arial, sans-serif'
  const w=g.measureText(linea).width
  if(w>ancho-64){sz*=(ancho-64)/w;g.font='bold '+sz+'px "PT Sans", "DejaVu Sans", Arial, sans-serif'}
  const y=n===1?alto*.52:i===0?alto*.37:alto*.74
  g.fillStyle=i===0?tinta:acento
  g.fillText(linea,ancho/2,y)
 })
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}

function lienzoParking(){
 const c=document.createElement('canvas');c.width=512;c.height=640
 const g=c.getContext('2d')
 g.fillStyle='#143b7a';g.fillRect(0,0,512,640)
 g.strokeStyle='#ffffff';g.lineWidth=14;g.strokeRect(16,16,480,608)
 g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#ffffff';g.font='900 220px Arial, "DejaVu Sans", sans-serif'
 g.fillText('P',256,158)
 g.fillStyle='#ffffff';g.font='bold 48px "PT Sans", "DejaVu Sans", Arial, sans-serif'
 g.fillText('ПАРКОВКА',256,305)
 g.fillStyle='#ffd873';g.font='bold 36px "PT Sans", "DejaVu Sans", Arial, sans-serif'
 g.fillText('ТАКСОПАРК REGION',256,385)
 g.fillStyle='#e8f0fa';g.font='bold 28px "PT Sans", "DejaVu Sans", Arial, sans-serif'
 g.fillText('ВЪЕЗД СВОБОДНЫЙ',256,465)
 g.fillText('КРУГЛОСУТОЧНО',256,520)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}

function cartelUnlit(grupo,x,y,z,a,w,h,tex){
 const mat=new T.MeshBasicMaterial({map:tex,fog:false})
 const geo=new T.PlaneGeometry(w,h)
 const m=new T.Mesh(geo,mat)
 m.position.set(x,y,z)
 m.rotation.y=a
 grupo.add(m)
}

export function regionLugar({activo=true}={}){
 if(!activo)return {grupo:null,datos:REGION_LUGAR,liberar(){}}
 const grupo=new T.Group()
 grupo.name='region-lugar'
 const contenido=new T.Group()
 grupo.add(contenido)
 scene.add(grupo)
 const quitar=[]
 const obstaculos=[]
 const agregarSolido=(x,z,w,d,giro=0)=>{
  obstaculos.push({x,z,w,d,giro})
  quitar.push(solidoSuelto(x,z,w,d,giro))
 }

 void Promise.resolve(prepararCerca()).then(()=>{
  const b=new Batch(contenido,false,false)
  const base=altura(42505,39745)
  const C={b,T,base,altura}

  // 1. Коммерческий фасад и входной портал на восточной стене здания OSM 240180269
  // (стиль Carrera 13 / Parque de la 93 через clinicasPiezas.js: кирпич, тёмные витрины, козырёк с тягами).
  const k=cara(C,[42498.07,39747.8],[42497.92,39734.6])
  const L=k.L
  // Кирпичное основание и верхняя отделка 1-го этажа
  k.pa(lad,0xa6543c,0,-.3,L,4.15,.08)
  k.cu(con,0xdcd5c7,0,3.65,L,.45,.08,.28)
  // Витрины и входная стеклянная группа по центру (x от 5.0 до 8.2 м вдоль стены)
  k.pa(vid,0x27353d,.55,.22,3.95,3.1,.12)
  k.pa(vid,0x27353d,8.7,.22,3.95,3.1,.12)
  k.pa(vid,0x1d2c36,5.1,.05,3.0,2.7,.14)
  // Алюминиевые рамы витрин и двери
  for(const u of [.55,1.87,3.18,4.5,5.1,6.6,8.1,8.7,10.02,11.33,12.65]){
   k.cu(sol,0x353c42,u-.04,.05,.08,3.28,.12,.08)
  }
  k.cu(sol,0xf5b82e,5.02,2.75,3.16,.14,.12,.14)
  // Стеклянный козырёк с металлическими тягами (как на Carrera 13)
  k.cu(sol,0x30373d,.3,3.38,L-.6,.12,.12,1.95)
  k.pa(vid,0x49616e,.4,3.49,L-.8,.05,1.8)
  for(const u of [1.2,4.6,8.6,12.0]){
   k.va(0x8a939a,[u,3.44,1.95],[u,4.55,.15],.03)
  }
  // Короб под главную вывеску над козырьком
  k.cu(sol,0x102133,1.2,4.05,L-2.4,1.65,.12,.22)
  // Входной коврик на земле перед дверью
  b.box('solid','#2f373e',42499.2,altura(42499.2,39741.2)+.03,39741.2,2.2,.06,3.2,0)

  // Вывески на canvas (неосвещаемые — читаются ночью)
  const pSign=k.P(L/2,4.88,.36)
  cartelUnlit(contenido,pSign[0],pSign[1],pSign[2],Math.PI/2,L-2.6,1.5,
   lienzoTexto(['ТАКСОПАРК REGION','ул. Естая, 150/1 · Диспетчерская и лицензии']))
  const pDoor=k.P(6.6,3.1,.28)
  cartelUnlit(contenido,pDoor[0],pDoor[1],pDoor[2],Math.PI/2,2.9,.46,
   lienzoTexto(['ВХОД · КАБИНЕТ'],{fondo:'#0e4d3a',borde:'#ffd873',ancho:512,alto:128}))

  // 2. Парковка рядом со зданием (к юго-востоку от входа: x=42499..42522, z=39747..39763).
  // Полностью свободна от диспетчера (42515,39741), мест выдачи такси и мест грузовиков.
  const px0=42499.5,px1=42521.5,pz0=39747.5,pz1=39762.5
  const pcx=(px0+px1)/2,pcz=(pz0+pz1)/2,pw=px1-px0,pd=pz1-pz0
  const py=altura(pcx,pcz)
  // Асфальтовое покрытие площадки
  b.box('solid','#35393e',pcx,py+.02,pcz,pw,.06,pd,0)
  // Разметка 5 машиномест вдоль южного края (z=39757.5..39762) + жёлтые колесоотбойники
  for(let i=0;i<=5;i++){
   const x=px0+2.0+i*3.4
   b.box('solid','#f0efe8',x,py+.06,39759.2,.11,.02,4.8,0)
   if(i<5)b.box('solid','#f2c229',x+1.7,py+.12,39761.1,1.9,.14,.18,0)
  }
  // Белая стрелка въезда на асфальте (въезд с севера по центру x=42508.5)
  b.box('solid','#f0efe8',42508.5,py+.06,39751.2,.24,.02,2.2,0)
  b.box('solid','#f0efe8',42508.15,py+.06,39752.0,.22,.02,.9,.75)
  b.box('solid','#f0efe8',42508.85,py+.06,39752.0,.22,.02,.9,-.75)

  // Готовая въездная группа из cerramientos.js: двойной открытый шлагбаум и зелёная будка (как на Calle 93B)
  const port={
   x:42508.5,z:pz0,ux:1,uz:0,
   ancho:6.4,alto:2.1,tipo:'barrera',abierta:true,
   brazos:[-1,1],color:'#e5b31a',
   caseta:1,colorCaseta:'#4fa36b',
  }
  for(const _ of porteria(b,port,2)){}
  for(const [s,d,w,f] of solidosPorteria(port)){
   agregarSolido(port.x+port.ux*s-port.uz*d,port.z+port.uz*s+port.ux*d,w,f,0)
  }

  // Металлическая ограда с бетонным цоколем по периметру (слева и справа от шлагбаума, запад, юг, восток)
  const tramo=(x0,z0,x1,z1)=>{
   const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)
   if(l<.2)return
   const mx=(x0+x1)/2,mz=(z0+z1)/2,ang=Math.atan2(dz,dx)
   const y=altura(mx,mz)
   b.box('cement','#b9b5ab',mx,y+.18,mz,l,.36,.24,ang)
   const n=Math.max(1,Math.round(l/2.4))
   for(let i=0;i<=n;i++){
    const tx=x0+dx*i/n,tz=z0+dz*i/n
    b.box('solid','#2f363c',tx,y+1.18,tz,.08,1.7,.08,ang)
   }
   b.box('solid','#2f363c',mx,y+.45,mz,l,.06,.06,ang)
   b.box('solid','#2f363c',mx,y+1.95,mz,l,.06,.06,ang)
   if(mats.cerca){
    b.face('cerca',[[x0,y+.36,z0],[x1,y+.36,z1],[x1,y+1.98,z1],[x0,y+1.98,z0]],'#2f363c',[0,0,l,0,l,1.62,0,1.62])
   }
   agregarSolido(mx,mz,l,.26,ang)
  }
  tramo(px0,pz0,42505.1,pz0)
  tramo(42515.4,pz0,px1,pz0)
  tramo(px0,pz0,px0,pz1)
  tramo(px0,pz1,px1,pz1)
  tramo(px1,pz0,px1,pz1)

  // Синий знак «P · ПАРКОВКА · ТАКСОПАРК REGION» слева от шлагбаума на двух стойках (как на Calle 93B, на русском)
  const sx=42503.2,sz=pz0-.35,sy=altura(sx,sz)
  for(const dx of [-.6,.6])b.box('solid','#2f363c',sx+dx,sy+1.1,sz,.08,2.2,.08,0)
  b.box('solid','#102a54',sx,sy+1.85,sz,1.7,2.1,.1,0)
  agregarSolido(sx,sz,1.7,.24,0)
  const texP=lienzoParking()
  cartelUnlit(contenido,sx,sy+1.85,sz-.06,Math.PI,1.62,2.02,texP)
  cartelUnlit(contenido,sx,sy+1.85,sz+.06,0,1.62,2.02,texP)

  for(const _ of b.terminar()){}
 })

 function actualizar(){
  const d=Math.hypot(camera.position.x-42506,camera.position.z-39745)
  contenido.visible=d<ALCANCE
 }
 actualizar()
 let ultimo=0
 const cuadro=ahora=>{
  if(ahora-ultimo>300){ultimo=ahora;actualizar()}
  requestAnimationFrame(cuadro)
 }
 requestAnimationFrame(cuadro)

 return {
  grupo,datos:REGION_LUGAR,obstaculos,actualizar,
  liberar(){for(const q of quitar)q()},
 }
}
