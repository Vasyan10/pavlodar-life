// Место автошколы «АвтоЦОН» в Павлодаре: вход, пост экзаменатора и указатели к автодрому.
// Только оформление. Метка на карте, машины, экзамен и интерфейс сюда не входят.
// Координаты совпадают с /workspace/shared/autoescuela.json (АвтоЦОН, ул. Космонавтов, 2).
import {T,scene,camera} from './render.js'
import {altura} from './relieve.js'
import {mergeGeometries} from './BufferGeometryUtils.js'
import {solidoSuelto} from './espacio.js'
import {ENTRADA_AUTOCZON,RUTA_EXAMEN,AREA_ESTACIONAMIENTO} from './datosAutoescuela.js'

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
 return {grupo,datos:AUTOESCUELA,actualizar,obstaculos,conos,liberar(){for(const q of quitar)q()}}
}
