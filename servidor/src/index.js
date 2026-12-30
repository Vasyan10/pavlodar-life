// Adapted from Bogotown (https://github.com/juliannunezbarrero/bogotown)
// Copyright (c) 2026 Julián Núñez and Bogotown contributors — MIT License
//
// Cloudflare Workers + SQLite-backed Durable Object adapter for Pavlodar Life.
// One shared city room (SALA_PAVLODAR), pinned with locationHint 'eeur'.
// Never writes player positions to Durable Object storage.
import {DurableObject} from 'cloudflare:workers'
import {CUPO,Mesa,SALA_PAVLODAR,deCasa} from './plaza.js'

export class Plaza extends DurableObject{
 constructor(ctx,env){super(ctx,env);this.mesa=new Mesa(undefined,undefined,{codigoDueno:env?.OWNER_CAR_CODE||'',almacen:ctx.storage})}
 async fetch(request){
  if(request.headers.get('Upgrade')!=='websocket')return new Response('Se espera WebSocket',{status:426})
  const activos=this.ctx.getWebSockets().filter(w=>!w.deserializeAttachment()?.expulsado)
  if(activos.length>=CUPO){
   const mudo=this.mesa.mudo(activos)
   if(!mudo)return new Response('Sala llena',{status:403})
   this.salir(mudo)
  }
  const [cliente,servidor]=Object.values(new WebSocketPair())
  this.ctx.acceptWebSocket(servidor)
  this.mesa.sumar(servidor,this.ctx.getWebSockets())
  return new Response(null,{status:101,webSocket:cliente})
 }
 async webSocketMessage(ws,texto){
  const r=this.mesa.recibir(ws,texto,this.ctx.getWebSockets())
  await this.mesa.esperar()
  if(r===false)try{ws.close(1008,'Demasiados mensajes')}catch{}
 }
 webSocketClose(ws){this.salir(ws)}
 webSocketError(ws){this.salir(ws)}
 salir(ws){
  this.mesa.salir(ws,this.ctx.getWebSockets())
  try{ws.close()}catch{}
 }
}

export default{
 async fetch(request,env){
  const url=new URL(request.url)
  const origin=request.headers.get('Origin')
  if(url.pathname==='/'||url.pathname==='/health'){
   const headers={'content-type':'application/json; charset=utf-8'}
   if(deCasa(origin))headers['access-control-allow-origin']=origin
   return new Response(JSON.stringify({ok:true,service:'pavlodar-life-online',room:SALA_PAVLODAR,cap:CUPO}),{headers})
  }
  const m=url.pathname.match(/^\/plaza\/([\w-]{1,32})$/)
  if(!m||m[1].toLowerCase()!==SALA_PAVLODAR)return new Response('Sala no encontrada',{status:404})
  if(!deCasa(origin))return new Response('Origen no permitido',{status:403})
  const id=env.PLAZAS.idFromName(SALA_PAVLODAR)
  const sala=env.PLAZAS.get(id,{locationHint:'eeur'})
  return sala.fetch(request)
 }
}
