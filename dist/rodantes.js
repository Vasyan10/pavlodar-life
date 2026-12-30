import {enCampoNpc,fijarAlfaNpc,limpiarTransicionNpc,esperarSalidaNpc,avanzarTransicionNpc} from './transicionNpc.js'
import {factorAutosTiempo} from './horaKazajstan.js'
import {esPavlodar} from './pavlodarMundo.js'
import {enAutodromo,cruzaAutodromo} from './zonaAutodromo.js'
import {cierre} from './calzadaCerrada.js'
// Tráfico ligero. Los circuitos se comparten con los carros, pero cada piloto
// decide su velocidad y su posición lateral. El jugador conserva sus monturas.
import {entradaCilindro} from './impactos.js'
const {sin,cos,min,max,abs,hypot}=Math
const calles=[0,0,4,0,5,1,2,4,0,5,2,1,0]
let estreno=0 // revisión de la ciclovía ya aplicada
let anteriorX=Infinity,anteriorZ=Infinity
const DENSIDADES_RODANTES={baja:.45,normal:.75,alta:1}
let escalaRodantes=DENSIDADES_RODANTES.normal
export function fijarDensidadRodantes(nivel){
 if(nivel in DENSIDADES_RODANTES)escalaRodantes=DENSIDADES_RODANTES[nivel]
}
const consulta={listas:[[]],autos:[],cotas:new Float64Array(0),x:Infinity,z:Infinity}
function salida(q,p,fz,trazar,inicial){
 const n=q.salida??0
 q.salida=n+1
 // Alternar los accesos si el primero cae frente a la cámara o está ocupado.
 const r=q.circuito=calles[(q.turno+3*Math.floor(n/3))%calles.length]
 const distancia=fz>.45&&!inicial?171+(q.turno*11+n*17)%50:36+(q.turno*29+n*17)%113
 if(r===0)q.d=max(0,435-p.z-distancia)
 else if(r<3)q.d=max(0,(r===1?207+p.x:207-p.x)-distancia)
 else q.d=max(0,(r===4?205:296)-p.z-distancia)
 return trazar(q,q.d)
}
function obstruido(m,p,q,x,z,a){
 const u=sin(a),v=cos(a)
 for(const o of m.ligeros){
  if(o===q||!o.activo)continue
  const dx=o.x-x,dz=o.z-z
  if(abs(dx)>3||abs(dz)>3)continue
  if(abs(dx*v+dz*u)<1.03+.65*abs(sin(a-o.a))&&abs(dx*u-dz*v)<2.28)return true
 }
 if(abs(p.nivel||0)>.8)return false
 const dx=p.x-x,dz=p.z-z
 return abs(dx*v+dz*u)<(p.seat?1.65:.86)&&abs(dx*u-dz*v)<(p.seat?(p.seat.semilargo??2.3)+1.25:1.63)
}
// Verificar el corredor completo antes de cambiar de línea. Las medidas son
// relativas al eje de la vía y se amplían para buses y vehículos atravesados.
function corredor(m,q,u,v,lado){
 for(const o of m.trafico){
  const dx=o.x-q.x,dz=o.z-q.z
  if(abs(dx)>19||abs(dz)>19||o.obj.visible===false||abs(o.nivel||0)>.9)continue
  const f=dx*u-dz*v,mitad=o.contorno?.largo??2.3
  if(f< -mitad-1.6||f>mitad+15)continue
  const l=q.lateral+dx*v+dz*u
  // Si ya llegó a la fila, puede abrirse despacio sin avanzar.
  const paso=q.marcha<1&&f>mitad+1.36?lado:q.lateral+(lado-q.lateral)*min(1,max(0,(f-mitad-1)/4.5))
  const ancho=(o.contorno?.ancho??.98)+.49+mitad*abs(sin(o.a-q.a))
  if(abs(l-paso)<ancho||abs(l-lado)<ancho)return false
 }
 for(const o of m.ligeros){
  if(o===q||!o.activo)continue
  const dx=o.x-q.x,dz=o.z-q.z,f=dx*u-dz*v
  if(f> -3&&f<5&&abs(q.lateral+dx*v+dz*u-lado)<1.1)return false
 }
 return true
}
function objetivo(q,m){
 const u=sin(q.a),v=cos(q.a),bici=q.tipo==='bike'
 let tope=min(m.regular(q),bici?5.15+q.turno%3*.35:11.9+q.turno%5*.56)
 let masCerca=17,centro=0,separacion=0,entre=false
 for(const o of m.trafico){
  const dx=o.x-q.x,dz=o.z-q.z
  if(abs(dx)>26||abs(dz)>26||!o.obj.visible||abs(o.nivel||0)>.9)continue
  const f=dx*u-dz*v,l=dx*v+dz*u
  if(f<0||abs(l)>5)continue
  const mismoSentido=cos(o.a-q.a)>0
  const cruce=abs(sin(o.a-q.a)),ancho=(o.contorno?.ancho??.98)+.47
  const largo=o.contorno?.largo??o.semilargo??2.3
  if(!mismoSentido&&cruce<.57){
   // Встречная машина в своей полосе не должна останавливать велосипед или мотоцикл.
   if(f<10&&abs(l)<1.15)tope=min(tope,f-largo<1.74?0:(f-largo-1.72)*1.44)
   continue
  }
  if(abs(l)<ancho+cruce*largo){
   tope=min(tope,f-largo<1.74?0:(f-largo-1.72)*1.44)
   if(f<masCerca&&cruce<.28&&(o.marcha||0)<(bici?3.5:6)){
    masCerca=f;centro=q.lateral+l;separacion=ancho+.18
   }
  }else if(!bici&&abs(l)<2.65){
   entre=true;tope=min(tope,5.65+max(0,o.marcha||0)*.62)
  }
 }
 // Объезд препятствий и медленных машин для мотоциклов и велосипедов.
 if(m.reloj>=q.revisar){
  q.revisar=m.reloj+.16
  if(separacion){
   const signo=q.lado>=centro?1:-1
   for(const s of [signo,-signo]){
    const lado=centro+s*separacion
    if(lado<q.minimo||lado>q.maximo||abs(lado-q.lateral)>(bici?2.6:2.25))continue
    if(!corredor(m,q,u,v,lado))continue
    q.hueco=lado;q.hasta=m.reloj+1.5
    break
   }
  }else if(entre&&q.hueco!=null)q.hasta=m.reloj+.68
  else if(m.reloj>=q.hasta&&corredor(m,q,u,v,q.lado))q.hueco=null
 }
 return tope
}
const suave=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
function restaurar(q){
 const datos=q.obj.userData,piloto=datos.rider
 if(q.vuelco?.articulado)datos.articular(q.vuelco,0,0,0)
 piloto.position.set(0,0,0);piloto.rotation.set(0,0,0)
 q.vuelco=null;q.bloqueado=0;q.revisar=0
}
// Trayectoria de la cadera en el suelo. El cuerpo pierde velocidad antes
// que el chasis al caer de lado y conserva más recorrido en un alcance.
function deslizarPiloto(q,r,u,v,bloqueo){
 if(r.parado||r.desliz>=1)return
 const k=min(1,r.t/.94),avance=k*(2-k)
 const d=avance-r.desliz
 const salida=r.salida*(1.32+.24*abs(r.frontal))
 const ruta=r.dist*(.78+.25*abs(r.frontal))
 const frente=r.frontal*.96
 const dx=d*(r.dx*ruta+salida*v+frente*u)
 const dz=d*(r.dz*ruta+salida*u-frente*v)
 const n=max(1,Math.ceil(max(abs(dx),abs(dz))/.18))
 for(let i=0;i<n;i++){
  const x=r.px+dx/n,z=r.pz+dz/n
  if(bloqueo(x,z,.32,r.auto,true,q.nivel||0)){r.parado=true;break}
  r.px=x;r.pz=z
 }
 r.desliz=avance
}
function animarPiloto(q,p,r,u,v,giro,apoyo,pausa,levantar){
 const datos=q.obj.userData,piloto=datos.rider,h=datos.cadera??.84
 const vuelo=min(1,r.t/(.51+r.altura*.35))
 const incorporarse=suave((r.t-pausa)/(.64*levantar))
 const volver=suave((r.t-pausa-.35*levantar)/(.65*levantar))
 const caer=suave((vuelo-.08)/.92)
 const peso=caer*(1-volver)
 const alzar=incorporarse*(1-volver)
 const angulo=-r.salida*(1.55*peso-1.14*alzar)
 // En vuelo conservar el impulso vertical. Tras el apoyo levantar primero
 // el torso con los brazos, después la cadera y al final recuperar el asiento.
 const suelo=.202 // semiancho del torso al descansar sobre el hombro
 const alto=h+(suelo-h)*vuelo*vuelo+4*r.altura*vuelo*(1-vuelo)+
  (.50-suelo)*alzar+(h-suelo)*volver
 const lateral=((r.px-q.x)*v+(r.pz-q.z)*u)*(1-volver)
 const frente=((r.px-q.x)*u-(r.pz-q.z)*v)*(1-volver)
 const delta=angulo-giro,co=cos(giro),si=sin(giro)
 piloto.rotation.z=delta
 piloto.position.set(co*lateral+si*(alto-apoyo)+sin(delta)*h,
  -si*lateral+co*(alto-apoyo)-cos(delta)*h,-frente)
 // Sólo actualizar los vértices que cambian de pose. A distancia basta el
 // movimiento del grupo. No se crean huesos ni programas de sombreado.
 if(vuelo===1&&r.aterrizo&&r.t<=pausa||volver===1&&!r.articulado)return
 const d2=(q.x-p.x)**2+(q.z-p.z)**2
 const paso=d2<18**2?(p.movilidad.movil?1/20:1/30):1/12
 if(datos.articular&&(d2<38**2||r.articulado)&&
    (r.siguiente==null||r.t>=r.siguiente||vuelo===1&&!r.aterrizo||volver===1&&r.articulado)){
  const soltar=suave(r.t/.26)*(1-volver)
  const apoyoBrazos=sin(Math.PI*vuelo)*.82
  datos.articular(r,soltar,apoyoBrazos,alzar)
  r.articulado=soltar>0;r.siguiente=r.t+paso-.00001;r.aterrizo=vuelo===1
 }
}
// Dejar la ruta congelada durante la caída. El chasis desliza hasta
// detenerse, el piloto se separa y la montura se incorpora donde quedó.
function recuperar(q,p,dt,bloqueo,pose){
 const r=q.vuelco,bici=q.tipo==='bike',radio=bici?.34:.42
 const pausa=r.muerto||r.parqueada&&r.caida?Infinity:r.caida?(bici?3.1:4.2):.42,levantar=r.caida?1.12:.34
 r.t+=dt
 if(r.reposo&&r.t<pausa)return
 const u=sin(q.a),v=cos(q.a)
 const ocupado=(x,z,excepto)=>{
  for(let i=-1;i<=1;i++)if(bloqueo(x+i*u*.6,z-i*v*.6,radio,excepto,true,q.nivel||0))return true
  return false
 }
 const duracion=r.caida?(bici?.72:.87):.36
 const avance=r.dist*(1-(1-min(1,r.t/duracion))**2)
 while(r.recorrido<avance){
  const d=min(.16,avance-r.recorrido),x=q.x+d*r.dx,z=q.z+d*r.dz
  if(ocupado(x,z,r.auto)){r.dist=r.recorrido;break}
  q.x=x;q.z=z;r.recorrido+=d
 }
 if(r.caida&&!r.parqueada)deslizarPiloto(q,r,u,v,bloqueo)
 if(!r.reincorporado&&r.t>pausa&&(ocupado(q.x,q.z,null)||r.caida&&bloqueo(r.px,r.pz,.32,null,true,q.nivel||0))){
  r.t=pausa-.1
  if(r.reposo)return
 }
 const vuelta=suave((r.t-pausa)/levantar)
 if(vuelta===1){
  r.reincorporado=true
  const d=hypot(r.x-q.x,r.z-q.z)
  if(r.parqueada||d<.001){restaurar(q);pose(q);return}
  const k=min(1,1.5*dt/d),x=q.x+(r.x-q.x)*k,z=q.z+(r.z-q.z)*k
  if(!ocupado(x,z,null)&&!obstruido(p.movilidad,p,q,x,z,q.a)){q.x=x;q.z=z}
 }
 pose(q)
 const factor=suave(r.t/(r.caida?.44:.19))*(1-vuelta)
 const giro=-r.lado*factor*(r.caida?1.46:.29)
 q.obj.rotation.z+=giro
 // El apoyo pasa de la cubierta al pedal o estribo y luego al manubrio.
 // Elevar el chasis antes de que toque el costado deja las ruedas en el aire.
 const s=abs(sin(giro)),c=cos(giro)
 const apoyo=max((bici?.31:.24)*(c-1),(bici?.16:.23)*s-.25*c,(bici?.31:.39)*s-.96*c)
 q.obj.position.y+=apoyo
 if(r.parqueada&&r.caida&&r.t>=duracion)r.quieta=true
 if(r.caida&&!r.parqueada){
  animarPiloto(q,p,r,u,v,giro,apoyo,pausa,levantar)
  r.reposo=r.t>=.95&&r.t<=pausa
 }

}
// Bala o puño contra quien va en moto o bicicleta. Mismo contrato que
// tocarPeaton: {t,golpe(daño)}. Cualquier herida lo tumba; sin salud no se levanta.
export function tocarPiloto(m,x,y,z,tx,ty,tz,radio,bloqueo){
 const u=tx-x,v=ty-y,w=tz-z
 let t=Infinity,q
 for(const o of m.ligeros){
  if(!o.activo||!o.obj.visible||o.vuelco?.muerto)continue
  const r=o.vuelco,tendido=o.tipo==='bike'?3.1:4.2,suelo=r?.caida&&r.t<tendido
  // Mientras se monta otra vez va de un lado a otro: ahí no se le da.
  if(r?.caida&&!suelo&&r.t<tendido+1.12)continue
  const h=entradaCilindro(x-(suelo?r.px:o.x),y-o.obj.position.y,z-(suelo?r.pz:o.z),u,v,w,(suelo?.55:.34)+radio,suelo?.6:1.72)
  if(h<=1&&h<t){t=h;q=o}
 }
 if(!q)return null
 let usado=false
 return {t,cabeza:!q.vuelco&&y+v*t-q.obj.position.y>1.42,golpe(daño){
  if(usado||!q.activo||q.vuelco?.muerto||!(daño>0))return
  usado=true
  const primera=(q.salud??100)===100,antes=q.vuelco
  q.salud=max(0,(q.salud??100)-daño)
  const muerto=q.salud===0
  if(antes?.caida&&antes.t<(q.tipo==='bike'?3.1:4.2))antes.muerto=muerto
  else{
   // Conserva parte de la marcha y cae hacia el lado contrario al tiro.
   const ex=sin(q.a),ez=-cos(q.a),L=hypot(u,w)||1,rodar=min(5,(q.marcha||0)*.6)
   const vx=ex*rodar+u/L*1.2,vz=ez*rodar+w/L*1.2,velocidad=hypot(vx,vz)||1
   const lado=vx*cos(q.a)+vz*sin(q.a)<0?-1:1
   let salida=lado
   if(bloqueo(q.x-ez*salida*1.3,q.z+ex*salida*1.3,.32,null,true,q.nivel||0))salida=-salida
   q.vuelco={auto:null,t:0,caida:true,muerto,dx:vx/velocidad,dz:vz/velocidad,dist:min(3.2,velocidad*.45),recorrido:0,
    x:antes?.x??q.x,z:antes?.z??q.z,lado,parqueada:false,salida,frontal:0,px:q.x,pz:q.z,desliz:0,altura:.04,fuerza:3,articulado:antes?.articulado}
   q.marcha=0;q.hueco=null
   m.registrarCaida?.(q,true)
  }
  return muerto?'bajaPeaton':primera?'peaton':'herida'
 }}
}
export function circular(p,dt,fuera,iniciar,muestra,bloqueo,pose,trazar,inicial=false){
 const m=p.movilidad
 // Los autos permanecen quietos durante esta llamada. Los apoyos de cada
 // vehículo comparten candidatos, nunca el resultado de una colisión.
 consulta.x=Infinity;consulta.preparada=false
 const angulo=(p.a||0)+(p.aim||0),fx=sin(angulo),fz=-cos(angulo)
 const enVista=(dx,dz)=>esPavlodar?dx*fx+dz*fz+8>=hypot(dx,dz)*.25:dx*fx+dz*fz+8>hypot(dx,dz)*.45
 const salto=Number.isFinite(anteriorX)&&(p.x-anteriorX)**2+(p.z-anteriorZ)**2>max(3600,(abs(p.v||0)*dt*3)**2)
 anteriorX=p.x;anteriorZ=p.z
 const llenar=inicial||salto
 const devolverVista=(q)=>{
  if(!esPavlodar)return true
  return esperarSalidaNpc(q,p,llenar)
 }
 // Sin piloto, la montura queda en el suelo hasta que alguien la levante.
 if(m.monturas)for(const q of m.monturas)if(q.vuelco&&!q.vuelco.quieta)recuperar(q,p,dt,bloqueo,pose)
 const anteriorLimite=max(1,Math.round(m.ligeros.length*escalaRodantes*(m.zona?.autos??1)*(esPavlodar?factorAutosTiempo():1)))
 // В Павлодаре лёгкого транспорта вдвое меньше. Днём остаётся хотя бы один, если раньше был хотя бы один.
 const limiteLigeros=esPavlodar?max(anteriorLimite>=2?1:0,Math.floor(anteriorLimite/2)):anteriorLimite
 let activosLigeros=0
 for(const o of m.ligeros)if(o.activo)activosLigeros++
 for(const q of m.ligeros){
  if(esPavlodar){
   if(q===p.seat){
    if(q.salidaNpc||(q.alfaNpc??1)<1)limpiarTransicionNpc(q)
   }else if(q.activo&&(q.salidaNpc||(q.alfaNpc??1)<1))avanzarTransicionNpc(q,dt)
  }
  if(q.activo){
   const dx=q.x-p.x,dz=q.z-p.z
   if((esPavlodar&&q!==p.seat&&enAutodromo(q.x,q.z))||q.salidaNpc||dx*dx+dz*dz>245**2||q!==p.seat&&cierre.dentro&&cierre.dentro(q.x,q.z)&&(estreno!==cierre.revision||dx*dx+dz*dz>70**2||!enVista(dx,dz))||!enVista(dx,dz)&&dx*dx+dz*dz>(q.fuera!==fuera?75:126)**2){
    if(devolverVista(q)){
     if(q.vuelco)restaurar(q)
     q.activo=q.obj.visible=false;q.ruta=null
     if(esPavlodar)limpiarTransicionNpc(q)
    }
   }
  }
  if(q.vuelco?.muerto&&q.activo){
   // Quien no se levanta queda ahí mientras se vea; después se libera la vía.
   const dx=q.x-p.x,dz=q.z-p.z
   if(q.vuelco.t>20&&!enVista(dx,dz)){restaurar(q);q.activo=q.obj.visible=false;q.ruta=null;limpiarTransicionNpc(q)}
  }
  if(q.vuelco){recuperar(q,p,dt,bloqueo,pose);continue}
  if(q.activo&&q!==p.seat&&activosLigeros>limiteLigeros&&!q.salidaNpc){
   if(!enVista(q.x-p.x,q.z-p.z)){
    q.activo=q.obj.visible=false;q.ruta=null;activosLigeros--
    if(esPavlodar)limpiarTransicionNpc(q)
    continue
   }
   if(esPavlodar){
    let saliendo=0
    for(const o of m.ligeros)if(o.activo&&o.salidaNpc)saliendo++
    if(activosLigeros-saliendo>limiteLigeros&&devolverVista(q)){
     q.activo=q.obj.visible=false;q.ruta=null;activosLigeros--;limpiarTransicionNpc(q);continue
    }
   }
  }
  const nuevo=!q.activo,bici=q.tipo==='bike'
  if(nuevo){
   if(activosLigeros>=limiteLigeros)continue
   q.espera-=dt
   if(!inicial&&q.espera>0)continue
   q.espera=.24+(q.turno%5)*.054;q.fuera=fuera
   if(!(fuera?iniciar(q,p,inicial):salida(q,p,fz,trazar,inicial)))continue
   q.salud=100;q.lateral=q.lado;q.marcha=0;q.hueco=null;q.hasta=q.revisar=q.bloqueado=q.parado=0
   q.ambarX=undefined;q.hastaRojo=Infinity
  }
  if(!nuevo&&!q.enFila&&q.marcha<.3){
   q.parado=(q.parado||0)+dt
   const distP=hypot(q.x-p.x,q.z-p.z)
   if(q.parado>5.5&&!enVista(q.x-p.x,q.z-p.z)){
    q.activo=q.obj.visible=false;q.ruta=null;activosLigeros--
    if(esPavlodar)limpiarTransicionNpc(q)
    continue
   }
  }else if(!nuevo&&q.marcha>=.3)q.parado=0
  if(!nuevo&&q.marcha===0&&q.bloqueado>m.reloj)continue
  const tope=nuevo?0:objetivo(q,m)
  if(!nuevo&&tope===0&&q.marcha===0&&q.hueco==null){
   if(!q.enFila)q.parado=(q.parado||0)+dt
   continue
  }
  q.marcha=min(q.marcha+dt*(bici?1.84:5.1),max(tope,q.marcha-dt*8.4))
  if(q.enFila)q.marcha=min(q.marcha,tope)
  const d=q.d+min(q.marcha*dt,q.hastaRojo??Infinity)
  if(!nuevo&&!(q.fuera?muestra(q,d):trazar(q,d))){
   const distP=hypot(q.x-p.x,q.z-p.z)
   if(!enVista(q.x-p.x,q.z-p.z)){
    q.activo=q.obj.visible=false;q.ruta=null;activosLigeros--
    if(esPavlodar)limpiarTransicionNpc(q)
   }else{
    q.marcha=0;q.parado=(q.parado||0)+dt
    if(esPavlodar&&q.parado>5.5)q.salidaNpc=true
   }
   continue
  }
  const meta=min(q.maximo,max(q.minimo,q.hueco??q.lado))
  const paso=dt*(bici?.87:min(2.12,.65+q.marcha*.28))
  const lado=q.lateral+min(paso,max(-paso,meta-q.lateral))
  const a=q.A,u=sin(a),v=cos(a),x=q.X+v*lado,z=q.Z+u*lado
  if(esPavlodar&&(nuevo?enAutodromo(x,z):cruzaAutodromo(q.x,q.z,x,z))){
   if(nuevo)continue
   q.marcha=0
   if(devolverVista(q)){
    q.activo=q.obj.visible=false;q.ruta=null;activosLigeros--;limpiarTransicionNpc(q)
   }
   continue
  }
  if(nuevo&&hypot(x-p.x,z-p.z)<(inicial?9:155)&&(inicial||enVista(x-p.x,z-p.z)))continue
  // En la ciclovía la gente es otra: ni motos ni bicicletas del tráfico.
  if(cierre.dentro&&cierre.dentro(x,z)&&(nuevo||!cierre.dentro(q.x,q.z))){q.marcha=0;q.bloqueado=m.reloj+.12;continue}
  const libre=(L)=>{
   const X=q.X+v*L,Z=q.Z+u*L
   return !obstruido(m,p,q,X,Z,a)&&!bloqueo(X,Z,.43,null,true,0,false,consulta)&&
    !bloqueo(X+.72*u,Z-.72*v,.41,null,true,0,false,consulta)&&
    (!(nuevo||L!==q.lateral)||!bloqueo(X-.75*u,Z+.75*v,.42,null,true,0,false,consulta))
  }
  if(!libre(lado)){
   // Найти свободную боковую траекторию для объезда препятствия вместо застревания.
   if(!nuevo){
    if(q.hueco==null||!libre(q.hueco)){
     for(const delta of [-.85,.85,-1.55,1.55,-2.2,2.2]){
      const cand=min(q.maximo,max(q.minimo,q.lateral+delta))
      if(abs(cand-q.lateral)<.25)continue
      if(libre(cand)&&corredor(m,q,u,v,cand)){q.hueco=cand;q.hasta=m.reloj+2;break}
     }
    }
    if(q.hueco!=null&&libre(q.hueco)){
     // Плавно сместиться в сторону свободной полосы, не продвигаясь в препятствие.
     const pasoLat=dt*(bici?1.2:2.2),sigLat=q.lateral+min(pasoLat,max(-pasoLat,q.hueco-q.lateral))
     const X=q.X+v*sigLat,Z=q.Z+u*sigLat
     if(!bloqueo(X,Z,.38,null,true,0,false,consulta)){
      if(esPavlodar&&cruzaAutodromo(q.x,q.z,X,Z)){q.marcha=0;continue}
      q.x=X;q.z=Z;q.lateral=sigLat;q.marcha=.25;pose(q);continue
     }
    }
   }
   q.marcha=0;q.bloqueado=m.reloj+.12;continue
  }
  if(nuevo){
   q.px=q.pz=null;q.estrenado=q.activo=q.obj.visible=true;q.marcha=bici?3:5;activosLigeros++
   if(esPavlodar){
    limpiarTransicionNpc(q)
    if(!llenar&&enCampoNpc(x,z,p))fijarAlfaNpc(q,0)
   }
  }
  const giro=nuevo?0:sin(a-q.a)
  const inclinacion=(lado-q.lateral)/max(.01,dt)
  q.x=x;q.z=z;q.a=a;q.d=d;q.lateral=lado
  pose(q)
  q.obj.rotation.z-=min(.27,max(-.27,giro*q.marcha/max(.01,dt)*.068+inclinacion*.063))
 }
 estreno=cierre.revision
}
