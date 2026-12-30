// Админ-панель: каждое действие разрешает сервер только подтверждённому владельцу (/owner).
import {accionAdmin,escribirRegistro,leerRegistro} from './adminRegistro.js'
import './adminSecciones.js'
import {manejarLideres,OPS_LIDERES,restaurarNombrado,idPublicoApodo,buscarJugadorAdmin} from './adminLideres.js'
import {manejarBloqueos,OPS_BLOQUEOS,bloqueoActivo} from './adminBloqueos.js'
import {manejarAkimAdmin,OPS_AKIM,enviarAkim} from './adminAkim.js'
import {manejarJugadores,OPS_JUGADORES} from './adminJugadores.js'
import {manejarAjustes,OPS_AJUSTES} from './adminAjustes.js'
const norm=s=>String(s??'').trim().normalize('NFC').toLowerCase()
const LECTURAS=new Set(['estado','registro','lideres_estado','bloqueos_estado','bloqueos_comprobar','akim_estado','jugadores_buscar','anuncios_historia','ajustes_estado'])
const valido=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,64}$/.test(s)

export function esAdmin(mesa,j){
 return !!j&&!j.expulsado&&j.dueno===true&&!!j.nombre&&!!mesa.codigoDueno&&norm(j.nombre)===mesa.apodoDueno
}

export class Admin{
 constructor(mesa){this.mesa=mesa;this.esperando=new Map();this.bans=null}
 jugadores(todos){
  return todos.map(w=>this.mesa.recordar(w)).filter(j=>j.nombre&&!j.expulsado)
 }
 enviar(j,m){this.mesa.mandar(j,JSON.stringify(m))}
 async lista(todos){
  const out=[]
  for(const j of this.jugadores(todos)){
   const c=j.cuentaAuth&&j.apodoNorm?await this.mesa.economia.leerCuenta(j.apodoNorm):null
   out.push({id:j.id,idPublico:idPublicoApodo(j.apodoNorm||j.nombre),nombre:j.nombre,dueno:!!j.dueno,cuenta:!!c,
    ...(c?{saldo:c.saldo,licencia:!!c.licencia}:{}),
    enAuto:!!(j.f?.ve||j.vj||j.as)})
  }
  return out
 }
 recibir(j,m,todos){
  const mesa=this.mesa
  const opId=typeof m.opId==='string'?m.opId.slice(0,64):''
  if(!esAdmin(mesa,j)){
   this.enviar(j,{t:'admin',ok:false,opId,codigo:'sin_permiso'})
   return true
  }
  mesa.encolarAsync(async()=>{
   try{
    if(!esAdmin(mesa,j)){this.enviar(j,{t:'admin',ok:false,opId,codigo:'sin_permiso'});return}
    let objetivo=null
    if(!LECTURAS.has(m.op)){try{objetivo=await this.objetivoRegistro(m,todos)}catch{objetivo=null}}
    const extra=accionAdmin(m.op)
    const r=extra?await extra({admin:this,mesa,j,m,todos}):await this.ejecutar(j,m,todos)
    if(r?.pendiente)return
    if(!LECTURAS.has(m.op)&&!r?.sinRegistro)await this.anotar(j,m,r,objetivo)
    await this.responder(j,m,todos,r)
   }catch(e){
    console.warn('admin',e?.message||'error')
    this.enviar(j,{t:'admin',ok:false,opId,codigo:'error'})
   }
  })
  return true
 }
 async responder(j,m,todos,r){
  if(!esAdmin(this.mesa,j))return
  const jugadores=await this.lista(todos)
  const bans=Object.entries(await this.leerBans()).map(([apodo,b])=>({apodo,nombre:b.nombre||apodo,t:b.t||0}))
  const autoczon=await this.mesa.empresas.estadoAdmin('autoczon')
  if(esAdmin(this.mesa,j))this.enviar(j,{t:'admin',ok:true,opId:m.opId||'',...r,jugadores,bans,autoczon})
 }
 claveBan(j){return norm(j.cuentaAuth&&j.apodoNorm?j.apodoNorm:j.nombre)}
 async leerBans(){
  if(!this.bans){
   const b=await this.mesa.economia.almacen.get('admin:bans')
   this.bans=b&&typeof b==='object'&&!Array.isArray(b)?b:{}
  }
  return this.bans
 }
 async guardarBans(){await this.mesa.economia.almacen.put('admin:bans',this.bans)}
 alEntrar(j,todos){
  this.mesa.encolarAsync(async()=>{
   if(j.expulsado||!j.nombre)return
   if(norm(j.nombre)!==this.mesa.apodoDueno&&await bloqueoActivo(this,j))this.expulsar(j,todos,'ban')
   if(!j.expulsado)await restaurarNombrado(this.mesa,j,todos)
   if(!j.expulsado)await enviarAkim(this.mesa,j)
  })
 }
 expulsar(o,todos,motivo){
  const mesa=this.mesa
  if(o.expulsado)return
  this.enviar(o,{t:'admin_evento',op:'expulsado',motivo})
  const resto=todos.filter(w=>w!==o.ws)
  if(o.nombre){mesa.sacarPasajeros(o.id,'conductor_salio',resto);mesa.autos.alSalir(o,resto)}
  o.vj=null;o.ap=null;o.as=null;o.expulsado=true;o.nuevo=false;o.debe=false;o.secreto=null
  mesa.guardar(o);mesa.gente.delete(o.ws)
  mesa.empresas.alSalir(o,resto,(d,txt)=>mesa.mandar(d,txt),w=>mesa.recordar(w))
  if(o.nombre)mesa.avisar(o,JSON.stringify({t:'sale',de:o.id}),resto)
  try{o.ws.close(4001,motivo)}catch{}
 }
 posicion(j,todos){
  if(j.d)return j.d
  if(j.vj){const c=this.jugadores(todos).find(o=>o.id===j.vj[0]);if(c?.d)return c.d}
  if(j.as){
   const c=this.jugadores(todos).find(o=>o.as&&o.as[0]===j.as[0]&&o.as[1]===0)
   if(c?.d)return c.d
   const d=this.jugadores(todos).find(o=>o.id===j.as[0])
   if(d?.ap)return [d.ap.x,d.ap.z,d.ap.n,0,d.ap.a]
  }
  return null
 }
 async objetivoRegistro(m,todos){
  const mesa=this.mesa
  if(m.op==='anuncio')return 'все'
  if(m.op==='ajustes_guardar')return 'Настройки админ-панели'
  if(m.op==='akim_nombrar'){
   const e=await mesa.economia.almacen.get('admin:akim')
   return e?.ganador?.nombre||'Аким'
  }
  if(m.op==='akim_abrir'||m.op==='akim_cerrar')return 'Аким'
  if(typeof m.a==='string'){
   const o=this.jugadores(todos).find(x=>x.id===m.a)
   if(o)return o.nombre
  }
  const consulta=[m.a,m.jugador,m.apodo,m.clave].find(v=>typeof v==='string'&&v.trim())
  if(consulta){
   if(m.op==='bloqueos_quitar'||m.op==='desbanear'){
    const bans=await this.leerBans()
    for(const [k,b] of Object.entries(bans)){
     if(k===norm(consulta)||b?.id===consulta||idPublicoApodo(k)===consulta)return b?.nombre||k
    }
   }
   const p=await buscarJugadorAdmin(mesa,todos,consulta)
   return p?.nombre||consulta
  }
  if(m.op==='quitar_jefe'||m.op==='aprobacion'||m.op==='aprobar')return 'Начальник АвтоЦОНа'
  if(typeof m.empresa==='string')return m.empresa==='autoczon'?'Начальник АвтоЦОНа':m.empresa
  return ''
 }
 async anotar(j,m,r,previo=null){
  try{
   const objetivo=previo??(typeof m.a==='string'?m.a:(typeof m.jugador==='string'?m.jugador:(typeof m.apodo==='string'?m.apodo:(typeof m.empresa==='string'?m.empresa:(m.op==='anuncio'?'все':'')))))
   const accion=m.op==='jugadores_cuenta'&&['dar','quitar','licencia'].includes(m.accion)?m.accion:String(m.op||'')
   let accionRu
   if(accion==='licencia'&&typeof m.valor==='boolean')accionRu=m.valor?'Выдача водительских прав':'Снятие водительских прав'
   else if((m.op==='aprobar'||m.op==='lideres_aprobar')&&m.valor===false)accionRu='Снятие одобрения руководителя'
   else if(m.op!==accion)accionRu={dar:'Выдача денег',quitar:'Снятие денег',licencia:'Изменение водительских прав'}[accion]
   if(accionRu&&r?.repetido)accionRu+=' (повтор)'
   else if(r?.repetido&&(accion==='dar'||accion==='quitar'))accionRu=(accion==='dar'?'Выдача денег':'Снятие денег')+' (повтор)'
   let monto=Number.isSafeInteger(m.monto)?m.monto:null
   if(accion==='dar'||accion==='quitar'){
    if(r?.repetido)monto=0
    else if(r?.ok!==false&&Number.isSafeInteger(r?.cambio))monto=Math.abs(r.cambio)
    else if(r?.ok===false)monto=0
   }
   await escribirRegistro(this.mesa,{admin:j.nombre,accion:String(m.op||''),accionRu,objetivo,ok:r?.ok!==false,codigo:r?.codigo||'',monto})
  }catch(e){console.warn('admin registro',e?.message||'error')}
 }
 async ejecutar(j,m,todos){
  const mesa=this.mesa,eco=mesa.economia
  const fallo=codigo=>({ok:false,codigo})
  if(m.op==='estado')return {ok:true}
  if(m.op==='anuncios_historia'){
   const prev=await eco.almacen.get('admin:anuncios')
   const lista=Array.isArray(prev)?prev.slice().reverse():[]
   const tam=8
   const paginas=Math.max(1,Math.ceil(lista.length/tam))
   const pagina=Math.min(paginas,Math.max(1,Number.isSafeInteger(m.pagina)?m.pagina:1))
   return {ok:true,anuncios:lista.slice((pagina-1)*tam,pagina*tam),pagina,paginas,total:lista.length}
  }
  if(m.op==='registro'){
   const pagina=Number.isSafeInteger(m.pagina)?m.pagina:1
   return {ok:true,...await leerRegistro(mesa,pagina,8)}
  }
  if(OPS_LIDERES.has(m.op))return manejarLideres(this,j,m,todos)
  if(OPS_BLOQUEOS.has(m.op))return manejarBloqueos(this,j,m,todos)
  if(OPS_AKIM.has(m.op))return manejarAkimAdmin(this.mesa,m,todos)
  if(OPS_JUGADORES.has(m.op))return manejarJugadores(mesa,j,m,todos)
  if(OPS_AJUSTES.has(m.op))return manejarAjustes(mesa,m,todos)
  const emp=mesa.empresas,mandar=(d,txt)=>mesa.mandar(d,txt),buscar=w=>mesa.recordar(w)
  if(m.op==='quitar_jefe'){
   const fuera=await emp.quitarJefe('autoczon',todos,mandar,buscar)
   return fuera?{ok:true}:{ok:false,codigo:'sin_jefe'}
  }
  if(m.op==='aprobacion'){
   if(typeof m.valor!=='boolean')return fallo('accion_invalida')
   await emp.fijarAprobacion('autoczon',m.valor,todos,mandar,buscar)
   return {ok:true}
  }
  if(m.op==='aprobar'){
   const r=await emp.aprobarJefe('autoczon',m.apodo,m.valor!==false)
   return r?{ok:true}:{ok:false,codigo:'apodo_invalido'}
  }
  if(m.op==='desbanear'){
   const clave=norm(m.apodo)
   const bans=await this.leerBans()
   if(!clave||!bans[clave])return fallo('no_baneado')
   delete bans[clave]
   await this.guardarBans()
   return {ok:true}
  }
  if(m.op==='anuncio'){
   const texto=typeof m.texto==='string'?m.texto.replace(/[\u0000-\u001f\u007f]/g,' ').trim():''
   if(!texto||texto.length>300)return fallo('texto_invalido')
   mesa.difundirTodos(JSON.stringify({t:'admin_evento',op:'anuncio',texto}),todos)
   const prev=await eco.almacen.get('admin:anuncios')
   const hist=Array.isArray(prev)?prev:[]
   hist.push({t:mesa.ahora(),texto,admin:j.nombre})
   await eco.almacen.put('admin:anuncios',hist.slice(-200))
   return {ok:true}
  }
  const o=typeof m.a==='string'?this.jugadores(todos).find(x=>x.id===m.a):null
  if(!o)return fallo('sin_jugador')
  if(m.op==='ir'||m.op==='traer'){
   if(o===j)return fallo('mismo_jugador')
   const destino=m.op==='ir'?o:j
   if(!this.posicion(destino,todos)){
    // Después de hibernar la posición puede faltar: el cliente la vuelve a enviar.
    this.esperando.set(j.id,{j,m,destino,objetivo:o.nombre,hasta:mesa.ahora()+10000})
    this.enviar(destino,{t:'admin_evento',op:'posicion'})
    return {pendiente:true}
   }
   return this.teleportar(j,m,todos)
  }
  if(m.op==='kick'||m.op==='ban'){
   if(o===j||o.dueno||norm(o.nombre)===mesa.apodoDueno||this.claveBan(o)===mesa.apodoDueno)return fallo('mismo_jugador')
   if(m.op==='ban'){
    const bans=await this.leerBans()
    bans[this.claveBan(o)]={nombre:o.nombre,t:mesa.ahora()}
    await this.guardarBans()
    // Все открытые соединения этого аккаунта.
    for(const x of this.jugadores(todos))if(this.claveBan(x)===this.claveBan(o)||norm(x.nombre)===this.claveBan(o))this.expulsar(x,todos,'ban')
   }
   this.expulsar(o,todos,m.op==='ban'?'ban':'kick')
   return {ok:true}
  }
  if(['dar','quitar','licencia'].includes(m.op)){
   if(!valido(m.opId))return fallo('op_invalida')
   if(!o.cuentaAuth||!o.apodoNorm)return fallo('sin_cuenta')
   if(m.op!=='licencia'&&(!Number.isSafeInteger(m.monto)||m.monto<=0))return fallo('monto_invalido')
   if(m.op==='licencia'&&typeof m.valor!=='boolean')return fallo('accion_invalida')
   const apodo=o.apodoNorm
   const r=await eco.administrar(apodo,m,()=>esAdmin(mesa,j))
   if(r.ok){
    for(const x of this.jugadores(todos)){
     if(x.cuentaAuth&&x.apodoNorm===apodo)this.enviar(x,{t:'cuenta',ok:true,estado:r.estado,admin:true})
    }
   }
   return r
  }
  return fallo('accion_invalida')
 }
 teleportar(j,m,todos){
  const mesa=this.mesa
  const ps=this.jugadores(todos)
  const o=ps.find(x=>x.id===m.a)
  if(!o||j.expulsado)return {ok:false,codigo:'sin_jugador'}
  const destino=m.op==='ir'?o:j,viajero=m.op==='ir'?j:o
  const d=this.posicion(destino,todos)
  if(!d)return {ok:false,codigo:'sin_posicion'}
  const a=Number.isFinite(d[4])?d[4]:0
  // Llegar al lado del otro jugador, no dentro de él.
  const x=d[0]+2*Math.cos(a),z=d[1]+2*Math.sin(a)
  mesa.bajarPasajero(viajero,'admin',todos)
  mesa.sacarPasajeros(viajero.id,'conductor_salio',todos)
  mesa.autos.bajarUno(viajero,'admin',todos)
  if(viajero.f?.ve){
   viajero.f={...viajero.f,ve:''}
   mesa.guardar(viajero)
   mesa.avisar(viajero,JSON.stringify({t:'f',de:viajero.id,...viajero.f}),todos)
  }
  this.enviar(viajero,{t:'admin_evento',op:'teleport',x,z,a,nombre:destino.nombre})
  return {ok:true}
 }
 alMover(j,todos){
  if(!this.esperando.size)return
  for(const [id,p] of this.esperando){
   if(this.mesa.ahora()>p.hasta){this.esperando.delete(id);continue}
   if(p.destino!==j&&!this.posicion(p.destino,todos))continue
   this.esperando.delete(id)
   this.mesa.encolarAsync(async()=>{
    if(!esAdmin(this.mesa,p.j))return
    const r=this.teleportar(p.j,p.m,todos)
    await this.anotar(p.j,p.m,r,p.objetivo??null)
    await this.responder(p.j,p.m,todos,r)
   })
  }
 }
}
