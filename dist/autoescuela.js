// Examen de conducir en el АвтоЦОН (teoría ПДД РК + práctica en el autódromo) y licencia por cuenta.
import {tr} from './idioma.js'
import {compraLicencia as compraLocal} from './compraLicencia.js'
import {pesos} from './arsenal.js'
import {etiquetaLugar,marcarLugar} from './lugaresJuego.js'
import {ENTRADA_AUTOCZON,PLAZAS_EXAMEN,RUTA_EXAMEN} from './datosAutoescuela.js'
import {CONFIG_EXAMEN,PREGUNTAS_PDD} from './preguntasPdd.js'
import {distanciaATramo,TOLERANCIA_TRAMO} from './tramosExamen.js'
import {crearGuiaExamen,lineasGuia} from './guiaExamen.js'
import {
 leerEstadoLicencia,guardarEstadoLicencia,tieneLicencia,esperaRestante,formatearEspera,
 prepararTeoria,registrarResultadoTeoria,registrarResultadoPractica,distanciaARuta,
} from './licencia.js'

const COLOR='#35c9bc',DORADO='#ffdb61'

function esc(s){
 return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}

export function autoescuela({
 T,scene,p,altura,say,hud,gente,liberar,detenerControles,parqueo,ubicarAuto,
 subirAuto,soltarAuto,prepararLugar,puntoMini,ocupado=()=>false,buscado=()=>0,
 activo=true,requerida=false,compraLicencia=compraLocal,alLicenciaExamen=null,
}){
 if(!activo){
  return {
   get ocupado(){return false},
   get activa(){return false},
   get sucio(){return false},
   tieneLicencia:()=>true,
   actualizar(){},choque(){},fallar(){},mini(){},puntos:()=>[],
   estado:()=>({activo:false,abierto:false,practica:false,licencia:true}),
  }
 }

 const estilo=document.createElement('style')
 estilo.textContent=`
  #autoescuelaFondo{position:fixed;inset:0;z-index:24;background:#050c10b8;display:flex;align-items:center;justify-content:center;padding:12px;pointer-events:auto}
  #autoescuela{width:min(560px,94vw);max-height:88vh;overflow:auto;background:#0c171cf5;color:#eef6f8;border:1px solid #35c9bc85;border-radius:18px;padding:16px 18px;box-shadow:0 16px 44px #000c;font-size:14px;line-height:1.42}
  #autoescuela header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px}
  #autoescuela h3{margin:0;font-size:18px;color:#7ff0e4}
  #autoescuela .sub{margin:0 0 12px;font-size:12px;opacity:.8}
  #autoescuela .meta{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;font-size:12px;opacity:.86}
  #autoescuela .tema{display:inline-block;padding:2px 8px;border-radius:10px;background:#35c9bc24;color:#8ef5eb;font-size:11px;font-weight:600;margin-bottom:6px}
  #autoescuela .pregunta{font-size:15px;font-weight:600;margin:0 0 12px}
  #autoescuela .opciones{display:grid;gap:8px;margin-bottom:12px}
  #autoescuela .opcion{display:flex;align-items:flex-start;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:12px;background:#ffffff12;color:#eef6f8;border:1px solid #ffffff20;font-size:14px;line-height:1.35;cursor:pointer;min-height:42px}
  #autoescuela .opcion:hover:not(:disabled){background:#ffffff1f;border-color:#35c9bc80}
  #autoescuela .opcion b{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;background:#ffffff1a;font-size:12px}
  #autoescuela .opcion.ok{background:#155e3d;border-color:#34d399;color:#ecfdf5}
  #autoescuela .opcion.mal{background:#6b1d1d;border-color:#f87171;color:#fef2f2}
  #autoescuela .explicacion{padding:10px 12px;border-radius:12px;background:#ffffff10;font-size:13px;margin-bottom:12px}
  #autoescuela .explicacion small{display:block;opacity:.75;margin-top:4px}
  #autoescuela .aviso{padding:10px 12px;border-radius:12px;background:#ffdb611c;border:1px solid #ffdb6155;color:#ffeb99;font-size:13px;margin-bottom:12px}
  #autoescuela .aviso.ok{background:#155e3d55;border-color:#34d39980;color:#bbf7d0}
  #autoescuela .aviso.mal{background:#7f1d1d55;border-color:#f8717180;color:#fecaca}
  #autoescuela .acciones{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:10px}
  #autoescuela button.primario{padding:9px 16px;border-radius:14px;background:#35c9bc;color:#05201e;font-weight:700;cursor:pointer;border:0}
  #autoescuela button.primario:disabled{opacity:.45;cursor:default}
  #autoescuela button.secundario{padding:8px 14px;border-radius:14px;background:#ffffff1e;color:#fff;font-weight:600;cursor:pointer;border:0}
  #autoescuela button.peligro{padding:8px 14px;border-radius:14px;background:#ff6b57;color:#fff;font-weight:700;cursor:pointer;border:0}
  #hud:has(#autoescuelaHud:not([hidden])) #mision{display:none}
  #autoescuelaHud{position:fixed;right:var(--mx,24px);top:calc(var(--top,20px) + 102px);width:min(310px,86vw);background:#0c171ced;color:#eef6f8;border:1px solid #35c9bc85;border-radius:15px;padding:10px 13px;font-size:13px;line-height:1.35;z-index:11;pointer-events:auto;box-shadow:0 8px 26px #0008}
  #autoescuelaHud b{display:block;font-size:14px;color:#7ff0e4;margin-bottom:3px}
  #autoescuelaHud .pista{margin:4px 0 6px;font-size:12px;opacity:.92}
  #autoescuelaHud .fila{display:flex;justify-content:space-between;gap:8px;font-size:12px;opacity:.88}
  #autoescuelaHud .err{color:#ff9b8f;font-weight:700}
  #autoescuelaHud button{margin-top:8px;width:100%;padding:6px 10px;border-radius:11px;background:#ffffff1c;color:#fff;font-size:12px;font-weight:600;border:0;cursor:pointer}
  #autoescuelaHud button.confirmar{background:#ff6b57}
  @media(max-width:710px){
   #autoescuela{padding:13px 14px;font-size:13px}
   #autoescuela h3{font-size:16px}
   #autoescuela .pregunta{font-size:14px}
   #autoescuela .opcion{padding:9px 10px;font-size:13px}
   #autoescuelaHud{top:calc(var(--top,14px) + 122px);max-width:calc(100vw - 156px);font-size:12px;padding:8px 10px}
  }
 `
 document.head.appendChild(estilo)

 const fondo=document.createElement('div')
 fondo.id='autoescuelaFondo';fondo.hidden=true
 const caja=document.createElement('div')
 caja.id='autoescuela';caja.setAttribute('role','dialog');caja.setAttribute('aria-modal','true')
 fondo.appendChild(caja)
 for(const ev of ['pointerdown','pointerup','click','touchstart','wheel'])fondo.addEventListener(ev,e=>e.stopPropagation())
 document.body.appendChild(fondo)

 const hudPractica=document.createElement('div')
 hudPractica.id='autoescuelaHud';hudPractica.hidden=true
 for(const ev of ['pointerdown','click'])hudPractica.addEventListener(ev,e=>e.stopPropagation())
 hud.appendChild(hudPractica)

 // Marcador 3D para los puntos de control del autódromo.
 const marca=new T.Group()
 const columna=new T.Mesh(new T.CylinderGeometry(1.7,1.7,34,24,1,true),
  new T.MeshBasicMaterial({color:0x35c9bc,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide,fog:false}))
 columna.position.y=17
 const aro=new T.Mesh(new T.RingGeometry(2.1,2.8,32),
  new T.MeshBasicMaterial({color:0xffdb61,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false,fog:false}))
 aro.rotation.x=-Math.PI/2;aro.position.y=.18
 marca.add(columna,aro);marca.visible=false
 scene.add(marca)

 const examinador=gente.crear({
  nombre:'Экзаменатор',
  modelo:0,
  persona:'oficina05',
  x:ENTRADA_AUTOCZON.x,
  z:ENTRADA_AUTOCZON.z,
  a:1.5708,
  color:0x35c9bc,
  etiqueta:tr('АвтоЦОН · Examen de conducir'),
  alHablar(){abrir(this)}
 })

 let abierto=false,vista='inicio',actualNpc=null
 let errorCompra='',comprando=false,tokenCompra=null
 let sesion=null // {preguntas, indice, aciertos, respondida, elegida, confirmarAbandono}
 let resultado=null // {tipo:'teoria'|'practica', aprobada, aciertos, total, motivo}
 let practica=null // {auto, indice, errores, tiempo, ultimoChoque, fueraRuta, ultimoFuera, fueraAuto, confirmarAbandono}
 let ultimoRelojEspera=-1,ultimoHud=''
 let iniciandoPractica=false

 const panel={get q(){return actualNpc},e:()=>{if(vista==='teoria')pedirAbandonoTeoria();else cerrar()},raton:true,cerrar:()=>{if(vista!=='teoria')cerrar()}}

 const guia=crearGuiaExamen({T,scene,altura})

 function colocarMarca(cp){
  if(!cp){marca.visible=false;guia.quitar();return}
  if(practica)guia.mostrar(practica.indice,PLAZAS_EXAMEN[0])
  marca.visible=true
  marca.position.set(cp.x,altura(cp.x,cp.z),cp.z)
  const r=Math.max(1.8,cp.radius||2.4)
  aro.scale.set(r/2.5,r/2.5,1)
 }

 function abrir(npc=examinador){
  if(practica)return
  actualNpc=npc;abierto=true;vista='inicio';resultado=null;errorCompra='';tokenCompra=null;sesion=null
  detenerControles?.();liberar?.()
  fondo.hidden=false
  gente.abrir(panel)
  pintar()
 }

 function cerrar(){
  if(comprando)return
  abierto=false;fondo.hidden=true;vista='inicio';sesion=null;resultado=null;errorCompra='';tokenCompra=null
  gente.soltar(panel)
  actualNpc=null
 }

 function mensajeCompra(codigo,saldo=0){
  if(codigo==='sin_saldo')return tr('No tienes suficiente dinero para comprar la licencia. Precio: {precio}. Tu saldo: {saldo}.',{precio:pesos(compraLicencia.consultar().precio),saldo:pesos(saldo)})
  if(codigo==='ya_tiene')return tr('Ya tienes licencia de conducir.')
  if(codigo==='cuenta')return tr('Para comprar la licencia necesitas entrar en tu cuenta.')
  if(codigo==='en_curso')return tr('La compra está en proceso.')
  return tr('No se pudo completar la compra de la licencia. Revisa tu saldo y tu licencia antes de volver a intentarlo.')
 }

 function pedirCompra(){
  if(!abierto||vista!=='inicio'||practica||iniciandoPractica||comprando)return
  const c=compraLicencia.consultar()
  errorCompra=''
  if(c.licenciada){errorCompra=mensajeCompra('ya_tiene');pintar();return}
  if(!c.disponible){errorCompra=mensajeCompra('cuenta');pintar();return}
  if(!(c.saldo>=c.precio)){errorCompra=mensajeCompra('sin_saldo',c.saldo);pintar();return}
  tokenCompra={precio:c.precio}
  vista='confirmarCompra'
  pintar()
 }

 function cancelarCompra(){
  if(comprando)return
  tokenCompra=null;errorCompra='';vista='inicio';pintar()
 }

 async function confirmarCompra(ev){
  if(!abierto||vista!=='confirmarCompra'||!tokenCompra||comprando||practica||iniciandoPractica)return
  // Un doble clic sobre la opción de compra no debe confirmar el pago.
  if(ev?.detail>1)return
  const token=tokenCompra
  tokenCompra=null;comprando=true
  pintar()
  let r
  try{r=await compraLicencia.comprar({confirmado:true})}
  catch{r={ok:false,codigo:'error'}}
  finally{comprando=false}
  if(r.ok){
   const lugar=etiquetaLugar('centroTrabajo')
   const marcado=marcarLugar('centroTrabajo')
   say(tr(marcado
    ?'Compraste tu licencia de conducir por {precio}. Ya puedes trabajar de taxista: {lugar}. Ruta marcada.'
    :'Compraste tu licencia de conducir por {precio}. Ya puedes trabajar de taxista: {lugar}.',
    {precio:pesos(r.precio??token.precio),lugar}))
  }
  if(!abierto)return
  vista='inicio'
  errorCompra=r.ok?'':mensajeCompra(r.codigo,compraLicencia.consultar().saldo)
  pintar()
 }

 function iniciarTeoria(){
  const est=leerEstadoLicencia()
  if(esperaRestante(est)>0){pintar();return}
  sesion={
   preguntas:prepararTeoria(PREGUNTAS_PDD,CONFIG_EXAMEN),
   indice:0,aciertos:0,respondida:false,elegida:-1,confirmarAbandono:false,
  }
  vista='teoria';resultado=null
  pintar()
 }

 function responder(idx){
  if(vista!=='teoria'||!sesion||sesion.respondida)return
  const q=sesion.preguntas[sesion.indice]
  if(idx<0||idx>=q.options.length)return
  sesion.respondida=true;sesion.elegida=idx;sesion.confirmarAbandono=false
  if(idx===q.correct)sesion.aciertos++
  pintar()
 }

 function siguientePregunta(){
  if(vista!=='teoria'||!sesion||!sesion.respondida)return
  if(sesion.indice+1<sesion.preguntas.length){
   sesion.indice++;sesion.respondida=false;sesion.elegida=-1;sesion.confirmarAbandono=false
   pintar()
   return
  }
  const total=sesion.preguntas.length,aciertos=sesion.aciertos
  const aprobada=aciertos>=CONFIG_EXAMEN.aprobar
  registrarResultadoTeoria(aprobada,aciertos)
  sesion=null;vista='resultado'
  resultado={tipo:'teoria',aprobada,aciertos,total}
  pintar()
 }

 function pedirAbandonoTeoria(){
  if(vista!=='teoria'||!sesion)return
  if(!sesion.confirmarAbandono){sesion.confirmarAbandono=true;pintar();return}
  registrarResultadoTeoria(false,sesion.aciertos)
  sesion=null;vista='resultado'
  resultado={tipo:'teoria',aprobada:false,aciertos:0,total:CONFIG_EXAMEN.preguntas,abandonado:true}
  pintar()
 }

 async function iniciarPractica(){
  if(iniciandoPractica||practica)return
  const est=leerEstadoLicencia()
  if(esperaRestante(est)>0){pintar();return}
  if(!est.teoriaAprobada&&!est.aprobada){iniciarTeoria();return}
  if(ocupado()){say(tr('Termina primero el trabajo o la misión.'));return}
  if(buscado()){say(tr('Con la policía detrás no puedes rendir el examen.'));return}
  iniciandoPractica=true
  cerrar()
  try{
   const plaza=PLAZAS_EXAMEN[0]
   if(prepararLugar)await prepararLugar(plaza.x,plaza.z)
   const auto=parqueo.prestar({modelo:'picanto3',color:0x2ec4b6,taxi:false,placa:'KZ 014 UC'})
   if(!auto){say(tr('No hay vehículo de examen disponible ahora mismo. Intenta en un momento.'));return}
   auto.deTrabajo='examen'
   auto.salud=100;auto.desplazado=true;auto.tomado=true;auto.apoyo=0;auto.vuelco=null;auto.bahia=false;auto.inclinacionVial=undefined;auto.contacto=0
   if(ubicarAuto)ubicarAuto(auto,plaza.x,plaza.z,plaza.heading);else{auto.x=plaza.x;auto.z=plaza.z;auto.a=plaza.heading}
   auto.obj.visible=true
   subirAuto?.(auto)
   practica={
    auto,indice:0,errores:0,
    tiempo:CONFIG_EXAMEN.tiempoPracticaSegundos,
    ultimoChoque:0,fueraRuta:0,ultimoFuera:0,fueraAuto:0,confirmarAbandono:false,
   }
   colocarMarca(RUTA_EXAMEN.puntos[0])
   hudPractica.hidden=false;ultimoHud=''
   pintarHudPractica()
   say(tr('Examen práctico iniciado. Sigue los puntos del autódromo ({n} puntos).',{n:RUTA_EXAMEN.puntos.length}))
  }finally{iniciandoPractica=false}
 }

 async function terminarPractica(aprobada,motivo='',devolver=true){
  if(!practica)return
  const pr=practica
  practica=null
  colocarMarca(null)
  hudPractica.hidden=true;ultimoHud=''
  registrarResultadoPractica(aprobada)
  if(aprobada)alLicenciaExamen?.()
  const destino=devolver?ENTRADA_AUTOCZON:null
  if(destino&&prepararLugar)try{await prepararLugar(destino.x,destino.z)}catch{}
  soltarAuto?.(pr.auto,destino)
  pr.auto.deTrabajo=null
  parqueo.quitar(pr.auto)
  if(aprobada){
   const marcado=marcarLugar('centroTrabajo')
   say(tr(marcado
    ?'¡Felicidades! Obtuviste tu licencia de conducir. Ya puedes trabajar de taxista: {lugar}. Ruta marcada.'
    :'¡Felicidades! Obtuviste tu licencia de conducir. Ya puedes trabajar de taxista: {lugar}.',
    {lugar:etiquetaLugar('centroTrabajo')}))
  }else{
   say(tr('{motivo} Podrás reintentar la práctica en 5 minutos.',{motivo:motivo||tr('Examen práctico no aprobado.')}))
  }
 }

 function sumarError(motivo){
  if(!practica)return
  practica.errores++
  if(practica.errores>=CONFIG_EXAMEN.maxErroresPractica){
   terminarPractica(false,tr('{motivo} · Límite de errores alcanzado ({n}/{max}).',{motivo,n:practica.errores,max:CONFIG_EXAMEN.maxErroresPractica}))
   return
  }
  say(tr('{motivo} · Error {n} de {max}',{motivo,n:practica.errores,max:CONFIG_EXAMEN.maxErroresPractica}))
 }

 function pintarHudPractica(){
  if(!practica)return
  const cp=RUTA_EXAMEN.puntos[practica.indice]
  const dist=cp?Math.round(Math.hypot(p.x-cp.x,p.z-cp.z)):0
  const t=formatearEspera(practica.tiempo)
  const avisoAuto=practica.fueraAuto>0?'<div class="pista err">'+esc(tr('Vuelve al vehículo de examen ({n} s)',{n:Math.max(1,Math.ceil(10-practica.fueraAuto))}))+'</div>':''
  const html='<b>'+esc(tr('Examen práctico · Punto {n} de {total}',{n:practica.indice+1,total:RUTA_EXAMEN.puntos.length}))+'</b>'
   +'<div class="pista">'+esc(cp?.hint||'')+'</div>'+avisoAuto
   +'<div class="fila"><span>'+dist+' m</span><span class="'+(practica.errores?'err':'')+'">'+esc(tr('Errores: {n}/{max}',{n:practica.errores,max:CONFIG_EXAMEN.maxErroresPractica}))+'</span><span>⏱ '+t+'</span></div>'
   +'<button class="'+(practica.confirmarAbandono?'confirmar':'')+'" data-abandonar-practica="1">'+esc(practica.confirmarAbandono?tr('Pulsa de nuevo para abandonar (fallo)'):tr('Abandonar examen'))+'</button>'
  if(html===ultimoHud)return
  ultimoHud=html
  hudPractica.innerHTML=html
  hudPractica.querySelector('[data-abandonar-practica]').onclick=()=>{
   if(!practica)return
   if(!practica.confirmarAbandono){practica.confirmarAbandono=true;ultimoHud='';pintarHudPractica();return}
   terminarPractica(false,tr('Abandonaste el examen práctico.'))
  }
 }

 function pintar(){
  if(!abierto)return
  const est=leerEstadoLicencia()
  const espera=esperaRestante(est)
  ultimoRelojEspera=espera
  if(vista==='inicio'){
   let cuerpo='',acciones=''
   if(est.aprobada){
    cuerpo='<div class="aviso ok">'+esc(tr('Licencia de conducir obtenida. Ya puedes trabajar de taxista en: {lugar}.',{lugar:etiquetaLugar('centroTrabajo')}))+'</div>'
    acciones='<button class="primario" data-ruta-taxi="1">'+esc(tr('Ruta al taxoparque'))+'</button><button class="secundario" data-cerrar="1">'+esc(tr('Cerrar'))+'</button>'
   }else if(espera>0){
    cuerpo='<div class="aviso mal">'+esc(tr('Podrás reintentar el examen en {tiempo}.',{tiempo:formatearEspera(espera)}))+'</div>'
     +(est.teoriaAprobada?'<p class="sub">'+esc(tr('Tu teoría aprobada se conserva: en el reintento pasarás directo a la práctica.'))+'</p>':'')
    acciones='<button class="secundario" data-cerrar="1">'+esc(tr('Cerrar'))+'</button>'
   }else if(est.teoriaAprobada){
    cuerpo='<div class="aviso ok">'+esc(tr('Teoría aprobada ({n}/{total}). Falta el examen práctico en el autódromo.',{n:est.aciertosTeoria||CONFIG_EXAMEN.aprobar,total:CONFIG_EXAMEN.preguntas}))+'</div>'
     +'<p class="sub">'+esc(tr('Conduce por los {n} puntos del autódromo sin superar {max} errores.',{n:RUTA_EXAMEN.puntos.length,max:CONFIG_EXAMEN.maxErroresPractica}))+'</p>'
    acciones='<button class="primario" data-practica="1">'+esc(tr('Comenzar práctica'))+'</button><button class="secundario" data-cerrar="1">'+esc(tr('Cerrar'))+'</button>'
   }else{
    cuerpo='<p>'+esc(tr('Rinde el examen para obtener tu licencia de conducir y desbloquear los trabajos de conductor.'))+'</p>'
     +'<p class="sub">'+esc(tr('Teoría: {n} preguntas de ПДД (mínimo {min} correctas). Luego práctica en el autódromo. Si fallas, podrás reintentar en 5 minutos.',{n:CONFIG_EXAMEN.preguntas,min:CONFIG_EXAMEN.aprobar}))+'</p>'
    acciones='<button class="primario" data-teoria="1">'+esc(tr('Comenzar teoría'))+'</button><button class="secundario" data-cerrar="1">'+esc(tr('Cerrar'))+'</button>'
   }
   let compra=''
   const c=compraLicencia.consultar()
   if(!est.aprobada&&c.disponible){
    compra='<div class="compraLicencia" style="margin-top:14px;padding-top:12px;border-top:1px solid #ffffff20">'
     +'<p class="sub">'+esc(tr('El examen es gratuito. También puedes comprar una licencia igual sin examen por {precio}.',{precio:pesos(c.precio)}))+'</p>'
     +'<button class="secundario" data-comprar-licencia="1" style="margin:0;width:auto">'+esc(tr('Comprar licencia por {precio}',{precio:pesos(c.precio)}))+'</button></div>'
   }
   if(errorCompra)cuerpo+='<div class="aviso mal" role="alert">'+esc(errorCompra)+'</div>'
   caja.innerHTML='<header><div><h3>'+esc(tr('АвтоЦОН'))+'</h3><p class="sub">'+esc(tr(ENTRADA_AUTOCZON.direccion))+'</p></div><button class="secundario" data-cerrar="1">×</button></header>'+cuerpo+'<div class="acciones">'+acciones+'</div>'+compra
  }else if(vista==='confirmarCompra'){
   const c=compraLicencia.consultar()
   caja.innerHTML='<header><div><h3>'+esc(tr('Confirmar compra de licencia'))+'</h3></div></header>'
    +'<p>'+esc(tr('¿Pagar {precio} por tu licencia de conducir?',{precio:pesos(tokenCompra?.precio??c.precio)}))+'</p>'
    +'<p class="sub">'+esc(tr('Tu saldo: {saldo}. Después de la compra: {restante}.',{saldo:pesos(c.saldo),restante:pesos(Math.max(0,c.saldo-(tokenCompra?.precio??c.precio)))}))+'</p>'
    +'<div class="acciones"><button class="secundario" data-cancelar-compra="1"'+(comprando?' disabled':'')+'>'+esc(tr('Cancelar'))+'</button>'
    +'<button class="primario" data-confirmar-compra="1"'+(comprando?' disabled':'')+'>'+esc(tr(comprando?'La compra está en proceso.':'Confirmar y pagar'))+'</button></div>'
  }else if(vista==='teoria'&&sesion){
   const q=sesion.preguntas[sesion.indice]
   const ops=q.options.map((texto,i)=>{
    let cls='opcion'
    if(sesion.respondida){
     if(i===q.correct)cls+=' ok'
     else if(i===sesion.elegida)cls+=' mal'
    }
    return '<button class="'+cls+'" data-op="'+i+'"'+(sesion.respondida?' disabled':'')+'><b>'+(i+1)+'</b><span>'+esc(texto)+'</span></button>'
   }).join('')
   const expl=sesion.respondida
    ?'<div class="explicacion">'+esc(q.explanation)+(q.clause?'<small>'+esc(q.clause)+'</small>':'')+'</div>'
    :''
   const avisoAb=sesion.confirmarAbandono
    ?'<div class="aviso mal">'+esc(tr('¿Abandonar el examen? Contará como fallo (5 minutos de espera).'))+'</div>'
    :''
   caja.innerHTML='<header><div><h3>'+esc(tr('Examen teórico · ПДД'))+'</h3></div><button class="'+(sesion.confirmarAbandono?'peligro':'secundario')+'" data-abandonar="1">'+esc(sesion.confirmarAbandono?tr('Confirmar abandono'):tr('Abandonar'))+'</button></header>'
    +'<div class="meta"><span>'+esc(tr('Pregunta {n} de {total}',{n:sesion.indice+1,total:sesion.preguntas.length}))+'</span><span>'+esc(tr('Correctas: {n}',{n:sesion.aciertos}))+'</span></div>'
    +avisoAb
    +(q.topic?'<span class="tema">'+esc(q.topic)+'</span>':'')
    +'<p class="pregunta">'+esc(q.question)+'</p>'
    +'<div class="opciones">'+ops+'</div>'+expl
    +'<div class="acciones">'+(sesion.respondida?'<button class="primario" data-siguiente="1">'+esc(sesion.indice+1<sesion.preguntas.length?tr('Siguiente'):tr('Ver resultado'))+'</button>':'')+'</div>'
  }else if(vista==='resultado'&&resultado){
   const ok=resultado.aprobada
   const msg=ok
    ?tr('¡Teoría aprobada! Aciertos: {n} de {total}. Ahora pasa al examen práctico en el autódromo.',{n:resultado.aciertos,total:resultado.total})
    :resultado.abandonado
     ?tr('Abandonaste el examen teórico. Podrás reintentar en 5 minutos.')
     :tr('Teoría no aprobada ({n} de {total}, mínimo {min}). Podrás reintentar en 5 minutos.',{n:resultado.aciertos,total:resultado.total,min:CONFIG_EXAMEN.aprobar})
   caja.innerHTML='<header><div><h3>'+esc(tr('Resultado de la teoría'))+'</h3></div><button class="secundario" data-cerrar="1">×</button></header>'
    +'<div class="aviso '+(ok?'ok':'mal')+'">'+esc(msg)+'</div>'
    +'<div class="acciones">'+(ok?'<button class="primario" data-practica="1">'+esc(tr('Comenzar práctica'))+'</button>':'')+'<button class="secundario" data-cerrar="1">'+esc(tr('Cerrar'))+'</button></div>'
  }
  for(const b of caja.querySelectorAll('[data-comprar-licencia]'))b.onclick=pedirCompra
  for(const b of caja.querySelectorAll('[data-cancelar-compra]'))b.onclick=cancelarCompra
  for(const b of caja.querySelectorAll('[data-confirmar-compra]'))b.onclick=confirmarCompra
  for(const b of caja.querySelectorAll('[data-cerrar]'))b.onclick=cerrar
  for(const b of caja.querySelectorAll('[data-teoria]'))b.onclick=iniciarTeoria
  for(const b of caja.querySelectorAll('[data-practica]'))b.onclick=iniciarPractica
  for(const b of caja.querySelectorAll('[data-op]'))b.onclick=()=>responder(Number(b.dataset.op))
  for(const b of caja.querySelectorAll('[data-siguiente]'))b.onclick=siguientePregunta
  for(const b of caja.querySelectorAll('[data-abandonar]'))b.onclick=pedirAbandonoTeoria
  for(const b of caja.querySelectorAll('[data-ruta-taxi]'))b.onclick=()=>{
   marcarLugar('centroTrabajo')
   say(tr('Ruta marcada: {lugar}',{lugar:etiquetaLugar('centroTrabajo')}))
   cerrar()
  }
 }

 // Bloquear todas las teclas del juego mientras el modal del examen está abierto.
 window.addEventListener('keydown',e=>{
  if(!abierto)return
  e.stopImmediatePropagation()
  if(e.code==='Escape'){e.preventDefault();if(vista==='teoria')pedirAbandonoTeoria();else if(vista==='confirmarCompra')cancelarCompra();else cerrar();return}
  if(vista==='teoria'&&sesion){
   if(!sesion.respondida&&/^(Digit|Numpad)[1-4]$/.test(e.code)){
    e.preventDefault();responder(Number(e.code.slice(-1))-1);return
   }
   if(sesion.respondida&&(e.code==='Enter'||e.code==='Space')){
    e.preventDefault();siguientePregunta();return
   }
  }
 },true)

 const api={
  get ocupado(){return abierto},
  get activa(){return !!practica},
  get sucio(){return !!practica},
  tieneLicencia:()=>tieneLicencia({requerida}),
  abrir,cerrar,iniciarTeoria,iniciarPractica,
  choque(impacto,now=performance.now()){
   if(!practica||p.seat!==practica.auto||impacto<3.0)return
   if(now-practica.ultimoChoque<2500)return
   practica.ultimoChoque=now
   sumarError(tr('Choque durante el examen'))
  },
  fallar(motivo){if(practica)terminarPractica(false,motivo,false)},
  actualizar(dt,now){
   if(abierto&&vista==='inicio'){
    const e=esperaRestante()
    if(e!==ultimoRelojEspera)pintar()
   }
   if(!practica)return
   practica.tiempo-=dt
   if(practica.tiempo<=0){terminarPractica(false,tr('Se acabó el tiempo del examen práctico.'));return}
   const k=1+.12*Math.sin(now/240)
   aro.scale.setScalar((Math.max(1.8,RUTA_EXAMEN.puntos[practica.indice]?.radius||2.4)/2.5)*k)
   columna.material.opacity=.2+.1*Math.sin(now/360)
   if(p.seat!==practica.auto){
    practica.fueraAuto+=dt
    if(practica.fueraAuto>=10){terminarPractica(false,tr('Abandonaste el vehículo de examen.'));return}
   }else{
    practica.fueraAuto=0
    const cp=RUTA_EXAMEN.puntos[practica.indice]
    if(cp&&Math.hypot(p.x-cp.x,p.z-cp.z)<=cp.radius+0.8){
     practica.indice++
     if(practica.indice>=RUTA_EXAMEN.puntos.length){terminarPractica(true);return}
     colocarMarca(RUTA_EXAMEN.puntos[practica.indice])
     say(tr('Punto {n} de {total}',{n:practica.indice,total:RUTA_EXAMEN.puntos.length}))
    }
    const dRuta=distanciaARuta(p.x,p.z)
    if(dRuta>45){terminarPractica(false,tr('Saliste del autódromo.'));return}
    // El error cuenta sólo respecto al tramo entre el control anterior y el siguiente.
    if(distanciaATramo(p.x,p.z,practica.indice)>TOLERANCIA_TRAMO){
     practica.fueraRuta+=dt
     if(practica.fueraRuta>=1.5&&now-practica.ultimoFuera>4000){
      practica.ultimoFuera=now;practica.fueraRuta=0
      sumarError(tr('Saliste de la ruta del examen'))
     }
    }else practica.fueraRuta=0
   }
   pintarHudPractica()
  },
  mini(map,jugador,scale){
   if(!practica||!puntoMini)return
   const cp=RUTA_EXAMEN.puntos[practica.indice],yo=jugador||p
   const lineas=lineasGuia(practica.indice,PLAZAS_EXAMEN[0])
   if(lineas){
    map.save();map.setTransform(1,0,0,1,0,0);map.translate(220,220);map.scale(scale,scale);map.translate(-yo.x,-yo.z)
    map.lineCap='round';map.lineJoin='round';map.lineWidth=8/scale
    for(const [linea,color] of [[lineas.actual,COLOR],[lineas.siguiente,DORADO]]){
     if(linea.length<2)continue
     map.strokeStyle=color;map.beginPath();map.moveTo(linea[0][0],linea[0][1])
     for(let i=1;i<linea.length;i++)map.lineTo(linea[i][0],linea[i][1])
     map.stroke()
    }
    map.restore()
   }
   if(cp)puntoMini(map,jugador||p,cp.x,cp.z,scale,DORADO)
  },
  puntos(){
   if(!practica)return []
   const cp=RUTA_EXAMEN.puntos[practica.indice]
   return cp?[{x:cp.x,z:cp.z,nombre:tr('Examen práctico · Punto {n} de {total}',{n:practica.indice+1,total:RUTA_EXAMEN.puntos.length}),color:DORADO}]:[]
  },
  estado(){
   const registro=leerEstadoLicencia()
   return {
    activo:true,abierto,vista,practica:!!practica,
    punto:practica?practica.indice:0,totalPuntos:RUTA_EXAMEN.puntos.length,
    guia:guia.visible,errores:practica?practica.errores:0,tiempo:practica?Math.max(0,practica.tiempo):0,
    licencia:!!registro.aprobada,registro,
   }
  },
  sesionTeoria:()=>sesion,
 }

 function limpiarEspera(){
  const est=leerEstadoLicencia()
  guardarEstadoLicencia({...est,reintentoHasta:0})
  if(abierto)pintar()
 }

 function otorgarLicencia(valor=true){
  const est=leerEstadoLicencia()
  if(valor)guardarEstadoLicencia({...est,aprobada:true,teoriaAprobada:true,reintentoHasta:0,fecha:est.fecha||new Date().toISOString()})
  else guardarEstadoLicencia({...est,aprobada:false,fecha:null})
  if(abierto)pintar()
 }

 // Для ручной проверки: состояние, открыть окно, сессия теории, сброс ожидания, выдать/забрать права.
 globalThis.__autoescuela={
  estado:api.estado,
  abrir:()=>abrir(),
  sesionTeoria:()=>sesion,
  limpiarEspera,
  otorgarLicencia,
 }
 return api
}
