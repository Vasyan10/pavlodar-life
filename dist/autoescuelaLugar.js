// Место автошколы «АвтоЦОН» в Павлодаре: вход, пост экзаменатора и указатели к автодрому.
// Только оформление. Метка на карте, машины, экзамен и интерфейс сюда не входят.
// Координаты совпадают с /workspace/shared/autoescuela.json (АвтоЦОН, ул. Космонавтов, 2).
import {T,scene,camera} from './render.js'
import {altura} from './relieve.js'
import {mergeGeometries} from './BufferGeometryUtils.js'
import {solidoSuelto} from './espacio.js'
import {ENTRADA_AUTOCZON,RUTA_EXAMEN,AREA_ESTACIONAMIENTO} from './datosAutoescuela.js'
import {registrarKabinet,puntoOficinaDe} from './kabinety.js'


export const AVTOCZON_KABINET={
 id:'avtoczon',
 nombre:'АвтоЦОН · Кабинет',
 titulo:'АВТОЦОН',
 subtitulo:'ул. Космонавтов, 2 · Экзамен и права',
 entrada:{x:40325.0,z:36650.2,a:Math.PI/2,r:2.6,etiqueta:'Войти в кабинет · АвтоЦОН'},
 salida:{x:40326.5,z:36650.2,a:Math.PI/2},
 sitio:{x:40300.0,z:36647.0,sobre:16},
 oficina:{u:3.0,v:2.45,r:2.2,a:Math.PI,etiqueta:'Стол экзаменатора'},
}
registrarKabinet(AVTOCZON_KABINET)
export const AVTOCZON_OFICINA=puntoOficinaDe(AVTOCZON_KABINET)

// Данные места для импорта другими модулями. heading как у машин: вперёд (sin a, −cos a).
export const AUTOESCUELA={
 nombre:'АвтоЦОН',
 direccion:'Павлодар, улица Космонавтов, 2',
 school:{x:40325.0,z:36650.2},
 sign:{x:40324.5,z:36640.0,heading:1.5708,text:'АвтоЦОН'},
 lot:{
  center:{x:40289.0,z:36835.0},
  width:16.0,
  length:6.8,
  heading:0,
  polygon:[[40281.0,36831.6],[40297.0,36831.6],[40297.0,36838.4],[40281.0,36838.4]],
  exit:[[40297.0,36835.0],[40306.35,36834.89],[40306.64,36849.69]]
 },
 carSpawns:[
  {id:1,x:40284.0,z:36835.0,heading:0},
  {id:2,x:40287.2,z:36835.0,heading:0},
  {id:3,x:40290.4,z:36835.0,heading:0},
  {id:4,x:40293.6,z:36835.0,heading:0}
 ],
 taxiDropoff:{x:40386.84,z:36634.03,heading:3.1279}
}

const ALCANCE=420
const Y_RAYA=.205
const E=Math.PI/2,W=-Math.PI/2,N=0,S=Math.PI

function distancia(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz
 const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0
 return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
}
const RUTA=RUTA_EXAMEN.recorrido
const PROEZD=[...RUTA.slice(1).map((b,i)=>[RUTA[i],b]),
 ...AREA_ESTACIONAMIENTO.salida.slice(1).map((b,i)=>[AREA_ESTACIONAMIENTO.salida[i],b]),
 ...PLAZAS()]
function PLAZAS(){return AUTOESCUELA.carSpawns.map(c=>[[c.x,c.z],[40306.35,36834.89]])}

export function autoescuelaLugar({activo=true}={}){
 if(!activo)return {grupo:null,datos:AUTOESCUELA}
 const grupo=new T.Group()
 grupo.name='autoescuela-lugar'
 const contenido=new T.Group()
 grupo.add(contenido)
 scene.add(grupo)
 const ox=40310,oz=36740
 const partes={solido:[],pintura:[]}
 const color=new T.Color()
 const quitar=[]
 const obstaculos=[]

 // Local +Z faces the viewer; local +X is the viewer's right.
 function marco(x,z,h){
  const f=[Math.sin(h),-Math.cos(h)],r=[-Math.cos(h),-Math.sin(h)]
  const base=altura(x,z)
  return {
   x,z,h,base,
   p(lx,lz){return [x+r[0]*lx+f[0]*lz,z+r[1]*lx+f[1]*lz]},
   m(lx,ly,lz){
    const [wx,wz]=[x+r[0]*lx+f[0]*lz,z+r[1]*lx+f[1]*lz]
    const m=new T.Matrix4().makeBasis(new T.Vector3(r[0],0,r[1]),new T.Vector3(0,1,0),new T.Vector3(f[0],0,f[1]))
    m.setPosition(wx-ox,base+ly,wz-oz)
    return m
   }
  }
 }
 function agregar(geo,m,c,tipo='solido'){
  const g=geo.index?geo.toNonIndexed():geo.clone()
  g.applyMatrix4(m)
  for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k)
  color.setHex(c)
  const n=g.attributes.position.count,arr=new Float32Array(n*3)
  for(let i=0;i<n;i++){arr[i*3]=color.r;arr[i*3+1]=color.g;arr[i*3+2]=color.b}
  g.setAttribute('color',new T.BufferAttribute(arr,3))
  partes[tipo].push(g)
  geo.dispose()
 }
 const AZUL=0x123a6b,BLANCO=0xf4f1e6,GRIS=0x454d54,AMARILLO=0xffd447
 function caja(F,lx,ly,lz,w,h,d,c=AZUL){
  agregar(new T.BoxGeometry(w,h,d),F.m(lx,ly,lz),c)
 }
 function solido(F,lx,lz,w,d){
  const [x,z]=F.p(lx,lz)
  // solidoSuelto: first axis (cos giro, sin giro), along the frame's local X.
  const giro=Math.atan2(-Math.sin(F.h),-Math.cos(F.h))
  obstaculos.push({x,z,w,d,giro})
  quitar.push(solidoSuelto(x,z,w,d,giro))
 }

 function textura(lineas,{fondo='#123a6b',tinta='#ffffff',ancho=1024,alto=320,transparente=false}={}){
  const c=document.createElement('canvas');c.width=ancho;c.height=alto
  const g=c.getContext('2d')
  if(!transparente){
   g.fillStyle=fondo;g.fillRect(0,0,ancho,alto)
   g.strokeStyle=tinta;g.lineWidth=10;g.strokeRect(10,10,ancho-20,alto-20)
  }
  g.textAlign='center';g.textBaseline='middle'
  const dos=lineas.length>1
  lineas.forEach((linea,i)=>{
   let size=dos?(i===0?165:125):190
   g.font='bold '+size+'px "PT Sans", "DejaVu Sans", sans-serif'
   const medida=g.measureText(linea).width
   if(medida>ancho-70){size*=(ancho-70)/medida;g.font='bold '+size+'px "PT Sans", "DejaVu Sans", sans-serif'}
   const y=dos?(i===0?alto*.38:alto*.75):alto*.52
   if(transparente){g.lineWidth=16;g.strokeStyle='#173044';g.strokeText(linea,ancho/2,y)}
   g.fillStyle=tinta;g.fillText(linea,ancho/2,y)
  })
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
 }
 function panel(F,ly,w,h,lineas,atras=lineas,op={}){
  caja(F,0,ly,0,w+.14,h+.14,.16,op.marco??0x0e2c52)
  for(const lado of [1,-1]){
   const texto=lado===1?lineas:atras
   if(!texto)continue
   const mat=new T.MeshBasicMaterial({map:textura(texto,op),fog:false})
   const geo=new T.PlaneGeometry(w,h)
   if(lado<0)geo.rotateY(Math.PI)
   geo.applyMatrix4(F.m(0,ly,lado*.091))
   contenido.add(new T.Mesh(geo,mat))
  }
 }
 function cartel(x,z,h,lineas,atras=lineas,{w=4.2,alto=1.35,y=2.5,op={}}={}){
  const F=marco(x,z,h)
  for(const s of [-1,1]){
   const lx=s*(w/2-.35)
   caja(F,lx,(y+alto/2)/2-.05,-.02,.12,y+alto/2,.12,GRIS)
   solido(F,lx,-.02,.2,.2)
  }
  panel(F,y,w,h,lineas,atras,op)
 }

 function quad(pts,c=BLANCO,dy=Y_RAYA){
  const p=pts.map(([x,z])=>new T.Vector3(x-ox,altura(x,z)+dy,z-oz))
  const g=new T.BufferGeometry().setFromPoints([p[0],p[1],p[2],p[0],p[2],p[3]])
  g.computeVertexNormals()
  agregar(g,new T.Matrix4(),c,'pintura')
 }
 function linea(a,b,ancho=.12,c=BLANCO,dy=Y_RAYA){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  if(l<.01)return
  const nx=-dz/l*ancho/2,nz=dx/l*ancho/2
  const n=Math.ceil(l/4)
  for(let i=0;i<n;i++){
   const p=[a[0]+dx*i/n,a[1]+dz*i/n],q=[a[0]+dx*(i+1)/n,a[1]+dz*(i+1)/n]
   quad([[p[0]+nx,p[1]+nz],[p[0]-nx,p[1]-nz],[q[0]-nx,q[1]-nz],[q[0]+nx,q[1]+nz]],c,dy)
  }
 }
 function rectF(F,lx,lz,w,d){
  return [F.p(lx-w/2,lz-d/2),F.p(lx+w/2,lz-d/2),F.p(lx+w/2,lz+d/2),F.p(lx-w/2,lz+d/2)]
 }
 function anillo(x,z,r0,r1,c,dy){
  const n=40
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2
   quad([[x+Math.cos(a)*r0,z+Math.sin(a)*r0],[x+Math.cos(a)*r1,z+Math.sin(a)*r1],
    [x+Math.cos(b)*r1,z+Math.sin(b)*r1],[x+Math.cos(b)*r0,z+Math.sin(b)*r0]],c,dy)
  }
 }

 // Входной портал: открытый проход вокруг экзаменатора, обращённый к улице Космонавтов.
 {
  const F=marco(40327.6,36650.25,E)
  caja(F,0,4.35,-2.25,10.6,.24,4.7,BLANCO)
  for(const s of [-1,1])for(const lz of [0,-4.4]){
   caja(F,s*5,2.16,lz,.24,4.32,.24,AZUL)
   solido(F,s*5,lz,.28,.28)
  }
  panel(F,5.35,10.6,2.05,['АвтоЦОН','ул. Космонавтов, 2 · Права и экзамен'])
  // Входная разметка на земле, плоская.
  for(const s of [-1,1])linea(F.p(s*3.6,-4.2),F.p(s*3.6,3.5),.14,AMARILLO,.335)
 }

 // Киоск экзаменатора к северу от NPC. Все опоры дальше 4 м от точки взаимодействия.
 {
  const F=marco(40323.95,36642.65,E)
  caja(F,0,1.35,-.72,2.8,2.7,.14,AZUL)
  for(const s of [-1,1]){
   caja(F,s*1.36,1.35,0,.12,2.7,1.5,BLANCO)
   caja(F,s*1.36,1.4,.72,.12,2.8,.12,AZUL)
  }
  caja(F,0,2.85,0,3.15,.18,1.9,AZUL)
  caja(F,0,.54,.25,2.6,1.08,.65,0x238b83)
  caja(F,0,1.12,.25,2.8,.1,.82,BLANCO)
  solido(F,0,0,2.9,1.6)
  // Подвесной указатель над экзаменатором, между опорами портала.
  const P=marco(40327.78,ENTRADA_AUTOCZON.z,E)
  for(const side of [-1,1])caja(P,side*2.0,4.22,-.12,.08,.14,.2,GRIS)
  panel(P,3.72,5.6,.92,['Экзаменатор · Права'],['Экзаменатор · Права'],{fondo:'#096b5d'})
  anillo(ENTRADA_AUTOCZON.x,ENTRADA_AUTOCZON.z,1.45,1.72,AMARILLO,.34)
  anillo(ENTRADA_AUTOCZON.x,ENTRADA_AUTOCZON.z,1.0,1.12,0x35c9bc,.34)
 }

 // Указатели пешком от АвтоЦОНа на юг к автодрому и стоянке.
 cartel(40324.0,36661.0,Math.PI*.25,['Автодром','На юг · 180 м'],['Автодром','На юг · 180 м'],{w:3.8})
 cartel(40330.5,36695.0,N,['Автодром','↑ прямо'],['АвтоЦОН','↑ прямо'],{w:3.8})
 cartel(40316.0,36725.0,N,['Автодром','↑ стоянка в южной части'],['АвтоЦОН','↑ прямо'],{w:4.4})
 cartel(40279.2,36841.0,Math.PI*.25,['Автодром','Учебные машины 1–4'],['Автодром','Учебные машины 1–4'],{w:4.6,alto:1.5,y:3.2})

 // Четыре пронумерованных места.
 const xs=AUTOESCUELA.carSpawns.map(c=>c.x),paso=xs[1]-xs[0]
 const limites=[xs[0]-paso/2]
 for(let i=1;i<xs.length;i++)limites.push((xs[i-1]+xs[i])/2)
 limites.push(xs[xs.length-1]+paso/2)
 const z0=36832.3,z1=36837.7
 for(const x of limites)linea([x,z0],[x,z1],.12)
 linea([limites[0],z1],[limites[limites.length-1],z1],.12)
 for(const c of AUTOESCUELA.carSpawns){
  const mat=new T.MeshBasicMaterial({map:textura([String(c.id)],{ancho:128,alto:128,transparente:true,tinta:'#ffffff'}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,side:T.DoubleSide})
  for(const [z,h] of [[36831.45,N],[36838.35,S]]){
   // На северной стороне номер читает стоящий севернее машины, на южной — стоящий южнее.
   const geo=new T.PlaneGeometry(1.0,1.0)
   const F=marco(c.x,z,h)
   const pos=geo.attributes.position
   for(let i=0;i<pos.count;i++){
    const [x,zz]=F.p(pos.getX(i),-pos.getY(i))
    pos.setXYZ(i,x-ox,altura(x,zz)+.215,zz-oz)
   }
   geo.computeVertexNormals()
   contenido.add(new T.Mesh(geo,mat))
  }
 }

 // Старт и финиш на южном проезде, до первой контрольной точки.
 {
  const x=40316.5,z=36849.504
  const F=marco(x,z,W)
  for(let row=0;row<2;row++)for(let col=0;col<12;col++){
   quad(rectF(F,-3.3+(col+.5)*.55,-.55+row*.55,.55,.55),(row+col)%2?0x202428:BLANCO,.216)
  }
  for(const s of [-1,1]){
   caja(F,s*4.55,2.35,0,.28,4.7,.28,AMARILLO)
   solido(F,s*4.55,0,.32,.32)
  }
  panel(F,4.9,9.5,1.45,['Старт'],['Финиш'])
 }

 // Края маршрута и конусы на поворотах. Динамические стрелки остаются по центру.
 const enLote=(x,z,m=0)=>x>40281-m&&x<40297+m&&z>36831.6-m&&z<36838.4+m
 const cercaSalida=(x,z)=>{
  const s=AREA_ESTACIONAMIENTO.salida
  for(let i=1;i<s.length;i++)if(distancia(x,z,s[i-1],s[i])<3.0)return true
  for(const c of AUTOESCUELA.carSpawns)if(distancia(x,z,[c.x,c.z],[40306.35,36834.89])<2.2)return true
  return enLote(x,z,.6)
 }
 const conos=[[40281.5,36832.1],[40281.5,36837.9]]
 function agregarCono(x,z){
  if(cercaSalida(x,z)||PROEZD.some(([a,b])=>distancia(x,z,a,b)<2.55))return
  if(conos.some(p=>Math.hypot(p[0]-x,p[1]-z)<2.8))return
  conos.push([x,z])
 }
 for(let i=0;i<RUTA.length-1;i++){
  const a=RUTA[i],b=RUTA[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  const nx=-dz/l,nz=dx/l
  const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2
  const ancho=mz>36847||(mz>36789&&mz<36793)||(mx<40266&&mz>36791)||(mx>40304&&mx<40307.5&&mz>36790)
  const borde=ancho?3.05:1.65,desvioCono=ancho?3.35:2.8
  const fuera=(x,z,lim)=>cercaSalida(x,z)||PROEZD.some(([p,q],j)=>{
   if(j<RUTA.length-1&&Math.abs(j-i)<=1)return false
   return distancia(x,z,p,q)<lim
  })
  const n=Math.ceil(l/3)
  for(const s of [-1,1]){
   for(let k=0;k<n;k++){
    const t0=k/n,t1=(k+1)/n
    // Оставить свободными сами перекрёстки и повороты.
    if((i>0&&t0*l<1.2)||(i<RUTA.length-2&&(1-t1)*l<1.2))continue
    const p=[a[0]+dx*t0+nx*borde*s,a[1]+dz*t0+nz*borde*s]
    const q=[a[0]+dx*t1+nx*borde*s,a[1]+dz*t1+nz*borde*s]
    const m=[(p[0]+q[0])/2,(p[1]+q[1])/2]
    if(fuera(m[0],m[1],2.7)||fuera(p[0],p[1],2.7)||fuera(q[0],q[1],2.7))continue
    linea(p,q,.11,BLANCO)
   }
   for(let d=8;d<l-5;d+=18)agregarCono(a[0]+dx*d/l+nx*desvioCono*s,a[1]+dz*d/l+nz*desvioCono*s)
   if(i>0){
    const prev=RUTA[i-1],px=a[0]-prev[0],pz=a[1]-prev[1],pl=Math.hypot(px,pz)
    const giro=Math.acos(Math.max(-1,Math.min(1,(px*dx+pz*dz)/(pl*l))))
    if(giro>.35){
     for(const d of [1.5,4.5]){
      agregarCono(a[0]+dx/l*Math.min(d,l/2)+nx*2.8*s,a[1]+dz/l*Math.min(d,l/2)+nz*2.8*s)
      agregarCono(a[0]-px/pl*Math.min(d,pl/2)-pz/pl*2.8*s,a[1]-pz/pl*Math.min(d,pl/2)+px/pl*2.8*s)
     }
    }
   }
  }
 }
 for(const [x,z] of conos){
  const F=marco(x,z,N)
  agregar(new T.BoxGeometry(.44,.05,.44),F.m(0,.21,0),0x2a2a2a)
  agregar(new T.ConeGeometry(.21,.72,10),F.m(0,.58,0),0xf06412)
  agregar(new T.CylinderGeometry(.105,.145,.13,10),F.m(0,.57,0),BLANCO)
 }

 
 // Парковка АвтоЦОНа к северо-востоку от здания (x 40322..40352, z 36604..36624).
 // Оформление по мотивам cerramientos.js (porteria: жёлтые тумбы со шлагбаумами, будка охраны, ограда) и синий знак P.
 {
  const px0=40322,px1=40352,pz0=36604,pz1=36624
  const pmx=(px0+px1)/2,pmz=(pz0+pz1)/2 // (40337, 36614)
  // Асфальтовое покрытие площадки.
  quad([[px0,pz0],[px1,pz0],[px1,pz1],[px0,pz1]],0x43474b,Y_RAYA-.015)
  // Разметка: 2 ряда по 7 мест (север и юг, за исключением проезда по центру южной стороны).
  const nPlazas=7,paso=(px1-px0-2)/nPlazas
  // Северный ряд (z 36604.6..36609.8)
  linea([px0+1,pz0+.5],[px1-1,pz0+.5],.12,BLANCO)
  for(let i=0;i<=nPlazas;i++){
   const sx=px0+1+i*paso
   linea([sx,pz0+.5],[sx,pz0+5.6],.12,BLANCO)
  }
  // Южный ряд: по 2 места слева и справа от въезда (въезд x 40333.2..40340.8).
  for(const [a0,cnt] of [[px0+1,2],[px1-1-2*paso,2]]){
   linea([a0,pz1-.5],[a0+cnt*paso,pz1-.5],.12,BLANCO)
   for(let i=0;i<=cnt;i++){
    const sx=a0+i*paso
    linea([sx,pz1-.5],[sx,pz1-5.6],.12,BLANCO)
   }
  }
  // Белая стрелка въезда на асфальте.
  linea([pmx,pz1-1.2],[pmx,pz1-4.8],.28,BLANCO)
  linea([pmx,pz1-4.8],[pmx-.9,pz1-3.7],.22,BLANCO)
  linea([pmx,pz1-4.8],[pmx+.9,pz1-3.7],.22,BLANCO)

  // Периметральная ограда (тёмный металл, стойки + верхняя и средняя перекладины).
  const CERC=0x2a2f34
  const tramoCerca=(ax,az,bx,bz)=>{
   const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz)
   if(L<.5)return
   // Проще: строим в локальной системе, где local +X = (dx/L, dz/L).
   const ux=dx/L,uz=dz/L,nx=-uz,nz=ux
   const mBox=(s,y,w,hh,d)=>{
    const wx=ax+ux*s,wz=az+uz*s,by=altura(wx,wz)
    const M=new T.Matrix4().makeBasis(new T.Vector3(ux,0,uz),new T.Vector3(0,1,0),new T.Vector3(nx,0,nz))
    M.setPosition(wx-ox,by+y,wz-oz)
    agregar(new T.BoxGeometry(w,hh,d),M,CERC)
   }
   mBox(L/2,1.45,L,.06,.06)
   mBox(L/2,.75,L,.05,.05)
   mBox(L/2,.12,L,.16,.14)
   const k=Math.max(2,Math.ceil(L/2.6))
   for(let j=0;j<=k;j++)mBox(L*j/k,.8,.07,1.6,.07)
   const giro=Math.atan2(uz,ux)
   obstaculos.push({x:(ax+bx)/2,z:(az+bz)/2,w:L,d:.22,giro})
   quitar.push(solidoSuelto((ax+bx)/2,(az+bz)/2,L,.22,giro))
  }
  tramoCerca(px0,pz0,px1,pz0) // север
  tramoCerca(px0,pz0,px0,pz1) // запад
  tramoCerca(px1,pz0,px1,pz1) // восток
  tramoCerca(px0,pz1,pmx-3.8,pz1) // юг слева от въезда
  tramoCerca(pmx+3.8,pz1,px1,pz1) // юг справа от въезда

  // Въезд парковки на южной стороне (pmx, pz1), обращён к площади АвтоЦОНа (S).
  // По образцу cerramientos.js (porteria): две жёлтые тумбы с поднятыми красно-белыми стрелами (abierta) и зелёная будка охраны.
  const Fp=marco(pmx,pz1,S)
  for(const s of [-1,1]){
   const sx=s*3.6
   caja(Fp,sx,.52,0,.36,1.04,.36,0xe8b923)
   caja(Fp,sx,1.07,0,.40,.08,.40,0x2b2e30)
   solido(Fp,sx,0,.42,.42)
   // Поднятая полосатая стрела (открытый проезд, угол ~78°).
   const ang=1.36,len=3.2,segs=6
   for(let j=0;j<segs;j++){
    const r0=len*j/segs,r1=len*(j+1)/segs,rm=(r0+r1)/2
    const lx=sx-s*rm*Math.cos(ang),ly=.95+rm*Math.sin(ang)
    const M=Fp.m(lx,ly,0).multiply(new T.Matrix4().makeRotationZ(s*(Math.PI/2-ang)))
    agregar(new T.BoxGeometry(.09,len/segs+.01,.09),M,j%2?0xf2f1ec:0xc3281f)
   }
  }
  // Будка охраны (как caseta в cerramientos.js: зелёные стены, полоса стёкол, нависающая крыша).
  {
   const bx=5.5,bz=-2.2,w=2.3,f=2.0,VERDE=0x3f8f5f,VERDE_OSC=0x2d6b47
   caja(Fp,bx,.48,bz,w,.96,f,VERDE)
   caja(Fp,bx,1.50,bz,w-.12,1.08,f-.12,0x52646d)
   for(const i of [-1,1])for(const j of [-1,1])caja(Fp,bx+i*(w/2-.06),1.50,bz+j*(f/2-.06),.12,1.08,.12,VERDE_OSC)
   caja(Fp,bx,2.28,bz,w,.48,f,VERDE)
   caja(Fp,bx,2.60,bz,w+.7,.16,f+.7,VERDE_OSC)
   solido(Fp,bx,bz,w+.1,f+.1)
  }
  // Синий знак «P · ПАРКОВКА · АвтоЦОН · 24 ЧАСА» слева от въезда.
  cartel(pmx-5.3,pz1+.35,S,['P  ПАРКОВКА','АвтоЦОН · 24 ЧАСА'],['P  ПАРКОВКА','АвтоЦОН · 24 ЧАСА'],{
   w:2.4,alto:1.65,y:2.05,op:{fondo:'#16468c',tinta:'#ffffff',ancho:640,alto:440}
  })
 }

 for(const tipo of ['solido','pintura']){
  const geo=mergeGeometries(partes[tipo])
  for(const p of partes[tipo])p.dispose()
  const mat=tipo==='solido'?new T.MeshLambertMaterial({vertexColors:true}):
   new T.MeshBasicMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:T.DoubleSide})
  const mesh=new T.Mesh(geo,mat)
  mesh.position.set(ox,0,oz)
  mesh.castShadow=tipo==='solido'
  mesh.receiveShadow=tipo==='solido'
  contenido.add(mesh)
 }
 // Текстурированные плоскости тоже записаны относительно локального начала.
 for(const o of contenido.children)if(o.material?.map)o.position.set(ox,0,oz)

 const sign=AUTOESCUELA.sign,lot=AUTOESCUELA.lot.center
 function actualizar(){
  const ds=Math.hypot(camera.position.x-sign.x,camera.position.z-sign.z)
  const dl=Math.hypot(camera.position.x-lot.x,camera.position.z-lot.z)
  contenido.visible=Math.min(ds,dl)<ALCANCE
 }
 actualizar()
 let ultimo=0
 const cuadro=ahora=>{
  if(ahora-ultimo>250){ultimo=ahora;actualizar()}
  requestAnimationFrame(cuadro)
 }
 requestAnimationFrame(cuadro)
 return {grupo,datos:AUTOESCUELA,oficina:AVTOCZON_OFICINA,actualizar,obstaculos,conos,liberar(){for(const q of quitar)q()}}
}
