// Configuración única del servidor en línea de Pavlodar Life (Cloudflare Workers + Durable Objects).
// Dirección del servidor desplegado; si está vacía, el cliente no se conecta. En pruebas locales se admite ?servidor=ws://127.0.0.1:8787 (sólo localhost).
import {esPavlodar,PAVLODAR} from './pavlodarMundo.js'

export const SERVIDOR_ONLINE='wss://pavlodar-life-online.vasavirimeev.workers.dev'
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

export function coordenadasValidas(x,z,pavlodar=esPavlodar){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false
 if(pavlodar){
  const [minX,minZ,maxX,maxZ]=PAVLODAR.bounds
  return x>=minX-2000&&x<=maxX+2000&&z>=minZ-2000&&z<=maxZ+2000
 }
 return Math.abs(x)<=15500&&Math.abs(z)<=25000
}
