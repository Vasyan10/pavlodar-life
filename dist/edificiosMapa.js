// Carga bajo demanda de celdas de edificios, rótulos de direcciones y búsqueda por calle + número.
// Sin dependencias del DOM: se usa en mapa.js y en pruebas de Node.

const TIPO_VIA=/(^|\s)(улица|ул\.?|проспект|пр-т|пр\.?|переулок|пер\.?|бульвар|бул\.?|площадь|пл\.?|микрорайон|мкр\.?|көшесі|даңғылы|avenida|calle|carrera|street|st\.?|ave\.?)(\s|$)/gi

export const normalizarTexto=s=>(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ё/g,'е').replace(/\s+/g,' ').trim()

export function normalizarCalle(s){
 return normalizarTexto(s).replace(TIPO_VIA,' ').replace(/[.,]/g,' ').replace(/\s+/g,' ').trim()
}

export function calleCorta(calle){
 if(!calle)return ''
 const s=calle.trim()
  .replace(/^(улица|ул\.?|проспект|пр\.?|переулок|пер\.?)\s+/i,'')
  .replace(/\s+(көшесі|даңғылы|улица|проспект|переулок)$/i,'')
  .trim()
 return s||calle.trim()
}

export function celdaDe(x,z){
 return [Math.round(x/256),Math.round((z+115)/256)]
}

export function celdasEnVista(cx,cz,medioW,medioH,mapaCeldas){
 const i0=Math.floor((cx-medioW)/256)-1,i1=Math.ceil((cx+medioW)/256)+1
 const j0=Math.floor((cz-medioH+115)/256)-1,j1=Math.ceil((cz+medioH+115)/256)+1
 const lista=[]
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const id=i+'_'+j
  if(!mapaCeldas[id])continue
  const x=i*256,z=j*256-115
  if(x+128<cx-medioW||x-128>cx+medioW||z+128<cz-medioH||z-128>cz+medioH)continue
  lista.push([Math.hypot(x-cx,z-cz),id])
 }
 lista.sort((a,b)=>a[0]-b[0])
 return lista.map(q=>q[1])
}

export function celdasDeTramos(tramos,mapaCeldas,maxCeldas=24){
 const set=new Set()
 for(const seg of tramos){
  const largo=Math.hypot(seg.dx,seg.dz)
  const pasos=Math.max(1,Math.ceil(largo/120))
  for(let k=0;k<=pasos;k++){
   const x=seg.x+seg.dx*k/pasos,z=seg.z+seg.dz*k/pasos
   const [ci,cj]=celdaDe(x,z)
   for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
    const id=(ci+di)+'_'+(cj+dj)
    if(!mapaCeldas[id])continue
    const bx=(ci+di)*256,bz=(cj+dj)*256-115
    if(Math.abs(x-bx)<=170&&Math.abs(z-bz)<=170){
     set.add(id)
     if(set.size>=maxCeldas)return [...set]
    }
   }
  }
 }
 return [...set]
}

export function centroPoligono(r){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,sx=0,sz=0
 for(const [x,z] of r){
  if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z
  sx+=x;sz+=z
 }
 const n=r.length||1
 return {cx:sx/n,cz:sz/n,x0,x1,z0,z1,w:x1-x0,h:z1-z0}
}

export function datosEdificio(ed,hitosPorId=null){
 const [id,plantas,perfil,anillo,,ficha]=ed
 if(!anillo||anillo.length<3)return null
 const box=centroPoligono(anillo)
 const calle=(ficha?.[0]||'').trim()
 const numero=(ficha?.[1]||'').trim()
 const nombre=(ficha?.[2]||'').trim()
 const derivado=Boolean((ficha?.[3]||0)&1)
 const hito=hitosPorId?.get(id)||null
 const plantasEstimadas=hito?Boolean(hito.plantasEstimadas):true
 return {id,plantas,plantasEstimadas,perfil,anillo,calle,numero,nombre,derivado,...box}
}

// Etiqueta según escala (px/m). Sin número no inventa nada (devuelve null).
export function etiquetaEdificio(info,escala){
 if(!info||!info.numero)return null
 if(escala>=2.5&&info.calle){
  const corta=calleCorta(info.calle)
  return {texto:corta+' '+info.numero,respaldo:info.numero,completa:true}
 }
 if(escala>=0.75){
  return {texto:info.numero,respaldo:'',completa:false}
 }
 return null
}

// Analiza consultas como "Тульская 44", "улица Тульская 44", "Тульская, 44", "ул. Тульская, д. 44".
export function parsearConsultaDireccion(raw){
 const limpio=(raw||'').trim()
 if(!limpio)return null
 const m=limpio.match(/^(.+?)[,\s]+(?:(?:д\.?|дом)\s*)?(\d+[а-яёa-z]?(?:\/\d+[а-яёa-z]?)?)$/i)
 if(!m)return null
 const calle=normalizarCalle(m[1])
 const numero=normalizarTexto(m[2]).replace(/\s+/g,'')
 if(!calle||calle.length<2||!numero)return null
 return {calle,numero}
}

export function buscarDireccionesEnCeldas(consulta,celdas,hitosPorId=null){
 if(!consulta)return []
 const {calle:qCalle,numero:qNum}=consulta
 const vistos=new Set(),res=[]
 for(const d of celdas){
  const lista=d?.[1]
  if(!lista)continue
  for(const ed of lista){
   const f=ed[5]
   if(!f||!f[1])continue
   const numNorm=normalizarTexto(f[1]).replace(/\s+/g,'')
   if(numNorm!==qNum)continue
   const calleNorm=normalizarCalle(f[0]||'')
   if(!calleNorm||(!calleNorm.includes(qCalle)&&!qCalle.includes(calleNorm)))continue
   if(vistos.has(ed[0]))continue
   const info=datosEdificio(ed,hitosPorId)
   if(!info)continue
   vistos.add(ed[0])
   const exacta=calleNorm===qCalle?1:0
   res.push({info,exacta})
  }
 }
 res.sort((a,b)=>b.exacta-a.exacta||a.info.calle.localeCompare(b.info.calle))
 return res.map(r=>r.info)
}

export function crearCacheCeldas(cargarUno,{maxCeldas=96,maxConcurrent=6}={}){
 const cache=new Map() // id -> celda (orden de inserción = LRU)
 const enCurso=new Map() // id -> {ctrl,promise}
 const cola=[]
 const colaSet=new Set()
 let activasVista=new Set()
 let generacion=0
 let stats={cargadas:0,canceladas:0,errores:0,ultimoLoteMs:0,totalMs:0}

 function tocar(id,dato){
  cache.delete(id)
  cache.set(id,dato)
 }
 function podar(){
  if(cache.size<=maxCeldas)return
  for(const id of cache.keys()){
   if(cache.size<=maxCeldas)break
   if(activasVista.has(id))continue
   cache.delete(id)
  }
 }
 function bombear(alCargar){
  while(enCurso.size<maxConcurrent&&cola.length){
   const item=cola.shift()
   colaSet.delete(item.id)
   if(item.gen!==generacion&&!item.forzar)continue
   if(cache.has(item.id))continue
   const ctrl=typeof AbortController!=='undefined'?new AbortController():null
   const t0=typeof performance!=='undefined'?performance.now():Date.now()
   const p=Promise.resolve(cargarUno(item.id,ctrl?.signal)).then(dato=>{
    enCurso.delete(item.id)
    const dt=(typeof performance!=='undefined'?performance.now():Date.now())-t0
    if(!dato)return
    if(!item.forzar&&!activasVista.has(item.id)){stats.canceladas++;return}
    tocar(item.id,dato);podar()
    stats.cargadas++;stats.ultimoLoteMs=dt;stats.totalMs+=dt
    alCargar?.(item.id,dato)
   },e=>{
    enCurso.delete(item.id)
    if(e?.name==='AbortError')stats.canceladas++
    else stats.errores++
   }).finally(()=>bombear(alCargar))
   enCurso.set(item.id,{ctrl,promise:p,forzar:!!item.forzar})
  }
 }
 function pedirVista(ids,alCargar){
  generacion++
  activasVista=new Set(ids)
  // Cancelar peticiones fuera de la vista actual (salvo búsquedas explícitas).
  for(const [id,req] of enCurso){
   if(!req.forzar&&!activasVista.has(id)){
    req.ctrl?.abort()
    enCurso.delete(id)
    stats.canceladas++
   }
  }
  cola.length=0;colaSet.clear()
  const listas=[]
  for(const id of ids){
   if(cache.has(id)){
    const d=cache.get(id)
    tocar(id,d)
    listas.push(d)
   }else if(!enCurso.has(id)&&!colaSet.has(id)){
    cola.push({id,gen:generacion,forzar:false})
    colaSet.add(id)
   }
  }
  bombear(alCargar)
  return listas
 }
 async function asegurar(ids,signal){
  const faltan=[],res=[]
  for(const id of ids){
   if(cache.has(id)){const d=cache.get(id);tocar(id,d);res.push(d)}
   else faltan.push(id)
  }
  if(!faltan.length)return res
  // Cargar en lotes de maxConcurrent sin congelar.
  for(let i=0;i<faltan.length;i+=maxConcurrent){
   if(signal?.aborted)return res
   const lote=faltan.slice(i,i+maxConcurrent)
   const cargados=await Promise.all(lote.map(async id=>{
    if(cache.has(id))return cache.get(id)
    const t0=typeof performance!=='undefined'?performance.now():Date.now()
    try{
     const d=await cargarUno(id,signal)
     if(d){
      const dt=(typeof performance!=='undefined'?performance.now():Date.now())-t0
      tocar(id,d);podar()
      stats.cargadas++;stats.ultimoLoteMs=dt;stats.totalMs+=dt
      return d
     }
    }catch(e){
     if(e?.name==='AbortError')stats.canceladas++;else stats.errores++
    }
    return null
   }))
   for(const d of cargados)if(d)res.push(d)
  }
  return res
 }
 function inyectar(id,dato){if(id&&dato&&!cache.has(id)){tocar(id,dato);podar()}}
 function obtener(id){return cache.get(id)||null}
 return {pedirVista,asegurar,inyectar,obtener,get size(){return cache.size},get stats(){return {...stats,enCache:cache.size,enCurso:enCurso.size}}}
}
