// Sistema genérico de empresas, empleados y jefes (Parte 2: АвтоЦОН; extensible a Parte 3).
// Un jefe por empresa a la vez; se libera al renunciar, desconectarse o alejarse 5 minutos.
// Incluye modo de aprobación por el dueño (verificado con OWNER_CAR_CODE), desactivado por defecto.
import {normalizarApodo} from './economia.js'
const MAX_APODO_APROBADO=20

export const PRECIO_JEFE_MIN=75000
export const PRECIO_JEFE_MAX=150000
export const PRECIO_JEFE_DEFECTO=100000
export const PRECIO_SIN_JEFE=100000
export const COMISION_JEFE_PCT=0.10
export const COMISION_EMPLEADO_PCT=0.05
export const COMISION_JEFE_POR_EMPLEADO_PCT=0.05
export const AUSENCIA_JEFE_MS=5*60_000
export const DISTANCIA_TRATO=15
export const EXPIRACION_TRATO_MS=60_000

export const EMPRESAS=Object.freeze({
 autoczon:Object.freeze({
  id:'autoczon',
  x:40325,
  z:36650.2,
  radioZona:90,
  ausenciaMs:AUSENCIA_JEFE_MS,
 }),
})

export const TIPOS_MENSAJE_EMPRESA=new Set([
 'empresa_estado',
 'empresa_unirse',
 'empresa_salir',
 'empresa_config',
 'empresa_aprobar',
 'avtoczon_precio',
 'avtoczon_ofrecer',
 'avtoczon_responder',
])

const PREFIJO_CFG='emp:cfg:'

function enZona(def,d){
 if(!Array.isArray(d)||d.length<2)return false
 return Math.hypot(d[0]-def.x,d[1]-def.z)<=def.radioZona
}

function distancia(a,b){
 if(!Array.isArray(a?.d)||!Array.isArray(b?.d))return Infinity
 return Math.hypot(a.d[0]-b.d[0],a.d[1]-b.d[1])
}

export class Empresas{
 constructor({economia,almacen=null,ahora=()=>Date.now()}={}){
  this.economia=economia
  this.almacen=almacen||economia?.almacen||null
  this.ahora=ahora
  this.salas=new Map()
  this.tratos=new Map()
  this._cfgCargadas=new Map()
  for(const def of Object.values(EMPRESAS)){
   this.salas.set(def.id,{
    def,
    jefe:null, // {id,nombre,apodoNorm,desde,ultimaEnZona,precioLicencia}
    empleados:new Map(), // socketId -> {id,nombre,apodoNorm,desde}
   })
  }
 }

 esMensaje(tipo){return TIPOS_MENSAJE_EMPRESA.has(tipo)}

 async leerConfig(empresaId){
  if(this._cfgCargadas.has(empresaId))return this._cfgCargadas.get(empresaId)
  let cfg={requiereAprobacionDueno:false,aprobados:[]}
  if(this.almacen){
   const guardado=await this.almacen.get(PREFIJO_CFG+empresaId)
   if(guardado&&typeof guardado==='object'){
    cfg={
     requiereAprobacionDueno:!!guardado.requiereAprobacionDueno,
     aprobados:Array.isArray(guardado.aprobados)?guardado.aprobados.filter(x=>typeof x==='string'):[],
    }
   }
  }
  this._cfgCargadas.set(empresaId,cfg)
  return cfg
 }

 async guardarConfig(empresaId,cfg){
  this._cfgCargadas.set(empresaId,cfg)
  if(this.almacen)await this.almacen.put(PREFIJO_CFG+empresaId,cfg)
 }

 limpiarTratosExpirados(ahora){
  for(const [id,tr] of this.tratos){
   if(ahora>=tr.expira)this.tratos.delete(id)
  }
 }

 // Comprueba si el jefe actual estuvo fuera de la zona más de 5 minutos.
 // Devuelve el jefe expulsado si se liberó el puesto.
 verificarAusencia(empresaId,todos,mandar,buscarJugador){
  const sala=this.salas.get(empresaId)
  if(!sala?.jefe)return null
  if(sala.jefe.porAdmin)return null
  const ahora=this.ahora()
  const wsJefe=todos.find(w=>buscarJugador(w)?.id===sala.jefe.id)
  if(!wsJefe){
   const fuera=sala.jefe
   sala.jefe=null
   this.cancelarTratosDe(fuera.id,'jefe_fuera',todos,mandar,buscarJugador)
   return fuera
  }
  const j=buscarJugador(wsJefe)
  if(j&&enZona(sala.def,j.d)){
   sala.jefe.ultimaEnZona=ahora
   return null
  }
  if(ahora-sala.jefe.ultimaEnZona>=sala.def.ausenciaMs){
   const fuera=sala.jefe
   sala.jefe=null
   this.cancelarTratosDe(fuera.id,'ausente',todos,mandar,buscarJugador)
   if(j&&mandar)mandar(j,JSON.stringify({t:'empresa_aviso',empresa:empresaId,codigo:'jefe_ausente'}))
   return fuera
  }
  return null
 }

 actualizarPosicion(j,todos,mandar,buscarJugador){
  if(!j?.id)return
  const ahora=this.ahora()
  for(const sala of this.salas.values()){
   if(sala.jefe&&sala.jefe.id===j.id){
    if(sala.jefe.porAdmin)continue
    if(enZona(sala.def,j.d)){
     sala.jefe.ultimaEnZona=ahora
    }else if(ahora-sala.jefe.ultimaEnZona>=sala.def.ausenciaMs){
     const fuera=sala.jefe
     sala.jefe=null
     this.cancelarTratosDe(fuera.id,'ausente',todos,mandar,buscarJugador)
     mandar(j,JSON.stringify({t:'empresa_aviso',empresa:sala.def.id,codigo:'jefe_ausente'}))
     this.difundirEstadoSync(sala.def.id,todos,mandar,buscarJugador)
    }
   }
  }
 }

 cancelarTratosDe(socketId,motivo,todos,mandar,buscarJugador){
  for(const [id,tr] of this.tratos){
   if(tr.vendedorId!==socketId&&tr.compradorId!==socketId)continue
   this.tratos.delete(id)
   if(!mandar)continue
   for(const w of todos){
    const o=buscarJugador(w)
    if(!o)continue
    if(o.id===tr.vendedorId||o.id===tr.compradorId){
     mandar(o,JSON.stringify({t:'avtoczon_trato_fin',ok:false,tratoId:id,codigo:motivo}))
    }
   }
  }
 }

 alSalir(j,todos,mandar,buscarJugador){
  if(!j?.id)return
  this.cancelarTratosDe(j.id,'desconectado',todos,mandar,buscarJugador)
  for(const sala of this.salas.values()){
   let cambio=false
   if(sala.jefe?.id===j.id){
    // Назначенный админом остаётся в сохранённом назначении и возвращается при входе.
    sala.jefe=null;cambio=true
   }
   if(sala.empleados.delete(j.id))cambio=true
   if(cambio)this.difundirEstadoSync(sala.def.id,todos,mandar,buscarJugador)
  }
 }

 // Админ снимает начальника; начальник остаётся в игре.
 async quitarJefe(empresaId,todos,mandar,buscarJugador){
  const sala=this.salas.get(empresaId)
  if(!sala?.jefe)return null
  const fuera=sala.jefe
  sala.jefe=null
  this.cancelarTratosDe(fuera.id,'jefe_fuera',todos,mandar,buscarJugador)
  const w=todos.find(w=>buscarJugador(w)?.id===fuera.id)
  if(w&&mandar)mandar(buscarJugador(w),JSON.stringify({t:'empresa_aviso',empresa:empresaId,codigo:'jefe_quitado'}))
  this.difundirEstadoSync(empresaId,todos,mandar,buscarJugador)
  return fuera
 }

 async estadoAdmin(empresaId){
  const cfg=await this.leerConfig(empresaId)
  return {...this.resumenSync(empresaId,cfg),aprobados:[...cfg.aprobados]}
 }

 async fijarAprobacion(empresaId,valor,todos,mandar,buscarJugador){
  const cfg=await this.leerConfig(empresaId)
  cfg.requiereAprobacionDueno=!!valor
  await this.guardarConfig(empresaId,cfg)
  this.difundirEstadoSync(empresaId,todos,mandar,buscarJugador)
  return cfg.requiereAprobacionDueno
 }

 async aprobarJefe(empresaId,apodo,aprobado){
  const norm=normalizarApodo(apodo)
  if(!norm||norm.length>MAX_APODO_APROBADO)return null
  const cfg=await this.leerConfig(empresaId)
  const set=new Set(cfg.aprobados)
  if(aprobado===false)set.delete(norm);else set.add(norm)
  cfg.aprobados=[...set].slice(-200)
  await this.guardarConfig(empresaId,cfg)
  return {apodo:norm,aprobado:set.has(norm)}
 }

 resumenSync(empresaId,cfg){
  const sala=this.salas.get(empresaId)
  if(!sala)return null
  return {
   empresa:empresaId,
   jefe:sala.jefe?{
    id:sala.jefe.id,
    nombre:sala.jefe.nombre,
    precioLicencia:sala.jefe.precioLicencia,
   }:null,
   empleados:[...sala.empleados.values()].map(e=>({id:e.id,nombre:e.nombre})),
   requiereAprobacionDueno:!!cfg?.requiereAprobacionDueno,
  }
 }

 difundirEstadoSync(empresaId,todos,mandar,buscarJugador){
  const cfg=this._cfgCargadas.get(empresaId)||{requiereAprobacionDueno:false,aprobados:[]}
  const res=this.resumenSync(empresaId,cfg)
  if(!res)return
  const txt=JSON.stringify({t:'empresa_estado',ok:true,...res})
  for(const w of todos){
   const o=buscarJugador(w)
   if(o&&o.nombre&&!o.expulsado)mandar(o,txt)
  }
 }

 async manejar(j,m,todos,mandar,buscarJugador){
  if(j.expulsado||!j.nombre)return
  const ahora=this.ahora()
  this.limpiarTratosExpirados(ahora)

  const empresaId=typeof m.empresa==='string'&&EMPRESAS[m.empresa]?m.empresa:'autoczon'
  const sala=this.salas.get(empresaId)
  if(!sala)return
  const cfg=await this.leerConfig(empresaId)
  const expulsado=this.verificarAusencia(empresaId,todos,mandar,buscarJugador)
  if(expulsado)this.difundirEstadoSync(empresaId,todos,mandar,buscarJugador)

  if(m.t==='empresa_estado'){
   mandar(j,JSON.stringify({t:'empresa_estado',ok:true,...this.resumenSync(empresaId,cfg)}))
   return
  }

  if(m.t==='empresa_config'){
   if(!j.dueno){
    mandar(j,JSON.stringify({t:'empresa_config',ok:false,empresa:empresaId,codigo:'solo_dueno'}))
    return
   }
   cfg.requiereAprobacionDueno=!!(m.requiereAprobacionDueno??m.requiereAprobacion)
   await this.guardarConfig(empresaId,cfg)
   mandar(j,JSON.stringify({t:'empresa_config',ok:true,empresa:empresaId,requiereAprobacionDueno:cfg.requiereAprobacionDueno}))
   this.difundirEstadoSync(empresaId,todos,mandar,buscarJugador)
   return
  }

  if(m.t==='empresa_aprobar'){
   if(!j.dueno){
    mandar(j,JSON.stringify({t:'empresa_aprobar',ok:false,empresa:empresaId,codigo:'solo_dueno'}))
    return
   }
   const norm=normalizarApodo(m.apodo)
   if(!norm){
    mandar(j,JSON.stringify({t:'empresa_aprobar',ok:false,empresa:empresaId,codigo:'apodo_invalido'}))
    return
   }
   const set=new Set(cfg.aprobados)
   if(m.aprobado===false)set.delete(norm)
   else set.add(norm)
   cfg.aprobados=[...set]
   await this.guardarConfig(empresaId,cfg)
   mandar(j,JSON.stringify({t:'empresa_aprobar',ok:true,empresa:empresaId,apodo:norm,aprobado:set.has(norm)}))
   return
  }

  if(m.t==='empresa_unirse'){
   if(!j.cuentaAuth||!j.apodoNorm){
    mandar(j,JSON.stringify({t:'empresa_unirse',ok:false,empresa:empresaId,codigo:'no_autenticado'}))
    return
   }
   const rol=m.rol==='jefe'?'jefe':m.rol==='empleado'?'empleado':''
   if(!rol){
    mandar(j,JSON.stringify({t:'empresa_unirse',ok:false,empresa:empresaId,codigo:'rol_invalido'}))
    return
   }
   if(rol==='jefe'){
    if(cfg.requiereAprobacionDueno&&!j.dueno&&!cfg.aprobados.includes(j.apodoNorm)){
     mandar(j,JSON.stringify({t:'empresa_unirse',ok:false,empresa:empresaId,codigo:'requiere_aprobacion'}))
     return
    }
    const nombrado=await this.almacen?.get('admin:dirigentes')
    const reserva=nombrado&&typeof nombrado==='object'?nombrado[empresaId]:null
    if(reserva?.apodo&&reserva.apodo!==j.apodoNorm){
     mandar(j,JSON.stringify({t:'empresa_unirse',ok:false,empresa:empresaId,codigo:'jefe_ocupado'}))
     return
    }
    if(sala.jefe&&sala.jefe.id!==j.id){
     mandar(j,JSON.stringify({t:'empresa_unirse',ok:false,empresa:empresaId,codigo:'jefe_ocupado'}))
     return
    }
    sala.empleados.delete(j.id)
    sala.jefe={
     id:j.id,
     nombre:j.nombre,
     apodoNorm:j.apodoNorm,
     desde:ahora,
     ultimaEnZona:ahora,
     precioLicencia:sala.jefe?.id===j.id?sala.jefe.precioLicencia:PRECIO_JEFE_DEFECTO,
     porAdmin:reserva?.apodo===j.apodoNorm||!!sala.jefe?.porAdmin,
    }
   }else{
    if(sala.jefe?.id===j.id){
     sala.jefe=null
     this.cancelarTratosDe(j.id,'renuncia',todos,mandar,buscarJugador)
    }
    sala.empleados.set(j.id,{id:j.id,nombre:j.nombre,apodoNorm:j.apodoNorm,desde:ahora})
   }
   mandar(j,JSON.stringify({t:'empresa_unirse',ok:true,empresa:empresaId,rol,...this.resumenSync(empresaId,cfg)}))
   this.difundirEstadoSync(empresaId,todos,mandar,buscarJugador)
   return
  }

  if(m.t==='empresa_salir'){
   let salio=false
   if(sala.jefe?.id===j.id){
    sala.jefe=null;salio=true
    this.cancelarTratosDe(j.id,'renuncia',todos,mandar,buscarJugador)
   }
   if(sala.empleados.delete(j.id))salio=true
   mandar(j,JSON.stringify({t:'empresa_salir',ok:true,empresa:empresaId,salio,...this.resumenSync(empresaId,cfg)}))
   if(salio)this.difundirEstadoSync(empresaId,todos,mandar,buscarJugador)
   return
  }

  if(m.t==='avtoczon_precio'){
   const sAuto=this.salas.get('autoczon')
   if(!sAuto.jefe||sAuto.jefe.id!==j.id){
    mandar(j,JSON.stringify({t:'avtoczon_precio',ok:false,codigo:'no_es_jefe'}))
    return
   }
   const precio=Math.floor(Number(m.precio))
   if(!Number.isSafeInteger(precio)||precio<PRECIO_JEFE_MIN||precio>PRECIO_JEFE_MAX){
    mandar(j,JSON.stringify({t:'avtoczon_precio',ok:false,codigo:'precio_invalido',min:PRECIO_JEFE_MIN,max:PRECIO_JEFE_MAX}))
    return
   }
   sAuto.jefe.precioLicencia=precio
   mandar(j,JSON.stringify({t:'avtoczon_precio',ok:true,precio}))
   this.difundirEstadoSync('autoczon',todos,mandar,buscarJugador)
   return
  }

  if(m.t==='avtoczon_ofrecer'){
   const sAuto=this.salas.get('autoczon')
   const esJefe=!!(sAuto.jefe&&sAuto.jefe.id===j.id)
   const esEmpleado=sAuto.empleados.has(j.id)
   if(!j.cuentaAuth||(!esJefe&&!esEmpleado)){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'no_es_personal'}))
    return
   }
   const targetId=typeof m.targetId==='string'?m.targetId:''
   if(!targetId||targetId===j.id){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'auto_venta'}))
    return
   }
   const wsObj=todos.find(w=>buscarJugador(w)?.id===targetId)
   const objetivo=wsObj?buscarJugador(wsObj):null
   if(!objetivo||objetivo.expulsado||!objetivo.nombre||!objetivo.cuentaAuth){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'comprador_no_disponible'}))
    return
   }
   if(objetivo.apodoNorm===j.apodoNorm){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'auto_venta'}))
    return
   }
   if(distancia(j,objetivo)>DISTANCIA_TRATO){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'lejos'}))
    return
   }
   // El jefe fija precio (75 000–150 000 ₸, por defecto 100 000 ₸); el empleado vende al precio del jefe o 100 000 ₸ sin jefe.
   const precio=esJefe
    ?(m.precio!=null?Math.floor(Number(m.precio)):sAuto.jefe.precioLicencia)
    :(sAuto.jefe?sAuto.jefe.precioLicencia:PRECIO_SIN_JEFE)
   if(!Number.isSafeInteger(precio)||precio<PRECIO_JEFE_MIN||precio>PRECIO_JEFE_MAX){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'precio_invalido'}))
    return
   }
   const cuentaComp=await this.economia.leerCuenta(objetivo.apodoNorm)
   if(cuentaComp?.licencia){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'ya_tiene'}))
    return
   }
   if((cuentaComp?.saldo??0)<precio){
    mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:false,codigo:'sin_saldo'}))
    return
   }
   if(esJefe)sAuto.jefe.precioLicencia=precio
   const tratoId='tr-'+ahora.toString(36)+'-'+Math.random().toString(36).slice(2,8)
   const trato={
    id:tratoId,
    empresa:'autoczon',
    rolVendedor:esJefe?'jefe':'empleado',
    vendedorId:j.id,
    vendedorNombre:j.nombre,
    vendedorApodoNorm:j.apodoNorm,
    compradorId:objetivo.id,
    compradorNombre:objetivo.nombre,
    compradorApodoNorm:objetivo.apodoNorm,
    precio,
    expira:ahora+EXPIRACION_TRATO_MS,
   }
   this.tratos.set(tratoId,trato)
   const resumenTrato={id:tratoId,rolVendedor:trato.rolVendedor,vendedorId:j.id,vendedorNombre:j.nombre,compradorId:objetivo.id,compradorNombre:objetivo.nombre,precio}
   mandar(objetivo,JSON.stringify({t:'avtoczon_oferta',trato:resumenTrato}))
   mandar(j,JSON.stringify({t:'avtoczon_oferta_enviada',ok:true,trato:resumenTrato}))
   return
  }

  if(m.t==='avtoczon_responder'){
   const tratoId=typeof m.tratoId==='string'?m.tratoId:''
   const trato=this.tratos.get(tratoId)
   if(!trato||trato.compradorId!==j.id){
    mandar(j,JSON.stringify({t:'avtoczon_trato_fin',ok:false,tratoId,codigo:'trato_invalido'}))
    return
   }
   this.tratos.delete(tratoId)
   const wsVend=todos.find(w=>buscarJugador(w)?.id===trato.vendedorId)
   const vendedor=wsVend?buscarJugador(wsVend):null
   if(m.aceptar!==true){
    const msg=JSON.stringify({t:'avtoczon_trato_fin',ok:false,tratoId,codigo:'rechazado',compradorNombre:j.nombre,vendedorNombre:trato.vendedorNombre})
    mandar(j,msg)
    if(vendedor&&!vendedor.expulsado)mandar(vendedor,msg)
    return
   }
   const sAuto=this.salas.get('autoczon')
   const sigueJefe=trato.rolVendedor==='jefe'&&sAuto.jefe?.id===vendedor?.id
   const sigueEmpleado=trato.rolVendedor==='empleado'&&vendedor&&sAuto.empleados.has(vendedor.id)
   if(!j.cuentaAuth||!vendedor||vendedor.expulsado||(!sigueJefe&&!sigueEmpleado)){
    const msg=JSON.stringify({t:'avtoczon_trato_fin',ok:false,tratoId,codigo:'vendedor_fuera'})
    mandar(j,msg)
    if(vendedor&&!vendedor.expulsado)mandar(vendedor,msg)
    return
   }
   if(distancia(j,vendedor)>DISTANCIA_TRATO*1.5){
    const msg=JSON.stringify({t:'avtoczon_trato_fin',ok:false,tratoId,codigo:'lejos'})
    mandar(j,msg)
    mandar(vendedor,msg)
    return
   }
   const wsJefeActual=sigueEmpleado&&sAuto.jefe?todos.find(w=>buscarJugador(w)?.id===sAuto.jefe.id):null
   const jefeActual=wsJefeActual?buscarJugador(wsJefeActual):null
   const opId=typeof m.opId==='string'&&m.opId?m.opId:'trato:'+tratoId
   const r=await this.economia.transferirLicenciaJugador({
    vendedorApodoNorm:trato.vendedorApodoNorm,
    compradorApodoNorm:trato.compradorApodoNorm,
    jefeApodoNorm:sigueEmpleado&&sAuto.jefe?sAuto.jefe.apodoNorm:'',
    precio:trato.precio,
    comisionVendedorPct:sigueJefe?COMISION_JEFE_PCT:COMISION_EMPLEADO_PCT,
    comisionJefePct:sigueEmpleado&&sAuto.jefe?COMISION_JEFE_POR_EMPLEADO_PCT:0,
    opId,
   })
   if(!r.ok){
    const msg=JSON.stringify({t:'avtoczon_trato_fin',ok:false,tratoId,codigo:r.codigo})
    mandar(j,msg)
    mandar(vendedor,msg)
    return
   }
   mandar(j,JSON.stringify({t:'cuenta',ok:true,estado:r.comprador}))
   mandar(vendedor,JSON.stringify({t:'cuenta',ok:true,estado:r.vendedor}))
   if(r.jefe&&jefeActual&&!jefeActual.expulsado)mandar(jefeActual,JSON.stringify({t:'cuenta',ok:true,estado:r.jefe}))
   const fin=JSON.stringify({
    t:'avtoczon_trato_fin',
    ok:true,
    tratoId,
    rolVendedor:trato.rolVendedor,
    precio:r.precio,
    comision:r.comision,
    comisionJefe:r.comisionJefe||0,
    compradorId:j.id,
    compradorNombre:j.nombre,
    vendedorId:vendedor.id,
    vendedorNombre:vendedor.nombre,
   })
   mandar(j,fin)
   mandar(vendedor,fin)
   if(r.jefe&&jefeActual&&!jefeActual.expulsado)mandar(jefeActual,fin)
  }
 }
}
