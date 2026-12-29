// Regresiones de la conversión: fachadas, sentidos, bordillos, encargos y semáforos.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CELDAS} from '../dist/pavlodarDatos.js'
import {enPavlodar} from '../dist/pavlodarMundo.js'
import {SERVICIOS} from '../dist/pavlodarServicios.js'
import {numeroCarriles} from '../dist/demarcacion.js'
let frentes=0,rotulos=0,calzadas=0
const distancia=(x,z,a,b,interior=false)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],s=((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)
 if(interior&&(s*Math.hypot(dx,dz)<=interior||(1-s)*Math.hypot(dx,dz)<=interior))return Infinity // Excluir remates y juntas en curvas.
 const t=Math.max(0,Math.min(1,s))
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
const datos=new Map()
for(const id of Object.keys(CELDAS)){
 const d=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))
 datos.set(id,d)
 for(const [,,perfil,r,caras] of d[1]){
  const area=r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-b[0]*a[1]},0)
  assert.ok(area>0,'normal interior: '+id)
  for(const j of caras)assert.ok(j>=0&&j<r.length)
  if(caras.length)frentes++
 }
 for(const [w,tipo,,r,unico,,,n] of d[0]){
  assert.ok(tipo>=0&&tipo<=3,'la clase no es un identificador OSM')
  assert.equal(numeroCarriles(w/100,tipo),n)
  assert.ok(unico?[1,2,3].includes(n):[2,4,6].includes(n),'sentidos desequilibrados')
  calzadas++
 }
 for(const r of d[4])for(let i=1;i<r.length;i++){
  const x=(r[i-1][0]+r[i][0])/2,z=(r[i-1][1]+r[i][1])/2
  for(const [w,,,via] of d[0])for(let j=1;j<via.length;j++)assert.ok(distancia(x,z,via[j-1],via[j],w/100+.2)>=w/100-.15,'bordillo dentro de una calzada: '+id)
 }
 rotulos+=d[6].length
}
assert.ok(frentes>10000);assert.ok(rotulos>100)
const puntos=[...Object.values(SERVICIOS.destinos),...SERVICIOS.misiones,...SERVICIOS.armerias,...SERVICIOS.talleres,...SERVICIOS.ropa,...SERVICIOS.casas]
const dentro=(r,x,z)=>{
 let si=false
 for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])si=!si
 return si
}
for(const p of puntos){
 assert.ok(enPavlodar(p.x,p.z))
 const i=Math.floor((p.x+128)/256),j=Math.floor((p.z+243)/256)
 for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
  const d=datos.get(a+'_'+b);if(!d)continue
  for(const [,,,r] of d[1])assert.equal(dentro(r,p.x,p.z),false,'personaje en un edificio')
  for(const [w,,,r] of d[0])for(let k=1;k<r.length;k++)assert.ok(distancia(p.x,p.z,r[k-1],r[k])>w/100+.65,'personaje en la calzada')
 }
}
// Releer el modo con un navegador mínimo, sin cargar WebGL ni recursos remotos.
globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
const mundo=await import('../dist/pavlodarMundo.js?prueba=jugable')
assert.equal(mundo.esPavlodar,true)
console.log(`Pavlodar jugable: ${frentes} fachadas, ${rotulos} escaparates, ${calzadas} tramos y ${puntos.length} accesos libres`)
