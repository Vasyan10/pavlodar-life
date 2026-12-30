// Tramos del examen: desvío sólo respecto al tramo actual, atajo después del control 3 y guía visual.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PLAZAS_EXAMEN,AREA_ESTACIONAMIENTO,RUTA_EXAMEN} from '../dist/datosAutoescuela.js'
import {distanciaARuta} from '../dist/licencia.js'
import {TRAMOS_EXAMEN,TOLERANCIA_TRAMO,HOLGURA_UNION,distanciaATramo,distanciaLinea} from '../dist/tramosExamen.js'
import {crearGuiaExamen,lineasGuia} from '../dist/guiaExamen.js'
import * as T from '../dist/three.module.min.js'

const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const permitido=(x,z,i)=>distanciaATramo(x,z,i)<=TOLERANCIA_TRAMO

// Los tramos son continuos y unen controles consecutivos, también en el cruce del control 5.
assert.equal(TRAMOS_EXAMEN.length,8)
assert.equal(TOLERANCIA_TRAMO,6)
for(const t of TRAMOS_EXAMEN){
 const cp=RUTA_EXAMEN.puntos[t.indice]
 assert.ok(t.hasta>t.desde)
 assert.ok(d(t.linea.at(-1),[cp.x,cp.z])<1,'fin del tramo '+(t.indice+1))
 if(t.indice)assert.deepEqual(t.linea[0],TRAMOS_EXAMEN[t.indice-1].linea.at(-1))
}

// Recorrido correcto, incluso por el borde de la calle, y giros normales.
for(const t of TRAMOS_EXAMEN){
 const l=t.linea
 for(let i=1;i<l.length;i++){
  const a=l[i-1],b=l[i],L=d(a,b),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L
  for(let s=0;s<=L;s+=1){
   for(const lateral of [-3.52,0,3.52]){
    const x=a[0]+dx*s-dz*lateral,z=a[1]+dz*s+dx*lateral
    assert.ok(permitido(x,z,t.indice),'calle: tramo '+(t.indice+1)+' '+[x,z])
   }
  }
 }
 for(let i=1;i<l.length-1;i++){
  const a=l[i-1],b=l[i],c=l[i+1]
  // Cortar la esquina 4 m antes y 4 m después, y abrirla por fuera 4 m.
  const u=Math.min(4,d(a,b)),v=Math.min(4,d(b,c))
  const p=[b[0]+(a[0]-b[0])/d(a,b)*u,b[1]+(a[1]-b[1])/d(a,b)*u]
  const q=[b[0]+(c[0]-b[0])/d(b,c)*v,b[1]+(c[1]-b[1])/d(b,c)*v]
  for(let k=0;k<=10;k++){
   const x=p[0]+(q[0]-p[0])*k/10,z=p[1]+(q[1]-p[1])*k/10
   assert.ok(permitido(x,z,t.indice),'giro cortado: tramo '+(t.indice+1))
  }
  if(d(a,b)>=.01&&d(b,c)>=.01){
   const inx=(b[0]-a[0])/d(a,b),inz=(b[1]-a[1])/d(a,b)
   const outx=(c[0]-b[0])/d(b,c),outz=(c[1]-b[1])/d(b,c)
   const ox=inx-outx,oz=inz-outz,ol=Math.hypot(ox,oz)
   if(ol>.1)assert.ok(permitido(b[0]+ox/ol*4,b[1]+oz/ol*4,t.indice),'giro abierto: tramo '+(t.indice+1))
  }
 }
}

// Las cuatro plazas y toda la plataforma inicial.
for(const plaza of PLAZAS_EXAMEN){
 assert.equal(distanciaATramo(plaza.x,plaza.z,0),0)
 for(let x=plaza.x;x<=40297;x+=.5)assert.ok(permitido(x,plaza.z,0))
 assert.deepEqual(lineasGuia(0,plaza).actual[0],[plaza.x,plaza.z])
}
for(const [x,z] of AREA_ESTACIONAMIENTO.poligono)assert.ok(permitido(x,z,0))
assert.ok(permitido(40280.5,36831,0),'maniobra junto a la plataforma')
assert.equal(permitido(AREA_ESTACIONAMIENTO.centro.x-40,AREA_ESTACIONAMIENTO.centro.z,0),false)
assert.equal(permitido(40284,36835,7),false,'la plataforma no vale para los tramos posteriores')

// Uniones: llegar al control dentro de su radio o pasarse un poco no penaliza.
for(let i=1;i<TRAMOS_EXAMEN.length;i++){
 const prev=TRAMOS_EXAMEN[i-1].linea,cp=[RUTA_EXAMEN.puntos[i-1].x,RUTA_EXAMEN.puntos[i-1].z]
 const a=prev.at(-2),L=d(a,cp)
 assert.ok(permitido(cp[0]+(a[0]-cp[0])/L*Math.min(HOLGURA_UNION-1,L),cp[1]+(a[1]-cp[1])/L*Math.min(HOLGURA_UNION-1,L),i))
}

// Atajo después del control 3: por el carril vecino, al sur, y entrada al control 4 desde el sur.
const atajo=[[40324,36732.82],[40312.19,36732.82],[40312.91,36760.55],[40315.24,36760.55],[40323.88,36760.55],
 [40324.76,36781.24],[40325.16,36790.61],[40335.28,36790.48],[40335.2,36772]]
const vuelve=[[40324.76,36732.82],[40344.6,36732.82],[40345.81,36790.34],[40335.28,36790.48],[40335.2,36772]]
function muestrear(l){
 const out=[]
 for(let i=1;i<l.length;i++){
  const L=d(l[i-1],l[i])
  for(let s=0;s<L;s+=1)out.push([l[i-1][0]+(l[i][0]-l[i-1][0])*s/L,l[i-1][1]+(l[i][1]-l[i-1][1])*s/L])
 }
 out.push(l.at(-1))
 return out
}
{
 const m=muestrear(atajo),malos=m.filter(([x,z])=>!permitido(x,z,3))
 assert.ok(malos.length>50,'el atajo debe contar como desvío: '+malos.length)
 // El antiguo umbral de 18 m sobre todo el recorrido no detectaba este atajo.
 assert.ok(malos.every(([x,z])=>distanciaARuta(x,z)<=18))
 for(const [x,z] of [[40312.5,36745],[40319,36760.55],[40324.9,36772],[40335.28,36789]]){
  assert.equal(permitido(x,z,3),false,'atajo en '+[x,z])
 }
}
assert.ok(muestrear(vuelve).filter(([x,z])=>!permitido(x,z,3)).length>60,'rodear por el este tampoco vale')

// Otros carriles paralelos y desplazamiento de 8 m respecto al tramo actual.
for(const t of TRAMOS_EXAMEN){
 const l=t.linea,a=l[0],b=l[1],L=d(a,b)
 const x=(a[0]+b[0])/2-(b[1]-a[1])/L*8,z=(a[1]+b[1])/2+(b[0]-a[0])/L*8
 const dist=distanciaLinea(x,z,t.permitida)
 assert.equal(permitido(x,z,t.indice),dist<=TOLERANCIA_TRAMO)
}
assert.equal(permitido(40290,36773.66,6),false,'serpiente sur')
assert.equal(permitido(40346,36770,3),false,'carril este')

// Guía: muestra el tramo actual y 20 m del siguiente; se elimina al terminar.
for(let i=0;i<8;i++){
 const g=lineasGuia(i)
 let largo=0
 for(let k=1;k<g.siguiente.length;k++)largo+=d(g.siguiente[k-1],g.siguiente[k])
 assert.ok(Math.abs(largo-20)<.01,'adelanto '+(i+1)+': '+largo)
}
assert.equal(lineasGuia(8),null)
const scene=new T.Scene()
const guia=crearGuiaExamen({T,scene,altura:()=>0})
for(let i=0;i<8;i++){
 guia.mostrar(i,PLAZAS_EXAMEN[0])
 assert.equal(guia.visible,true)
 assert.equal(scene.children.length,1)
 assert.equal(guia.grupo.children.length,1,'una sola malla')
 const m=guia.grupo.children[0],pos=m.geometry.attributes.position
 assert.ok(pos.count>0)
 for(let k=0;k<pos.count;k++)assert.ok(pos.getY(k)>.25&&Number.isFinite(pos.getX(k)),'por encima de la calzada')
 assert.equal(m.material.polygonOffset,true)
 let liberada=false
 m.geometry.addEventListener('dispose',()=>{liberada=true})
 guia.quitar()
 assert.equal(liberada,true)
 assert.equal(scene.children.length,0)
 assert.equal(guia.visible,false)
}

// Integración: el fallo inmediato de 45 m sigue usando todo el recorrido; el desvío usa el tramo.
const src=readFileSync(new URL('../dist/autoescuela.js',import.meta.url),'utf8')
assert.ok(src.includes('const dRuta=distanciaARuta(p.x,p.z)')&&src.includes('if(dRuta>45)'))
assert.ok(src.includes('if(distanciaATramo(p.x,p.z,practica.indice)>TOLERANCIA_TRAMO)'))
assert.ok(src.includes('if(!cp){marca.visible=false;guia.quitar();return}'))

console.log('Tramos del examen: recorrido, giros, cuatro plazas, atajo tras el control 3 y guía verificados')
