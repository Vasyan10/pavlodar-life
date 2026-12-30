// node source/prueba_pavlodar_direccion.mjs
// El rótulo de Pavlodar toma la dirección del edificio que el jugador tiene delante, no del más cercano.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {register} from 'node:module'

// espacio.js arrastra three y el renderizador; en Node se sustituyen por objetos vacíos.
const px="const px=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:px,apply:()=>px,construct:()=>px,set:()=>true})\n"
const tres=["AnimationClip", "AnimationMixer", "Bone", "Box3", "BufferAttribute", "BufferGeometry", "ClampToEdgeWrapping", "Color", "ColorManagement", "DirectionalLight", "DoubleSide", "FileLoader", "Float32BufferAttribute", "FrontSide", "Group", "ImageBitmapLoader", "InstancedBufferAttribute", "InstancedMesh", "InterleavedBuffer", "InterleavedBufferAttribute", "Interpolant", "InterpolateDiscrete", "InterpolateLinear", "Line", "LineBasicMaterial", "LineLoop", "LineSegments", "LinearFilter", "LinearMipmapLinearFilter", "LinearMipmapNearestFilter", "LinearSRGBColorSpace", "Loader", "LoaderUtils", "Material", "Matrix4", "Mesh", "MeshBasicMaterial", "MeshPhysicalMaterial", "MeshStandardMaterial", "MirroredRepeatWrapping", "NearestFilter", "NearestMipmapLinearFilter", "NearestMipmapNearestFilter", "NumberKeyframeTrack", "Object3D", "OrthographicCamera", "PerspectiveCamera", "PointLight", "Points", "PointsMaterial", "PropertyBinding", "Quaternion", "QuaternionKeyframeTrack", "RepeatWrapping", "SRGBColorSpace", "ShaderChunk", "Skeleton", "SkeletonHelper", "SkinnedMesh", "Sphere", "SpotLight", "Texture", "TextureLoader", "TriangleFanDrawMode", "TriangleStripDrawMode", "TrianglesDrawMode", "Vector2", "Vector3", "VectorKeyframeTrack"]
const render=["$", "Batch", "V", "addMat", "adelantarRecortes", "adjust", "ahorrarPixeles", "anticiparActores", "calDeNoche", "cambiarAngular", "camera", "clamp", "col", "draw", "enVuelo", "enfocar", "fijarResolucion", "horaLocal", "hour", "iniciarEncuadre", "iniciarReflejos", "lenteActual", "lenteReferencia", "lighting", "mats", "mobile", "pick", "rand", "renderer", "rnd", "scene", "semillaArbolado", "setup", "software", "suavizado", "texturasListas", "tone"]
const fuente3=px+"export const MathUtils={clamp:(x,a,b)=>Math.min(b,Math.max(a,x))}\n"+tres.map(n=>'export const '+n+'=px').join('\n')
const fuenteR=px+"export const T=px\nexport const PI=Math.PI\n"+render.map(n=>'export const '+n+'=px').join('\n')
const hook="export async function resolve(s,c,next){if(s.includes('three.module'))return {url:'stub:three',shortCircuit:true};if(/render[.]js/.test(s))return {url:'stub:render',shortCircuit:true};return next(s,c)}\n"
 +"export async function load(u,c,next){if(u==='stub:three')return {format:'module',shortCircuit:true,source:"+JSON.stringify(fuente3)+"};if(u==='stub:render')return {format:'module',shortCircuit:true,source:"+JSON.stringify(fuenteR)+"};return next(u,c)}"
register('data:text/javascript,'+encodeURIComponent(hook))

globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
const E=await import('../dist/espacio.js')
assert.equal(typeof E.edificioEnfrente,'function','falta edificioEnfrente: el rótulo sigue tomando el edificio más cercano')
assert.equal(typeof E.edificioCercano,'function','edificioCercano debe seguir existiendo para otros usos')

const cargadas=new Set()
function cargarAlrededor(x,z,rad=120){
 for(let i=Math.floor((x-rad+128)/256);i<=Math.floor((x+rad+128)/256);i++)
 for(let j=Math.floor((z-rad+115)/256);j<=Math.floor((z+rad+115)/256);j++){
  const id=i+'_'+j
  if(cargadas.has(id))continue
  let d
  try{d=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+id+'.bin',import.meta.url))))}catch{continue}
  E.registrar(id,d);cargadas.add(id)
 }
}
const etiqueta=e=>e?e.calle+', '+e.numero+(e.nombre?' '+e.nombre:''):'—'
const mirando=(x,z,grados,radio=22)=>E.edificioEnfrente(x,z,radio,grados*Math.PI/180)
function rumbosHacia(x,z,texto){
 const buenos=[]
 for(let g=0;g<360;g+=3){const r=mirando(x,z,g);if(r&&r.edificio&&etiqueta(r.edificio).includes(texto))buenos.push(g)}
 return buenos
}

// Dos edificios vecinos con dirección y el jugador entre ellos.
const casos=[
 {x:40026,z:40022,a:'Сатпаева, 55',b:'Кривенко, 27'},
 {x:40014,z:40078,a:'Сатпаева, 55',b:'Сатпаева, 57'},
 {x:39920,z:40036,a:'Кривенко, 23',b:'Сатпаева, 130'},
]
for(const c of casos){
 cargarAlrededor(c.x,c.z)
 const cerca=E.edificioCercano(c.x,c.z,22)
 assert.ok(cerca,'sin edificio cercano en '+c.x+','+c.z)
 const ra=rumbosHacia(c.x,c.z,c.a),rb=rumbosHacia(c.x,c.z,c.b)
 assert.ok(ra.length>=3,'mirando alrededor de '+c.x+','+c.z+' nunca aparece '+c.a)
 assert.ok(rb.length>=3,'mirando alrededor de '+c.x+','+c.z+' nunca aparece '+c.b)
 // Antes el rótulo mostraba una sola dirección, la del más cercano, mirara adonde mirara el jugador.
 assert.ok(etiqueta(cerca).includes(c.a)||etiqueta(cerca).includes(c.b),'el más cercano no es ninguno de los dos vecinos')
 console.log(c.x+','+c.z+': más cercano «'+etiqueta(cerca)+'»; delante «'+c.a+'» en '+ra.length*3+'° de giro, «'+c.b+'» en '+rb.length*3+'°')
}

// Edificio sin dirección delante: no se toma prestado el número de otro edificio.
{
 cargarAlrededor(39999,39987,700)
 const B=[]
 for(let i=154;i<=158;i++)for(let j=154;j<=158;j++){
  let d;try{d=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+i+'_'+j+'.bin',import.meta.url))))}catch{continue}
  for(const b of d[1])if(!b[5])B.push(b)
 }
 let hallado=null
 buscar:for(const b of B){
  const r=b[3],cx=r.reduce((s,p)=>s+p[0],0)/r.length,cz=r.reduce((s,p)=>s+p[1],0)/r.length
  for(let g=0;g<360;g+=10){
   const a=g*Math.PI/180
   for(const dist of [6,10,14]){
    const x=cx-Math.sin(a)*dist,z=cz+Math.cos(a)*dist
    const f=mirando(x,z,g)
    const cerca=E.edificioCercano(x,z,22)
    if(f&&f.edificio===null&&cerca&&(cerca.numero||cerca.nombre)){hallado={x,z,g,cerca:etiqueta(cerca)};break buscar}
   }
  }
 }
 assert.ok(hallado,'no se encontró un edificio sin dirección delante con un vecino con dirección')
 console.log('sin dirección delante en',hallado.x.toFixed(1),hallado.z.toFixed(1),'rumbo',hallado.g,'→ sin número (el más cercano era '+hallado.cerca+')')
}

// Histéresis: un vaivén pequeño en el límite entre dos casas no cambia el rótulo a cada paso.
{
 const c=casos[1]
 let limite=null
 for(let g=0;g<360&&limite===null;g+=1){
  const p=mirando(c.x,c.z,g),q=mirando(c.x,c.z,g+1)
  if(etiqueta(p&&p.edificio)!==etiqueta(q&&q.edificio))limite=g
 }
 assert.ok(limite!==null,'no hay límite entre dos casas')
 mirando(c.x,c.z,limite)
 let cambios=0,prev=etiqueta(mirando(c.x,c.z,limite)?.edificio)
 for(let k=0;k<12;k++){
  const r=mirando(c.x,c.z,limite+(k%2?1.5:-1.5))
  const e=etiqueta(r&&r.edificio)
  if(e!==prev)cambios++
  prev=e
 }
 assert.ok(cambios<=1,'el rótulo parpadea en el límite: '+cambios+' cambios')
 console.log('histéresis: vaivén de ±1.5° en el límite '+limite+'° → '+cambios+' cambio(s)')
}

// Coste: micro-medida frente a edificioCercano.
{
 const c=casos[0]
 const mide=(fn,n=20000)=>{const t=process.hrtime.bigint();for(let k=0;k<n;k++)fn(k);return Number(process.hrtime.bigint()-t)/1e3/n}
 for(let k=0;k<2000;k++)E.edificioCercano(c.x,c.z,22)
 const antes=mide(k=>E.edificioCercano(c.x+Math.sin(k)*3,c.z,22))
 const despues=mide(k=>{const f=E.edificioEnfrente(c.x,c.z,22,k*0.01);if(!f)E.edificioCercano(c.x,c.z,22)})
 console.log('coste por llamada: edificioCercano '+antes.toFixed(2)+' µs; delante (con reserva) '+despues.toFixed(2)+' µs')
}
console.log('prueba_pavlodar_direccion: ok')
