// Tramos del examen práctico: desde la plaza de salida hasta cada control, siguiendo el recorrido.
// Toda la geometría es plana (x, z); no depende de la escena.
import {PLAZAS_EXAMEN,AREA_ESTACIONAMIENTO,RUTA_EXAMEN} from './datosAutoescuela.js'

// Calles del autódromo: de 3,52 m (un carril) a 7,04 m (dos carriles), es decir hasta 3,52 m del eje al borde.
// Los ejes de los carriles vecinos están como mínimo a unos 8 m. 6 m deja margen para girar sin admitir otro carril.
export const TOLERANCIA_TRAMO=6
export const HOLGURA_UNION=5
export const ADELANTO_GUIA=20

const lejos=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])

function proyectar(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz
 const t=l2?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2)):0
 return {t,d:Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)}
}

export function distanciaLinea(x,z,linea){
 let mejor=Infinity
 for(let i=1;i<linea.length;i++){
  const d=proyectar(x,z,linea[i-1],linea[i]).d
  if(d<mejor)mejor=d
 }
 return mejor
}

function construir(){
 const bruta=[[PLAZAS_EXAMEN[0].x,PLAZAS_EXAMEN[0].z],...AREA_ESTACIONAMIENTO.salida,...RUTA_EXAMEN.recorrido]
 const linea=[]
 for(const q of bruta)if(!linea.length||lejos(linea[linea.length-1],q)>.01)linea.push([q[0],q[1]])
 const acum=[0]
 for(let i=1;i<linea.length;i++)acum.push(acum[i-1]+lejos(linea[i-1],linea[i]))
 return {linea,acum,total:acum[acum.length-1]}
}
const {linea,acum,total}=construir()

function puntoEn(s){
 s=Math.max(0,Math.min(total,s))
 for(let i=1;i<linea.length;i++){
  if(s<=acum[i]||i===linea.length-1){
   const l=acum[i]-acum[i-1],t=l?(s-acum[i-1])/l:0
   return [linea[i-1][0]+(linea[i][0]-linea[i-1][0])*t,linea[i-1][1]+(linea[i][1]-linea[i-1][1])*t]
  }
 }
 return [...linea[0]]
}

function cortar(desde,hasta){
 desde=Math.max(0,desde);hasta=Math.min(total,hasta)
 if(hasta<=desde)return [puntoEn(desde)]
 const out=[puntoEn(desde)]
 for(let i=1;i<linea.length-1;i++)if(acum[i]>desde+.001&&acum[i]<hasta-.001)out.push([...linea[i]])
 out.push(puntoEn(hasta))
 return out
}

// El recorrido se cruza consigo mismo en el control 5: cada control se busca después del anterior.
const cortes=[]
{
 let previo=0
 for(const cp of RUTA_EXAMEN.puntos){
  const candidatos=[]
  for(let i=1;i<linea.length;i++){
   if(acum[i]<previo-.001)continue
   const q=proyectar(cp.x,cp.z,linea[i-1],linea[i])
   let s=acum[i-1]+q.t*(acum[i]-acum[i-1])
   let d=q.d
   if(s<previo){s=previo;d=lejos(puntoEn(s),[cp.x,cp.z])}
   candidatos.push({s,d})
  }
  const minima=Math.min(...candidatos.map(c=>c.d))
  const elegido=candidatos.find(c=>c.d<=minima+.25)
  cortes.push(elegido.s)
  previo=elegido.s
 }
}

export const TRAMOS_EXAMEN=RUTA_EXAMEN.puntos.map((cp,i)=>{
 const desde=i?cortes[i-1]:0,hasta=cortes[i]
 const anterior=Math.max(0,desde-HOLGURA_UNION),siguiente=Math.min(total,hasta+HOLGURA_UNION)
 const guiaHasta=Math.min(total,hasta+ADELANTO_GUIA)
 return Object.freeze({
  indice:i,desde,hasta,
  linea:cortar(desde,hasta),
  permitida:cortar(anterior,siguiente),
  siguiente:cortar(hasta,guiaHasta),
 })
})

function dentro(x,z,poligono){
 let si=false
 for(let i=0,j=poligono.length-1;i<poligono.length;j=i++){
  const a=poligono[i],b=poligono[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])si=!si
 }
 return si
}

/** Desvío respecto al tramo actual (indice = control al que se dirige el jugador) y unos metros en las uniones. */
export function distanciaATramo(x,z,indice){
 const tramo=TRAMOS_EXAMEN[indice]
 if(!tramo)return Infinity
 // Desde cualquiera de las cuatro plazas se puede maniobrar dentro de la plataforma inicial.
 if(indice===0&&dentro(x,z,AREA_ESTACIONAMIENTO.poligono))return 0
 return distanciaLinea(x,z,tramo.permitida)
}
