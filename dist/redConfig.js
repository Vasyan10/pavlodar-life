// Configuración única del servidor en línea de Pavlodar Life (Cloudflare Workers + Durable Objects).
// Dirección del servidor desplegado; si está vacía, el cliente no se conecta. En pruebas locales se admite ?servidor=ws://127.0.0.1:8787 (sólo localhost).
import {esPavlodar,PAVLODAR} from './pavlodarMundo.js'

export const SERVIDOR_ONLINE='wss://pavlodar-life-online.pages.dev'
export const SERVIDOR_RESERVA='wss://pavlodar-life-online.vasavirimeev.workers.dev'
export const SALA_PAVLODAR='pavlodar'
export const MAX_NOMBRE=20

export function resolverServidor(base=SERVIDOR_ONLINE,search=globalThis.location?.search||''){
 const params=new URLSearchParams(search)
 const local=params.get('servidor')?.trim()
 if(local){
  try{
   const u=new URL(local)
   if((u.protocol==='ws:'||u.protocol==='wss:')&&(u.hostname==='localhost'||u.hostname==='127.0.0.1'||u.hostname==='[::1]')){
    return u.origin
   }
  }catch{}
 }
 return String(base||'').trim().replace(/\/+$/,'')
}

// Tras un fallo se alterna entre la dirección principal y la de reserva.
// Una prueba con ?servidor= local usa únicamente ese servidor.
export function servidoresDisponibles(base=SERVIDOR_ONLINE,search=globalThis.location?.search||''){
 const principal=resolverServidor(base,search)
 if(!principal)return []
 const local=resolverServidor('',search)
 if(local||base!==SERVIDOR_ONLINE||!SERVIDOR_RESERVA)return [principal]
 return [principal,SERVIDOR_RESERVA]
}

export function coordenadasValidas(x,z,pavlodar=esPavlodar){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false
 if(pavlodar){
  const [minX,minZ,maxX,maxZ]=PAVLODAR.bounds
  return x>=minX-2000&&x<=maxX+2000&&z>=minZ-2000&&z<=maxZ+2000
 }
 return Math.abs(x)<=15500&&Math.abs(z)<=25000
}

// Las pruebas automatizadas locales no deben llenar el servidor público.
// ?servidor= sólo habilita la conexión automática si apunta a un servidor local válido.
export function autoConexionPermitida(loc=globalThis.location,nav=globalThis.navigator){
 if(!loc)return false
 const params=new URLSearchParams(loc.search||'')
 if(params.get('servidor')?.trim()&&resolverServidor('',loc.search||''))return true
 if(params.has('prueba')||params.get('pruebas')==='1')return false
 const host=String(loc.hostname||'').toLowerCase()
 const local=host==='localhost'||host.endsWith('.localhost')||host==='[::1]'||host==='::1'||/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
 const automatico=!!nav?.webdriver||/headless|phantomjs/i.test(String(nav?.userAgent||''))
 return !(local&&automatico)
}
