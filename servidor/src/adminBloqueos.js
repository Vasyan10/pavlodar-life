// Вкладка «Блокировки»: сервер. Временный и постоянный бан, снятие, проверка игрока.
import {normalizarApodo} from './economia.js'
import {buscarJugadorAdmin,idPublicoApodo,jugadoresEnLinea} from './adminLideres.js'

const MAX_MOTIVO=160

function activo(b,ahora){
 if(!b)return false
 if(b.hasta==null)return true
 return ahora<b.hasta
}

export async function bloqueoActivo(admin,j){
 const bans=await admin.leerBans()
 const claves=[normalizarApodo(j.nombre),admin.claveBan(j)]
 const ahora=admin.mesa.ahora()
 let cambio=false
 for(const c of claves){
  const b=bans[c]
  if(!b)continue
  if(!activo(b,ahora)){delete bans[c];cambio=true;continue}
  if(cambio)await admin.guardarBans()
  return b
 }
 if(cambio)await admin.guardarBans()
 return null
}

function vista(clave,b,mesa,todos){
 const ahora=mesa.ahora()
 const vivo=jugadoresEnLinea(mesa,todos).find(j=>normalizarApodo(j.nombre)===clave||normalizarApodo(j.apodoNorm)===clave)
 return {
  jugador:b.nombre||vivo?.nombre||clave,
  id:idPublicoApodo(clave),
  motivo:b.motivo||'',
  desde:b.t||0,
  hasta:b.hasta??null,
  permanente:b.hasta==null,
  por:b.por||'',
  estado:activo(b,ahora)?'activo':'истёк',
  clave,
 }
}

export async function manejarBloqueos(admin,j,m,todos){
 const mesa=admin.mesa
 const fallo=codigo=>({ok:false,codigo})
 if(m.op==='bloqueos_estado'){
  const bans=await admin.leerBans()
  const ahora=mesa.ahora()
  let cambio=false
  for(const [k,b] of Object.entries(bans))if(!activo(b,ahora)){delete bans[k];cambio=true}
  if(cambio)await admin.guardarBans()
  const q=String(m.q??'').trim()
  const nq=normalizarApodo(q)
  let lista=Object.entries(bans).map(([k,b])=>vista(k,b,mesa,todos))
  if(q)lista=lista.filter(b=>normalizarApodo(b.jugador).includes(nq)||b.id===q||normalizarApodo(b.motivo).includes(nq))
  lista.sort((a,b)=>(b.desde||0)-(a.desde||0))
  const por=Math.min(20,Math.max(1,Number.isSafeInteger(m.porPagina)?m.porPagina:8))
  const paginas=Math.max(1,Math.ceil(lista.length/por))
  const pagina=Math.min(paginas,Math.max(1,Number.isSafeInteger(m.pagina)?m.pagina:1))
  return {ok:true,bloqueos:lista.slice((pagina-1)*por,pagina*por),pagina,paginas,total:lista.length}
 }
 if(m.op==='bloqueos_comprobar'){
  const p=await buscarJugadorAdmin(mesa,todos,m.jugador??m.apodo)
  if(!p)return fallo('sin_jugador')
  return {ok:true,jugador:{nombre:p.nombre,id:idPublicoApodo(p.apodo),enLinea:p.enLinea}}
 }
 if(m.op==='bloqueos_poner'){
  const p=await buscarJugadorAdmin(mesa,todos,m.jugador??m.apodo)
  if(!p)return fallo('sin_jugador')
  if(p.apodo===mesa.apodoDueno||p.jugador?.dueno)return fallo('mismo_jugador')
  const motivo=typeof m.motivo==='string'?m.motivo.replace(/[\u0000-\u001f\u007f]/g,' ').trim():''
  if(!motivo||motivo.length>MAX_MOTIVO)return fallo('motivo_invalido')
  const permanente=m.permanente===true
  let hasta=null
  if(!permanente){
   if(Number.isSafeInteger(m.minutos)&&m.minutos>0&&m.minutos<=525600)hasta=mesa.ahora()+m.minutos*60000
   else if(Number.isSafeInteger(m.hasta)&&m.hasta>mesa.ahora())hasta=m.hasta
   else return fallo('plazo_invalido')
  }
  const bans=await admin.leerBans()
  bans[p.apodo]={nombre:p.nombre,t:mesa.ahora(),motivo,hasta,por:j.nombre,id:idPublicoApodo(p.apodo)}
  await admin.guardarBans()
  for(const x of jugadoresEnLinea(mesa,todos)){
   if(normalizarApodo(x.nombre)===p.apodo||admin.claveBan(x)===p.apodo)admin.expulsar(x,todos,'ban')
  }
  return {ok:true,bloqueo:vista(p.apodo,bans[p.apodo],mesa,todos)}
 }
 if(m.op==='bloqueos_quitar'){
  const consulta=m.jugador??m.apodo??m.clave
  const bans=await admin.leerBans()
  let clave=normalizarApodo(consulta)
  if(!bans[clave]){
   const hallado=Object.entries(bans).find(([k,b])=>(b.id&&b.id===String(consulta??'').trim())||idPublicoApodo(k)===String(consulta??'').trim())
   if(hallado)clave=hallado[0]
  }
  if(!clave||!bans[clave])return fallo('no_baneado')
  delete bans[clave]
  await admin.guardarBans()
  return {ok:true}
 }
 return null
}

export const OPS_BLOQUEOS=new Set(['bloqueos_estado','bloqueos_comprobar','bloqueos_poner','bloqueos_quitar'])

import {registrarAccionAdmin} from './adminRegistro.js'
for(const op of OPS_BLOQUEOS){
 registrarAccionAdmin(op, async ctx=>{
  const r=await manejarBloqueos(ctx.admin,ctx.j,ctx.m,ctx.todos)
  return r||{ok:false,codigo:'accion_invalida'}
 })
}
