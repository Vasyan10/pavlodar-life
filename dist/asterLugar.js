// Автосалон Aster.kz, ул. Торговая, 1: стеклянный фасад шоурума по образцу Bogotown
// (концессионеры Toyota Yokomotor в nqsCentro.js и Renault в autopistaSurFrentes.js), вход в кабинет.
import {T,scene,camera,Batch} from './render.js'
import {altura} from './relieve.js'
import {cara,con,sol,vid,ventanal} from './clinicasPiezas.js'
import {registrarKabinet,puntoOficinaDe} from './kabinety.js'

// Восточная стена здания OSM 169710679, лицом к существующей площадке автосалона.
const muroX=z=>39002.05+(z-37301.15)*(39004.44-39002.05)/(37376.6-37301.15)

export const ASTER_KABINET={
 id:'autodealer-aster',
 nombre:'Автосалон Aster.kz · Кабинет',
 titulo:'АВТОСАЛОН ASTER.KZ',
 subtitulo:'ул. Торговая, 1 · Продажа автомобилей',
 // Вход южнее площадки выдачи, в пешеходном проходе у стены.
 entrada:{x:39005.1,z:37356.5,a:-Math.PI/2,r:1.8,etiqueta:'Войти в кабинет · Автосалон Aster.kz'},
 salida:{x:39005.3,z:37356.5,a:Math.PI/2},
 // Одноэтажное здание по 2ГИС: комната над крышей.
 sitio:{x:38982.0,z:37338.0,sobre:9},
 oficina:{u:3.0,v:2.45,r:2.2,a:Math.PI,etiqueta:'Стол менеджера'},
}
registrarKabinet(ASTER_KABINET)

export const ASTER_LUGAR={
 id:'autodealer-aster',
 buildingId:2069710679,
 entrance:ASTER_KABINET.entrada,
 office:puntoOficinaDe(ASTER_KABINET),
}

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

function cartelUnlit(grupo,x,y,z,a,w,h,tex){
 const mat=new T.MeshBasicMaterial({map:tex,fog:false})
 const geo=new T.PlaneGeometry(w,h)
 const m=new T.Mesh(geo,mat)
 m.position.set(x,y,z)
 m.rotation.y=a
 grupo.add(m)
}

export function asterLugar({activo=true}={}){
 if(!activo)return {grupo:null}
 const grupo=new T.Group()
 grupo.name='aster-lugar'
 const contenido=new T.Group()
 grupo.add(contenido)
 scene.add(grupo)

 const b=new Batch(contenido,false,false)
 const C={b,T,base:altura(39004,37343),altura,n:2}
 const k=cara(C,[muroX(37361),37361],[muroX(37325),37325])
 const L=k.L
 const puerta=L*(37361-37356.5)/36

 // Стеклянная витрина шоурума, светлый фриз и тёмный козырёк.
 k.pa(con,0xd9dcda,0,-.3,L,6.2,.06)
 k.cu(sol,0x77736a,0,-.1,L,.4,.06,.22)
 ventanal(k,.2,.3,puerta-1.8,3.75,.12,0x465b64,1.5,3.75,0x9fa8aa)
 ventanal(k,puerta+1.6,.3,L-.2-(puerta+1.6),3.75,.12,0x465b64,1.5,3.75,0x9fa8aa)
 k.pa(vid,0x243943,puerta-1.5,.05,3,3.15,.16)
 for(const u of [puerta-1.55,puerta,puerta+1.55])k.cu(sol,0x12304f,u-.07,.03,.14,3.3,.12,.27)
 k.cu(sol,0x12304f,puerta-1.62,3.2,3.24,.85,.12,.27)
 for(const u of [puerta-.22,puerta+.22])k.cu(sol,0xc8cccd,u-.025,1,.05,.65,.17,.24)

 k.cu(sol,0x23282c,0,4.05,L,.16,.06,.9)
 k.cu(con,0xeeefee,0,4.21,L,.25,.06,.22)
 k.cu(sol,0x12304f,L/2-7,4.42,14,1.42,.06,.28)
 k.cu(sol,0x38a8d5,0,4.46,L/2-7,.12,.06,.16)
 k.cu(sol,0x38a8d5,L/2+7,4.46,L/2-7,.12,.06,.16)
 k.cu(con,0xeeefee,0,5.86,L,.18,.06,.3)

 const giro=Math.atan2(-(k.xz(1,0)[1]-k.xz(0,0)[1]),k.xz(1,0)[0]-k.xz(0,0)[0])
 const pSign=k.P(L/2,5.13,.32)
 cartelUnlit(contenido,pSign[0],pSign[1],pSign[2],giro,13.7,1.34,
  lienzoTexto(['АВТОСАЛОН Aster.kz','ул. Торговая, 1 · Новые автомобили и с пробегом'],{fondo:'#12304f',borde:'#f4f1e6',tinta:'#ffffff',acento:'#ffd24a'}))
 const pDoor=k.P(puerta,3.65,.31)
 cartelUnlit(contenido,pDoor[0],pDoor[1],pDoor[2],giro,3.0,.65,
  lienzoTexto(['ВХОД · МЕНЕДЖЕР'],{fondo:'#12304f',borde:'#38a8d5',ancho:512,alto:128}))
 for(const _ of b.terminar()){}

 function actualizar(){contenido.visible=Math.hypot(camera.position.x-39004,camera.position.z-37343)<380}
 actualizar()
 let ultimo=0
 const cuadro=ahora=>{
  if(ahora-ultimo>300){ultimo=ahora;actualizar()}
  requestAnimationFrame(cuadro)
 }
 requestAnimationFrame(cuadro)
 return {grupo,datos:ASTER_LUGAR,actualizar}
}
