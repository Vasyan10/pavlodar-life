// La ciudad cambia; los constructores de fachadas, suelos, árboles y colisiones son los del juego.
import {PAVLODAR,distanciaCelda} from './pavlodarMundo.js'
import {CELDAS} from './pavlodarDatos.js'
import {T,scene,mats,renderer} from './render.js'
import {R} from './nivelGrafico.js'
import {descomprimir} from './chico.js'
import {registrar,retirar} from './espacio.js'
import {construirPavlodar,liberarPavlodar} from './ciudad.js'
import {locales} from './locales.js'
import {prepararPaisaje,montarPaisaje} from './paisajePavlodar.js'
import {prepararSede} from './sedes.js'
import {prepararParkovku,montirovatParkovku} from './parkovkaPavlodar.js'
import {ochistitDerevyaCentra} from './centrZelen.js'

export function sectoresPavlodar(preparar){
 const activos=new Map(),cache=new Map(),peticiones=new Map(),errores=new Map(),sedesListas=new Map()
 let objetivos=[],tarea=null,revision=0,ultX=Infinity,ultZ=Infinity,ultimo=0,alcance=Infinity,solo=false,alCeder=null,vecindad=null
 const cambios=()=>{revision++;vecindad=null;renderer.shadowMap.needsUpdate=true}
 function pedir(t){
  prepararPaisaje(t.id)
  prepararParkovku(t.id)
  if(!sedesListas.has(t.id)){
   const sede=prepararSede(t.id)
   if(sede&&typeof sede.then==='function'){sedesListas.set(t.id,false);sede.then(()=>sedesListas.set(t.id,true),()=>sedesListas.set(t.id,true))}
   else sedesListas.set(t.id,true)
  }
  if(cache.has(t.id)||peticiones.has(t.id)||errores.has(t.id))return
  if(!CELDAS[t.id]){cache.set(t.id,[[],[],[],[],[],[],[],[],[]]);return}
  if(peticiones.size>=6)return
  const p=fetch('pavlodar/'+t.id+'.bin?v='+CELDAS[t.id]).then(r=>{
   if(!r.ok)throw Error('Celda Pavlodar '+t.id+': HTTP '+r.status)
   return r.arrayBuffer()
  }).then(descomprimir).then(d=>{d.id=t.id;ochistitDerevyaCentra(d);cache.set(t.id,d)},e=>{errores.set(t.id,e);console.error(e)}).finally(()=>peticiones.delete(t.id))
  peticiones.set(t.id,p)
 }
 function planear(x,z){
  const radio=Math.min(R.cargar,alcance),n=Math.ceil(radio/256)+1,i=Math.round(x/256),j=Math.round((z+115)/256)
  objetivos=[]
  for(let a=i-n;a<=i+n;a++)for(let b=j-n;b<=j+n;b++){
   const d=distanciaCelda(x,z,a,b),id=a+'_'+b
   const [x0,z0,x1,z1]=PAVLODAR.bounds
   if(d>radio||a*256+128<x0||a*256-128>x1||b*256+13<z0||b*256-243>z1)continue
   objetivos.push({id,i:a,j:b,d,n:d<R.fino?2:d<R.medio?1:0})
  }
  objetivos.sort((a,b)=>a.d-b.d)
  const conservar=new Set(objetivos.map(q=>q.id))
  for(const [id,q] of activos)if(!conservar.has(id)&&distanciaCelda(x,z,q.i,q.j)>radio+256){
   liberarPavlodar(q.g);retirar(id);activos.delete(id);cambios()
  }
  if(cache.size>220)for(const id of cache.keys())if(!activos.has(id)&&!conservar.has(id)){cache.delete(id);if(cache.size<=200)break}
  ultX=x;ultZ=z;ultimo=performance.now()
 }
 function actualizar(x,z,forzar=false,presupuesto=4){
  const ahora=performance.now()
  if(forzar||Math.hypot(x-ultX,z-ultZ)>38||ahora-ultimo>1200)planear(x,z)
  for(const t of objetivos)pedir(t)
  if(solo)return
  const fin=ahora+Math.max(1,presupuesto||2)
  do{
   if(!tarea){
    const t=objetivos.find(t=>cache.has(t.id)&&activos.get(t.id)?.n!==t.n&&sedesListas.get(t.id)!==false)
    if(!t)break
    const d=cache.get(t.id),g=new T.Group()
    tarea={...t,d,g,pasos:construirPavlodar(t,d,t.n,locales,g,preparar,null,null,null)}
   }
   try{
    const r=tarea.pasos.next()
    if(r.done){
     const q=tarea,previo=activos.get(q.id)
     if(previo)liberarPavlodar(previo.g);else registrar(q.id,q.d)
     montarPaisaje(q,q.d,q.n,q.g)
     montirovatParkovku(q,q.d,q.n,q.g)
     scene.add(q.g);activos.set(q.id,q);tarea=null;cambios()
    }
   }catch(e){
    console.error('Pavlodar: '+tarea.id,e);errores.set(tarea.id,e);cache.delete(tarea.id)
    liberarPavlodar(tarea.g);tarea=null
   }
   alCeder?.()
  }while(performance.now()<fin)
 }
 function listo(r=165){return objetivos.length>0&&objetivos.every(t=>t.d>r||activos.get(t.id)?.n===t.n)}
 async function centrar(x,z){
  ultX=Infinity;solo=false
  const limite=performance.now()+60000
  do{
   actualizar(x,z,false,12)
   const fallo=objetivos.find(t=>t.d===0&&errores.has(t.id))
   if(fallo)throw errores.get(fallo.id)
   if(listo(265))return
   await new Promise(r=>setTimeout(r,0))
  }while(performance.now()<limite)
  throw Error('No se pudo preparar Pavlodar')
 }
 function vecinas(x,z,r=135){
  if(vecindad&&vecindad.revision===revision&&vecindad.r===r&&Math.hypot(x-vecindad.x,z-vecindad.z)<.5)return vecindad.d
  const d=[]
  for(const q of activos.values())if(distanciaCelda(x,z,q.i,q.j)<r)d.push(q.d)
  vecindad={x,z,r,revision,d};return d
 }
 function pintar(ctx,x,z,l){
  const vecinos=vecinas(x,z,l*1.45),vias=[]
  const linea=r=>{ctx.beginPath();for(const p of r)ctx.lineTo(...p)}
  // Estilo claro tipo plano urbano (sin copiar recursos externos).
  ctx.fillStyle='#f5f3eb';ctx.fillRect(x-l,z-l,2*l,2*l)
  for(const d of vecinos){
   for(const [tipo,r] of d[2]){linea(r);ctx.fillStyle=tipo===3?'#9bd2f2':tipo===5?'#ebe7dc':'#cfe6bc';ctx.fill()}
   ctx.fillStyle='#e4dfd2';ctx.strokeStyle='#c9c2b2';ctx.lineWidth=.65
   for(const ed of d[1]){const r=ed[3];linea(r);ctx.closePath();ctx.fill();ctx.stroke()}
   for(const [w,,nombre,r] of d[0])vias.push([nombre,r,w])
  }
  ctx.lineCap=ctx.lineJoin='round'
  for(const [,r,w] of vias){linea(r);ctx.lineWidth=w/50+1.5;ctx.strokeStyle=w>=450?'#d98412':'#cbc5b7';ctx.stroke()}
  for(const [,r,w] of vias){linea(r);ctx.lineWidth=w/50;ctx.strokeStyle=w>=450?'#f5a623':'#ffffff';ctx.stroke()}
  ctx.strokeStyle='#d69d2e';ctx.lineWidth=2;ctx.setLineDash([10,6])
  for(const pol of PAVLODAR.boundary){linea(pol.outer);ctx.closePath();ctx.stroke()}
  ctx.setLineDash([])
  const escalaReal=ctx.getTransform().a
  if(escalaReal>=2.4){
   ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
   ctx.font='650 '+(11/escalaReal)+'px system-ui';ctx.lineWidth=2.4/escalaReal
   ctx.strokeStyle='#ffffffe6';ctx.fillStyle='#475569'
   const puestos=[]
   for(const d of vecinos)for(const ed of d[1]){
    const num=ed[5]?.[1];if(!num)continue
    const r=ed[3];if(!r||r.length<3)continue
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
    for(const [rx,rz] of r){if(rx<x0)x0=rx;if(rx>x1)x1=rx;if(rz<z0)z0=rz;if(rz>z1)z1=rz}
    if(x1-x0<9||z1-z0<9)continue
    const bx=(x0+x1)/2,bz=(z0+z1)/2
    if(Math.abs(bx-x)>l-10||Math.abs(bz-z)>l-10)continue
    if(puestos.some(([px,pz])=>Math.hypot(bx-px,bz-pz)<18))continue
    ctx.strokeText(num,bx,bz);ctx.fillText(num,bx,bz)
    puestos.push([bx,bz])
    if(puestos.length>=28)break
   }
   ctx.restore()
  }
  return vias
 }
 return {actualizar,centrar,listo,vecinas,vecinasHasta:vecinas,pintar,activos,get revision(){return revision},get armando(){return !!tarea},
  set alcanceInicial(v){alcance=v;ultimo=0;ultX=Infinity},set soloBajar(v){solo=v},set alCeder(v){alCeder=v}}
}
