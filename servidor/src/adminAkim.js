// Минимальные выборы акима. Админ открывает выборы, игроки голосуют один раз,
// победитель ждёт назначения админом. Полномочий нет.
import {buscarJugadorAdmin,idPublicoApodo,jugadoresEnLinea} from './adminLideres.js'
import {normalizarApodo} from './economia.js'

const CLAVE='admin:akim'

async function leer(mesa){
 const v=await mesa.economia.almacen.get(CLAVE)
 return v&&typeof v==='object'?v:{abierta:false,candidatos:[],votos:{},ganador:null,akim:null}
}
async function guardar(mesa,v){await mesa.economia.almacen.put(CLAVE,v)}

function vista(e){
 const schet={}
 for(const c of Object.values(e.votos||{}))schet[c]=(schet[c]||0)+1
 return {
  ok:true,
  abierta:!!e.abierta,
  candidatos:(e.candidatos||[]).map(c=>({nombre:c.nombre,id:idPublicoApodo(c.apodo),golosov:schet[c.apodo]||0})),
  ganador:e.ganador?{nombre:e.ganador.nombre,id:idPublicoApodo(e.ganador.apodo)}:null,
  akim:e.akim?{nombre:e.akim.nombre,id:idPublicoApodo(e.akim.apodo)}:null,
 }
}

export async function estadoAkim(mesa){return vista(await leer(mesa))}

export async function mensajeAkim(mesa){
 const v=vista(await leer(mesa))
 return {t:'akim',...v}
}

export async function enviarAkim(mesa,j){
 if(!j?.nombre||j.expulsado)return
 mesa.mandar(j,JSON.stringify(await mensajeAkim(mesa)))
}

export async function razoslatAkim(mesa,todos){
 const texto=JSON.stringify(await mensajeAkim(mesa))
 for(const j of jugadoresEnLinea(mesa,todos||[]))mesa.mandar(j,texto)
}

export async function manejarAkimAdmin(mesa,m,todos){
 const fallo=codigo=>({ok:false,codigo})
 const e=await leer(mesa)
 if(m.op==='akim_estado')return vista(e)
 if(m.op==='akim_abrir'){
  const lista=Array.isArray(m.candidatos)?m.candidatos:[]
  const candidatos=[]
  for(const c of lista.slice(0,8)){
   const p=await buscarJugadorAdmin(mesa,todos,c)
   if(!p)return fallo('sin_jugador')
   if(!candidatos.some(x=>x.apodo===p.apodo))candidatos.push({apodo:p.apodo,nombre:p.nombre})
  }
  if(candidatos.length<2)return fallo('malo_kandidatov')
  await guardar(mesa,{abierta:true,candidatos,votos:{},ganador:null,akim:e.akim||null})
  await razoslatAkim(mesa,todos)
  return vista(await leer(mesa))
 }
 if(m.op==='akim_cerrar'){
  if(!e.abierta)return fallo('vybory_zakryty')
  const schet={}
  for(const c of Object.values(e.votos||{}))schet[c]=(schet[c]||0)+1
  let luchshie=[],max=-1
  for(const c of e.candidatos){
   const n=schet[c.apodo]||0
   if(n>max){max=n;luchshie=[c]}
   else if(n===max)luchshie.push(c)
  }
  e.abierta=false
  e.ganador=luchshie.length===1&&max>0?luchshie[0]:null
  await guardar(mesa,e)
  await razoslatAkim(mesa,todos)
  const r=vista(e)
  if(!e.ganador)r.codigo=max<=0?'net_golosov':'nichya'
  return r
 }
 if(m.op==='akim_nombrar'){
  if(!e.ganador)return fallo('net_pobeditelya')
  e.akim=e.ganador
  e.ganador=null
  await guardar(mesa,e)
  return vista(e)
 }
 return null
}

export async function golosAkim(mesa,j,m,todos=[]){
 if(!j?.nombre||j.expulsado)return {t:'akim',ok:false,codigo:'net_igroka'}
 const e=await leer(mesa)
 if(m.op==='sostoyanie')return {t:'akim',...vista(e)}
 if(m.op!=='golos')return {t:'akim',...vista(e),ok:false,codigo:'accion_invalida'}
 if(!e.abierta)return {t:'akim',...vista(e),ok:false,codigo:'vybory_zakryty'}
 const kto=normalizarApodo(j.apodoNorm||j.nombre)
 if(e.votos[kto])return {t:'akim',...vista(e),ok:false,codigo:'uzhe_golosoval',golos:true}
 const p=await buscarJugadorAdmin(mesa,todos,m.kandidat)
 const kand=p&&e.candidatos.find(c=>c.apodo===p.apodo)
 if(!kand){
  const norm=normalizarApodo(m.kandidat)
  const poImeni=e.candidatos.find(c=>c.apodo===norm||idPublicoApodo(c.apodo)===String(m.kandidat||'').trim())
  if(!poImeni)return {t:'akim',...vista(e),ok:false,codigo:'net_kandidata'}
  e.votos[kto]=poImeni.apodo
 }else e.votos[kto]=kand.apodo
 await guardar(mesa,e)
 return {t:'akim',ok:true,golos:true,...vista(e)}
}

export const OPS_AKIM=new Set(['akim_estado','akim_abrir','akim_cerrar','akim_nombrar'])

import {registrarAccionAdmin} from './adminRegistro.js'
for(const op of OPS_AKIM){
 registrarAccionAdmin(op, async ctx=>{
  const r=await manejarAkimAdmin(ctx.mesa,ctx.m,ctx.todos)
  return r||{ok:false,codigo:'accion_invalida'}
 })
}
