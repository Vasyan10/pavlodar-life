// Оформление первой части объектов Павлодара: ТЦ, АЗС и продуктовые магазины.
// Только внешний вид. Механики работ и метки на карте сюда не входят.
// Точки берутся из objetosPavlodarDatos.js. Грузовая площадка, заводы и склады оформляются следующей частью.
import {T,scene,camera} from './render.js'
import {altura} from './relieve.js'
import {OBJETOS_PAVLODAR} from './objetosPavlodarDatos.js'

const ALCANCE=420
const Y_RAYA=.191

// Продуктовые, у которых на фасаде уже есть своя вывеска. Вторую не ставим.
const COMIDA_CON_ВЫВЕСКОЙ=new Set([
 'food-small-satpaeva-47',
 'food-small-margulana-113',
 'food-madiyar-bekturova-75',
 'food-small-satpaeva-21',
 'food-ekler-satpaeva-174',
 'food-small-gorkogo-29',
 'food-small-mira-48',
 'food-inmart-lermontova-106',
 'food-small-kataeva-51',
 'food-greenwich-kamzina'
])

const adelante=h=>[Math.sin(h),-Math.cos(h)]
const вправо=h=>[Math.cos(h),Math.sin(h)]

function сдвиг(p,h,вперёд,вбок){
 const [fx,fz]=adelante(h),[rx,rz]=вправо(h)
 return {x:p.x+fx*вперёд+rx*вбок, z:p.z+fz*вперёд+rz*вбок}
}

const краски=new Map()
function краска(цвет){
 if(!краски.has(цвет))краски.set(цвет,new T.MeshLambertMaterial({color:цвет}))
 return краски.get(цвет)
}

function коробка(группа,цвет,x,z,y,w,h,d,поворот=0,тень=true){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),краска(цвет))
 m.position.set(x,altura(x,z)+y,z)
 m.rotation.y=-поворот
 m.castShadow=тень
 группа.add(m)
 return m
}

const текстуры=new Map()
function текстура(текст,фон,чернила){
 const ключ=текст+'|'+фон+'|'+чернила
 if(текстуры.has(ключ))return текстуры.get(ключ)
 const c=document.createElement('canvas')
 c.width=512;c.height=192
 const g=c.getContext('2d')
 g.fillStyle=фон
 g.fillRect(0,0,c.width,c.height)
 g.strokeStyle=чернила
 g.lineWidth=10
 g.strokeRect(10,10,c.width-20,c.height-20)
 g.fillStyle=чернила
 g.font='bold 118px "PT Sans", "DejaVu Sans", sans-serif'
 g.textAlign='center'
 g.textBaseline='middle'
 g.fillText(текст,c.width/2,c.height/2+4,c.width-48)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace
 t.anisotropy=2
 текстуры.set(ключ,t)
 return t
}

function табличка(группа,p,текст,ширина,высота,подъём,фон,чернила,столбы=true){
 const корень=new T.Group()
 корень.position.set(p.x,altura(p.x,p.z),p.z)
 корень.rotation.y=-(p.heading||0)
 if(столбы){
  for(const сторона of [-ширина*.38,ширина*.38]){
   const столб=new T.Mesh(new T.CylinderGeometry(.045,.05,подъём,6),краска(0x5c6166))
   столб.position.set(сторона,подъём/2,0)
   корень.add(столб)
  }
 }
 const щит=new T.Mesh(new T.BoxGeometry(ширина,высота,.08),краска(0x2c3338))
 щит.position.set(0,подъём,0)
 корень.add(щит)
 const карта=текстура(текст,фон,чернила)
 const лицо=new T.MeshBasicMaterial({map:карта})
 const перед=new T.Mesh(new T.PlaneGeometry(ширина-.08,высота-.06),лицо)
 перед.position.set(0,подъём,.05)
 корень.add(перед)
 const зад=new T.Mesh(new T.PlaneGeometry(ширина-.08,высота-.06),лицо)
 зад.position.set(0,подъём,-.05)
 зад.rotation.y=Math.PI
 корень.add(зад)
 группа.add(корень)
}

function разметка(группа,материал,x,z,ширина,длина,поворот){
 const линия=new T.Mesh(new T.PlaneGeometry(ширина,длина),материал)
 линия.rotation.x=-Math.PI/2
 линия.rotation.z=-поворот
 линия.position.set(x,altura(x,z)+Y_RAYA,z)
 группа.add(линия)
}

function рамка(группа,материал,центр,поворот,ширина,длина){
 const [fx,fz]=adelante(поворот),[rx,rz]=вправо(поворот)
 const половинаШ=ширина/2,половинаД=длина/2
 for(const s of [-1,1]){
  разметка(группа,материал,центр.x+rx*s*половинаШ,центр.z+rz*s*половинаШ,.12,длина,поворот)
  const линия=new T.Mesh(new T.PlaneGeometry(ширина,.12),материал)
  линия.rotation.x=-Math.PI/2
  линия.rotation.z=-поворот
  const x=центр.x+fx*s*половинаД,z=центр.z+fz*s*половинаД
  линия.position.set(x,altura(x,z)+Y_RAYA,z)
  группа.add(линия)
 }
}

function поддон(группа,точка){
 // Поддон сдвинут от точки взятия наружу, сама точка остаётся свободной.
 const место=сдвиг(точка,точка.heading||0,-1.7,1.3)
 const h=точка.heading||0
 коробка(группа,0x8a6232,место.x,место.z,.08,1.15,.14,.85,h,false)
 коробка(группа,0xc4a46a,место.x,место.z,.42,.7,.52,.55,h)
 коробка(группа,0xb08958,место.x,место.z,.92,.55,.42,.42,h+.2)
}

function прилавок(группа,точка){
 const место=сдвиг(точка,точка.heading||0,-1.5,1.6)
 const h=точка.heading||0
 коробка(группа,0x6d4c32,место.x,место.z,.48,1.5,.9,.55,h)
 коробка(группа,0xd8c7a2,место.x,место.z,.96,1.62,.08,.66,h,false)
}

function колонка(группа,x,z,h){
 коробка(группа,0xd9dde0,x,z,.7,.55,1.35,.42,h)
 коробка(группа,0x2f6f4e,x,z,1.15,.57,.28,.44,h,false)
 коробка(группа,0x3a3f44,x,z,.08,.7,.12,.55,h,false)
}

function стела(группа,точка,текст){
 const корень=new T.Group()
 корень.position.set(точка.x,altura(точка.x,точка.z),точка.z)
 корень.rotation.y=-(точка.heading||0)
 const столб=new T.Mesh(new T.BoxGeometry(.32,5.0,.32),краска(0x4e555b))
 столб.position.set(0,2.5,0)
 корень.add(столб)
 const щит=new T.Mesh(new T.BoxGeometry(3.6,1.7,.14),краска(0x1f4d38))
 щит.position.set(0,4.15,0)
 корень.add(щит)
 const карта=текстура(текст,'#1f4d38','#f4f1e6')
 const лицо=new T.MeshBasicMaterial({map:карта})
 for(const сторона of [1,-1]){
  const плоскость=new T.Mesh(new T.PlaneGeometry(3.4,1.52),лицо)
  плоскость.position.set(0,4.15,сторона*.08)
  if(сторона<0)плоскость.rotation.y=Math.PI
  корень.add(плоскость)
 }
 группа.add(корень)
}

function сторонаКолонок(lot){
 const центр=lot.center
 const выход=lot.exit||центр
 const h=lot.heading||0
 const [rx,rz]=вправо(h)
 const плюс={x:центр.x+rx*(lot.width/2-.7), z:центр.z+rz*(lot.width/2-.7)}
 const минус={x:центр.x-rx*(lot.width/2-.7), z:центр.z-rz*(lot.width/2-.7)}
 const dПлюс=Math.hypot(плюс.x-выход.x,плюс.z-выход.z)
 const dМинус=Math.hypot(минус.x-выход.x,минус.z-выход.z)
 return dПлюс>=dМинус?1:-1
}

function оформитьТЦ(группа,o,разметкаМат){
 // Название ТЦ уже есть на фасаде (City Centre, ЦУМ, Новый ЦУМ, Тулпар, Батыр, Greenwich).
 // Здесь только маленькие таблички работ, без повтора названия.
 const продавец=o.sellerCounter||o
 const грузчик=o.loaderFrom||o
 const рядом=Math.hypot(продавец.x-грузчик.x,продавец.z-грузчик.z)<4
 const местоПродавца=сдвиг(продавец,продавец.heading||0,-1.6,рядом?2.1:1.8)
 const местоГрузчика=сдвиг(грузчик,грузчик.heading||0,-1.6,рядом?-2.1:1.8)
 табличка(группа,{...местоПродавца,heading:продавец.heading||0},'Продавец',2.6,1.05,1.85,'#243044','#f4f1e6')
 табличка(группа,{...местоГрузчика,heading:грузчик.heading||0},'Грузчик',2.6,1.05,1.85,'#243044','#f4f1e6')
 поддон(группа,o.loaderFrom)
 прилавок(группа,o.sellerCounter)
 for(const цель of o.loaderTargets||[o.loaderTo]){
  рамка(группа,разметкаМат,цель,цель.heading||0,1.8,1.8)
 }
}

function оформитьАЗС(группа,o,разметкаМат){
 стела(группа,o.sign,o.nombre)
 const lot=o.lot
 if(!lot)return
 const h=lot.heading||0
 const сторона=сторонаКолонок(lot)
 const [fx,fz]=adelante(h),[rx,rz]=вправо(h)
 for(const вдоль of [-2.4,2.4]){
  const x=lot.center.x+fx*вдоль+rx*сторона*(lot.width/2-.75)
  const z=lot.center.z+fz*вдоль+rz*сторона*(lot.width/2-.75)
  колонка(группа,x,z,h)
 }
 // Полоса подъезда. У Кривенко центр площадки заходит на красную полосу тротуара, поэтому разметка сдвинута к зданию.
 const центрРазметки=o.id==='fuel-krivenko-23-5'?{x:lot.center.x-2.0,z:lot.center.z}:lot.center
 рамка(группа,разметкаМат,центрРазметки,h,Math.min(3.2,lot.width-3.2),Math.min(7.5,lot.length-4))
}

function оформитьЕду(группа,o){
 if(COMIDA_CON_ВЫВЕСКОЙ.has(o.id))return false
 табличка(группа,o.sign,o.nombre,1.8,.7,2.15,'#6b2d2d','#fff6e4')
 return true
}

export function objetosPavlodar({activo=true}={}){
 if(!activo)return {grupo:null,места:[]}
 const корень=new T.Group()
 корень.name='objetos-pavlodar'
 scene.add(корень)
 const разметкаМат=new T.MeshBasicMaterial({color:0xf2f0e6,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:T.DoubleSide})
 const места=[]
 for(const o of OBJETOS_PAVLODAR){
  if(!['mall','fuel_station','food_shop'].includes(o.type))continue
  const группа=new T.Group()
  группа.name=o.id
  if(o.type==='mall')оформитьТЦ(группа,o,разметкаМат)
  else if(o.type==='fuel_station')оформитьАЗС(группа,o,разметкаМат)
  else if(!оформитьЕду(группа,o))continue
  const якорь=o.type==='mall'?(o.loaderFrom||o):o
  места.push({id:o.id,type:o.type,x:якорь.x,z:якорь.z,группа,вСцене:false})
 }
 function обновить(){
  for(const место of места){
   const близко=Math.hypot(camera.position.x-место.x,camera.position.z-место.z)<ALCANCE
   if(близко&&!место.вСцене){корень.add(место.группа);место.вСцене=true}
   else if(!близко&&место.вСцене){корень.remove(место.группа);место.вСцене=false}
  }
 }
 обновить()
 let прошлый=0
 const кадр=сейчас=>{
  if(сейчас-прошлый>250){прошлый=сейчас;обновить()}
  requestAnimationFrame(кадр)
 }
 requestAnimationFrame(кадр)
 return {grupo:корень,места,обновить}
}
