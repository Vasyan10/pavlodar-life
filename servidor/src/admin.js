// Админ-панель: каждое действие разрешает сервер только подтверждённому владельцу (/owner).
const norm=s=>String(s??'').trim().normalize('NFC').toLowerCase()
const valido=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,64}$/.test(s)

export function esAdmin(mesa,j){
 return !!j&&!j.expulsado&&j.dueno===true&&!!j.nombre&&!!mesa.codigoDueno&&norm(j.nombre)===mesa.apodoDueno
}

export class Admin{
 constructor(mesa){this.mesa=mesa;this.esperando=new Map()}
 jugadores(todos){
  return todos.map(w=>this.mesa.recordar(w)).filter(j=>j.nombre&&!j.expulsado)
 }
 enviar(j,m){this.mesa.mandar(j,JSON.stringify(m))}
 async lista(todos){
  const out=[]
  for(const j of this.jugadores(todos)){
   const c=j.cuentaAuth&&j.apodoNorm?await this.mesa.economia.leerCuenta(j.apodoNorm):null
   out.push({id:j.id,nombre:j.nombre,dueno:!!j.dueno,cuenta:!!c,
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
    const r=await this.ejecutar(j,m,todos)
    if(r?.pendiente)return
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
  if(esAdmin(this.mesa,j))this.enviar(j,{t:'admin',ok:true,opId:m.opId||'',...r,jugadores})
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
 async ejecutar(j,m,todos){
  const mesa=this.mesa,eco=mesa.economia
  const fallo=codigo=>({ok:false,codigo})
  if(m.op==='estado')return {ok:true}
  if(m.op==='anuncio'){
   const texto=typeof m.texto==='string'?m.texto.replace(/[\u0000-\u001f\u007f]/g,' ').trim():''
   if(!texto||texto.length>300)return fallo('texto_invalido')
   mesa.difundirTodos(JSON.stringify({t:'admin_evento',op:'anuncio',texto}),todos)
   return {ok:true}
  }
  const o=typeof m.a==='string'?this.jugadores(todos).find(x=>x.id===m.a):null
  if(!o)return fallo('sin_jugador')
  if(m.op==='ir'||m.op==='traer'){
   if(o===j)return fallo('mismo_jugador')
   const destino=m.op==='ir'?o:j
   if(!this.posicion(destino,todos)){
    // Después de hibernar la posición puede faltar: el cliente la vuelve a enviar.
    this.esperando.set(j.id,{j,m,destino,hasta:mesa.ahora()+10000})
    this.enviar(destino,{t:'admin_evento',op:'posicion'})
    return {pendiente:true}
   }
   return this.teleportar(j,m,todos)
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
    await this.responder(p.j,p.m,todos,this.teleportar(p.j,p.m,todos))
   })
  }
 }
}
