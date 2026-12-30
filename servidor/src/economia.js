// Identidad, billetera y licencia de conducir autoritativas en el servidor (Parte 0).
// Sin contraseñas en el servidor: sólo se guarda el hash SHA-256 del token secreto por cuenta.
// Todas las mutaciones son idempotentes por opId y acotadas contra ingresos falsos.

import {configLicenciaTrabajo,enPuntoLicenciaTrabajo} from '../../dist/licenciasTrabajoConfig.js'
import {precioCamion} from '../../dist/camionesPrecio.js'

export const SALDO_INICIAL=50000
export const MAX_REEMBOLSO=60_000_000
export const MAX_REEMBOLSOS=20
export const MAX_SALDO=1_000_000_000
export const MAX_SALDO_MIGRACION=5_000_000
export const MAX_INGRESO_EVENTO=250_000
export const MAX_INGRESO_MINUTO=600_000
export const MAX_EVENTOS_INGRESO_MINUTO=60
export const VENTANA_INGRESO_MS=60_000
export const MAX_TX_RECIENTES=200
export const TTL_TX_MS=7*24*3600*1000

const PREFIJO_CUENTA='cta:'
const enc=new TextEncoder()

export const TIPOS_MENSAJE=new Set([
 'cuenta_auth',
 'cuenta_estado',
 'cuenta_mov',
 'cuenta_licencia_examen',
 'cuenta_licencia_trabajo',
 'cuenta_camion',
])

export function normalizarApodo(apodo){
 return String(apodo??'').trim().normalize('NFC').toLowerCase()
}

function tokenValido(token){
 return typeof token==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(token)
}

function opIdValido(opId){
 return typeof opId==='string'&&/^[A-Za-z0-9_.:-]{1,64}$/.test(opId)
}

function igualesConstante(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false
 let d=0
 for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i)
 return d===0
}

export async function hashToken(token){
 const buf=await crypto.subtle.digest('SHA-256',enc.encode(token))
 const u8=new Uint8Array(buf)
 let hex=''
 for(let i=0;i<u8.length;i++)hex+=u8[i].toString(16).padStart(2,'0')
 return hex
}

export function crearAlmacenMemoria(){
 const mapa=new Map()
 return {
  async get(clave){
   if(Array.isArray(clave)){
    const out=new Map()
    for(const k of clave)if(mapa.has(k))out.set(k,structuredClone(mapa.get(k)))
    return out
   }
   return mapa.has(clave)?structuredClone(mapa.get(clave)):undefined
  },
  async put(clave,valor){
   if(clave&&typeof clave==='object'&&!Array.isArray(clave)){
    for(const [k,v] of Object.entries(clave))mapa.set(k,structuredClone(v))
    return
   }
   mapa.set(clave,structuredClone(valor))
  },
  async delete(clave){return mapa.delete(clave)},
  async list({prefix=''}={}){
   const out=new Map()
   for(const [k,v] of mapa)if(k.startsWith(prefix))out.set(k,structuredClone(v))
   return out
  },
 }
}

function limpiarTx(tx,ahora){
 const limpio={}
 const entradas=Object.entries(tx||{}).filter(([,v])=>v&&ahora-(v.t||0)<=TTL_TX_MS)
 entradas.sort((a,b)=>(b[1].t||0)-(a[1].t||0))
 for(const [k,v] of entradas.slice(0,MAX_TX_RECIENTES))limpio[k]=v
 return limpio
}

function resumen(c){
 return {
  apodo:c.apodo,
  saldo:c.saldo,
  licencia:!!c.licencia,
  licenciaFecha:c.licenciaFecha||null,
  ...(c.licenciaRevocada?{licenciaRevocada:c.licenciaRevocada}:{}),
  migrado:!!c.migrado,
  licenciasTrabajo:{...(c.licenciasTrabajo||{})},
  ...(c.carga?{carga:{camiones:[...(c.carga.camiones||[])]}}:{}),
 }
}

export class Economia{
 constructor({almacen=null,ahora=()=>Date.now()}={}){
  this.almacen=almacen||crearAlmacenMemoria()
  this.ahora=ahora
  this._cola=Promise.resolve()
 }

 esMensaje(tipo){return TIPOS_MENSAJE.has(tipo)}

 encolar(fn){
  const tarea=this._cola.then(fn,fn)
  this._cola=tarea.catch(()=>{})
  return tarea
 }

 claveCuenta(apodoNorm){return PREFIJO_CUENTA+apodoNorm}

 async leerCuenta(apodoNorm){
  if(!apodoNorm)return null
  const c=await this.almacen.get(this.claveCuenta(apodoNorm))
  return c&&typeof c==='object'?c:null
 }

 async guardarCuenta(c){
  await this.almacen.put(this.claveCuenta(c.apodoNorm),c)
 }

 async autenticar(j,m){
  if(!j?.nombre)return {t:'cuenta',ok:false,codigo:'sin_sesion'}
  if(!tokenValido(m?.token))return {t:'cuenta',ok:false,codigo:'token_invalido'}
  const apodoNorm=normalizarApodo(j.nombre)
  if(!apodoNorm)return {t:'cuenta',ok:false,codigo:'sin_sesion'}
  const hash=await hashToken(m.token)
  const ahora=this.ahora()
  const ahoraIso=new Date(ahora).toISOString()

  let c=await this.leerCuenta(apodoNorm)
  let cambio=false
  if(!c){
   c={
    v:1,
    apodo:j.nombre,
    apodoNorm,
    tokenHash:hash,
    saldo:SALDO_INICIAL,
    licencia:false,
    licenciaFecha:null,
    migrado:false,
    migradoFecha:null,
    creado:ahoraIso,
    actualizado:ahoraIso,
    txRecientes:{},
    ingresoCubo:{saldo:MAX_INGRESO_MINUTO,eventos:MAX_EVENTOS_INGRESO_MINUTO,t:ahora},
   }
   cambio=true
  }else{
   if(!igualesConstante(c.tokenHash,hash)){
    j.cuentaAuth=false;j.apodoNorm=''
    return {t:'cuenta',ok:false,codigo:'token_invalido'}
   }
   if(c.apodo!==j.nombre){c.apodo=j.nombre;cambio=true}
  }

  // Migración única del progreso local anterior (con tope máximo de saldo).
  const mig=m.migrar
  if(!c.migrado&&mig&&typeof mig==='object'){
   const saldoRaw=Number(mig.saldo)
   if(Number.isFinite(saldoRaw)&&saldoRaw>=0){
    const acotado=Math.min(MAX_SALDO_MIGRACION,Math.floor(saldoRaw))
    c.saldo=Math.max(c.saldo,acotado)
   }
   if(mig.licencia===true){
    c.licencia=true
    c.licenciaFecha=typeof mig.fecha==='string'&&mig.fecha.length<=40?mig.fecha:ahoraIso
   }
   c.migrado=true
   c.migradoFecha=ahoraIso
   c.actualizado=ahoraIso
   cambio=true
  }

  if(cambio)await this.guardarCuenta(c)
  j.cuentaAuth=true
  j.apodoNorm=apodoNorm
  return {t:'cuenta',ok:true,estado:resumen(c)}
 }

 async estadoCuenta(j){
  if(!j?.cuentaAuth||!j.apodoNorm)return {t:'cuenta',ok:false,codigo:'no_autenticado'}
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t:'cuenta',ok:false,codigo:'no_encontrada'}
  return {t:'cuenta',ok:true,estado:resumen(c)}
 }

 async movimiento(j,m){
  const opId=opIdValido(m?.opId)?m.opId:''
  if(!opId)return {t:'cuenta_mov',ok:false,codigo:'op_invalida'}
  if(!j?.cuentaAuth||!j.apodoNorm)return {t:'cuenta_mov',ok:false,opId,codigo:'no_autenticado'}
  const tipo=m?.tipo
  const monto=Math.floor(Number(m?.monto))
  if((tipo!=='ingreso'&&tipo!=='gasto'&&tipo!=='reembolso')||!Number.isSafeInteger(monto)||monto<=0){
   return {t:'cuenta_mov',ok:false,opId,codigo:'monto_invalido'}
  }
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t:'cuenta_mov',ok:false,opId,codigo:'no_encontrada'}
  const ahora=this.ahora()
  c.txRecientes=limpiarTx(c.txRecientes,ahora)
  if(c.txRecientes[opId])return c.txRecientes[opId].r

  let resp
  if(tipo==='reembolso'){
   // Возврат за снятую с продажи машину автосалона: не доход от работы, лимиты дохода не применяются.
   // Не больше самой дорогой машины каталога и не больше 20 возвратов на аккаунт.
   if(monto>MAX_REEMBOLSO)return {t:'cuenta_mov',ok:false,opId,codigo:'limite_reembolso',estado:resumen(c)}
   if((c.reembolsos||0)>=MAX_REEMBOLSOS)return {t:'cuenta_mov',ok:false,opId,codigo:'limite_reembolso',estado:resumen(c)}
   c.reembolsos=(c.reembolsos||0)+1
   c.saldo=Math.min(MAX_SALDO,c.saldo+monto)
   c.actualizado=new Date(ahora).toISOString()
   resp={t:'cuenta_mov',ok:true,opId,estado:resumen(c)}
  }else if(tipo==='ingreso'){
   if(monto>MAX_INGRESO_EVENTO){
    return {t:'cuenta_mov',ok:false,opId,codigo:'limite_evento',estado:resumen(c)}
   }
   const cuboPrev=c.ingresoCubo&&typeof c.ingresoCubo==='object'
    ?c.ingresoCubo
    :{saldo:MAX_INGRESO_MINUTO,eventos:MAX_EVENTOS_INGRESO_MINUTO,t:ahora}
   const dt=Math.max(0,ahora-(Number(cuboPrev.t)||ahora))
   const saldoCubo=Math.min(MAX_INGRESO_MINUTO,(Number(cuboPrev.saldo)||0)+(dt*MAX_INGRESO_MINUTO)/VENTANA_INGRESO_MS)
   const eventosCubo=Math.min(MAX_EVENTOS_INGRESO_MINUTO,(Number(cuboPrev.eventos)||0)+(dt*MAX_EVENTOS_INGRESO_MINUTO)/VENTANA_INGRESO_MS)
   if(saldoCubo<monto||eventosCubo<1){
    c.ingresoCubo={saldo:saldoCubo,eventos:eventosCubo,t:ahora}
    return {t:'cuenta_mov',ok:false,opId,codigo:'limite_ritmo',estado:resumen(c)}
   }
   c.ingresoCubo={saldo:saldoCubo-monto,eventos:eventosCubo-1,t:ahora}
   c.saldo=Math.min(MAX_SALDO,c.saldo+monto)
   c.actualizado=new Date(ahora).toISOString()
   resp={t:'cuenta_mov',ok:true,opId,estado:resumen(c)}
  }else{
   // Los gastos nunca se rechazan por tamaño (casas, autos, camiones) ni otorgan compras gratis.
   c.saldo=Math.max(0,c.saldo-monto)
   c.actualizado=new Date(ahora).toISOString()
   resp={t:'cuenta_mov',ok:true,opId,estado:resumen(c)}
  }

  c.txRecientes[opId]={r:resp,t:ahora}
  await this.guardarCuenta(c)
  return resp
 }

 async otorgarLicenciaExamen(j,m){
  const opId=opIdValido(m?.opId)?m.opId:''
  if(!j?.cuentaAuth||!j.apodoNorm)return {t:'cuenta',ok:false,opId,codigo:'no_autenticado'}
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t:'cuenta',ok:false,opId,codigo:'no_encontrada'}
  if(c.licenciaRevocada&&(m?.revocada||0)!==c.licenciaRevocada)return {t:'cuenta',ok:true,opId,estado:resumen(c)}
  const ahora=this.ahora()
  c.txRecientes=limpiarTx(c.txRecientes,ahora)
  if(opId&&c.txRecientes[opId])return c.txRecientes[opId].r
  if(!c.licencia){
   c.licencia=true
   c.licenciaFecha=new Date(ahora).toISOString()
   c.actualizado=c.licenciaFecha
  }
  const resp={t:'cuenta',ok:true,opId,estado:resumen(c)}
  if(opId)c.txRecientes[opId]={r:resp,t:ahora}
  await this.guardarCuenta(c)
  return resp
 }

 administrar(apodoNorm,m,permitido=()=>false){
  return this.encolar(async()=>{
   if(!permitido())return {ok:false,codigo:'sin_permiso'}
   if(!opIdValido(m?.opId))return {ok:false,codigo:'op_invalida'}
   const c=await this.leerCuenta(apodoNorm)
   if(!c)return {ok:false,codigo:'no_encontrada'}
   const firma=JSON.stringify([m.op,m.op==='licencia'?m.valor:m.monto])
   const clave='admin:op:'+apodoNorm+':'+m.opId
   const previo=await this.almacen.get(clave)
   if(previo){
    if(previo.firma!==firma)return {ok:false,codigo:'op_invalida'}
    return {ok:true,repetido:true,cambio:previo.cambio,estado:resumen(c)}
   }
   const ahoraIso=new Date(this.ahora()).toISOString()
   let cambio=0
   if(m.op==='dar'||m.op==='quitar'){
    if(!Number.isSafeInteger(m.monto)||m.monto<=0)return {ok:false,codigo:'monto_invalido'}
    if(m.op==='dar'){
     if(c.saldo+m.monto>MAX_SALDO)return {ok:false,codigo:'max_saldo'}
     c.saldo+=m.monto;cambio=m.monto
    }else{
     cambio=-Math.min(c.saldo,m.monto);c.saldo+=cambio
    }
   }else if(m.op==='licencia'&&typeof m.valor==='boolean'){
    if(m.valor){
     c.licencia=true;c.licenciaFecha=c.licenciaFecha||ahoraIso
    }else{
     c.licencia=false;c.licenciaFecha=null
     c.licenciaRevocada=(c.licenciaRevocada||0)+1
    }
   }else return {ok:false,codigo:'accion_invalida'}
   c.actualizado=ahoraIso
   await this.almacen.put({[this.claveCuenta(apodoNorm)]:c,[clave]:{firma,cambio,t:this.ahora()}})
   return {ok:true,cambio,estado:resumen(c)}
  })

 }

  async comprarLicenciaTrabajo(j,m){
  const t='cuenta_licencia_trabajo'
  const opId=opIdValido(m?.opId)?m.opId:''
  if(!opId)return {t,ok:false,codigo:'op_invalida'}
  if(!j?.cuentaAuth||!j.apodoNorm)return {t,ok:false,opId,codigo:'no_autenticado'}
  const config=configLicenciaTrabajo(m.trabajo)
  if(!config)return {t,ok:false,opId,codigo:'trabajo_invalido'}
  const tarifa=config.tarifas.find(x=>x.dias===m.dias)
  if(!tarifa)return {t,ok:false,opId,codigo:'plazo_invalido'}
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t,ok:false,opId,codigo:'no_encontrada'}
  const ahora=this.ahora()
  c.txRecientes=limpiarTx(c.txRecientes,ahora)
  const previo=Object.prototype.hasOwnProperty.call(c.txRecientes,opId)?c.txRecientes[opId]:null
  if(previo){
   const r=previo.r
   if(r?.t!==t||r.trabajo!==m.trabajo||r.dias!==m.dias)return {t,ok:false,opId,codigo:'op_invalida',estado:resumen(c)}
   return {...r,estado:resumen(c)}
  }
  if(!enPuntoLicenciaTrabajo(m.trabajo,j.d?.[0],j.d?.[1],2))return {t,ok:false,opId,codigo:'lejos',estado:resumen(c)}
  if(!Number.isFinite(c.saldo)||c.saldo<tarifa.precio)return {t,ok:false,opId,codigo:'sin_saldo',estado:resumen(c)}
  const anterior=Number(c.licenciasTrabajo?.[m.trabajo])||0
  const hasta=Math.max(ahora,anterior)+tarifa.dias*24*3600*1000
  c.saldo-=tarifa.precio
  c.licenciasTrabajo={...(c.licenciasTrabajo||{}),[m.trabajo]:hasta}
  c.actualizado=new Date(ahora).toISOString()
  const resp={t,ok:true,opId,trabajo:m.trabajo,dias:tarifa.dias,precio:tarifa.precio,hasta,estado:resumen(c)}
  c.txRecientes[opId]={r:resp,t:ahora}
  // Списание и выдача лицензии сохраняются одной записью аккаунта.
  await this.guardarCuenta(c)
  return resp
 }

 async comprarCamion(j,m){
  const t='cuenta_camion'
  const opId=opIdValido(m?.opId)?m.opId:''
  if(!opId)return {t,ok:false,codigo:'op_invalida'}
  if(!j?.cuentaAuth||!j.apodoNorm)return {t,ok:false,opId,codigo:'no_autenticado'}
  const precio=precioCamion(m.camion)
  if(!precio)return {t,ok:false,opId,codigo:'camion_invalido'}
  const trabajo=m.trabajo==='dalnoboi'&&m.camion==='semi'?'dalnoboi':m.trabajo==='carga'?'carga':null
  if(!trabajo)return {t,ok:false,opId,codigo:'trabajo_invalido'}
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t,ok:false,opId,codigo:'no_encontrada'}
  const ahora=this.ahora()
  c.txRecientes=limpiarTx(c.txRecientes,ahora)
  const previo=Object.prototype.hasOwnProperty.call(c.txRecientes,opId)?c.txRecientes[opId]:null
  if(previo){
   const r=previo.r
   if(r?.t!==t||r.camion!==m.camion)return {t,ok:false,opId,codigo:'op_invalida',estado:resumen(c)}
   return {...r,estado:resumen(c)}
  }
  const camiones=Array.isArray(c.carga?.camiones)?c.carga.camiones:[]
  if(camiones.includes(m.camion))return {t,ok:false,opId,codigo:'ya_tiene',estado:resumen(c)}
  if(!enPuntoLicenciaTrabajo(trabajo,j.d?.[0],j.d?.[1],2))return {t,ok:false,opId,codigo:'lejos',estado:resumen(c)}
  if(j.dueno!==true&&!((Number(c.licenciasTrabajo?.[trabajo])||0)>ahora))return {t,ok:false,opId,codigo:'sin_licencia_trabajo',estado:resumen(c)}
  if(!Number.isFinite(c.saldo)||c.saldo<precio)return {t,ok:false,opId,codigo:'sin_saldo',estado:resumen(c)}
  c.saldo-=precio
  c.carga={...(c.carga||{}),camiones:[...camiones,m.camion]}
  c.actualizado=new Date(ahora).toISOString()
  const resp={t,ok:true,opId,camion:m.camion,precio,estado:resumen(c)}
  c.txRecientes[opId]={r:resp,t:ahora}
  await this.guardarCuenta(c)
  return resp
 }

 async transferirLicenciaJugador({vendedorApodoNorm,compradorApodoNorm,jefeApodoNorm='',precio,comisionVendedorPct=0.10,comisionJefePct=0,opId}){
  return this.encolar(async()=>{
   if(!opIdValido(opId))return {ok:false,codigo:'op_invalida'}
   if(!vendedorApodoNorm||!compradorApodoNorm||vendedorApodoNorm===compradorApodoNorm)return {ok:false,codigo:'auto_venta'}
   const monto=Math.floor(Number(precio))
   if(!Number.isSafeInteger(monto)||monto<=0)return {ok:false,codigo:'precio_invalido'}
   const hayJefeExtra=!!(jefeApodoNorm&&jefeApodoNorm!==vendedorApodoNorm&&jefeApodoNorm!==compradorApodoNorm&&comisionJefePct>0)
   const [comprador,vendedor,jefe]=await Promise.all([
    this.leerCuenta(compradorApodoNorm),
    this.leerCuenta(vendedorApodoNorm),
    hayJefeExtra?this.leerCuenta(jefeApodoNorm):Promise.resolve(null),
   ])
   if(!comprador||!vendedor)return {ok:false,codigo:'no_encontrada'}
   const ahora=this.ahora()
   comprador.txRecientes=limpiarTx(comprador.txRecientes,ahora)
   if(comprador.txRecientes[opId])return comprador.txRecientes[opId].r
   if(comprador.licencia)return {ok:false,codigo:'ya_tiene'}
   if(comprador.saldo<monto)return {ok:false,codigo:'sin_saldo'}
   const comision=Math.round(monto*comisionVendedorPct)
   const comisionJefe=jefe?Math.round(monto*comisionJefePct):0
   const ahoraIso=new Date(ahora).toISOString()
   comprador.saldo-=monto
   comprador.licencia=true
   comprador.licenciaFecha=ahoraIso
   comprador.actualizado=ahoraIso
   vendedor.saldo=Math.min(MAX_SALDO,vendedor.saldo+comision)
   vendedor.actualizado=ahoraIso
   if(jefe){
    jefe.saldo=Math.min(MAX_SALDO,jefe.saldo+comisionJefe)
    jefe.actualizado=ahoraIso
   }
   const resp={
    ok:true,precio:monto,comision,comisionJefe,
    comprador:resumen(comprador),vendedor:resumen(vendedor),
    ...(jefe?{jefe:resumen(jefe)}:{}),
   }
   comprador.txRecientes[opId]={r:resp,t:ahora}
   const lote={
    [this.claveCuenta(comprador.apodoNorm)]:comprador,
    [this.claveCuenta(vendedor.apodoNorm)]:vendedor,
   }
   if(jefe)lote[this.claveCuenta(jefe.apodoNorm)]=jefe
   await this.almacen.put(lote)
   return resp
  })
 }

 manejar(j,m,mandar){
  return this.encolar(async()=>{
   if(j.expulsado)return
   let resp=null
   if(m.t==='cuenta_auth')resp=await this.autenticar(j,m)
   else if(m.t==='cuenta_estado')resp=await this.estadoCuenta(j)
   else if(m.t==='cuenta_mov')resp=await this.movimiento(j,m)
   else if(m.t==='cuenta_licencia_examen')resp=await this.otorgarLicenciaExamen(j,m)
   else if(m.t==='cuenta_camion'){
    try{resp=await this.comprarCamion(j,m)}
    catch{resp={t:'cuenta_camion',ok:false,opId:m.opId,codigo:'error'}}
   }
   else if(m.t==='cuenta_licencia_trabajo'){
    try{resp=await this.comprarLicenciaTrabajo(j,m)}
    catch{resp={t:'cuenta_licencia_trabajo',ok:false,opId:m.opId,codigo:'error'}}
   }
   if(resp&&!j.expulsado){
    // Повтор старой операции может вернуть прежний снимок: лицензии всегда берём текущие.
    if(resp.estado&&j.cuentaAuth&&j.apodoNorm&&(m.t==='cuenta_mov'||m.t==='cuenta_licencia_examen')){
     const actual=await this.leerCuenta(j.apodoNorm)
     if(actual)resp={...resp,estado:{...resp.estado,licenciasTrabajo:{...(actual.licenciasTrabajo||{})},...(actual.carga?{carga:{camiones:[...(actual.carga.camiones||[])]}}:{})}}
    }
    mandar(j,JSON.stringify({...resp,ahoraServidor:this.ahora()}))
   }
  })
 }
}
