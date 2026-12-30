// Genera map-source/pavlodar_width_base.json.gz a partir de dist/ de main (d85ee43f): anchuras por tramo y edificios ya pisados.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
const raiz=process.argv[2],salida=process.argv[3]
const dir=raiz+'/dist/pavlodar/'
const seg=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)}
export function pisados(datos){
 const fuera=new Set()
 for(const [id,d] of datos){
  const [i,j]=id.split('_').map(Number),vias=[]
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const v=datos.get(a+'_'+b);if(v)vias.push(...v[0])}
  for(const [bid,,,r] of d[1])for(const [x,z] of r){if(vias.some(([w,,,c])=>c.some((p,k)=>k&&seg(x,z,c[k-1],p)<w/100-.3))){fuera.add(bid);break}}
 }
 return fuera
}
if(raiz){
 const datos=new Map(readdirSync(dir).filter(f=>f.endsWith('.bin')&&f!=='atlas.bin').map(f=>[f.slice(0,-4),JSON.parse(gunzipSync(readFileSync(dir+f)))]))
 const anchos={};for(const [id,d] of datos)anchos[id]=d[0].map(v=>v[0])
 writeFileSync(salida,gzipSync(JSON.stringify({fuente:'main d85ee43f',anchos,pisados:[...pisados(datos)].sort((a,b)=>a-b)})))
 console.log('celdas',datos.size,'edificios pisados',pisados(datos).size)
}
