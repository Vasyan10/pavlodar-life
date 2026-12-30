// Фасад здания АвтоЦОНа (Павлодар, ул. Космонавтов, 2, OSM 2021439832, 2 этажа).
// Переиспользует готовые примитивы Bogotown из clinicasPiezas.js (cara, tapa, ventanas, ventanal).
// Вывески нарисованы на canvas без сторонних логотипов и фото.
import {T,mats} from './render.js'
import {altura} from './relieve.js'
import {cara,tapa,ventanas,ventanal,centro,sol,vid,met} from './clinicasPiezas.js'

export const ID_AVTOCZON=2021439832

// Высота 2-этажного общественного здания (предположение: 2 этажа по ~3.8 м + парапет 0.8 м).
const ALTO=8.4
const BAJO=-.35

// Палитра корпоративного стиля СпецЦОН / «Правительство для граждан» (предположение по типовым зданиям).
const MURO=0xe6e4dc
const ZOCALO=0x3e454c
const TURQUESA=0x118a99
const AZUL=0x123a6b
const ALUMINIO=0xc9cfd4
const MARCO=0x8d979e
const VIDRIO=0x3f5e6e
const PUERTA=0x1d2d3a
const TECHO=0x7c8287

// Атлас вывесок 1024x256: верхняя полоса — главный фасад, нижняя — северная сторона у парковки.
const ATLAS={
 principal:[0,0,1024,128],
 norte:[0,128,1024,128]
}

function asegurarRotulo(){
 if(mats.avtoczonRotulo||typeof document==='undefined')return
 const c=document.createElement('canvas');c.width=1024;c.height=256
 const g=c.getContext('2d')

 const banda=([x,y,w,h],titulo,sub)=>{
  g.fillStyle='#123a6b';g.fillRect(x,y,w,h)
  g.fillStyle='#14a5b5';g.fillRect(x,y+h-16,w,16)
  g.fillStyle='#e6f6f8';g.fillRect(x,y,w,6)
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#ffffff'
  g.font='900 54px "PT Sans", "DejaVu Sans", Arial, sans-serif'
  g.fillText(titulo,x+w/2,y+h*.38)
  g.fillStyle='#bfeff4'
  g.font='700 28px "PT Sans", "DejaVu Sans", Arial, sans-serif'
  g.fillText(sub,x+w/2,y+h*.73)
 }
 banda(ATLAS.principal,'АвтоЦОН','МАМАНДАНДЫРЫЛҒАН ХҚКО  ·  СПЕЦЦОН')
 banda(ATLAS.norte,'АвтоЦОН  ·  Космонавтов, 2','ПРАВА · ЭКЗАМЕН · РЕГИСТРАЦИЯ')

 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 mats.avtoczonRotulo=new T.MeshPhongMaterial({
  map:t,emissiveMap:t,emissive:0x4a5560,specular:0x111111,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4
 })
}

function areaRing(r){
 let s=0
 for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];s+=a[0]*b[1]-b[0]*a[1]}
 return s
}

function rotuloEnCara(b,k,s0,s1,y0,y1,d,[ax,ay,aw,ah]){
 const u0=ax/1024,u1=(ax+aw)/1024,v1=1-ay/256,v0=1-(ay+ah)/256
 b.face('avtoczonRotulo',[k.P(s0,y0,d),k.P(s1,y0,d),k.P(s1,y1,d),k.P(s0,y1,d)],0xffffff,[u0,v0,u1,v0,u1,v1,u0,v1])
}

export function dibujarAvtoczon(b,id,ring,nivel=2){
 if(id!==ID_AVTOCZON||!ring||ring.length<3)return false
 asegurarRotulo()
 const [cx,cz]=centro(ring)
 const C={b,T,base:altura(cx,cz),altura,n:nivel}
 const giro=areaRing(ring)<0
 const n=ring.length

 // Плоская кровля с парапетом.
 tapa(C,ring,ALTO-.04,sol,TECHO)

 for(let i=0;i<n;i++){
  const a=ring[i],e=ring[(i+1)%n]
  const k=giro?cara(C,a,e):cara(C,e,a)
  // Определяем ориентацию внешней нормали грани.
  const [p0x,p0z]=k.xz(k.L/2,0),[p1x,p1z]=k.xz(k.L/2,1)
  const nx=p1x-p0x,nz=p1z-p0z
  const esEsteEntrada=nx>.85&&k.L>10
  const esNorte=nz<-.85&&k.L>12
  const esLarga=k.L>=10

  // Основная стена.
  k.pa(sol,MURO,0,BAJO,k.L,ALTO-BAJO,0)
  // Тёмный цоколь.
  k.pa(sol,ZOCALO,0,BAJO,k.L,.85-BAJO,.025)
  // Межэтажная бирюзовая корпоративная полоса.
  k.pa(sol,TURQUESA,0,3.95,k.L,.52,.045)
  // Верхний тёмно-синий фриз парапета и алюминиевый отлив.
  k.pa(sol,AZUL,0,7.42,k.L,ALTO-7.42,.045)
  if(nivel>=1)k.pa(met,ALUMINIO,0,ALTO-.09,k.L,.11,.08)

  if(esEsteEntrada){
   // Главный восточный входной павильон (обращён к ул. Космонавтов, прямо за навесом входа).
   const m=.85
   // Угловые композитные пилоны.
   k.cu(sol,ALUMINIO,0,0,m,7.42,0,.14)
   k.cu(sol,ALUMINIO,k.L-m,0,m,7.42,0,.14)
   // Сплошной витраж 1–2 этажей из clinicasPiezas.js.
   ventanal(k,m,.85,k.L-m*2,6.50,.06,VIDRIO,1.6,1.65,MARCO)
   // Входная группа (стеклянные двустворчатые двери по центру, не мешают навесу на x>=40323).
   if(nivel>=1){
    const dw=3.4,dx=(k.L-dw)/2
    k.cu(sol,0x2a353e,dx-.18,0,dw+.36,2.85,0,.12)
    k.pa(vid,PUERTA,dx,.04,dw,2.68,.13)
    if(nivel===2){
     k.pa(sol,ALUMINIO,dx+dw/2-.03,.04,.06,2.68,.145)
     k.pa(sol,ALUMINIO,dx+dw/2-.28,1.15,.05,.45,.16)
     k.pa(sol,ALUMINIO,dx+dw/2+.23,1.15,.05,.45,.16)
     // Лёгкий козырёк-планка над дверью.
     k.cu(sol,TURQUESA,dx-.35,2.78,dw+.7,.16,0,.18)
    }
   }
   // Главная вывеска «АвтоЦОН · МАМАНДАНДЫРЫЛҒАН ХҚКО» на фризе.
   const rw=Math.min(11.6,k.L-1.6),rx=(k.L-rw)/2
   rotuloEnCara(b,k,rx,rx+rw,7.45,8.36,.09,ATLAS.principal)
  }else if(esLarga){
   // Длинные северный, южный и западный фасады: готовая сетка окон ventanas() из clinicasPiezas.js.
   ventanas(k,{
    y:1.18,pisos:2,h:3.68,x0:1.1,x1:k.L-1.1,
    paso:3.1,w:2.05,alto:1.95,marco:MARCO,muro:[sol,MURO],hojas:2,d:.04,claro:VIDRIO
   })
   // Вертикальные композитные лопатки на ближнем уровне.
   if(nivel===2){
    const tramos=Math.max(2,Math.round(k.L/9.5))
    for(let j=1;j<tramos;j++){
     const sx=k.L*j/tramos
     k.cu(sol,ALUMINIO,sx-.16,.85,.32,6.57,0,.11)
    }
   }
   // Вторая вывеска на северном фасаде со стороны парковки.
   if(esNorte&&k.L>16){
    const rw=Math.min(9.6,k.L-4),rx=(k.L-rw)/2
    rotuloEnCara(b,k,rx,rx+rw,7.46,8.34,.08,ATLAS.norte)
   }
  }else if(k.L>=3.5&&nivel>=1){
   // Средние боковые простенки: по одному окну на этаж.
   ventanas(k,{
    y:1.18,pisos:2,h:3.68,x0:.6,x1:k.L-.6,
    paso:3.2,w:1.6,alto:1.95,marco:MARCO,muro:[sol,MURO],hojas:2,d:.04,claro:VIDRIO
   })
  }
 }

 // Компактные вентблоки на кровле через b.face (только на ближнем уровне).
 if(nivel===2){
  const cajaTecho=(rx,rz,w,h,d,c,m)=>{
   const x0=rx-w/2,x1=rx+w/2,z0=rz-d/2,z1=rz+d/2
   const y0=ALTO-.04+(C.base-altura(rx,rz)),y1=y0+h
   b.face(m,[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],c)
   b.face(m,[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],c)
   b.face(m,[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],c)
   b.face(m,[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],c)
   b.face(m,[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],c)
  }
  for(const [dx,dz,w,d] of [[-7,-4,3.2,2.2],[5,3,2.6,1.8]]){
   cajaTecho(cx+dx,cz+dz,w,1.1,d,0x9aa2a8,met)
  }
 }
 return true
}
