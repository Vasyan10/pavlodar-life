// Площадка автосалона Aster.kz, ул. Торговая, 1 (autodealer-aster).
// Только оформление: покрытие, разметка мест, вывеска. Модель здания, покупка и выдача машин сюда не входят.
// Точки совпадают с dealer в /workspace/shared/parkovki.json и autodealer-aster в /workspace/shared/obekty.json.
import {T,scene,camera} from './render.js'
import {altura} from './relieve.js'

export const AVTOSALON_ASTER={
 id:'autodealer-aster',
 nombre:'Автосалон Aster.kz',
 direccion:'ул. Торговая, 1',
 // Покрытие: площадка перед восточным фасадом и проезд от неё на юг к выезду.
 pavement:[
  [39006.6,37324.6],[39024.6,37324.0],[39025.3,37356.0],[39022.6,37370.5],[39019.0,37376.0],
  [38984.6,37406.6],[38976.6,37397.6],[39010.6,37367.4],[39007.2,37355.2]
 ],
 // Проезд вдоль восточного края площадки, по нему машины выезжают на юг.
 aisle:[[39017.5,37326.5],[39017.5,37369.0],[38980.07,37402.25]],
 // Шесть мест показа: пять новых машин из tz-cars.md и шестое — подержанная (модель пока не выбрана).
 display:[
  {model:'Chevrolet Cobalt',x:39010.45,z:37327.71,heading:1.5388},
  {model:'Hyundai Sonata',x:39010.57,z:37331.21,heading:1.5388},
  {model:'Kia K5',x:39010.68,z:37334.70,heading:1.5388},
  {model:'Toyota Camry 2.5',x:39010.79,z:37338.20,heading:1.5388},
  {model:'Toyota Camry 3.5',x:39010.90,z:37341.70,heading:1.5388},
  {model:null,used:true,x:39010.95,z:37345.16,heading:1.5388}
 ],
 delivery:{x:39011.30,z:37350.60,heading:1.5388},
 exit:{x:38980.07,z:37402.25,heading:-0.6571},
 sign:{x:39023.4,z:37336.0,heading:-1.5708}
}

const ALCANCE=420
const БЕЛЫЙ=0xf2f0e6, ЖЁЛТЫЙ=0xe8c23a, АСФАЛЬТ=0x4a4c4f
const вперёд=h=>[Math.sin(h),-Math.cos(h)]
const вправо=h=>[Math.cos(h),Math.sin(h)]

function полотно(точки,цвет,подъём){
 const форма=new T.Shape()
 точки.forEach(([x,z],i)=>i?форма.lineTo(x,-z):форма.moveTo(x,-z))
 форма.closePath()
 const g=new T.ShapeGeometry(форма)
 const pos=g.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=-pos.getY(i)
  pos.setXYZ(i,x,altura(x,z)+подъём,z)
 }
 pos.needsUpdate=true
 g.computeVertexNormals()
 return new T.Mesh(g,new T.MeshLambertMaterial({color:цвет,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,side:T.DoubleSide}))
}

function линия(группа,мат,a,b,ширина=.12,подъём=.2){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
 if(l<.01)return
 const n=Math.max(1,Math.ceil(l/3))
 for(let i=0;i<n;i++){
  const p=[a[0]+dx*i/n,a[1]+dz*i/n],q=[a[0]+dx*(i+1)/n,a[1]+dz*(i+1)/n]
  const m=new T.Mesh(new T.PlaneGeometry(ширина,Math.hypot(q[0]-p[0],q[1]-p[1])+.02),мат)
  const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2
  m.position.set(x,altura(x,z)+подъём,z)
  m.rotation.order='YXZ'
  m.rotation.y=-Math.atan2(q[0]-p[0],-(q[1]-p[1]))
  m.rotation.x=-Math.PI/2
  группа.add(m)
 }
}

function рамкаМеста(группа,мат,место,ширина,длина){
 const h=место.heading,[fx,fz]=вперёд(h),[rx,rz]=вправо(h)
 const угол=(sf,sr)=>[место.x+fx*sf*длина/2+rx*sr*ширина/2, место.z+fz*sf*длина/2+rz*sr*ширина/2]
 const c=[угол(-1,-1),угол(-1,1),угол(1,1),угол(1,-1)]
 for(let i=0;i<4;i++)линия(группа,мат,c[i],c[(i+1)%4])
}

function надписьНаЗемле(группа,текст,место,ширина,длина,цвет){
 const c=document.createElement('canvas')
 c.width=512;c.height=160
 const g=c.getContext('2d')
 g.clearRect(0,0,c.width,c.height)
 g.fillStyle=цвет
 g.font='bold 104px "PT Sans", "DejaVu Sans", sans-serif'
 g.textAlign='center';g.textBaseline='middle'
 g.fillText(текст,256,84,490)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(длина,ширина),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,side:T.DoubleSide}))
 m.rotation.order='YXZ'
 // Текст читается со стороны проезда (с востока): верх букв смотрит на запад.
 m.rotation.y=-место.heading+Math.PI/2
 m.rotation.x=-Math.PI/2
 m.position.set(место.x,altura(место.x,место.z)+.21,место.z)
 группа.add(m)
}

function вывеска(группа,s){
 const корень=new T.Group()
 корень.position.set(s.x,altura(s.x,s.z),s.z)
 корень.rotation.y=-s.heading
 const столб=new T.Mesh(new T.BoxGeometry(.28,3.62,.28),new T.MeshLambertMaterial({color:0x4e555b}))
 столб.position.set(0,1.81,0);столб.castShadow=true
 корень.add(столб)
 const щит=new T.Mesh(new T.BoxGeometry(4.6,2.0,.16),new T.MeshLambertMaterial({color:0x12304f}))
 щит.position.set(0,4.6,0);щит.castShadow=true
 корень.add(щит)
 const c=document.createElement('canvas')
 c.width=1024;c.height=448
 const g=c.getContext('2d')
 g.fillStyle='#12304f';g.fillRect(0,0,c.width,c.height)
 g.strokeStyle='#f4f1e6';g.lineWidth=14;g.strokeRect(16,16,c.width-32,c.height-32)
 g.fillStyle='#f4f1e6';g.textAlign='center';g.textBaseline='middle'
 g.font='bold 150px "PT Sans", "DejaVu Sans", sans-serif'
 g.fillText('АВТОСАЛОН',512,150,960)
 g.fillStyle='#ffd24a'
 g.font='bold 170px "PT Sans", "DejaVu Sans", sans-serif'
 g.fillText('Aster.kz',512,320,960)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 const лицо=new T.MeshBasicMaterial({map:t,side:T.DoubleSide})
 for(const сторона of [1,-1]){
  const п=new T.Mesh(new T.PlaneGeometry(4.4,1.9),лицо)
  п.position.set(0,4.6,сторона*.12)
  if(сторона<0)п.rotation.y=Math.PI
  корень.add(п)
 }
 группа.add(корень)
}

export function avtosalonAster({activo=true}={}){
 if(!activo)return {grupo:null}
 const группа=new T.Group()
 группа.name='avtosalon-aster'
 группа.add(полотно(AVTOSALON_ASTER.pavement,АСФАЛЬТ,.17))
 const белый=new T.MeshBasicMaterial({color:БЕЛЫЙ,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:T.DoubleSide})
 const жёлтый=new T.MeshBasicMaterial({color:ЖЁЛТЫЙ,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:T.DoubleSide})
 // Место 2,6 × 5,4 м: машина стоит носом на восток, к проезду.
 for(const место of AVTOSALON_ASTER.display){
  рамкаМеста(группа,место.used?жёлтый:белый,место,5.4,2.6)
  if(место.used)надписьНаЗемле(группа,'С ПРОБЕГОМ',{...место,x:место.x-1.2},1.0,3.2,'#e8c23a')
 }
 рамкаМеста(группа,жёлтый,AVTOSALON_ASTER.delivery,5.8,3.0)
 надписьНаЗемле(группа,'ВЫДАЧА',{...AVTOSALON_ASTER.delivery,x:AVTOSALON_ASTER.delivery.x-1.3},1.0,3.2,'#e8c23a')
 // Край проезда: пунктир вдоль восточной стороны мест.
 for(let z=37326.5;z<37368;z+=4)линия(группа,белый,[39015.2,z],[39015.2,z+2],.1)
 вывеска(группа,AVTOSALON_ASTER.sign)
 scene.add(группа)
 const якорь=AVTOSALON_ASTER.sign
 function обновить(){группа.visible=Math.hypot(camera.position.x-якорь.x,camera.position.z-якорь.z)<ALCANCE}
 обновить()
 let прошлый=0
 const кадр=сейчас=>{if(сейчас-прошлый>250){прошлый=сейчас;обновить()}requestAnimationFrame(кадр)}
 requestAnimationFrame(кадр)
 return {grupo:группа,datos:AVTOSALON_ASTER,обновить}
}
