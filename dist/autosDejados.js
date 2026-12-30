// Машины, которые игроки оставили стоять. Один список для трафика, такси и пешеходов.
// Сейчас это локальные машины с desplazado, которые не ведут прямо сейчас.
// Общие онлайн-машины подключаются через registrarFuenteAutosDejados.
import {cars,traffic} from './cars.js'

const {sin,cos,abs,hypot}=Math
const fuentes=[]
const lista=[]
const vistos=new Set()

export function registrarFuenteAutosDejados(fn){
 if(typeof fn!=='function')return ()=>{}
 fuentes.push(fn)
 return ()=>{
  const i=fuentes.indexOf(fn)
  if(i>=0)fuentes.splice(i,1)
 }
}

function apto(q,seat){
 if(!q||q===seat)return false
 if(!Number.isFinite(q.x)||!Number.isFinite(q.z)||q.x>9e4||q.z>9e4)return false
 if(q.obj&&q.obj.visible===false)return false
 return true
}

function agregar(q,seat){
 if(!apto(q,seat)||vistos.has(q))return
 vistos.add(q)
 lista.push(q)
}

// seat — машина, в которой сейчас сидит локальный игрок.
export function autosDejados(seat=null){
 lista.length=0
 vistos.clear()
 for(const grupo of [traffic,cars]){
  for(const q of grupo)if(q&&q.desplazado===true&&q!==seat)agregar(q,seat)
 }
 for(const fuente of fuentes){
  let extra=null
  try{extra=fuente()}catch{extra=null}
  if(!extra)continue
  for(const q of extra)agregar(q,seat)
 }
 return lista
}

export function autosDejadosCerca(x,z,radio,seat=null,salida=[]){
 salida.length=0
 const r2=radio*radio
 for(const q of autosDejados(seat)){
  const dx=q.x-x,dz=q.z-z
  if(dx*dx+dz*dz<=r2)salida.push(q)
 }
 return salida
}

export function huella(t){
 return {ancho:t?.contorno?.ancho??.95,largo:t?.contorno?.largo??2.24}
}

export function solapaHuella(t,x,z,radio=0){
 const dx=x-t.x,dz=z-t.z,a=t.a||0
 const lon=dx*sin(a)-dz*cos(a)
 const lat=dx*cos(a)+dz*sin(a)
 const h=huella(t)
 return abs(lon)<h.largo+radio&&abs(lat)<h.ancho+radio
}

export function semianchoTransversal(t,rumbo){
 const h=huella(t),d=(t.a||0)-rumbo
 return abs(cos(d))*h.ancho+abs(sin(d))*h.largo
}

// Корпус машины в точке (x,z) пересекает оставленную машину.
export function chocaDejado(x,z,propio,seat=null,margen=.3){
 const ancho=propio?.contorno?.ancho??.98
 const largo=propio?.contorno?.largo??2.24
 for(const t of autosDejados(seat)){
  if(t===propio)continue
  if(abs((t.nivel||0)-(propio?.nivel||0))>2.4)continue
  const dx=x-t.x,dz=z-t.z,a=t.a||0
  const lon=dx*sin(a)-dz*cos(a)
  const lat=dx*cos(a)+dz*sin(a)
  const h=huella(t)
  if(abs(lon)<h.largo+largo*.72&&abs(lat)<h.ancho+ancho+margen)return true
 }
 return false
}

// latObs и base — поперечные координаты от оси дороги, плюс справа от водителя.
export function elegirDesvioLateral({latObs,holgura,base,anchoVia,unico,contraOcupado=false}){
 const opciones=[]
 for(const absLat of [latObs-holgura,latObs+holgura]){
  const shift=absLat-base
  if(abs(shift)<.4)continue
  if(abs(absLat)>anchoVia-1.05)continue
  const contra=!unico&&absLat<-.2
  if(contra&&contraOcupado)continue
  const costo=abs(shift)+(contra?1.4:0)+(shift<0?.12:0)
  opciones.push({shift,absLat,contra,costo})
 }
 opciones.sort((a,b)=>a.costo-b.costo)
 return opciones[0]||null
}

// Боковой обход пешехода поперёк направления пути.
export function rodeoPeaton(x,z,ux,uz,seat,radio=.38){
 const l=hypot(ux,uz)||1
 const px=-uz/l,pz=ux/l
 const cerca=[]
 autosDejadosCerca(x,z,6.5,seat,cerca)
 if(!cerca.length)return null
 if(!cerca.some(t=>solapaHuella(t,x,z,radio)))return {libre:true}
 for(const dist of [.75,1.15,1.6,2.15,2.7])for(const lado of [1,-1]){
  const nx=x+px*dist*lado,nz=z+pz*dist*lado
  if(cerca.some(t=>solapaHuella(t,nx,nz,radio)))continue
  return {x:nx,z:nz,dx:px*dist*lado,dz:pz*dist*lado,dist}
 }
 return {libre:false}
}
