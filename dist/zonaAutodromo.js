import {AUTODROMO,RUTA_EXAMEN,AREA_ESTACIONAMIENTO,PLAZAS_EXAMEN} from './datosAutoescuela.js'

// Граница самого автодрома АвтоЦОНа. Окружающие городские улицы остаются свободными.
export const ZONA_AUTODROMO=AUTODROMO.poligono
const xs=ZONA_AUTODROMO.map(p=>p[0]),zs=ZONA_AUTODROMO.map(p=>p[1])
const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)

export function enAutodromo(x,z){
 if(x<minX||x>maxX||z<minZ||z>maxZ)return false
 let dentro=false
 for(let i=0,j=ZONA_AUTODROMO.length-1;i<ZONA_AUTODROMO.length;j=i++){
  const [ax,az]=ZONA_AUTODROMO[j],[bx,bz]=ZONA_AUTODROMO[i]
  const cruz=(bx-ax)*(z-az)-(bz-az)*(x-ax)
  if(Math.abs(cruz)<1e-7&&x>=Math.min(ax,bx)-1e-7&&x<=Math.max(ax,bx)+1e-7&&
     z>=Math.min(az,bz)-1e-7&&z<=Math.max(az,bz)+1e-7)return true
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)dentro=!dentro
 }
 return dentro
}

// Параметры пересечения отрезка с выпуклым контуром автодрома.
export function intervaloAutodromo(x1,z1,x2,z2){
 if(Math.max(x1,x2)<minX||Math.min(x1,x2)>maxX||Math.max(z1,z2)<minZ||Math.min(z1,z2)>maxZ)return null
 let area=0
 for(let i=0;i<ZONA_AUTODROMO.length;i++){
  const a=ZONA_AUTODROMO[i],b=ZONA_AUTODROMO[(i+1)%ZONA_AUTODROMO.length]
  area+=(a[0]-minX)*(b[1]-minZ)-(b[0]-minX)*(a[1]-minZ)
 }
 const signo=area>=0?1:-1,dx=x2-x1,dz=z2-z1
 let desde=0,hasta=1
 for(let i=0;i<ZONA_AUTODROMO.length;i++){
  const a=ZONA_AUTODROMO[i],b=ZONA_AUTODROMO[(i+1)%ZONA_AUTODROMO.length]
  const ex=b[0]-a[0],ez=b[1]-a[1]
  const inicio=signo*(ex*(z1-a[1])-ez*(x1-a[0]))
  const cambio=signo*(ex*dz-ez*dx)
  if(Math.abs(cambio)<1e-10){
   if(inicio<0)return null
   continue
  }
  const t=-inicio/cambio
  if(cambio>0)desde=Math.max(desde,t)
  else hasta=Math.min(hasta,t)
  if(desde>hasta)return null
 }
 return [desde,hasta]
}

export function cruzaAutodromo(x1,z1,x2,z2){
 return intervaloAutodromo(x1,z1,x2,z2)!==null
}

// Припаркованные машины не появляются ни на автодроме, ни в полосе вдоль маршрута экзамена.
const LINEAS_SIN_PARQUEO=[
 RUTA_EXAMEN.recorrido,
 AREA_ESTACIONAMIENTO.salida,
 ...PLAZAS_EXAMEN.map(c=>[[c.x,c.z],AREA_ESTACIONAMIENTO.salida[0]])
]
const MARGEN_PARQUEO=6
export function sinParqueoAutodromo(x,z){
 if(x<minX-MARGEN_PARQUEO||x>maxX+MARGEN_PARQUEO||z<minZ-MARGEN_PARQUEO||z>maxZ+MARGEN_PARQUEO)return false
 if(enAutodromo(x,z))return true
 for(const linea of LINEAS_SIN_PARQUEO)for(let i=1;i<linea.length;i++){
  const [ax,az]=linea[i-1],[bx,bz]=linea[i],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz
  const t=l?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l)):0
  if(Math.hypot(x-ax-dx*t,z-az-dz*t)<=MARGEN_PARQUEO)return true
 }
 return false
}
