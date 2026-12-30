// Módulo de cuentas locales con interfaz asíncrona separable para futuro servidor.
// Nunca guarda ni registra contraseñas: sólo sal aleatoria + hash PBKDF2-SHA-256 (Web Crypto).

import {
 activarCuenta,congelarCuenta,detectarLegado,migrarLegadoACuenta,
 escribirAtomico,leerAtomico,probarAlmacen,clasificarErrorAlmacen
} from './almacenCuenta.js'

export const ITERACIONES_PBKDF2=600000
export const CLAVE_REGISTRO='pavlodar.cuentas.v1'
export const CLAVE_SESION='pavlodar.sesion.v1'

// Normalización Unicode NFC + minúsculas para unicidad de apodo sin importar mayúsculas
// (admite letras rusas, kazajas y latinas).
export function normalizarApodo(apodo){
 return String(apodo??'').trim().normalize('NFC').toLowerCase()
}

export function validarApodo(apodo){
 const limpio=String(apodo??'').trim().normalize('NFC')
 if(limpio.length<3||limpio.length>20)return {ok:false,codigo:'apodo_longitud'}
 if(!/^[\p{L}\p{N}_-]+$/u.test(limpio)||!/[\p{L}\p{N}]/u.test(limpio))return {ok:false,codigo:'apodo_caracteres'}
 return {ok:true,valor:limpio,norm:normalizarApodo(limpio)}
}

export function validarNombre(valor){
 const limpio=String(valor??'').trim().normalize('NFC').replace(/\s+/g,' ')
 if(limpio.length<1||limpio.length>40)return {ok:false,codigo:'nombre_longitud'}
 if(!/^[\p{L}\s'-]+$/u.test(limpio)||!/\p{L}/u.test(limpio))return {ok:false,codigo:'nombre_caracteres'}
 return {ok:true,valor:limpio}
}

export function validarClave(clave){
 if(typeof clave!=='string'||clave.length<8||clave.length>128)return {ok:false,codigo:'clave_corta'}
 if(!/\p{L}/u.test(clave)||!/\p{N}/u.test(clave))return {ok:false,codigo:'clave_debil'}
 return {ok:true}
}

// Nunca expone nombre ni apellido a otros jugadores ni al multijugador.
export function perfilPublico(perfil){
 if(!perfil)return null
 return {id:perfil.id,apodo:perfil.apodo}
}

function bytesAHex(u8){
 let s=''
 for(let i=0;i<u8.length;i++)s+=u8[i].toString(16).padStart(2,'0')
 return s
}

function hexABytes(hex){
 const n=hex.length>>1,u8=new Uint8Array(n)
 for(let i=0;i<n;i++)u8[i]=parseInt(hex.slice(i*2,i*2+2),16)
 return u8
}

function compararConstante(a,b){
 if(a.length!==b.length)return false
 let diff=0
 for(let i=0;i<a.length;i++)diff|=a[i]^b[i]
 return diff===0
}

function generarId(cryptoApi){
 if(typeof cryptoApi?.randomUUID==='function')return cryptoApi.randomUUID()
 const b=new Uint8Array(16)
 cryptoApi.getRandomValues(b)
 return bytesAHex(b)
}

async function derivarHash(clave,salBytes,iteraciones,cryptoApi){
 if(!cryptoApi?.subtle)throw new Error('sin_webcrypto')
 const enc=new TextEncoder()
 const llave=await cryptoApi.subtle.importKey('raw',enc.encode(clave),'PBKDF2',false,['deriveBits'])
 const bits=await cryptoApi.subtle.deriveBits(
  {name:'PBKDF2',salt:salBytes,iterations:iteraciones,hash:'SHA-256'},
  llave,
  256
 )
 return new Uint8Array(bits)
}

export function crearServicioCuentas({
 local=null,
 sesion=null,
 cryptoApi=globalThis.crypto,
 iteraciones=ITERACIONES_PBKDF2,
 esperar=ms=>new Promise(r=>setTimeout(r,ms))
}={}){
 const getLocal=()=>local!==null?local:(()=>{try{return globalThis.localStorage||null}catch{return null}})()
 const getSesion=()=>sesion!==null?sesion:(()=>{try{return globalThis.sessionStorage||null}catch{return null}})()

 let fallosSeguidos=0
 let bloqueadoHasta=0

 function leerRegistro(){
  const ls=getLocal()
  const reg=leerAtomico(CLAVE_REGISTRO,ls)
  return reg&&Array.isArray(reg.cuentas)?reg:{version:1,cuentas:[]}
 }

 function guardarRegistro(reg){
  return escribirAtomico(CLAVE_REGISTRO,reg,getLocal())
 }

 function aPerfil(cuenta,recordar=false){
  return {id:cuenta.id,apodo:cuenta.apodo,nombre:cuenta.nombre,apellido:cuenta.apellido,recordar:!!recordar}
 }

 function guardarSesion(cuentaId,recordar){
  const token=generarId(cryptoApi)
  const payload=JSON.stringify({cuentaId,token,recordar:!!recordar,actualizado:Date.now()})
  const ss=getSesion(),ls=getLocal()
  try{ss?.setItem(CLAVE_SESION,payload)}catch{}
  if(recordar){
   try{ls?.setItem(CLAVE_SESION,payload)}catch(e){return {ok:false,codigo:clasificarErrorAlmacen(e)}}
  }else{
   try{ls?.removeItem(CLAVE_SESION)}catch{}
  }
  return {ok:true}
 }

 function leerSesionGuardada(){
  const ss=getSesion(),ls=getLocal()
  for(const [st,rec] of [[ss,false],[ls,true]]){
   if(!st)continue
   try{
    const raw=st.getItem(CLAVE_SESION)
    if(!raw)continue
    const d=JSON.parse(raw)
    if(d&&typeof d.cuentaId==='string'&&typeof d.token==='string')return {cuentaId:d.cuentaId,recordar:rec||!!d.recordar}
   }catch{}
  }
  return null
 }

 return {
  probarAlmacen:()=>probarAlmacen(getLocal()),
  hayLegado:()=>detectarLegado(getLocal()).hay,
  tieneCuentas:()=>leerRegistro().cuentas.length>0,
  perfilPublico,

  async sesionActual(){
   const s=leerSesionGuardada()
   if(!s)return null
   const reg=leerRegistro()
   const cuenta=reg.cuentas.find(c=>c.id===s.cuentaId)
   if(!cuenta)return null
   const act=activarCuenta(cuenta.id,cuenta.apodo,getLocal())
   if(!act.ok)return null
   // Refrescar en sessionStorage para fijar la cuenta de esta pestaña.
   try{
    const ss=getSesion()
    if(ss&&!ss.getItem(CLAVE_SESION)){
     ss.setItem(CLAVE_SESION,JSON.stringify({cuentaId:cuenta.id,token:generarId(cryptoApi),recordar:s.recordar,actualizado:Date.now()}))
    }
   }catch{}
   return aPerfil(cuenta,s.recordar)
  },

  async registrar({apodo,nombre,apellido,clave,recordar=false}={}){
   const ls=getLocal()
   const prueba=probarAlmacen(ls)
   if(!prueba.ok)return {ok:false,codigo:prueba.codigo}
   if(!cryptoApi?.subtle)return {ok:false,codigo:'sin_webcrypto'}

   const vApodo=validarApodo(apodo)
   if(!vApodo.ok)return {ok:false,codigo:vApodo.codigo,campo:'apodo'}
   const vNombre=validarNombre(nombre)
   if(!vNombre.ok)return {ok:false,codigo:vNombre.codigo,campo:'nombre'}
   const vApellido=validarNombre(apellido)
   if(!vApellido.ok)return {ok:false,codigo:vApellido.codigo,campo:'apellido'}
   const vClave=validarClave(clave)
   if(!vClave.ok)return {ok:false,codigo:vClave.codigo,campo:'clave'}

   const reg=leerRegistro()
   if(reg.cuentas.some(c=>c.apodoNorm===vApodo.norm)){
    return {ok:false,codigo:'apodo_ocupado',campo:'apodo'}
   }

   const salBytes=new Uint8Array(16)
   cryptoApi.getRandomValues(salBytes)
   const hashBytes=await derivarHash(clave,salBytes,iteraciones,cryptoApi)

   const nueva={
    id:generarId(cryptoApi),
    apodo:vApodo.valor,
    apodoNorm:vApodo.norm,
    nombre:vNombre.valor,
    apellido:vApellido.valor,
    algoritmo:'PBKDF2-SHA-256',
    iteraciones,
    sal:bytesAHex(salBytes),
    hash:bytesAHex(hashBytes),
    creadoEn:new Date().toISOString()
   }

   // Primero preparar guardado (y migración si es la primera cuenta) antes de publicar la cuenta.
   const mig=migrarLegadoACuenta(nueva.id,ls)
   if(!mig.ok)return {ok:false,codigo:mig.codigo}

   const gReg=guardarRegistro({version:1,cuentas:[...reg.cuentas,nueva]})
   if(!gReg.ok){
    if(mig.migrado||mig.motivo==='sin_datos'){try{ls.removeItem('pavlodar.migracion.legado.v1')}catch{}}
    return {ok:false,codigo:gReg.codigo}
   }

   const act=activarCuenta(nueva.id,nueva.apodo,ls)
   if(!act.ok)return {ok:false,codigo:act.codigo}

   const gSes=guardarSesion(nueva.id,recordar)
   if(!gSes.ok)return {ok:false,codigo:gSes.codigo}

   fallosSeguidos=0
   bloqueadoHasta=0
   return {ok:true,perfil:aPerfil(nueva,recordar),migrado:!!mig.migrado}
  },

  async iniciarSesion({apodo,clave,recordar=false}={}){
   const ls=getLocal()
   const prueba=probarAlmacen(ls)
   if(!prueba.ok)return {ok:false,codigo:prueba.codigo}
   if(!cryptoApi?.subtle)return {ok:false,codigo:'sin_webcrypto'}

   const ahora=Date.now()
   if(ahora<bloqueadoHasta){
    return {ok:false,codigo:'espera',esperaMs:bloqueadoHasta-ahora}
   }

   const norm=normalizarApodo(apodo)
   if(!norm||typeof clave!=='string'||!clave){
    return {ok:false,codigo:'credenciales'}
   }

   const reg=leerRegistro()
   const cuenta=reg.cuentas.find(c=>c.apodoNorm===norm)

   let coincide=false
   if(cuenta&&cuenta.sal&&cuenta.hash&&Number.isInteger(cuenta.iteraciones)&&cuenta.iteraciones>0){
    const calc=await derivarHash(clave,hexABytes(cuenta.sal),cuenta.iteraciones,cryptoApi)
    coincide=compararConstante(calc,hexABytes(cuenta.hash))
   }else{
    // Derivación ficticia para mantener forma y tiempo similares cuando el apodo no existe.
    const salFalsa=new Uint8Array(16)
    await derivarHash(clave,salFalsa,iteraciones,cryptoApi)
    coincide=false
   }

   if(!coincide){
    fallosSeguidos++
    // Pequeña espera progresiva local tras fallos repetidos (fricción de interfaz, no seguridad real).
    const esperaMs=fallosSeguidos>=3?Math.min(8000,400*(2**(fallosSeguidos-3))):0
    if(esperaMs>0){
     bloqueadoHasta=Date.now()+esperaMs
     await esperar(esperaMs)
     bloqueadoHasta=0
    }
    return {ok:false,codigo:'credenciales',esperaMs}
   }

   fallosSeguidos=0
   bloqueadoHasta=0
   const act=activarCuenta(cuenta.id,cuenta.apodo,ls)
   if(!act.ok)return {ok:false,codigo:act.codigo}
   const gSes=guardarSesion(cuenta.id,recordar)
   if(!gSes.ok)return {ok:false,codigo:gSes.codigo}
   return {ok:true,perfil:aPerfil(cuenta,recordar)}
  },

  async cerrarSesion(){
   const actual=leerSesionGuardada()
   // Congelar escrituras antes de limpiar la sesión para impedir escrituras tardías.
   congelarCuenta()
   const ss=getSesion(),ls=getLocal()
   try{ss?.removeItem(CLAVE_SESION)}catch{}
   try{
    if(ls){
     const raw=ls.getItem(CLAVE_SESION)
     if(raw){
      const d=JSON.parse(raw)
      if(!actual||d?.cuentaId===actual.cuentaId)ls.removeItem(CLAVE_SESION)
     }
    }
   }catch{}
  }
 }
}

export const cuentas=crearServicioCuentas()
