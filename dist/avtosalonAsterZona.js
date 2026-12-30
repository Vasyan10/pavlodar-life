// Площадка автосалона Aster.kz и её выезд: случайные припаркованные машины (parqueados.js) сюда не ставятся.
const ЗОНЫ=[
 // площадка перед восточным фасадом, с запасом
 {poly:[[39005.5,37323.5],[39026.0,37323.0],[39026.5,37357.0],[39006.0,37357.5]]},
 // проезд от площадки на юг и выезд на проезд основной сети
 {line:[[39017.5,37350.0],[39017.5,37369.0],[38980.07,37402.25]],margen:5.5},
 {circle:[38980.07,37402.25],r:7}
]
function вПолигоне(x,z,poly){
 let внутри=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,zi]=poly[i],[xj,zj]=poly[j]
  if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)внутри=!внутри
 }
 return внутри
}
function доОтрезка(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz
 const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0
 return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
}
export function sinParqueoAvtosalon(x,z){
 if(x<38965||x>39035||z<37315||z>37415)return false
 for(const з of ЗОНЫ){
  if(з.poly&&вПолигоне(x,z,з.poly))return true
  if(з.line)for(let i=1;i<з.line.length;i++)if(доОтрезка(x,z,з.line[i-1],з.line[i])<=з.margen)return true
  if(з.circle&&Math.hypot(x-з.circle[0],z-з.circle[1])<=з.r)return true
 }
 return false
}
