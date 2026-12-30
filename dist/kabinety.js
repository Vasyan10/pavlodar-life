// Общий модуль входа и кабинетов для зданий работ в Павлодаре.
// Основа: casaObra.js и схема casaInterior.js (комната над крышей, piso.alojar),
// без переноса на SERVICIOS.casas[0]. Новое здание добавляется записью через registrarKabinet().
import {materiales,Obra,atlas,ACABADO as A} from './casaObra.js'
const {PI,hypot,max,sin,cos}=Math
const pausa=()=>new Promise(r=>setTimeout(r,0))

export const KABINETY=[]

const ANCHO=6.0,FONDO=5.2,ALTO=2.7
const C={
 pared:0xeae5db,techo:0xf3f1eb,zocalo:0x4e3927,puerta:0x6d4a2d,marco:0x593b23,
 piso:0xa78055,aluminio:0xb0b7bc,madera:0x7d5330,oscuro:0x3e2a1b,
 tela:0x2f4354,metal:0x4b5359,gabinete:0xd9d4c7,negro:0x1b1e22,
 matera:0xa95e3a,tierra:0x3b2a1e,hoja:0x3d6b34,hojaClara:0x5f8f3d,papel:0xf4f2ec,
}

export function registrarKabinet(cfg){
 const i=KABINETY.findIndex(k=>k.id===cfg.id)
 const item={
  ancho:ANCHO,fondo:FONDO,alto:ALTO,
  oficina:{u:3.0,v:2.45,r:2.2,a:PI,etiqueta:'Стол приёма'},
  ...cfg,
 }
 if(cfg.oficina)item.oficina={u:3.0,v:2.45,r:2.2,a:PI,etiqueta:'Стол приёма',...cfg.oficina}
 if(i>=0)KABINETY[i]=item
 else KABINETY.push(item)
 return item
}

export function puntoOficinaDe(cfg){
 if(!cfg)return null
 const o=cfg.oficina||{u:3.0,v:2.45,r:2.2,a:PI}
 return {
  x:+(cfg.sitio.x+o.u).toFixed(2),
  z:+(cfg.sitio.z+o.v).toFixed(2),
  height:cfg.sitio.sobre,
  heading:o.a??PI,
  radius:o.r??2.2,
 }
}

// Стул из interiorNiza.js (переиспользованная геометрия на casaObra.js).
function silla(o,u,v,dir){
 const M={acabado:A.madera},T={acabado:A.tela}
 for(const du of [-.17,.17])for(const dv of [-.17,.17])o.caja(u+du-.018,0,v+dv-.018,u+du+.018,.44,v+dv+.018,C.oscuro,M,'a')
 o.caja(u-.21,.44,v-.21,u+.21,.48,v+.21,C.tela,T,'a')
 const rv=v+dir*.18
 for(const du of [-.17,.17])o.caja(u+du-.018,.48,rv-.018,u+du+.018,.92,rv+.018,C.oscuro,M,'a')
 o.caja(u-.19,.66,rv-.022,u+.19,.88,rv+.022,C.tela,T,'a')
}

function hojas(o,u,v,y0,y1,n,c1,c2){
 const F={acabado:A.laminado}
 for(let i=0;i<n;i++){
  const a=i*2.399,t=i/n,r=.08+.22*Math.sqrt(t),y=y0+(y1-y0)*(.3+.7*t)
  o.barra([u,y0,v],[u+cos(a)*r,y,v+sin(a)*r],.014,i%2?c1:c2,F,4)
  o.caja(u+cos(a)*r-.06,y-.015,v+sin(a)*r-.06,u+cos(a)*r+.06,y+.015,v+sin(a)*r+.06,i%2?c1:c2,F,'')
 }
}

function planoOficina(cfg){
 const X=cfg.ancho||ANCHO,Z=cfg.fondo||FONDO,Y=cfg.alto||ALTO
 const W={u:X+.08,v0:1.0,v1:Z-1.0,y0:.92,y1:2.25,lado:1}
 const desk={u0:2.1,u1:3.95,v0:1.3,v1:2.1}
 const lamparas=[
  {p:[X*.5,Y-.14,Z*.5],c:[1,.92,.78],i:2.4,abajo:true},
  {p:[3.65,1.18,1.52],c:[1,.86,.62],i:.75},
  {p:[1.1,Y-.18,Z-1.1],c:[1,.94,.82],i:.8,abajo:true},
 ]
 const oclusores=[
  [desk.u0,0,desk.v0,desk.u1,.76,desk.v1],
  [0,0,0,1.65,1.95,.52],
 ]
 const solidos=[
  [desk.u0,desk.v0,desk.u1,desk.v1,.78],
  [2.78,.82,3.26,1.26,.95],
  [2.78,2.16,3.26,2.6,.92],
  [0,0,1.68,.55,1.98],
  [4.85,.15,5.65,.95,1.4],
  [0,2.2,.55,3.5,1.15],
 ]
 const of=cfg.oficina||{u:3.0,v:2.45,r:2.2,a:PI,etiqueta:'Стол приёма'}
 const dibujar=g=>{
  const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  // 1. Табличка кабинета на северной стене (0,0,768,256)
  R(0,0,768,256,'#12263a')
  g.strokeStyle='#f5b82e';g.lineWidth=10;g.strokeRect(10,10,748,236)
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#ffffff';g.font='bold 64px "PT Sans", "DejaVu Sans", Arial, sans-serif'
  g.fillText(cfg.titulo||cfg.nombre||'КАБИНЕТ',384,96)
  g.fillStyle='#ffd873';g.font='bold 30px "PT Sans", "DejaVu Sans", Arial, sans-serif'
  g.fillText(cfg.subtitulo||'Приём и оформление',384,178)
  // 2. Табличка ВЫХОД над дверью (0,280,256,96)
  R(0,280,256,96,'#0f6b47')
  g.strokeStyle='#ffffff';g.lineWidth=6;g.strokeRect(6,286,244,84)
  g.fillStyle='#ffffff';g.font='bold 42px "PT Sans", "DejaVu Sans", Arial, sans-serif'
  g.fillText('ВЫХОД',128,330)
  // 3. Коврик у входа (280,280,320,110)
  R(280,280,320,110,'#37424a')
  g.strokeStyle='#8b9aa4';g.lineWidth=5;g.strokeRect(288,288,304,94)
  g.fillStyle='#e5e9ec';g.font='bold 32px Arial, sans-serif'
  g.fillText('ДОБРО ПОЖАЛОВАТЬ',440,338)
  // 4. Экран монитора (0,400,320,180)
  R(0,400,320,180,'#17293a')
  R(12,412,296,32,'#f5b82e')
  g.fillStyle='#12202c';g.font='bold 18px Arial, sans-serif';g.textAlign='left'
  g.fillText('ДИСПЕТЧЕРСКАЯ · ПАВЛОДАР',20,430)
  g.fillStyle='#cde4f7';g.font='16px Arial, sans-serif'
  g.fillText('• Смены и выдача машин',22,475)
  g.fillText('• Лицензии и допуск',22,505)
  g.fillText('• График: круглосуточно',22,535)
 }
 function* construir(o,R){
  const c=(...a)=>o.caja(...a),r=(...a)=>o.rect(...a)
  const pint={acabado:A.pintura},mad={acabado:A.madera},met={acabado:A.metal},lam={acabado:A.laminado},lum={acabado:A.luminoso}
  // Пол, потолок и стены
  r('muro','y',0,0,0,X,Z,1,C.piso,{acabado:A.tablilla})
  r('muro','y',Y,0,0,X,Z,-1,C.techo,pint)
  r('muro','v',0,0,0,X,Y,1,C.pared,pint)
  r('muro','v',Z,0,0,X,Y,-1,C.pared,pint)
  r('muro','u',0,0,0,Z,Y,1,C.pared,pint)
  // Восточная стена с большим окном
  r('muro','u',X,0,0,W.v0,Y,-1,C.pared,pint)
  r('muro','u',X,W.v1,0,Z,Y,-1,C.pared,pint)
  r('muro','u',X,W.v0,0,W.v1,W.y0,-1,C.pared,pint)
  r('muro','u',X,W.v0,W.y1,W.v1,Y,-1,C.pared,pint)
  c(X-.03,W.y0-.05,W.v0-.04,X+.08,W.y0,W.v1+.04,0xd8d5ce,lam,'a')
  for(const v of [W.v0,(W.v0+W.v1)/2,W.v1])c(X-.02,W.y0,v-.03,X+.06,W.y1,v+.03,C.aluminio,met,'')
  for(const y of [W.y0,W.y1])c(X-.02,y-.03,W.v0,X+.06,y+.03,W.v1,C.aluminio,met,'')
  // Плинтус
  c(0,0,0,X,.09,.03,C.zocalo,mad,'');c(0,0,Z-.03,X,.09,Z,C.zocalo,mad,'');c(0,0,0,.03,.09,Z,C.zocalo,mad,'')
  // Потолочный светильник
  c(X*.5-.32,Y-.07,Z*.5-.32,X*.5+.32,Y,Z*.5+.32,0xfff3dc,lum,'')
  yield
  // Дверь выхода на западной стене (u=0, v=3.7..4.65)
  const dv0=3.75,dv1=4.65
  c(0,0,dv0-.06,.07,2.14,dv0,C.marco,mad,'a');c(0,0,dv1,.07,2.14,dv1+.06,C.marco,mad,'a')
  c(0,2.08,dv0-.06,.07,2.15,dv1+.06,C.marco,mad,'a')
  c(.01,0,dv0,.05,2.08,dv1,C.puerta,mad,'a')
  c(.05,.96,dv0+.08,.11,1.02,dv0+.2,0xc9a85a,met,'')
  // Табличка ВЫХОД и коврик
  r('rotulo','u',.04,dv0+.1,2.2,dv1-.1,2.44,1,0xffffff,{...lum,uv:R.recorte(0,280,256,96)})
  r('rotulo','y',.005,.18,dv0-.05,1.05,dv1+.05,1,0xffffff,{acabado:A.tela,uv:R.recorte(280,280,320,110)})
  // Большая вывеска кабинета на северной стене
  c(1.85,1.45,.01,4.65,2.35,.05,0x252d36,met,'a')
  r('rotulo','v',.055,1.9,1.5,4.6,2.3,1,0xffffff,{...lum,uv:R.recorte(0,0,768,256)})
  yield
  // Рабочий стол диспетчера (переиспользованная конструкция mesa/silla)
  c(desk.u0,.72,desk.v0,desk.u1,.76,desk.v1,C.madera,mad,'')
  c(desk.u0+.04,0,desk.v0+.04,desk.u0+.1,.72,desk.v1-.04,C.oscuro,mad,'a')
  c(desk.u1-.1,0,desk.v0+.04,desk.u1-.04,.72,desk.v1-.04,C.oscuro,mad,'a')
  c(desk.u0+.1,.22,desk.v1-.08,desk.u1-.1,.72,desk.v1-.04,C.oscuro,mad,'a')
  // Монитор, бумаги, кружка и настольная лампа
  c(2.75,.86,1.45,3.38,1.24,1.49,C.negro,met,'a')
  c(3.02,.76,1.45,3.11,.86,1.49,C.negro,met,'a')
  c(2.92,.76,1.4,3.21,.78,1.54,C.negro,met,'a')
  r('rotulo','v',1.495,2.78,.89,3.35,1.21,1,0xffffff,{...lum,uv:R.recorte(0,400,320,180)})
  c(2.25,.76,1.55,2.58,.78,1.88,C.papel,lam,'a')
  o.cilindro(3.52,1.82,.042,.76,.86,0xf2efe8,lam,10,.045)
  o.cilindro(3.68,1.48,.08,.76,.8,C.metal,met,10,.07)
  o.barra([3.68,.8,1.48],[3.68,1.12,1.48],.012,C.metal,met)
  o.cilindro(3.68,1.48,.12,1.08,1.24,0xffe8be,lum,12,.08,false)
  // Стулья: за столом и для посетителя
  silla(o,3.02,1.02,-1)
  silla(o,3.02,2.38,1)
  // Шкаф с документами у северной стены и тумба у западной
  c(.1,0,.04,1.62,1.94,.52,C.gabinete,lam,'a')
  for(const y of [.45,.95,1.45])c(.12,y,.52,1.6,y+.025,.54,C.metal,met,'')
  c(.04,0,2.25,.52,.98,3.45,C.madera,mad,'a')
  // Растение в углу у окна
  o.cilindro(5.25,.55,.2,0,.38,C.matera,lam,14,.22)
  o.cilindro(5.25,.55,.2,.35,.37,C.tierra,lam,14,.2)
  hojas(o,5.25,.55,.37,1.45,20,C.hoja,C.hojaClara)
 }
 return {
  nombre:cfg.nombre||'Кабинет',
  ancho:X,fondo:Z,alto:Y,ventana:W,
  sitio:cfg.sitio,
  lamparas,ambiente:[.12,.11,.10],oclusores,solidos,
  entrada:{u:1.35,v:4.2,a:PI*.32},
  usos:[
   {id:'puerta',u:.65,v:4.2,r:1.05,etiqueta:'Выйти на улицу'},
   {id:'oficina',u:of.u,v:of.v,r:of.r??2.2,etiqueta:of.etiqueta||'Стол приёма'},
  ],
  dibujar,construir,
 }
}

export function crearKabinety({T,scene,mats,altura,piso,p,camera,renderer,jugador,invalidar,gente,activo=true}){
 const hechos=new Map()
 let actual=null

 function cargar(cfg){
  if(!hechos.has(cfg.id))hechos.set(cfg.id,(async()=>{
   const plano=planoOficina(cfg)
   const lista=materiales(T,mats),R=atlas(T,plano.dibujar)
   const propios={...lista,rotulo:lista.rotuloCon(R.map)}
   const g=new T.Group();g.name='Kabinet · '+cfg.id;g.visible=false
   const o=new Obra(T,plano),obra=(function*(){yield* plano.construir(o,R);yield* o.entregar(g,propios)})()
   for(let listo=false;!listo;){
    const fin=performance.now()+4
    while(performance.now()<fin)if(obra.next().done){listo=true;break}
    await pausa()
   }
   const {x,z,sobre}=plano.sitio
   g.position.set(x,altura(x+plano.ancho/2,z+plano.fondo/2)+sobre,z)
   g.updateMatrixWorld(true)
   if(renderer?.extensions?.has('KHR_parallel_shader_compile'))await renderer.compileAsync(g,camera,scene)
   else renderer?.compile?.(g,camera,scene)
   scene.add(g)
   return {cfg,plano,g,lista}
  })().catch(e=>{hechos.delete(cfg.id);throw e}))
  return hechos.get(cfg.id)
 }

 function alojamiento(c){
  const {plano,g}=c,X=plano.ancho,Z=plano.fondo,y0=g.position.y
  return {
   y:y0,techo:plano.alto-.18,
   choca(x,z,r,y){
    const u=x-g.position.x,v=z-g.position.z
    if(u-r<0||v-r<0||u+r>X||v+r>Z)return true
    for(const [a,b,e,f,alto,desde=0] of plano.solidos){
     if(y==null?desde>1.85:alto<y-y0-.05||desde>y-y0+.05)continue
     const du=max(a-u,0,u-e),dv=max(b-v,0,v-f)
     if(du*du+dv*dv<r*r)return true
    }
    return false
   }
  }
 }

 function cercano(){
  if(!actual)return null
  const u=p.x-actual.g.position.x,v=p.z-actual.g.position.z
  let mejor=null,puntaje=Infinity
  for(const q of actual.plano.usos){
   const d=hypot(u-q.u,v-q.v)
   if(d>q.r)continue
   const frente=((q.u-u)*sin(p.a)-(q.v-v)*cos(p.a))/max(d,.01)
   const s=d-.25*frente
   if(s<puntaje){puntaje=s;mejor=q}
  }
  return mejor
 }

 function entradaCercana(){
  if(!activo||actual||p.seat||piso.enBus)return null
  let mejor=null,dist=Infinity
  for(const cfg of KABINETY){
   const e=cfg.entrada
   if(!e)continue
   const d=hypot(p.x-e.x,p.z-e.z)
   if(d<=(e.r??2.2)&&d<dist){dist=d;mejor=cfg}
  }
  return mejor
 }

 async function entrar(id){
  if(!activo)return false
  const cfg=typeof id==='string'?KABINETY.find(k=>k.id===id):id
  if(!cfg)return false
  const c=await cargar(cfg)
  if(actual)actual.g.visible=false
  actual={...c,registro:alojamiento(c)}
  const {g,plano}=c,e=plano.entrada
  g.visible=true
  Object.assign(p,{x:g.position.x+e.u,z:g.position.z+e.v,a:e.a,pitch:.02,seat:null,aim:0,v:0,steer:0,bob:0})
  piso.alojar(actual.registro)
  jugador.reiniciar();invalidar?.()
  if(renderer)renderer.shadowMap.needsUpdate=true
  return true
 }

 function salir(){
  if(!actual)return false
  const s=actual.cfg.salida||actual.cfg.entrada
  actual.g.visible=false
  actual=null
  piso.alojar(null)
  Object.assign(p,{x:s.x,z:s.z,a:s.a??0,pitch:.06,aim:0,v:0,bob:0})
  piso.instalar();jugador.reiniciar();invalidar?.()
  if(renderer)renderer.shadowMap.needsUpdate=true
  return true
 }

 function etiqueta(){
  if(!activo)return null
  if(actual){
   const npc=gente?.etiqueta?.()
   if(npc)return npc
   const q=cercano()
   if(!q)return null
   if(q.id==='oficina'&&!actual.cfg.alUsarOficina)return null
   return q.etiqueta
  }
  const e=entradaCercana()
  return e?(e.entrada.etiqueta||'Войти в кабинет'):null
 }

 function usar(){
  if(!activo)return false
  if(actual){
   const q=cercano()
   if(q?.id==='puerta'){salir();return true}
   if(gente?.hablar?.())return true
   if(q?.id==='oficina'&&actual.cfg.alUsarOficina){actual.cfg.alUsarOficina(actual.cfg);return true}
   return true
  }
  const e=entradaCercana()
  if(e){void entrar(e.id);return true}
  return false
 }

 const api={
  entrar,salir,usar,etiqueta,cercano,
  registrar:registrarKabinet,
  get adentro(){return actual?.cfg??null},
  esAdentro(id){return id?actual?.cfg.id===id:!!actual},
  puntoOficina(id){return puntoOficinaDe(KABINETY.find(k=>k.id===id))},
  lista:()=>KABINETY.map(k=>({id:k.id,nombre:k.nombre,entrada:k.entrada,oficina:puntoOficinaDe(k)})),
 }
 globalThis.__kabinety=api
 return api
}
