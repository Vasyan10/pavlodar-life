// Taxi NPC para pasajeros en Pavlodar: pedir viaje desde HUD o mapa, ir como pasajero
// siguiendo el grafo vial y dejar listo un despachador enchufable para taxistas en línea.
import {tr} from './idioma.js'
import {distancia} from './cartografia.js'
import {CENTRO_TRABAJO} from './centroTrabajo.js'
import './inicio.js'
import {lugarJuego,nombreLugar,direccionLugar} from './lugaresJuego.js'
import {crearGrafo,calcularRuta,progresoRuta} from './rutas.js'
import {doble,glifo} from './leyendas.js'
import {descomprimir} from './chico.js'
import {PAVLODAR} from './pavlodarMundo.js'
import {autosDejadosCerca,semianchoTransversal,chocaDejado} from './autosDejados.js'

const {abs,atan2,cos,hypot,max,min,PI,sin}=Math

// Destinos fijos nombrados (extensible para nuevos puntos clave de Pavlodar).
// El Centro de empleo se lee siempre desde CENTRO_TRABAJO sin fijar coordenadas aquí.
export const DESTINOS_FIJOS=[
 {
  id:'autoczon',
  nombre:'АвтоЦОН',
  calle:'улица Космонавтов, 2',
  // Punto de bajada de taxi en calle Космонавтов (/workspace/shared/autoescuela.json).
  x:40386.84,
  z:36634.03,
  a:3.1279,
  bajada:{x:40383.89,z:36634.07},
 },
]

// Nombre y dirección reales salen del registro de lugares (lugaresJuego.js), igual que en el mapa y las pistas.
function desdeLugar(id,extra){
 const l=lugarJuego(id)
 const {nombre,calle,...resto}=extra
 return {id,...resto,nombre:l?nombreLugar(l):nombre,calle:l?direccionLugar(l):calle}
}


// Автодром АвтоЦОНа (/workspace/shared/autoescuela.json, autodrome.polygon): такси туда не заезжает.
const AUTODROMO=[[40352.49,36854.04],[40349.51,36727.55],[40309.9,36728.68],[40259.61,36728.86],[40261.4,36854.81]]
export function enAutodromo(x,z){
 let dentro=false
 for(let i=0,j=AUTODROMO.length-1;i<AUTODROMO.length;j=i++){
  const [xi,zi]=AUTODROMO[i],[xj,zj]=AUTODROMO[j]
  if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)dentro=!dentro
 }
 return dentro
}
function rutaPorAutodromo(r){
 const pts=r?.puntos||[]
 for(let i=1;i<pts.length;i++){
  const [x1,z1]=pts[i-1],[x2,z2]=pts[i],n=Math.max(1,Math.ceil(hypot(x2-x1,z2-z1)/4))
  for(let k=0;k<=n;k++)if(enAutodromo(x1+(x2-x1)*k/n,z1+(z2-z1)*k/n))return true
 }
 return false
}

export function destinosTaxi(){
 const centro=datosCentroSeguro()
 return [
  desdeLugar('centroTrabajo',{nombre:centro.nombre,calle:centro.direccion,x:CENTRO_TRABAJO.x,z:CENTRO_TRABAJO.z,a:CENTRO_TRABAJO.a}),
  ...DESTINOS_FIJOS.map(d=>desdeLugar(d.id,d)),
 ]
}
function datosCentroSeguro(){
 return {nombre:CENTRO_TRABAJO.nombre??'Centro de empleo',direccion:CENTRO_TRABAJO.direccion??CENTRO_TRABAJO.calle??''}
}

// Interfaz única de despacho: primero se consultan proveedores registrados delante
// (en el futuro, taxistas reales en turno) y el NPC actúa como respaldo.
export function crearDespachadorTaxi({proveedores=[]}={}){
 const lista=[...proveedores]
 return {
  registrar(proveedor,{primero=false}={}){
   if(!proveedor||typeof proveedor.solicitar!=='function')return
   if(primero)lista.unshift(proveedor);else lista.push(proveedor)
  },
  proveedores:()=>lista.map(p=>p.id),
  async solicitar(pedido){
   for(const prov of lista){
    const res=await prov.solicitar(pedido)
    if(res&&res.ok)return {...res,proveedor:prov.id}
   }
   return {ok:false,motivo:'sin_disponibilidad'}
  },
 }
}

const anguloDiff=(a,b)=>atan2(sin(b-a),cos(b-a))

// Elige un punto de aparición sobre el grafo vial a 50..115 m del punto de recogida
// que tenga ruta válida hasta el pasajero.
export function elegirOrigenTaxi(grafo,px,pz,destinoX,destinoZ){
 if(!grafo||!grafo.N)return null
 const candidatos=[]
 const paso=max(1,Math.floor(grafo.N/600))
 for(let i=0;i<grafo.N;i+=paso){
  const d=hypot(grafo.X[i]-px,grafo.Z[i]-pz)
  if(d>=50&&d<=120)candidatos.push([d,grafo.X[i],grafo.Z[i]])
 }
 // También explorar segmentos cercanos en la rejilla si la muestra global no alcanzó.
 if(candidatos.length<6&&grafo.rejilla){
  const ci=Math.floor(px/160),cj=Math.floor(pz/160)
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
   const segs=grafo.rejilla.get((ci+di)+','+(cj+dj))
   if(!segs)continue
   for(const idx of segs){
    const s=grafo.segmentos[idx]
    for(const [x,z] of [[s.x1,s.z1],[s.x1+s.dx,s.z1+s.dz]]){
     const d=hypot(x-px,z-pz)
     if(d>=45&&d<=130)candidatos.push([d,x,z])
    }
   }
  }
 }
 candidatos.sort((a,b)=>abs(a[0]-75)-abs(b[0]-75))
 for(const [,x,z] of candidatos.slice(0,12)){
  const r=calcularRuta(grafo,x,z,px,pz,{pie:false,maxIter:8000})
  if(r&&r.puntos.length>=2&&r.distancia>=25&&r.distancia<=220)return r
 }
 // Respaldo: si hay destino conocido, usar los primeros metros hacia atrás o adelante.
 if(destinoX!=null&&destinoZ!=null){
  const r=calcularRuta(grafo,px,pz,destinoX,destinoZ,{pie:false,maxIter:8000})
  if(r&&r.puntos.length>=2){
   const [x0,z0]=r.puntos[0],[x1,z1]=r.puntos[1]
   const dx=x1-x0,dz=z1-z0,l=hypot(dx,dz)||1
   const sx=x0-(dx/l)*min(35,max(16,l)),sz=z0-(dz/l)*min(35,max(16,l))
   return {puntos:[[sx,sz],[x0,z0]],distancia:hypot(x0-sx,z0-sz)}
  }
 }
 return null
}

// Controlador puro de seguimiento de ruta + detección de atasco (usable en navegador y Node).
export function crearControladorRuta(puntos,{velRecta=16,velCurva=18,velCerrada=12,carril=1.45,radioFin=6.5}={}){
 const pts=(puntos||[]).map(q=>[q[0],q[1]])
 let idx=0,sinAvance=0,mejorDist=Infinity,empujes=0
 const fin=pts[pts.length-1]||[0,0]

 function restante(x,z){
  if(pts.length<2)return hypot(fin[0]-x,fin[1]-z)
  let d=hypot(pts[min(idx+1,pts.length-1)][0]-x,pts[min(idx+1,pts.length-1)][1]-z)
  for(let i=idx+1;i<pts.length-1;i++)d+=hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1])
  return d
 }

 function paso(estado,dt,{esperar=false,frenar=false,desvio=0}={}){
  if(pts.length<2)return {llegado:true,atasco:null,restante:0}
  const {x,z}=estado
  // Avanzar índice cuando el taxi pasa el siguiente vértice.
  while(idx<pts.length-2){
   const [ax,az]=pts[idx],[bx,bz]=pts[idx+1]
   const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz
   const dB=hypot(bx-x,bz-z)
   const t=l2>1e-4?((x-ax)*dx+(z-az)*dz)/l2:1
   if(dB<9||t>1.02)idx++
   else break
  }
  const rest=restante(x,z)
  const dFin=hypot(fin[0]-x,fin[1]-z)
  if(dFin<=radioFin&&idx>=pts.length-2){
   estado.v=0
   return {llegado:true,atasco:null,restante:0}
  }
  if(esperar){
   estado.v=max(0,(estado.v||0)-22*dt)
   return {llegado:false,atasco:null,restante:rest}
  }

  // Seguimiento de progreso para detectar atascos reales.
  if(rest<mejorDist-3){mejorDist=rest;sinAvance=0}
  else sinAvance+=dt
  if(sinAvance>8){
   sinAvance=0;empujes++
   if(empujes<=2&&idx<pts.length-1){
    const nxt=pts[min(idx+1,pts.length-1)]
    const prev=pts[idx]
    estado.x=nxt[0];estado.z=nxt[1]
    if(hypot(nxt[0]-prev[0],nxt[1]-prev[1])>.2)estado.a=atan2(nxt[0]-prev[0],-(nxt[1]-prev[1]))
    estado.v=8
    idx=min(idx+1,pts.length-2)
    mejorDist=restante(estado.x,estado.z)
    return {llegado:false,atasco:'empujar',restante:mejorDist}
   }
   return {llegado:false,atasco:'completar',restante:rest}
  }

  // Punto objetivo con anticipación y leve desplazamiento al carril derecho.
  const [p0x,p0z]=pts[idx],[p1x,p1z]=pts[min(idx+1,pts.length-1)]
  const sx=p1x-p0x,sz=p1z-p0z,sl=hypot(sx,sz)||1
  const dirX=sx/sl,dirZ=sz/sl
  const sProj=max(0,min(sl,(x-p0x)*dirX+(z-p0z)*dirZ))
  const mira=min(24,max(10,(estado.v||0)*.62+8))
  let tx,tz
  if(sProj+mira<=sl){
   tx=p0x+dirX*(sProj+mira);tz=p0z+dirZ*(sProj+mira)
  }else{
   let falta=sProj+mira-sl,k=idx+1
   tx=p1x;tz=p1z
   while(k<pts.length-1&&falta>0){
    const [ax,az]=pts[k],[bx,bz]=pts[k+1],dl=hypot(bx-ax,bz-az)||1
    if(falta<=dl){tx=ax+(bx-ax)*(falta/dl);tz=az+(bz-az)*(falta/dl);falta=0;break}
    falta-=dl;k++;tx=bx;tz=bz
   }
  }
  // Carril derecho (vector derecho = (-dirZ, dirX) respecto a avance (dirX, dirZ)).
  const margenCarril=rest<28||dFin<28?0:carril
  tx+=-dirZ*(margenCarril+desvio);tz+=dirX*(margenCarril+desvio)

  const rumbo=atan2(tx-x,-(tz-z))
  const giro=abs(anguloDiff(estado.a,rumbo))
  let giroProx=giro
  if(idx+2<pts.length){
   const [p2x,p2z]=pts[idx+2]
   const r1=atan2(p1x-p0x,-(p1z-p0z)),r2=atan2(p2x-p1x,-(p2z-p1z))
   const dVert=hypot(p1x-x,p1z-z)
   if(dVert<36)giroProx=max(giroProx,abs(anguloDiff(r1,r2)))
  }
  let vObj=giroProx>.9?velCerrada:giroProx>.42?velCurva:velRecta
  if(rest<45)vObj=min(vObj,max(7,rest*.45))
  if(frenar)vObj=0

  const acel=vObj>estado.v?13:20
  estado.v=vObj>estado.v?min(vObj,estado.v+acel*dt):max(vObj,estado.v-acel*dt)

  const maxGiro=(2.9+min(1.6,estado.v*.05))*dt
  const da=anguloDiff(estado.a,rumbo)
  estado.a+=max(-maxGiro,min(maxGiro,da))
  estado.x+=sin(estado.a)*estado.v*dt
  estado.z+=-cos(estado.a)*estado.v*dt
  return {llegado:false,atasco:null,restante:restante(estado.x,estado.z)}
 }

 return {paso,restante,get indice(){return idx},get empujes(){return empujes},get puntos(){return pts}}
}

const COLOR='#f8ba00'

export function taxiNpc({
 hud,p,say,gente,liberar,parqueo,ubicarAuto,puntoMini,
 obtenerGrafo,ciudad,piso,blocked,traffic=[],
 enOcupado=()=>false,enPolicia=()=>false,enMuerto=()=>false,
 alSubir,alBajar,abrirMapa,iniciarCargaTaxi,activo=true,
}){
 if(!activo){
  return {
   get activo(){return false},
   get enViaje(){return false},
   pedir:()=>Promise.resolve(false),
   cancelar(){},
   bajarTemprano(){return false},
   abordar(){return false},
   actualizar(){},
   mini(){},
   puntos:()=>[],
   rutaActiva:()=>null,
   estado:()=>({activo:false,fase:''}),
  }
 }

 const estilo=document.createElement('style')
 estilo.textContent=`#llamarTaxi{left:var(--mx);top:calc(var(--top) + 106px);pointer-events:auto;
  display:flex;align-items:center;gap:6px;background:#101c22d9;color:#ffe28a;border:1px solid #f8ba0078;
  border-radius:18px;padding:6px 12px;font-size:13px;font-weight:650;box-shadow:0 3px 10px #0005;cursor:pointer;z-index:6}
  #llamarTaxi:hover{border-color:#f8ba00;background:#15252de8}
  #hud:has(#centroTrabajo:not([hidden])) #llamarTaxi,#hud:has(#panelTaxi:not([hidden])) #llamarTaxi,
  #hud:has(#enLinea:not([hidden])) #llamarTaxi,#hud:has(#armeria:not([hidden])) #llamarTaxi,
  #hud:has(#taller:not([hidden])) #llamarTaxi,#hud:has(#vestuario:not([hidden])) #llamarTaxi,
  #hud:has(#hogarPanel:not([hidden])) #llamarTaxi{display:none}
  #panelTaxi{left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);max-height:82vh;overflow:auto;pointer-events:auto;
  background:#0c171cf2;border:1px solid #f8ba0080;border-radius:18px;padding:15px 17px;box-shadow:0 12px 38px #000a;font-size:14px;line-height:1.4;z-index:12}
  #panelTaxi header{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
  #panelTaxi h3{margin:0;font-size:17px;color:#ffd359}
  #panelTaxi .sub{margin:0 0 11px;font-size:12px;opacity:.82}
  #panelTaxi .fila{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #ffffff1c}
  #panelTaxi .fila b{display:block;font-size:14px}#panelTaxi .fila small{display:block;font-size:12px;opacity:.78}
  #panelTaxi button{cursor:pointer;border:0;border-radius:16px;padding:7px 13px;font-weight:650;font-size:13px;background:#f8ba00;color:#171c1f;white-space:nowrap}
  #panelTaxi button.sec{background:#23343b;color:#eef6f8}
  #panelTaxi .pie{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid #ffffff1c}
  #taxiHud{right:max(22px,env(safe-area-inset-right));top:calc(var(--top) + 96px);width:min(280px,62vw);pointer-events:auto;
  background:#141a08e0;border:1px solid #f8ba0078;border-radius:16px;padding:11px 14px;text-align:left;box-shadow:0 3px 13px #0005;font-size:13px;line-height:1.35;z-index:7}
  #taxiHud b{display:block;font-size:14px;color:#ffd359}#taxiHud .obj{margin-top:3px}
  #taxiHud .meta{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:7px;font-size:12px;opacity:.9}
  #taxiHud button.saltar{background:#3a3320;color:#ffe6a3;margin-right:6px}
  #taxiHud button{cursor:pointer;border:0;border-radius:14px;padding:4px 10px;font-size:12px;font-weight:650;background:#3a2020;color:#ffd5d0}
  #hud:has(#estrellas:not([hidden])) #taxiHud{top:calc(var(--top) + 122px)}
  #hud:has(#taxiHud:not([hidden])) #mision{display:none}
  @media(pointer:coarse),(max-width:730px){
   #llamarTaxi{top:calc(var(--top) + 196px);padding:5px 10px;font-size:12px}
   #taxiHud{right:var(--mx);top:calc(var(--top) + 132px);max-width:calc(100vw - 166px);width:min(250px,calc(100vw - 166px));font-size:12px;padding:8px 10px}
   #taxiHud b{font-size:13px}
   #hud:has(#estrellas:not([hidden])) #taxiHud{top:calc(var(--top) + 156px)}
   #hud:has(#enLinea:not([hidden])) #taxiHud,#hud:has(#lectura:not([hidden])) #taxiHud{display:none}
  }
  @media(pointer:coarse) and (max-height:480px){
   #llamarTaxi{top:calc(var(--top) + 168px)}
   #taxiHud{top:calc(var(--top) + 96px)}
   #hud:has(#estrellas:not([hidden])) #taxiHud{top:calc(var(--top) + 113px)}
  }`
 document.head.appendChild(estilo)

 const btnLlamar=document.createElement('button')
 btnLlamar.id='llamarTaxi'
 btnLlamar.textContent='🚕 '+tr('Taxi')
 btnLlamar.onclick=e=>{e.stopPropagation();abrir()}
 hud.appendChild(btnLlamar)

 const caja=document.createElement('div')
 caja.id='panelTaxi';caja.hidden=true
 hud.appendChild(caja)

 const panelHud=document.createElement('div')
 panelHud.id='taxiHud';panelHud.hidden=true
 hud.appendChild(panelHud)

 const panel={cerrar(){caja.hidden=true}}

 // Estado del viaje actual (local por jugador).
 let esperaCarga=0,fase='',auto=null,destino=null,ruta=null,control=null,espera=0,recorridoTotal=0,inicioMs=0,finAutoTimer=0,completando=false,ultimoHtml=''

 function soltarAuto(inmediato=false){
  if(!auto)return
  const q=auto
  if(inmediato){
   auto=null;finAutoTimer=0
   q.taxiNpc=false;q.pasajeroNpc=false
   parqueo.quitar(q)
  }else{
   finAutoTimer=3
  }
 }

 function bajarSeguro(q,bajadaPreferida){
  p.v=0;p.steer=0;p.aim=0;p.seat=null
  let bx,bz
  if(bajadaPreferida&&!blocked?.(bajadaPreferida.x,bajadaPreferida.z,.35,null,true,q?.nivel||0)){
   bx=bajadaPreferida.x;bz=bajadaPreferida.z
  }else if(q){
   // Lado derecho del vehículo primero (puerta del pasajero hacia la acera).
   const cand=[
    [q.x+2.1*cos(q.a),q.z+2.1*sin(q.a)],
    [q.x-2.1*cos(q.a),q.z-2.1*sin(q.a)],
    [q.x+3.2*cos(q.a),q.z+3.2*sin(q.a)],
    [q.x,q.z],
   ]
   for(const [cx,cz] of cand){
    if(!blocked?.(cx,cz,.35,null,true,q.nivel||0)){bx=cx;bz=cz;break}
   }
   if(bx==null){bx=q.x;bz=q.z}
  }else{
   bx=p.x;bz=p.z
  }
  p.x=bx;p.z=bz
  if(q)piso?.bajar?.(q)
  alBajar?.(q)
 }

 // На время загрузки места назначения останавливаем игровой цикл, как при телепорте по карте.
 let cargaActiva=null
 function iniciarCarga(dest){
  const carga={fin:null,cancelada:false}
  cargaActiva=carga
  carga.fin=iniciarCargaTaxi?.(dest.nombre)||null
  return carga
 }
 function cerrarCarga(carga){
  if(!carga)return
  if(cargaActiva===carga)cargaActiva=null
  const fin=carga.fin
  carga.fin=null
  fin?.()
 }

 function limpiar(motivo,{soltarYa=true,bajar=false,bajada=null}={}){
  const q=auto
  if(cargaActiva){
   const carga=cargaActiva
   carga.cancelada=true
   cerrarCarga(carga)
  }
  if(bajar&&q&&p.seat===q)bajarSeguro(q,bajada)
  fase='';destino=null;ruta=null;control=null;espera=0;completando=false
  if(q)soltarAuto(soltarYa)
  pintarHud()
  if(motivo)say(motivo)
 }

 function subirAlTaxi(){
  if(!auto||enMuerto())return
  if(p.seat&&p.seat!==auto)return
  auto.pasajeroNpc=true
  p.seat=auto;p.x=auto.x;p.z=auto.z;p.a=auto.a;p.v=0;p.steer=0;p.aim=0;p.pitch=0
  fase='viajando'
  control=crearControladorRuta(ruta.puntos)
  inicioMs=performance.now()
  recorridoTotal=ruta.distancia
  alSubir?.(auto)
  say(tr('En camino a {d}',{d:tr(destino.nombre)}))
  pintarHud()
 }

 async function completarConRespaldo(){
  if(completando||!destino)return
  completando=true
  const q=auto,dest=destino
  const finPt=ruta?.puntos?.at(-1)||[dest.x,dest.z]
  const dx=dest.bajada?.x??finPt[0],dz=dest.bajada?.z??finPt[1]
  return terminarConCarga(q,dest,dx,dz,()=>{
   if(q){
    ubicarAuto(q,finPt[0],finPt[1],dest.a??q.a)
   }
   limpiar(tr('Llegaste a {d} (ruta completada por atasco)',{d:tr(dest.nombre)}),{soltarYa:false,bajar:true,bajada:dest.bajada||{x:dx,z:dz}})
  })
 }

 async function terminarConCarga(q,dest,x,z,finalizar){
  let carga=null
  try{
   carga=iniciarCarga(dest)
   try{
    if(ciudad?.centrar)await ciudad.centrar(x,z)
    if(!carga.cancelada&&piso?.preparar)await piso.preparar(x,z)
   }catch{}
   if(carga.cancelada||fase!=='viajando'||auto!==q){
    if(cargaActiva===carga)completando=false
    return false
   }
   finalizar()
   return true
  }catch(e){
   if(carga&&!carga.cancelada)completando=false
   else if(!carga)completando=false
   throw e
  }finally{
   cerrarCarga(carga)
  }
 }

let grafoLocal=null,cargandoGrafo=null
 async function resolverGrafo(){
  const g=await obtenerGrafo?.()
  if(g)return g
  if(grafoLocal)return grafoLocal
  if(!cargandoGrafo){
   cargandoGrafo=fetch('pavlodar/atlas.bin?v='+PAVLODAR.atlas)
    .then(r=>{if(!r.ok)throw Error('atlas');return r.arrayBuffer()})
    .then(descomprimir)
    .then(([vias])=>{grafoLocal=crearGrafo(vias);return grafoLocal})
    .catch(()=>{cargandoGrafo=null;return null})
  }
  return cargandoGrafo
 }

 const proveedorNpc={
  id:'npc',
  async solicitar(pedido){
   const grafo=await resolverGrafo()
   if(!grafo)return {ok:false,motivo:'sin_grafo'}
   const rViaje=calcularRuta(grafo,pedido.origen.x,pedido.origen.z,pedido.destino.x,pedido.destino.z,{pie:false})
   if(!rViaje||rViaje.puntos.length<2)return {ok:false,motivo:'sin_ruta'}
   const rLlegada=elegirOrigenTaxi(grafo,rViaje.puntos[0][0],rViaje.puntos[0][1],pedido.destino.x,pedido.destino.z)
   return {ok:true,modo:'npc',rutaViaje:rViaje,rutaLlegada:rLlegada}
  }
 }

 const despachador=crearDespachadorTaxi({proveedores:[proveedorNpc]})

 async function pedir(dest){
  if(!dest||!Number.isFinite(dest.x)||!Number.isFinite(dest.z))return false
  if(enMuerto())return false
  if(enOcupado()){say(tr('Termina primero tu turno o misión para pedir un taxi.'));return false}
  if(enPolicia()){say(tr('Con la policía detrás el taxi no puede recogerte.'));return false}
  if(p.seat&&p.seat!==auto){say(tr('Bájate del vehículo para pedir un taxi.'));return false}
  // Точка на автодроме: высаживаем у здания АвтоЦОНа, на улице Космонавтов.
  if(enAutodromo(dest.x,dest.z)){
   const ac=DESTINOS_FIJOS.find(d=>d.id==='autoczon')
   dest={...dest,id:'autoczon',nombre:destinosTaxi().find(d=>d.id==='autoczon')?.nombre||ac.nombre,x:ac.x,z:ac.z,a:ac.a,bajada:ac.bajada}
  }
  if(hypot(dest.x-p.x,dest.z-p.z)<25){say(tr('Ya estás en el destino.'));cerrar();return false}

  const yaEnTaxi=fase==='viajando'&&auto&&p.seat===auto
  const res=await despachador.solicitar({
   origen:{x:p.x,z:p.z},
   destino:{x:dest.x,z:dest.z,nombre:dest.nombre||tr('el punto del mapa')},
  })
  if(res.ok&&rutaPorAutodromo(res.rutaViaje)){say(tr('No hay ruta vial hasta ese destino.'));return false}
  if(!res.ok){
   say(tr(res.motivo==='sin_grafo'?'El mapa vial aún se está cargando. Intenta en un momento.':'No hay ruta vial hasta ese destino.'))
   return false
  }

  destino={
   id:dest.id||'mapa',
   nombre:dest.nombre||tr('el punto del mapa'),
   calle:dest.calle||'',
   x:dest.x,z:dest.z,a:dest.a,
   bajada:dest.bajada||null,
  }
  ruta=res.rutaViaje
  cerrar()

  if(yaEnTaxi){
   control=crearControladorRuta(ruta.puntos)
   recorridoTotal=ruta.distancia
   say(tr('Destino cambiado a {d}',{d:tr(destino.nombre)}))
   pintarHud()
   return true
  }

  // Reemplazar cualquier llamada previa sin acumular vehículos.
  if(auto)soltarAuto(true)
  const q=parqueo.prestar({modelo:'picanto3',color:0xf8ba00,taxi:true,placa:'KZ 208 TX'})
  if(!q){say(tr('No hay taxis disponibles ahora mismo. Intenta en un momento.'));destino=null;ruta=null;return false}
  q.deTrabajo='taxiNpc';q.taxiNpc=true;q.pasajeroNpc=false;q.salud=100;q.v=0
  const rLl=res.rutaLlegada
  const ini=rLl?.puntos?.[0]||ruta.puntos[0]
  const sig=rLl?.puntos?.[1]||ruta.puntos[1]||ini
  const aIni=hypot(sig[0]-ini[0],sig[1]-ini[1])>.2?atan2(sig[0]-ini[0],-(sig[1]-ini[1])):p.a
  ubicarAuto(q,ini[0],ini[1],aIni)
  q.obj.visible=true
  auto=q
  if(rLl&&rLl.puntos.length>=2&&rLl.distancia>18){
   fase='llegando'
   control=crearControladorRuta(rLl.puntos,{velRecta:20,velCurva:13,velCerrada:9,radioFin:11})
   say(tr('Taxi en camino · {d}',{d:tr(destino.nombre)}))
  }else{
   fase='esperando';espera=0;control=null
   say(tr('El taxi te espera cerca. Acércate para subir.'))
  }
  pintarHud()
  return true
 }

 function cancelar(){
  if(!fase)return
  if(fase==='viajando')return bajarTemprano()
  limpiar(tr('Viaje en taxi cancelado'),{soltarYa:true,bajar:false})
 }

 // Посадка по клавише F: такси ждёт рядом, игрок сам садится.
 function abordar(){
  if(fase!=='esperando'||!auto||p.seat)return false
  if(hypot(auto.x-p.x,auto.z-p.z)>18)return false
  subirAlTaxi()
  return true
 }

 async function saltarViaje(){
  if(fase!=='viajando'||completando||!destino)return false
  completando=true
  const q=auto,dest=destino
  const finPt=ruta?.puntos?.at(-1)||[dest.x,dest.z]
  return terminarConCarga(q,dest,finPt[0],finPt[1],()=>{
   if(q)ubicarAuto(q,finPt[0],finPt[1],dest.a??q.a)
   const distM=Math.round(recorridoTotal)
   limpiar(tr('Llegaste a {d}',{d:tr(dest.nombre)}),{soltarYa:false,bajar:true,bajada:dest.bajada})
   api.ultimoViaje={destino:dest.nombre,distanciaM:distM,duracionS:Math.round((performance.now()-inicioMs)/1000),respaldo:false,saltado:true}
  })
 }

 function bajarTemprano(){
  if(fase!=='viajando')return false
  limpiar(tr('Bajaste del taxi'),{soltarYa:false,bajar:true})
  return true
 }

 function abrir(){
  if(fase==='viajando'){say(tr('Ya vas en taxi.'));return}
  pintarModal()
  caja.hidden=false
  liberar?.()
 }
 function cerrar(){
  if(!caja.hidden)panel.cerrar()
 }

 function pintarModal(){
  const lista=destinosTaxi()
  const filas=lista.map(d=>{
   const dist=distancia(hypot(d.x-p.x,d.z-p.z))
   return '<div class="fila"><div><b>'+tr(d.nombre)+'</b><small>'+(d.calle?d.calle+' · ':'')+dist+'</small></div><button data-ir="'+d.id+'">'+tr('Pedir')+'</button></div>'
  }).join('')
  caja.innerHTML='<header><h3>🚕 '+tr('Pedir taxi')+'</h3><button class="sec salir">'+doble(tr('Salir'),tr('Salir')+' '+glifo('B'))+'</button></header>'
   +'<p class="sub">'+tr('Viaje gratis como pasajero. Sin licencia.')+'</p>'
   +filas
   +'<div class="pie"><small>'+tr('También puedes elegir cualquier calle en el mapa.')+'</small><button class="sec mapa">'+tr('Mapa')+'</button></div>'
  caja.querySelector('.salir').onclick=cerrar
  caja.querySelector('.mapa').onclick=()=>{cerrar();abrirMapa?.()}
  for(const b of caja.querySelectorAll('[data-ir]')){
   b.onclick=()=>{const d=lista.find(x=>x.id===b.dataset.ir);if(d)pedir(d)}
  }
 }

 function pintarHud(restDist){
  const ver=!!fase
  if(panelHud.hidden===ver)panelHud.hidden=!ver
  btnLlamar.hidden=ver||!!p.seat
  if(!ver){ultimoHtml='';return}
  const estadoTxt=fase==='llegando'?tr('Taxi en camino…')
   :fase==='esperando'?(hypot(auto.x-p.x,auto.z-p.z)<=18?tr('El taxi llegó · F para subir'):tr('El taxi llegó · acércate para subir'))
   :tr('En camino a {d}',{d:tr(destino?.nombre||'')})
  const dTxt=restDist!=null?distancia(restDist):''
  const btnTxt=fase==='viajando'?tr('Bajar (F)'):tr('Cancelar')
  // Длинная поездка: можно пропустить и сразу оказаться у цели.
  const saltar=fase==='viajando'&&(restDist??0)>600
  const html='<b>🚕 '+tr('Taxi')+'</b><div class="obj">'+estadoTxt+'</div><div class="meta"><span>'+dTxt+'</span>'+(saltar?'<button type="button" class="saltar">'+tr('Пропустить поездку')+'</button>':'')+'<button type="button">'+btnTxt+'</button></div>'
  if(html!==ultimoHtml){
   panelHud.innerHTML=html
   panelHud.querySelector('button:not(.saltar)').onclick=e=>{e.stopPropagation();cancelar()}
   const bs=panelHud.querySelector('.saltar');if(bs)bs.onclick=e=>{e.stopPropagation();saltarViaje()}
   ultimoHtml=html
  }
 }


 const cercaDejado=[]
 let desvioTaxi=0,esperaDejadoTaxi=0
 function planTaxi(q,dt){
  const u=sin(q.a),v=-cos(q.a)
  autosDejadosCerca(q.x,q.z,28,p.seat,cercaDejado)
  let visto=null
  for(const t of cercaDejado){
   if(t===q)continue
   const dx=t.x-q.x,dz=t.z-q.z
   const frente=dx*u+dz*v
   if(frente<1.5||frente>24)continue
   const lat=dz*u-dx*v
   const holgura=1.05+semianchoTransversal(t,q.a)+.4
   if(abs(lat)>=holgura+.15)continue
   if(!visto||frente<visto.frente)visto={t,frente,lat,holgura}
  }
  if(!visto){
   esperaDejadoTaxi=0
   desvioTaxi+=(0-desvioTaxi)*min(1,dt*1.8)
   return {desvio:desvioTaxi,frenar:false}
  }
  const lados=[visto.lat-visto.holgura,visto.lat+visto.holgura]
  let elegido=null
  for(const lado of lados){
   if(abs(lado)<.35||abs(lado)>3.4)continue
   const x=q.x+(-v)*lado+u*min(8,visto.frente)
   const z=q.z+u*lado+v*min(8,visto.frente)
   if(blocked?.(x,z,.9,null,true,q.nivel||0))continue
   if(chocaDejado(x,z,q,p.seat,.15))continue
   if(elegido==null||abs(lado)<abs(elegido))elegido=lado
  }
  if(elegido==null){
   esperaDejadoTaxi+=dt
   // Запасной выход: после долгого ожидания чуть уже, но не сквозь машину.
   if(esperaDejadoTaxi>8){
    for(const lado of lados){
     if(abs(lado)>3.8)continue
     const x=q.x+(-v)*lado,z=q.z+u*lado
     if(chocaDejado(x,z,q,p.seat,.05))continue
     elegido=lado
     break
    }
   }
  }else esperaDejadoTaxi=0
  if(elegido==null){
   desvioTaxi+=(0-desvioTaxi)*min(1,dt*2)
   return {desvio:desvioTaxi,frenar:true}
  }
  desvioTaxi+=(elegido-desvioTaxi)*min(1,dt*1.6)
  const frenar=visto.frente<7&&abs(desvioTaxi-elegido)>.7
  return {desvio:desvioTaxi,frenar}
 }
 function traficoEnFrente(q){
  const fx=sin(q.a),fz=-cos(q.a)
  for(const c of traffic){
   if(!c||c===q||!c.obj?.visible)continue
   const dx=c.x-q.x,dz=c.z-q.z
   const ad=dx*fx+dz*fz
   if(ad>2.5&&ad<11){
    const lat=abs(dx*(-fz)+dz*fx)
    if(lat<2.1)return true
   }
  }
  return false
 }

 function actualizar(dt,now){
  if(finAutoTimer>0&&auto&&!fase){
   finAutoTimer-=dt
   if(finAutoTimer<=0)soltarAuto(true)
  }
  if(!fase){
   btnLlamar.hidden=!!p.seat||enOcupado()||enMuerto()
   return
  }
  if(enMuerto()||enOcupado()||enPolicia()){
   return limpiar(tr('Viaje en taxi cancelado'),{soltarYa:true,bajar:p.seat===auto})
  }
  if(!auto||auto.salud===0){
   return limpiar(tr('El taxi se detuvo'),{soltarYa:true,bajar:p.seat===auto})
  }
  if(completando)return

  if(fase==='llegando'){
   const est={x:auto.x,z:auto.z,a:auto.a,v:auto.v||0}
   const plan=planTaxi(auto,dt)
   const antes={x:auto.x,z:auto.z,a:auto.a}
   const res=control.paso(est,dt,{frenar:plan.frenar,desvio:plan.desvio})
   if(chocaDejado(est.x,est.z,auto,p.seat,.2)&&!chocaDejado(antes.x,antes.z,auto,p.seat,.2)){
    est.x=antes.x;est.z=antes.z;est.a=antes.a;est.v=0
   }
   auto.v=est.v
   ubicarAuto(auto,est.x,est.z,est.a)
   const dJugador=hypot(auto.x-p.x,auto.z-p.z)
   if(res.llegado||dJugador<=14||res.atasco==='completar'){
    auto.v=0
    fase='esperando';espera=0;control=null
    say(tr('El taxi llegó · acércate para subir'))
   }
   pintarHud(dJugador)
   return
  }

  if(fase==='esperando'){
   espera+=dt
   const dJugador=hypot(auto.x-p.x,auto.z-p.z)
   if(espera>45||dJugador>120){
    limpiar(tr('El taxi se fue porque no subiste'),{soltarYa:true,bajar:false})
    return
   }
   pintarHud(dJugador)
   return
  }

  if(fase==='viajando'){
   if(p.seat!==auto){
    limpiar('',{soltarYa:false,bajar:false})
    return
   }
   // ciudad.actualizar(p.x,p.z, ..., p) en juego.js ya anticipa hasta 260 m con p.v y p.a.
   let listoAca=!ciudad?.listo||ciudad.listo(45)
   // Под нагрузкой кварталы могут грузиться долго: ждём не больше 6 с, потом едем дальше,
   // иначе пассажир остаётся заперт в стоящем такси.
   if(listoAca)esperaCarga=0
   else{esperaCarga+=dt;if(esperaCarga>6)listoAca=true}
   const bloqueoTraf=traficoEnFrente(auto)
   if(bloqueoTraf)espera+=dt;else espera=0
   // Si el tráfico bloquea más de 2.5 s, seguir adelante suavemente para no quedar atrapado.
   const plan=planTaxi(auto,dt)
   const frenar=plan.frenar||bloqueoTraf&&espera<2.5&&abs(plan.desvio)<.4
   const est={x:auto.x,z:auto.z,a:auto.a,v:auto.v||0}
   const antes={x:auto.x,z:auto.z,a:auto.a}
   const res=control.paso(est,dt,{esperar:!listoAca,frenar,desvio:plan.desvio})
   if(chocaDejado(est.x,est.z,auto,p.seat,.2)&&!chocaDejado(antes.x,antes.z,auto,p.seat,.2)){
    est.x=antes.x;est.z=antes.z;est.a=antes.a;est.v=0
   }
   if(!listoAca)ciudad?.actualizar?.(auto.x,auto.z,false,8,p,undefined,dt)
   auto.v=est.v
   ubicarAuto(auto,est.x,est.z,est.a)
   p.x=auto.x;p.z=auto.z;p.a=auto.a;p.v=auto.v;p.steer=0
   if(res.atasco==='completar'){
    completarConRespaldo()
    return
   }
   if(res.llegado){
    const durS=Math.round((performance.now()-inicioMs)/1000)
    const distM=Math.round(recorridoTotal)
    const dest=destino
    limpiar(tr('Llegaste a {d}',{d:tr(dest.nombre)}),{soltarYa:false,bajar:true,bajada:dest.bajada})
    api.ultimoViaje={destino:dest.nombre,distanciaM:distM,duracionS:durS,respaldo:false}
    return
   }
   pintarHud(res.restante)
  }
 }

 const api={
  get activo(){return !!fase},
  get enViaje(){return fase==='viajando'&&p.seat===auto},
  despachador,
  pedir,
  cancelar,
  bajarTemprano,
  abordar,
  get esperaAbordar(){return fase==='esperando'&&!!auto&&!p.seat&&hypot(auto.x-p.x,auto.z-p.z)<=18},
  abrir,
  cerrar,
  actualizar,
  mini(map,scale){
   if(!fase||!auto||!puntoMini)return
   const pt=fase==='viajando'?destino:auto
   if(pt)puntoMini(map,p,pt.x,pt.z,scale,COLOR)
  },
  puntos(){
   if(!fase)return []
   if(fase==='viajando'&&destino)return [{x:destino.x,z:destino.z,nombre:tr(destino.nombre),color:COLOR}]
   if(auto)return [{x:auto.x,z:auto.z,nombre:tr('Taxi'),color:COLOR}]
   return []
  },
  rutaActiva:()=>fase==='viajando'&&destino?{x:destino.x,z:destino.z,nombre:tr(destino.nombre),color:COLOR,fuente:'taxiNpc'}:null,
  estado:()=>({
   activo:!!fase,
   fase,
   destino:destino?{id:destino.id,nombre:destino.nombre,x:destino.x,z:destino.z}:null,
   auto:auto?{x:auto.x,z:auto.z,a:auto.a,v:auto.v||0,deTrabajo:auto.deTrabajo}:null,
   restante:control?control.restante(auto?.x??p.x,auto?.z??p.z):null,
   recorridoTotal,
   ultimoViaje:api.ultimoViaje||null,
  }),
  ultimoViaje:null,
 }
 globalThis.__taxiNpc=api
 return api
}
