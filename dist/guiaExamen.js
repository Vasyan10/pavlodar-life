// Guía visual del examen: una sola malla con flechas sobre el tramo actual y el comienzo del siguiente.
import {TRAMOS_EXAMEN} from './tramosExamen.js'

const ALTURA_GUIA=.27

function preparar(linea){
 const acum=[0]
 for(let i=1;i<linea.length;i++)acum.push(acum[i-1]+Math.hypot(linea[i][0]-linea[i-1][0],linea[i][1]-linea[i-1][1]))
 return {linea,acum,total:acum[acum.length-1]}
}
function muestra(t,s){
 for(let i=1;i<t.linea.length;i++){
  if(s<=t.acum[i]||i===t.linea.length-1){
   const a=t.linea[i-1],b=t.linea[i],l=t.acum[i]-t.acum[i-1]
   const u=l?Math.max(0,Math.min(1,(s-t.acum[i-1])/l)):0
   return {x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,dx:l?(b[0]-a[0])/l:1,dz:l?(b[1]-a[1])/l:0}
  }
 }
 return {x:t.linea[0][0],z:t.linea[0][1],dx:1,dz:0}
}

export function lineasGuia(indice,salida=null){
 const t=TRAMOS_EXAMEN[indice]
 if(!t)return null
 let actual=t.linea
 if(indice===0&&salida){
  // Desde la plaza concreta, hacia el este por la plataforma.
  actual=[[salida.x,salida.z],...t.linea.slice(1)]
 }
 return {actual,siguiente:t.siguiente}
}

export function crearGuiaExamen({T,scene,altura}){
 const grupo=new T.Group()
 grupo.name='autoescuela-guia'
 const material=new T.MeshBasicMaterial({
  vertexColors:true,transparent:true,opacity:.92,depthWrite:false,depthTest:true,side:T.DoubleSide,fog:false,
  polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,
 })
 let malla=null

 function quitar(){
  if(malla){grupo.remove(malla);malla.geometry.dispose();malla=null}
  scene.remove(grupo)
 }

 function mostrar(indice,salida=null){
  quitar()
  const lineas=lineasGuia(indice,salida)
  if(!lineas)return
  const [ox,oz]=lineas.actual[0]
  const pos=[],col=[]
  const tri=(a,b,c,color)=>{for(const q of [a,b,c]){pos.push(q[0]-ox,altura(q[0],q[1])+ALTURA_GUIA,q[1]-oz);col.push(color.r,color.g,color.b)}}
  const quad=(a,b,c,d,color)=>{tri(a,b,c,color);tri(a,c,d,color)}

  function pintar(linea,color,paso){
   if(linea.length<2)return
   const t=preparar(linea)
   // Franja central fina, dividida para seguir el relieve.
   for(let s=0;s<t.total-.01;s+=2){
    const e=Math.min(t.total,s+2),a=muestra(t,s),b=muestra(t,e)
    const l=Math.hypot(b.x-a.x,b.z-a.z)
    if(l<.01)continue
    const nx=-(b.z-a.z)/l*.09,nz=(b.x-a.x)/l*.09
    quad([a.x+nx,a.z+nz],[b.x+nx,b.z+nz],[b.x-nx,b.z-nz],[a.x-nx,a.z-nz],color)
   }
   for(let s=Math.min(2,t.total/2);s<t.total;s+=paso){
    const m=muestra(t,s)
    const pt=(f,l)=>[m.x+m.dx*f-m.dz*l,m.z+m.dz*f+m.dx*l]
    const punta=pt(.85,0),izq=pt(-.55,-.95),der=pt(-.55,.95)
    const punta2=pt(.2,0),izq2=pt(-1.1,-.95),der2=pt(-1.1,.95)
    const inicio=pos.length
    quad(punta,izq,izq2,punta2,color)
    quad(punta,punta2,der2,der,color)
    // Las flechas quedan 3 cm por encima de la franja central.
    for(let i=inicio+1;i<pos.length;i+=3)pos[i]+=.03
   }
  }
  pintar(lineas.actual,new T.Color(0x35f2dc),5)
  pintar(lineas.siguiente,new T.Color(0xffdb61),5)

  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.computeBoundingSphere()
  malla=new T.Mesh(g,material)
  malla.name='autoescuela-guia-tramo'
  malla.position.set(ox,0,oz)
  malla.renderOrder=5
  malla.userData.indice=indice
  grupo.add(malla)
  scene.add(grupo)
 }
 return {mostrar,quitar,grupo,get visible(){return !!malla&&grupo.parent===scene}}
}
