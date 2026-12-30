// Grafo vial ligero y cálculo de rutas A* sobre el atlas de la ciudad.
// Sin dependencias del DOM: se usa en el navegador y en pruebas de Node.

const PESO_TIPO=[1.15,1.0,0.94,0.85]
const PESO_MIN=0.85
const CELDA=160
const SNAP_MAX=380

class ColaMin{
 constructor(){this.n=[];this.p=[]}
 get vacia(){return this.n.length===0}
 meter(nodo,prio){
  const n=this.n,p=this.p
  let i=n.length
  n.push(nodo);p.push(prio)
  while(i>0){
   const padre=(i-1)>>1
   if(p[padre]<=prio)break
   n[i]=n[padre];p[i]=p[padre];i=padre
  }
  n[i]=nodo;p[i]=prio
 }
 sacar(){
  const n=this.n,p=this.p
  const res=n[0],ultimo=n.pop(),prio=p.pop()
  if(n.length){
   let i=0
   const len=n.length
   while(true){
    let izq=(i<<1)+1,der=izq+1,menor=i
    if(izq<len&&p[izq]<prio)menor=izq
    if(der<len&&p[der]<(menor===i?prio:p[izq]))menor=der
    if(menor===i)break
    n[i]=n[menor];p[i]=p[menor];i=menor
   }
   n[i]=ultimo;p[i]=prio
  }
  return res
 }
}

const claveCelda=(i,j)=>i+','+j

export function crearGrafo(vias,incluir=()=>true){
 const idNodo=new Map()
 const xs=[],zs=[]
 const aristas=[]
 const rejilla=new Map()
 const segmentos=[]
 let tieneSentido=false
 // Peatones: sólo se guardan los sentidos prohibidos para vehículos.
 const peatonal=new Map()
 function agregarPeatonal(desde,hasta,c,l){
  let lista=peatonal.get(desde)
  if(!lista){lista=[];peatonal.set(desde,lista)}
  lista.push(hasta,c,l)
 }

 function obtenerNodo(x,z){
  const k=Math.round(x*10)+','+Math.round(z*10)
  let id=idNodo.get(k)
  if(id===undefined){
   id=xs.length
   idNodo.set(k,id)
   xs.push(x);zs.push(z)
   aristas.push([])
  }
  return id
 }

 for(const entrada of vias){
  const tipo=entrada[0],nombre=entrada[1]||'',path=entrada[2],sentido=entrada[3]||0
  if(!path||path.length<2)continue
  if(sentido)tieneSentido=true
  const peso=PESO_TIPO[Math.max(0,Math.min(3,tipo|0))]??1.0
  for(let i=1;i<path.length;i++){
   const [x1,z1]=path[i-1],[x2,z2]=path[i]
   const dx=x2-x1,dz=z2-z1,l2=dx*dx+dz*dz
   if(l2<1e-4)continue
   if(!incluir((x1+x2)*0.5,(z1+z2)*0.5))continue
   const l=Math.sqrt(l2),c=l*peso
   const u=obtenerNodo(x1,z1),v=obtenerNodo(x2,z2)
   if(u===v)continue
   if(sentido>=0)aristas[u].push(v,c,l)
   else agregarPeatonal(u,v,c,l)
   if(sentido<=0)aristas[v].push(u,c,l)
   else agregarPeatonal(v,u,c,l)
   const seg={u,v,x1,z1,dx,dz,l2,l,peso,sentido,nombre,tipo}
   const idxSeg=segmentos.length
   segmentos.push(seg)
   const i0=Math.floor(Math.min(x1,x2)/CELDA),i1=Math.floor(Math.max(x1,x2)/CELDA)
   const j0=Math.floor(Math.min(z1,z2)/CELDA),j1=Math.floor(Math.max(z1,z2)/CELDA)
   for(let ci=i0;ci<=i1;ci++)for(let cj=j0;cj<=j1;cj++){
    const ck=claveCelda(ci,cj)
    let lista=rejilla.get(ck)
    if(!lista){lista=[];rejilla.set(ck,lista)}
    lista.push(idxSeg)
   }
  }
 }

 const N=xs.length
 const X=new Float32Array(xs),Z=new Float32Array(zs)
 const inicio=new Int32Array(N+1)
 let totalAristas=0
 for(let i=0;i<N;i++){inicio[i]=totalAristas;totalAristas+=aristas[i].length/3}
 inicio[N]=totalAristas
 const destino=new Int32Array(totalAristas)
 const costo=new Float32Array(totalAristas)
 const largo=new Float32Array(totalAristas)
 let pos=0
 for(let i=0;i<N;i++){
  const a=aristas[i]
  for(let k=0;k<a.length;k+=3){
   destino[pos]=a[k];costo[pos]=a[k+1];largo[pos]=a[k+2];pos++
  }
 }

 // Componentes conexas (sólo cuando la red es bidireccional, para rechazar islas en O(1)).
 const comp=new Int32Array(N)
 if(!tieneSentido){
  let cid=0
  const pila=[]
  for(let i=0;i<N;i++){
   if(comp[i])continue
   cid++;comp[i]=cid;pila.push(i)
   while(pila.length){
    const u=pila.pop()
    for(let e=inicio[u],fin=inicio[u+1];e<fin;e++){
     const v=destino[e]
     if(!comp[v]){comp[v]=cid;pila.push(v)}
    }
   }
  }
 }

 // Buffers reutilizables por búsqueda (evita crear Float32Array de 27k en cada llamada).
 const gCosto=new Float32Array(N)
 const gDist=new Float32Array(N)
 const previo=new Int32Array(N)
 const marca=new Uint32Array(N)
 let sello=0

 return {N,X,Z,inicio,destino,costo,largo,comp,tieneSentido,peatonal,rejilla,segmentos,gCosto,gDist,previo,marca,siguienteSello:()=>{
  sello=(sello+1)>>>0
  if(!sello){marca.fill(0);sello=1}
  return sello
 }}
}

function proyectarCercanos(grafo,x,z,maxDist=SNAP_MAX,compPreferida=0){
 const {rejilla,segmentos,comp}=grafo
 const ci=Math.floor(x/CELDA),cj=Math.floor(z/CELDA)
 const radioCeldas=Math.ceil(maxDist/CELDA)
 const maxD2=maxDist*maxDist
 const vistos=new Set()
 let mejor=null,mejorComp=null

 for(let r=0;r<=radioCeldas;r++){
  for(let di=-r;di<=r;di++)for(let dj=-r;dj<=r;dj++){
   if(r>0&&Math.abs(di)<r&&Math.abs(dj)<r)continue
   const lista=rejilla.get(claveCelda(ci+di,cj+dj))
   if(!lista)continue
   for(const idx of lista){
    if(vistos.has(idx))continue
    vistos.add(idx)
    const s=segmentos[idx]
    const t=Math.max(0,Math.min(1,((x-s.x1)*s.dx+(z-s.z1)*s.dz)/s.l2))
    const px=s.x1+t*s.dx,pz=s.z1+t*s.dz
    const d2=(px-x)*(px-x)+(pz-z)*(pz-z)
    if(d2>maxD2)continue
    if(!mejor||d2<mejor.d2)mejor={seg:s,t,px,pz,d2}
    if(compPreferida&&comp[s.u]===compPreferida&&(!mejorComp||d2<mejorComp.d2)){
     mejorComp={seg:s,t,px,pz,d2}
    }
   }
  }
  if(mejor&&(!compPreferida||mejorComp)&&r*CELDA>Math.sqrt((mejorComp||mejor).d2)+CELDA)break
 }
 return mejorComp||mejor
}

export function calcularRuta(grafo,sx,sz,tx,tz,opts={}){
 if(!grafo||!grafo.N)return null
 const t0=typeof performance!=='undefined'?performance.now():Date.now()
 const pie=Boolean(opts.pie)
 const maxSnap=opts.maxSnap??SNAP_MAX
 const a=proyectarCercanos(grafo,sx,sz,maxSnap)
 if(!a)return null
 const compA=grafo.tieneSentido?0:grafo.comp[a.seg.u]
 const b=proyectarCercanos(grafo,tx,tz,maxSnap,compA)
 if(!b)return null

 // Mismo segmento vial: conexión directa respetando sentido si aplica.
 if(a.seg===b.seg){
  const s=a.seg
  if(pie||(s.sentido===0)||(s.sentido>0&&a.t<=b.t)||(s.sentido<0&&a.t>=b.t)){
   const dist=Math.abs(b.t-a.t)*s.l
   const ms=(typeof performance!=='undefined'?performance.now():Date.now())-t0
   return {puntos:[[a.px,a.pz],[b.px,b.pz]],distancia:dist,origen:[sx,sz],destino:[tx,tz],ms}
  }
 }

 if(!grafo.tieneSentido&&grafo.comp[a.seg.u]!==grafo.comp[b.seg.u])return null

 const {X,Z,inicio,destino,costo,largo,gCosto,gDist,previo,marca}=grafo
 const sello=grafo.siguienteSello()
 const cola=new ColaMin()

 const h=n=>Math.hypot(X[n]-b.px,Z[n]-b.pz)*PESO_MIN
 const sembrar=(nodo,c0,d0)=>{
  if(marca[nodo]===sello&&gCosto[nodo]<=c0)return
  marca[nodo]=sello;gCosto[nodo]=c0;gDist[nodo]=d0;previo[nodo]=-1
  cola.meter(nodo,c0+h(nodo))
 }

 // Desde el punto proyectado en el segmento de origen hacia sus extremos permitidos.
 if(pie||a.seg.sentido>=0){
  const d=(1-a.t)*a.seg.l
  sembrar(a.seg.v,d*a.seg.peso,d)
 }
 if(pie||a.seg.sentido<=0){
  const d=a.t*a.seg.l
  sembrar(a.seg.u,d*a.seg.peso,d)
 }

 // Extremos válidos del segmento destino desde donde llegar a b.
 const metas=new Map()
 if(pie||b.seg.sentido>=0)metas.set(b.seg.u,{c:b.t*b.seg.l*b.seg.peso,d:b.t*b.seg.l})
 if(pie||b.seg.sentido<=0)metas.set(b.seg.v,{c:(1-b.t)*b.seg.l*b.seg.peso,d:(1-b.t)*b.seg.l})

 let mejorTotal=Infinity,mejorFin=-1,iter=0
 const maxIter=opts.maxIter??60000

 while(!cola.vacia&&++iter<=maxIter){
  const u=cola.sacar()
  const gu=gCosto[u]
  if(gu>=mejorTotal)break

  const fin=metas.get(u)
  if(fin){
   const total=gu+fin.c
   if(total<mejorTotal){mejorTotal=total;mejorFin=u}
  }

  for(let e=inicio[u],lim=inicio[u+1];e<lim;e++){
   const v=destino[e],nc=gu+costo[e]
   if(nc>=mejorTotal)continue
   if(marca[v]!==sello||nc<gCosto[v]){
    marca[v]=sello;gCosto[v]=nc;gDist[v]=gDist[u]+largo[e];previo[v]=u
    cola.meter(v,nc+h(v))
   }
  }
  const extra=pie?grafo.peatonal?.get(u):null
  if(extra)for(let e=0;e<extra.length;e+=3){
   const v=extra[e],nc=gu+extra[e+1]
   if(nc>=mejorTotal)continue
   if(marca[v]!==sello||nc<gCosto[v]){
    marca[v]=sello;gCosto[v]=nc;gDist[v]=gDist[u]+extra[e+2];previo[v]=u
    cola.meter(v,nc+h(v))
   }
  }
 }

 if(mejorFin<0)return null

 const nodos=[]
 for(let cur=mejorFin;cur>=0;cur=previo[cur])nodos.push(cur)
 nodos.reverse()

 const puntos=[[a.px,a.pz]]
 for(const n of nodos){
  const px=X[n],pz=Z[n],ult=puntos[puntos.length-1]
  if(Math.hypot(px-ult[0],pz-ult[1])>0.5)puntos.push([px,pz])
 }
 const ult=puntos[puntos.length-1]
 if(Math.hypot(b.px-ult[0],b.pz-ult[1])>0.5)puntos.push([b.px,b.pz])

 const finMeta=metas.get(mejorFin)
 const distancia=gDist[mejorFin]+finMeta.d
 const ms=(typeof performance!=='undefined'?performance.now():Date.now())-t0
 return {puntos,distancia,origen:[sx,sz],destino:[tx,tz],ms}
}

export function progresoRuta(ruta,x,z){
 if(!ruta||!ruta.puntos||ruta.puntos.length<2)return null
 const pts=ruta.puntos
 let mejorD2=Infinity,mejorI=0,mejorT=0,mejorX=pts[0][0],mejorZ=pts[0][1]
 for(let i=0;i<pts.length-1;i++){
  const [x1,z1]=pts[i],[x2,z2]=pts[i+1]
  const dx=x2-x1,dz=z2-z1,l2=dx*dx+dz*dz
  const t=l2>1e-6?Math.max(0,Math.min(1,((x-x1)*dx+(z-z1)*dz)/l2)):0
  const px=x1+t*dx,pz=z1+t*dz
  const d2=(px-x)*(px-x)+(pz-z)*(pz-z)
  if(d2<mejorD2){mejorD2=d2;mejorI=i;mejorT=t;mejorX=px;mejorZ=pz}
 }
 let restante=Math.hypot(pts[mejorI+1][0]-mejorX,pts[mejorI+1][1]-mejorZ)
 for(let i=mejorI+1;i<pts.length-1;i++){
  restante+=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1])
 }
 return {distRuta:Math.sqrt(mejorD2),restante,indice:mejorI,t:mejorT,px:mejorX,pz:mejorZ}
}
