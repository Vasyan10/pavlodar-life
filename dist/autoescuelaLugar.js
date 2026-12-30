// Место автошколы «АвтоЦОН» в Павлодаре: вывеска у восточной стороны здания и учебная площадка на автодроме.
// Только оформление. Метка на карте, машины, экзамен и интерфейс сюда не входят.
// Координаты совпадают с /workspace/shared/autoescuela.json (АвтоЦОН, ул. Космонавтов, 2).
import {T,scene,camera} from './render.js'
import {altura} from './relieve.js'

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
// Проезды лежат на 0.185. Разметка чуть выше, без второй плиты асфальта: карман автодрома уже мощёный.
const Y_RAYA=.191

function texturaLetrero(texto){
 const c=document.createElement('canvas')
 c.width=1024;c.height=320
 const g=c.getContext('2d')
 g.fillStyle='#123a6b'
 g.fillRect(0,0,c.width,c.height)
 g.strokeStyle='#f4f1e6'
 g.lineWidth=18
 g.strokeRect(16,16,c.width-32,c.height-32)
 g.fillStyle='#ffffff'
 g.font='bold 190px "PT Sans", "DejaVu Sans", sans-serif'
 g.textAlign='center'
 g.textBaseline='middle'
 g.fillText(texto,c.width/2,c.height/2+8)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace
 t.anisotropy=4
 return t
}

function letrero(grupo){
 const {x,z,heading,text}=AUTOESCUELA.sign
 const base=altura(x,z)
 const raiz=new T.Group()
 raiz.position.set(x,base,z)
 // Лицевая сторона плоскости смотрит в +Z; поворот −heading направляет её по heading.
 raiz.rotation.y=-heading
 const posteMat=new T.MeshLambertMaterial({color:0x5c6166})
 for(const lado of [-1.55,1.55]){
  const poste=new T.Mesh(new T.CylinderGeometry(.07,.08,3.15,8),posteMat)
  poste.position.set(lado,1.57,0)
  poste.castShadow=true
  raiz.add(poste)
 }
 const mapa=texturaLetrero(text)
 const cara=new T.MeshBasicMaterial({map:mapa})
 const tablero=new T.Mesh(new T.BoxGeometry(3.7,1.25,.12),new T.MeshLambertMaterial({color:0x0e2c52}))
 tablero.position.set(0,2.55,0)
 tablero.castShadow=true
 raiz.add(tablero)
 const frente=new T.Mesh(new T.PlaneGeometry(3.55,1.12),cara)
 frente.position.set(0,2.55,.07)
 raiz.add(frente)
 const espalda=new T.Mesh(new T.PlaneGeometry(3.55,1.12),cara)
 espalda.position.set(0,2.55,-.07)
 espalda.rotation.y=Math.PI
 raiz.add(espalda)
 grupo.add(raiz)
}

function cono(grupo,x,z){
 const base=altura(x,z)
 const cuerpo=new T.Mesh(new T.ConeGeometry(.22,.7,10),new T.MeshLambertMaterial({color:0xe25b12}))
 cuerpo.position.set(x,base+.36,z)
 cuerpo.castShadow=true
 grupo.add(cuerpo)
 const banda=new T.Mesh(new T.CylinderGeometry(.13,.16,.08,10),new T.MeshBasicMaterial({color:0xf4f1e6}))
 banda.position.set(x,base+.42,z)
 grupo.add(banda)
 const pie=new T.Mesh(new T.BoxGeometry(.46,.04,.46),new T.MeshLambertMaterial({color:0x2a2a2a}))
 pie.position.set(x,base+.19,z)
 grupo.add(pie)
}

function raya(grupo,material,x,z,ancho,largo,y){
 const linea=new T.Mesh(new T.PlaneGeometry(ancho,largo),material)
 linea.rotation.x=-Math.PI/2
 linea.position.set(x,y,z)
 grupo.add(linea)
}

export function autoescuelaLugar({activo=true}={}){
 if(!activo)return {grupo:null,datos:AUTOESCUELA}
 const grupo=new T.Group()
 grupo.name='autoescuela-lugar'
 const contenido=new T.Group()
 grupo.add(contenido)
 scene.add(grupo)

 const rayaMat=new T.MeshBasicMaterial({color:0xf2f0e6,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:T.DoubleSide})
 const cx=AUTOESCUELA.lot.center.x,cz=AUTOESCUELA.lot.center.z
 const y=altura(cx,cz)+Y_RAYA

 // Разметка четырёх мест: машины стоят носом на север, места идут с запада на восток.
 const xs=AUTOESCUELA.carSpawns.map(c=>c.x)
 const paso=xs[1]-xs[0]
 const limites=[xs[0]-paso/2]
 for(let i=1;i<xs.length;i++)limites.push((xs[i-1]+xs[i])/2)
 limites.push(xs[xs.length-1]+paso/2)
 const z0=36832.3,z1=36837.7
 for(const x of limites) raya(contenido,rayaMat,x,(z0+z1)/2,.12,z1-z0,y)
 // Задняя линия мест, с южной стороны кармана.
 raya(contenido,rayaMat,(limites[0]+limites[limites.length-1])/2,z1,limites[limites.length-1]-limites[0],.12,y)

 letrero(contenido)
 // Конусы у западного края площадки, вне мест машин и вне выезда на восток.
 cono(contenido,40281.5,36832.1)
 cono(contenido,40281.5,36837.9)

 const sign=AUTOESCUELA.sign, lot=AUTOESCUELA.lot.center
 function actualizar(){
  const ds=Math.hypot(camera.position.x-sign.x,camera.position.z-sign.z)
  const dl=Math.hypot(camera.position.x-lot.x,camera.position.z-lot.z)
  contenido.visible=Math.min(ds,dl)<ALCANCE
 }
 actualizar()
 // Отсечение по расстоянию без правок игрового цикла.
 let ultimo=0
 const cuadro=ahora=>{
  if(ahora-ultimo>250){ultimo=ahora;actualizar()}
  requestAnimationFrame(cuadro)
 }
 requestAnimationFrame(cuadro)
 return {grupo,datos:AUTOESCUELA,actualizar}
}
