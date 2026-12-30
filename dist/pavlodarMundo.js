import {PAVLODAR,PARADAS,HITOS} from './pavlodarDatos.js'
export {PAVLODAR,PARADAS,HITOS}
// El modo de pruebas de Node conserva el mundo original; en el sitio se abre Pavlodar.
export const esPavlodar=!!globalThis.location?.href&&new URLSearchParams(globalThis.location.search).get('mapa')!=='bogota'
function dentro(r,x,z){
 let si=false
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[i],b=r[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}
export function enPavlodar(x,z){
 const [a,b,c,d]=PAVLODAR.bounds
 if(x<a||x>c||z<b||z>d)return false
 for(const p of PAVLODAR.boundary)if(dentro(p.outer,x,z)&&!p.holes.some(r=>dentro(r,x,z)))return true
 return false
}
export const interiorPavlodar=(x,z,r=3)=>enPavlodar(x-r,z-r)&&enPavlodar(x+r,z-r)&&enPavlodar(x-r,z+r)&&enPavlodar(x+r,z+r)
export const distanciaCelda=(x,z,i,j)=>Math.hypot(Math.max(0,Math.abs(x-i*256)-128),Math.max(0,Math.abs(z+115-j*256)-128))
export function lugarPavlodar(n){
 const q=PARADAS[n%PARADAS.length]
 return {nombre:q[0],x:q[2],z:q[3]}
}
