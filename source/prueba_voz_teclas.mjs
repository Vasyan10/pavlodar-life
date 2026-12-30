// Voz: pulsar para hablar en escritorio, botón de silencio en pantallas táctiles y silencio por jugador.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const modo=process.argv[2]
if(!modo){
 for(const m of ['escritorio','tactil']){
  const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),m],{encoding:'utf8'})
  assert.equal(r.status,0,r.stdout+r.stderr)
 }
 console.log('OK prueba_voz_teclas')
}else{
 const eventos=()=>{
  const ls={}
  return {
   addEventListener(t,f){(ls[t]??=[]).push(f)},
   dispatch(t,e={}){for(const f of ls[t]||[])f(e);return e}
  }
 }
 const todos=[]
 class El{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.hidden=false;this.dataset={};this.textContent='';this.partes={};this.attrs={};this.classList={toggle(){},add(){}};Object.assign(this,eventos())}
  set innerHTML(v){
   this.partes={}
   for(const m of v.matchAll(/<(\w+)[^>]*class="([^"]+)"/g))this.partes['.'+m[2].split(' ')[0]]=new El(m[1])
   this.partes.button=new El('button')
   this.partes.small=new El('small')
  }
  querySelector(s){return this.partes[s]??(this.partes[s]=new El())}
  appendChild(c){this.children.push(c);return c}
  prepend(c){this.appendChild(c)}
  after(c){this.siguiente=c}
  setAttribute(k,v){this.attrs[k]=v}
  matches(){return ['INPUT','TEXTAREA','SELECT'].includes(this.tagName)}
  closest(){return null}
  remove(){}
  play(){return Promise.resolve()}
 }
 const globalEl=new Map()
 const abierto=new Set()
 const doc=Object.assign(eventos(),{
  head:new El(),body:new El(),activeElement:null,hidden:false,
  createElement(t){const e=new El(t);todos.push(e);return e},
  getElementById(id){return globalEl.get(id)||null},
  querySelector(s){for(const x of abierto)if(s.includes(x))return {};return null}
 })
 doc.body.tagName='BODY'
 globalEl.set('panel',new El('article'))
 const win=eventos()
 Object.assign(globalThis,{
  HTMLElement:El,document:doc,window:win,
 })
 globalThis.matchMedia=q=>({matches:modo==='tactil'?!q.includes('fine'):q.includes('fine')})
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  userAgent:modo==='tactil'?'Android':'Windows',
  mediaDevices:{getUserMedia:async()=>{micro++;return flujo}}
 }})
 let micro=0
 const pista={enabled:true,stop(){} }
 const flujo={getAudioTracks:()=>[pista],getTracks:()=>[pista]}
 const pcs=[]
 globalThis.RTCPeerConnection=class{
  constructor(){pcs.push(this);this.connectionState='new';this.signalingState='stable'}
  addTrack(){}addTransceiver(){}close(){}
  async createOffer(){return{type:'offer'}}
  async setLocalDescription(d){this.localDescription={sdp:'v=0'}}
  async setRemoteDescription(){}
 }
 globalThis.location={search:''}
 const {crearVoz,TECLA_VOZ}=await import('../dist/voz.js')
 assert.equal(TECLA_VOZ,'N')
 const hud=new El('div'),v=crearVoz({hud}),caja=hud.children[0]
 const q=s=>caja.querySelector(s)
 const otros=new Map([['b',{listo:true,nombre:'Amigo',ahora:{x:1,z:0}}]])
 const tick=()=>new Promise(r=>setTimeout(r,5))
 const key=(t,target=doc.body,extra={})=>win.dispatch(t,{code:'KeyN',key:'n',target,repeat:false,preventDefault(){this.defaultPrevented=true},...extra})
 v.actualizar('a',{x:0,z:0},otros,()=>{})
 assert.equal(micro,0)

 if(modo==='escritorio'){
  assert.match(q('.vozPrincipal').textContent,/\[N\]/)
  key('keydown',new El('input'));key('keydown',new El('textarea'))
  await tick();assert.equal(micro,0,'Escribir no enciende la voz')
  q('.vozPrincipal').onclick();await tick()
  assert.equal(v.estado().activo,true)
  assert.equal(pista.enabled,false,'Sin pulsar no transmite')
  assert.equal(q('.vozMudo').hidden,true)
  assert.match(q('.vozPulsar').textContent,/N/)
  key('keydown');assert.equal(pista.enabled,true)
  key('keydown',doc.body,{repeat:true});assert.equal(pista.enabled,true)
  key('keyup',new El('input'));assert.equal(pista.enabled,false,'Soltar corta incluso dentro de un campo')
  key('keydown');win.dispatch('blur');assert.equal(pista.enabled,false)
  key('keydown');v.soltarHabla();assert.equal(pista.enabled,false)
  abierto.add('#chat form')
  key('keydown');assert.equal(pista.enabled,false,'El chat ignora la tecla')
  abierto.clear()
  abierto.add('#help')
  key('keydown');assert.equal(pista.enabled,false,'La pausa ignora la tecla')
  abierto.clear()

  v.recibir({t:'voz',de:'b',on:1})
  v.recibir({t:'vs',de:'b',d:{k:'o',sdp:'v=0'}});await tick()
  const pc=pcs.at(-1)
  assert.ok(pc)
  v.alternarSilencio('b','Amigo')
  pc.ontrack({streams:[{getAudioTracks:()=>[{}]}],track:{}})
  const audios=q('.vozAudios')
  assert.equal(audios.children[0].muted,true)
  assert.equal(v.silenciado('nuevo','Amigo'),true,'El silencio se conserva si el jugador vuelve')
  v.alternarSilencio('b','Amigo')
  assert.equal(audios.children[0].muted,false)

  const pausa=todos.find(e=>e.id==='vozPausa')
  assert.equal(pausa.hidden,false)
  pausa.querySelector('button').onclick()
  assert.equal(v.estado().activo,false)
  pausa.querySelector('button').onclick();await tick()
  assert.equal(v.estado().activo,true)
  assert.equal(pista.enabled,false)
 }else{
  assert.equal(q('.vozPrincipal').textContent.includes('[N]'),false)
  q('.vozPrincipal').onclick();await tick()
  assert.equal(pista.enabled,true)
  assert.equal(q('.vozMudo').hidden,false)
  q('.vozMudo').onclick();assert.equal(pista.enabled,false)
  win.dispatch('blur');assert.equal(pista.enabled,false)
  q('.vozMudo').onclick();assert.equal(pista.enabled,true)
  win.dispatch('blur');v.soltarHabla();assert.equal(pista.enabled,true,'En táctil se conserva el micrófono abierto')
 }
}
