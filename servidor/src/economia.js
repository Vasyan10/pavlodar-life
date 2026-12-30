// Cuentas, billetera y licencias de conducir en el servidor (Durable Object storage).
// No recibe ni guarda contraseñas: cada cuenta se autentica con un token secreto aleatorio
// cuyo hash SHA-256 se almacena en el servidor y se compara en tiempo constante.
//
// Límites de confianza: los ingresos por trabajos/misiones todavía se calculan en el cliente
// y se reportan al servidor, por lo que aquí se acotan por evento y por ventana de tiempo,
// y la migración única del progreso local tiene un tope máximo.

export const SALDO_INICIAL=50000
export const PRECIO_LICENCIA_NPC=100000
export const MAX_SALDO_MIGRACION=500000
export const MAX_SALDO=50_000_000
export const MAX_INGRESO_EVENTO=25000
export const MAX_INGRESO_MINUTO=60000
export const MAX_EVENTOS_INGRESO_MINUTO=10
export const VENTANA_INGRESO_MS=60_000
export const MAX_GASTO_EVENTO=5_000_000
export const MAX_TX_RECIENTES=30
export const TTL_TX_MS=10*60_000

const PREFIJO_CUENTA='cta:'
const enc=new TextEncoder()

export const TIPOS_MENSAJE=new Set([
 'cuenta_auth',
 'cuenta_estado',
 'cuenta_mov',
 'cuenta_licencia_examen',
 'comprar_licencia_npc',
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
  migrado:!!c.migrado,
  precioLicencia:PRECIO_LICENCIA_NPC,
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
    ingresoVentana:{inicio:ahora,total:0,eventos:0},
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
  if((tipo!=='ingreso'&&tipo!=='gasto')||!Number.isSafeInteger(monto)||monto<=0){
   return {t:'cuenta_mov',ok:false,opId,codigo:'monto_invalido'}
  }
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t:'cuenta_mov',ok:false,opId,codigo:'no_encontrada'}
  const ahora=this.ahora()
  c.txRecientes=limpiarTx(c.txRecientes,ahora)
  if(c.txRecientes[opId])return c.txRecientes[opId].r

  let resp
  if(tipo==='ingreso'){
   if(monto>MAX_INGRESO_EVENTO){
    return {t:'cuenta_mov',ok:false,opId,codigo:'limite_evento',estado:resumen(c)}
   }
   const v=c.ingresoVentana&&ahora-(c.ingresoVentana.inicio||0)<VENTANA_INGRESO_MS
    ?c.ingresoVentana:{inicio:ahora,total:0,eventos:0}
   if(v.total+monto>MAX_INGRESO_MINUTO||v.eventos+1>MAX_EVENTOS_INGRESO_MINUTO){
    return {t:'cuenta_mov',ok:false,opId,codigo:'limite_ritmo',estado:resumen(c)}
   }
   v.total+=monto;v.eventos+=1
   c.ingresoVentana=v
   c.saldo=Math.min(MAX_SALDO,c.saldo+monto)
   c.actualizado=new Date(ahora).toISOString()
   resp={t:'cuenta_mov',ok:true,opId,estado:resumen(c)}
  }else{
   if(monto>MAX_GASTO_EVENTO){
    return {t:'cuenta_mov',ok:false,opId,codigo:'limite_evento',estado:resumen(c)}
   }
   if(c.saldo<monto){
    return {t:'cuenta_mov',ok:false,opId,codigo:'sin_saldo',estado:resumen(c)}
   }
   c.saldo-=monto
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

 async comprarLicenciaNpc(j,m){
  const opId=opIdValido(m?.opId)?m.opId:''
  if(!opId)return {t:'compra_licencia',ok:false,codigo:'op_invalida'}
  if(!j?.cuentaAuth||!j.apodoNorm)return {t:'compra_licencia',ok:false,opId,codigo:'no_autenticado'}
  const c=await this.leerCuenta(j.apodoNorm)
  if(!c)return {t:'compra_licencia',ok:false,opId,codigo:'no_encontrada'}
  const ahora=this.ahora()
  c.txRecientes=limpiarTx(c.txRecientes,ahora)
  if(c.txRecientes[opId])return c.txRecientes[opId].r
  if(c.licencia){
   return {t:'compra_licencia',ok:false,opId,codigo:'ya_tiene',estado:resumen(c)}
  }
  if(c.saldo<PRECIO_LICENCIA_NPC){
   return {t:'compra_licencia',ok:false,opId,codigo:'sin_saldo',estado:resumen(c)}
  }
  c.saldo-=PRECIO_LICENCIA_NPC
  c.licencia=true
  c.licenciaFecha=new Date(ahora).toISOString()
  c.actualizado=c.licenciaFecha
  const resp={t:'compra_licencia',ok:true,opId,precio:PRECIO_LICENCIA_NPC,saldo:c.saldo,estado:resumen(c)}
  c.txRecientes[opId]={r:resp,t:ahora}
  await this.guardarCuenta(c)
  return resp
 }

 async transferirLicenciaJugador({vendedorApodoNorm,compradorApodoNorm,precio,comisionPct=0.10,opId}){
  return this.encolar(async()=>{
   if(!opIdValido(opId))return {ok:false,codigo:'op_invalida'}
   if(!vendedorApodoNorm||!compradorApodoNorm||vendedorApodoNorm===compradorApodoNorm)return {ok:false,codigo:'auto_venta'}
   const monto=Math.floor(Number(precio))
   if(!Number.isSafeInteger(monto)||monto<=0)return {ok:false,codigo:'precio_invalido'}
   const [comprador,vendedor]=await Promise.all([this.leerCuenta(compradorApodoNorm),this.leerCuenta(vendedorApodoNorm)])
   if(!comprador||!vendedor)return {ok:false,codigo:'no_encontrada'}
   const ahora=this.ahora()
   comprador.txRecientes=limpiarTx(comprador.txRecientes,ahora)
   if(comprador.txRecientes[opId])return comprador.txRecientes[opId].r
   if(comprador.licencia)return {ok:false,codigo:'ya_tiene'}
   if(comprador.saldo<monto)return {ok:false,codigo:'sin_saldo'}
   const comision=Math.round(monto*comisionPct)
   const ahoraIso=new Date(ahora).toISOString()
   comprador.saldo-=monto
   comprador.licencia=true
   comprador.licenciaFecha=ahoraIso
   comprador.actualizado=ahoraIso
   vendedor.saldo=Math.min(MAX_SALDO,vendedor.saldo+comision)
   vendedor.actualizado=ahoraIso
   const resp={ok:true,precio:monto,comision,comprador:resumen(comprador),vendedor:resumen(vendedor)}
   comprador.txRecientes[opId]={r:resp,t:ahora}
   // Escritura atómica conjunta de comprador y vendedor en una sola operación de DO storage.
   await this.almacen.put({
    [this.claveCuenta(comprador.apodoNorm)]:comprador,
    [this.claveCuenta(vendedor.apodoNorm)]:vendedor,
   })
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
   else if(m.t==='comprar_licencia_npc')resp=await this.comprarLicenciaNpc(j,m)
   if(resp&&!j.expulsado)mandar(j,JSON.stringify(resp))
  })
 }
}
