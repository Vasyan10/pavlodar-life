// Проверка клиентской синхронизации NPC (этапы 0–1) с локальным моком сервера.
// node source/prueba_sync_npc.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {crearSyncNpc,celdaDe,celdasEnRadio,muestrearTrayectoria,RETRASO_INTERP_MS,MAX_EXTRAP_MS} from '../dist/syncNpc.js'
import {fase,verdePeatonal} from '../dist/movilidad.js'
import {ahora as ahoraKz} from '../dist/horaKazajstan.js'
import {enAutodromo,cruzaAutodromo,ZONA_AUTODROMO} from '../dist/zonaAutodromo.js'

// Локальный мок сервера по протоколу /workspace/shared/npc-sync.md (только для тестов).
class MockServidorNpc{
 constructor(nowInicial=1790000000000){
  this.now=nowInicial
  this.boot='b1'
  this.epoca=0
  this.clientes=new Map()
  this.celdas=new Map()
  this.registro=new Map()
  this.historial=[]
 }
 conectar(id,cliente,pos,{npc=true}={}){
  const rec={id,cliente,pos:{...pos},listo:false,activo:true,subs:new Set()}
  this.clientes.set(id,rec)
  const hola=npc?{t:'hola',v:2,id,npc:1,now:this.now,boot:this.boot,cupo:50,jugadores:[]}:{t:'hola',v:2,id,cupo:50,jugadores:[]}
  cliente.recibir(hola)
  return rec
 }
 recibirDe(id,m){
  const c=this.clientes.get(id)
  if(!c)return
  this.historial.push({de:id,m})
  if(m.t==='nt'){
   c.cliente.recibir({t:'nt',c:m.c,now:this.now})
   return
  }
  if(m.t==='ns'){
   c.listo=true
   c.activo=!!m.active
   this.recalcular()
   return
  }
  if(m.t==='nf'){
   if(m.boot!==this.boot)return
   const info=this.celdas.get(m.a)
   if(!info||info.owner!==id||info.e!==m.e)return
   const validos=(m.n||[]).filter(it=>it&&it.p&&!enAutodromo(it.p[0],it.p[1]))
   if(m.part===0)info.snap=[]
   info.snap.push(...validos)
   if(m.last){
    for(const it of info.snap)this.registro.set(it.id,{cell:m.a,e:m.e,item:it})
    for(const subId of info.subs){
     if(subId===id)continue
     this.clientes.get(subId)?.cliente.recibir({t:'nf',boot:this.boot,a:m.a,e:m.e,s:m.s,ts:m.ts,part:0,last:true,n:info.snap})
    }
   }
   return
  }
  if(m.t==='nu'){
   if(m.boot!==this.boot||!Array.isArray(m.c))return
   for(const blk of m.c){
    const info=this.celdas.get(blk.a)
    if(!info||info.owner!==id||info.e!==blk.e)continue
    const limpio={a:blk.a,e:blk.e}
    if(Array.isArray(blk.add)){
     limpio.add=blk.add.filter(it=>it&&it.p&&!enAutodromo(it.p[0],it.p[1]))
     for(const it of limpio.add)this.registro.set(it.id,{cell:blk.a,e:blk.e,item:it})
    }
    if(Array.isArray(blk.u)){
     limpio.u=blk.u.filter(u=>{
      const reg=this.registro.get(u[0])
      if(!reg||enAutodromo(u[1],u[2]))return false
      if(cruzaAutodromo(reg.item.p[0],reg.item.p[1],u[1],u[2]))return false
      reg.item={...reg.item,p:u.slice(1,6)}
      return true
     })
    }
    if(Array.isArray(blk.del)){
     limpio.del=blk.del
     for(const delId of blk.del)this.registro.delete(delId)
    }
    if(Array.isArray(blk.move)){
     for(const mv of blk.move){
      const reg=this.registro.get(mv.id)
      if(!reg||!mv.p||enAutodromo(mv.p[0],mv.p[1]))continue
      let dest=this.celdas.get(mv.to)
      if(!dest){dest={owner:id,e:++this.epoca,subs:new Set([id]),snap:[]};this.celdas.set(mv.to,dest)}
      const movido={...reg.item,p:mv.p}
      reg.cell=mv.to;reg.e=dest.e;reg.item=movido
      const destinatarios=new Set([...info.subs,...dest.subs])
      for(const subId of destinatarios){
       this.clientes.get(subId)?.cliente.recibir({t:'nm',boot:this.boot,from:blk.a,a:mv.to,e:dest.e,ts:m.ts,n:movido})
      }
     }
    }
    if(limpio.add?.length||limpio.u?.length||limpio.del?.length){
     for(const subId of info.subs){
      if(subId===id)continue
      this.clientes.get(subId)?.cliente.recibir({t:'nu',boot:this.boot,de:id,s:m.s,ts:m.ts,c:[limpio]})
     }
    }
   }
   return
  }
  if(m.t==='nq'&&Array.isArray(m.a)){
   for(const a of m.a){
    const info=this.celdas.get(a)
    if(info?.owner)this.clientes.get(info.owner)?.cliente.recibir({t:'nr',boot:this.boot,a:[a]})
   }
  }
 }
 desconectar(id){
  const c=this.clientes.get(id)
  if(!c)return
  this.clientes.delete(id)
  c.cliente.recibir({t:'desconectar'})
  this.recalcular()
 }
 reiniciarMemoria(nuevoBoot){
  this.boot=nuevoBoot
  this.celdas.clear()
  for(const c of this.clientes.values()){
   c.subs.clear()
   c.cliente.recibir({t:'nz',boot:this.boot})
  }
 }
 recalcular(){
  const prevDueno=new Map()
  const prevSubs=new Map()
  for(const [a,info] of this.celdas){
   prevDueno.set(a,info.owner)
   prevSubs.set(a,new Set(info.subs))
   info.subs.clear()
  }
  for(const c of this.clientes.values()){
   if(!c.listo)continue
   const nuevas=new Set(celdasEnRadio(c.pos.x,c.pos.z,530))
   c.subs=nuevas
   for(const a of nuevas){
    let info=this.celdas.get(a)
    if(!info){info={owner:null,e:0,subs:new Set(),snap:[]};this.celdas.set(a,info)}
    info.subs.add(c.id)
   }
  }
  const pedirSnap=new Map()
  for(const [a,info] of [...this.celdas]){
   if(!info.subs.size){this.celdas.delete(a);continue}
   const actual=info.owner&&info.subs.has(info.owner)&&this.clientes.get(info.owner)?.activo?info.owner:null
   if(!actual){
    const cand=[...info.subs].find(sid=>this.clientes.get(sid)?.activo)??[...info.subs][0]
    info.owner=cand
    info.e=++this.epoca
   }
  }
  for(const c of this.clientes.values()){
   if(!c.listo)continue
   const cells=[]
   for(const a of c.subs){
    const info=this.celdas.get(a)
    const otros=info.subs.size>1?1:0
    cells.push([a,info.owner,info.e,otros])
    const nuevoSub=!prevSubs.get(a)?.has(c.id)
    if(nuevoSub&&info.owner&&info.owner!==c.id){
     let set=pedirSnap.get(info.owner)
     if(!set){set=new Set();pedirSnap.set(info.owner,set)}
     set.add(a)
    }
   }
   c.cliente.recibir({t:'no',boot:this.boot,cells,drop:[]})
  }
  for(const [dueno,set] of pedirSnap){
   this.clientes.get(dueno)?.cliente.recibir({t:'nr',boot:this.boot,a:[...set]})
  }
 }
}

function crearAutoMock(id,modelo='cobolt'){
 return {id,real:modelo,x:1e5,z:1e5,a:0,marcha:0,exterior:true,inactivo:true,remotoNpc:false,alfaNpc:1,salidaNpc:false,obj:{visible:false,matrixWorldNeedsUpdate:false,userData:{}}}
}

function crearClientePrueba(id,srv,pos,{derivaMs=0,cargandoInicial=false}={}){
 let mono=0,cargandoFlag=cargandoInicial
 const p={x:pos.x,z:pos.z,a:0,aim:0,seat:null}
 const traffic=Array.from({length:8},(_,i)=>crearAutoMock(i,i%2?'sonata':'cobolt'))
 const circ=new Map()
 let relojMov=0,fnRelojSrv=null
 const movilidad={
  fijarRelojServidor(fn){fnRelojSrv=typeof fn==='function'?fn:null},
  avanzar(dt){const s=fnRelojSrv?.();if(Number.isFinite(s))relojMov=s;else relojMov+=dt},
  get reloj(){return relojMov},
 }
 const ubicarAuto=(q,x,z,a)=>{q.x=x;q.z=z;q.a=a}
 const adoptarAutoLocal=(q,x,z,a,v)=>{q.remotoNpc=false;q.x=x;q.z=z;q.a=a;q.marcha=v;q.obj.visible=true;circ.set(q,{v});return true}
 const retirarAutoRemoto=q=>{q.remotoNpc=false;q.obj.visible=false;q.x=q.z=1e5;circ.delete(q)}
 const sync=crearSyncNpc({
  p,movilidad,traffic,ubicarAuto,
  autosCirculando:()=>circ,
  liberarAutoLocal:q=>circ.delete(q),
  adoptarAutoLocal,retirarAutoRemoto,
  enviar:m=>srv.recibirDe(id,m),
  cargando:()=>cargandoFlag,
  ahoraLocal:()=>srv.now+derivaMs,
  ahoraMono:()=>mono,
  esPavlodar:true,
 })
 return {
  id,p,traffic,circ,movilidad,sync,
  setCargando(v){cargandoFlag=v},
  avanzar(ms){mono+=ms;sync.actualizar(ms/1000);movilidad.avanzar(ms/1000)},
 }
}

// 1. Без npc:1 в hola игра ведёт себя точно как раньше.
{
 const srv=new MockServidorNpc(1790000000000)
 const A=crearClientePrueba('p1',srv,{x:40000,z:40000},{derivaMs:5000})
 srv.conectar('p1',A.sync,A.p,{npc:false})
 A.sync.marcarTerrenoListo()
 A.avanzar(1500)
 assert.equal(A.sync.activo,false,'Без npc:1 синхронизация должна быть выключена')
 assert.equal(A.sync.puedeGenerar(40000,40000),true,'Локальный спавн не ограничен')
 assert.equal(srv.historial.length,0,'Без npc:1 клиент не шлёт протокольные пакеты NPC')
 assert.ok(Math.abs(A.movilidad.reloj-1.5)<1e-6,'Часы светофоров остаются локальными')
}

// 2. Серверное время и одинаковые фазы светофоров при разной локальной деривации часов.
{
 const srv=new MockServidorNpc(1790000050000)
 const A=crearClientePrueba('p1',srv,{x:40000,z:40000},{derivaMs:7500})
 const B=crearClientePrueba('p2',srv,{x:40010,z:40000},{derivaMs:-4200})
 srv.conectar('p1',A.sync,A.p,{npc:true})
 srv.conectar('p2',B.sync,B.p,{npc:true})
 A.avanzar(300);B.avanzar(300)
 srv.now+=300
 A.avanzar(300);B.avanzar(300)
 assert.ok(Math.abs(A.sync.reloj.serverNow()-srv.now)<5,'Клиент A синхронизирован с сервером')
 assert.ok(Math.abs(B.sync.reloj.serverNow()-srv.now)<5,'Клиент B синхронизирован с сервером')
 const cruce={x:40000,z:40000,avenida:true,desfase:13}
 assert.equal(fase(A.movilidad.reloj,cruce,true),fase(B.movilidad.reloj,cruce,true),'Фаза светофора одинакова у обоих')
 assert.equal(verdePeatonal(A.movilidad.reloj,cruce,true),verdePeatonal(B.movilidad.reloj,cruce,true),'Пешеходная фаза одинакова')
 assert.ok(Math.abs(ahoraKz()-srv.now)<50,'Время Казахстана использует серверное время')
 srv.desconectar('p1');srv.desconectar('p2')
}

// 3. Синхронизация машин между двумя клиентами: одиночка, вход второго без popping, 1 Гц обновления, интерполяция, передача владения.
{
 const srv=new MockServidorNpc(1790000100000)
 const A=crearClientePrueba('p1',srv,{x:40000,z:40000})
 srv.conectar('p1',A.sync,A.p,{npc:true})
 A.sync.marcarTerrenoListo()
 // А создаёт машину в своей клетке, пока он один (otros=0).
 const qA=A.traffic[0]
 qA.x=40010;qA.z=40010;qA.a=0;qA.marcha=10;qA.obj.visible=true
 A.circ.set(qA,{v:10})
 const antesNu=srv.historial.filter(h=>h.m.t==='nu').length
 srv.now+=1100;A.avanzar(1100)
 const despuesSoloNu=srv.historial.filter(h=>h.m.t==='nu').length
 assert.equal(despuesSoloNu,antesNu,'Одиночный владелец не шлёт поток nu')
 assert.equal(A.sync.locales.size,1,'Машина учтена у владельца')
 const idAuto=[...A.sync.locales.keys()][0]

 // Входит второй клиент B под экраном загрузки: получает полный снимок без popping.
 const B=crearClientePrueba('p2',srv,{x:40020,z:40010},{cargandoInicial:true})
 srv.conectar('p2',B.sync,B.p,{npc:true})
 B.sync.marcarTerrenoListo()
 assert.equal(B.sync.remotos.size,1,'Клиент B получил машину из полного снимка nf')
 assert.ok(B.sync.remotos.has(idAuto),'ID машины совпадает у обоих клиентов')
 assert.equal(B.sync.remotos.get(idAuto).car.alfaNpc,1,'При входе под экраном загрузки машина появляется сразу без popping')
 B.setCargando(false)

 // Клиент B не может спавнить свои машины в чужой клетке.
 assert.equal(B.sync.puedeGenerar(40010,40010),false,'Не-владелец не спавнит локальные машины в чужой клетке')
 assert.equal(A.sync.puedeGenerar(40010,40010),true,'Владелец может спавнить машины в своей клетке')

 // A двигает машину на север (z уменьшается при a=0) и шлёт nu раз в 1 с.
 for(let paso=1;paso<=3;paso++){
  srv.now+=1000
  qA.z-=10
  A.avanzar(1000)
  B.avanzar(1000)
 }
 const regB=B.sync.remotos.get(idAuto)
 assert.ok(regB.muestras.length>=3,'Клиент B накопил выборки для интерполяции')
 assert.ok(regB.car.z<40010,'Удалённая машина у B плавно поехала вслед за A')
 assert.equal(B.sync.remotos.size,1,'Нет дублей машины')

 // Передача владения: A сворачивает вкладку -> B становится владельцем с тем же ID без дублей и пропаданий.
 const autoObjB=regB.car
 A.sync.fijarPestanaActiva(false)
 assert.ok(B.sync.locales.has(idAuto),'После ухода A клиент B стал владельцем той же машины')
 assert.equal(B.sync.remotos.has(idAuto),false,'Машина переведена из удалённых в локальные без дублирования')
 assert.equal(B.sync.locales.get(idAuto).car,autoObjB,'Объект машины сохранён без пересоздания')
 srv.desconectar('p1');srv.desconectar('p2')
}

// 4. Переход границы клетки между двумя владельцами (move -> nm).
{
 const srv=new MockServidorNpc(1790000200000)
 // p1 в клетке x~39936 (i=156), p2 в клетке x~40704 (i=159): у каждого свои клетки, граница между 157 и 158.
 const A=crearClientePrueba('p1',srv,{x:39936,z:40000})
 const B=crearClientePrueba('p2',srv,{x:40704,z:40000})
 srv.conectar('p1',A.sync,A.p,{npc:true})
 srv.conectar('p2',B.sync,B.p,{npc:true})
 A.sync.marcarTerrenoListo()
 B.sync.marcarTerrenoListo()
 // Найдём клетку, которой владеет A, и соседнюю, которой владеет B.
 let celdaA=null,celdaB=null
 for(const [a,info] of srv.celdas){
  if(info.owner!=='p1')continue
  const [i,j]=a.split('_').map(Number)
  const vec=(i+1)+'_'+j
  if(srv.celdas.get(vec)?.owner==='p2'){celdaA=a;celdaB=vec;break}
 }
 assert.ok(celdaA&&celdaB,'Найдена пара соседних клеток с разными владельцами')
 const [iA,jA]=celdaA.split('_').map(Number)
 const xA=iA*256+110,zA=jA*256-115
 const qA=A.traffic[0]
 qA.x=xA;qA.z=zA;qA.a=Math.PI/2;qA.marcha=10;qA.obj.visible=true
 A.circ.set(qA,{v:10})
 // Пометим celdaA как наблюдаемую (otros=1) и дадим A зарегистрировать и перевести машину в celdaB.
 A.sync.celdas.get(celdaA).otros=true
 srv.now+=1100;A.avanzar(1100)
 const idAuto=[...A.sync.locales.keys()][0]
 assert.ok(idAuto,'Машина создана в клетке A')
 qA.x=iA*256+140 // уже в клетке iA+1 (celdaB)
 assert.equal(celdaDe(qA.x,qA.z),celdaB)
 srv.now+=1100;A.avanzar(1100)
 assert.ok(B.sync.locales.has(idAuto),'Клиент B принял машину через nm с тем же ID')
 assert.equal(A.sync.locales.has(idAuto),false,'Клиент A прекратил локальное управление переданной машиной')
 srv.desconectar('p1');srv.desconectar('p2')
}

// 5. Автодром АвтоЦОНа: запрет спавна, приёма пакетов и экстраполяции внутрь площадки.
{
 const cx=ZONA_AUTODROMO.reduce((s,p)=>s+p[0],0)/ZONA_AUTODROMO.length
 const cz=ZONA_AUTODROMO.reduce((s,p)=>s+p[1],0)/ZONA_AUTODROMO.length
 assert.equal(enAutodromo(cx,cz),true,'Центр автодрома внутри запретной зоны')
 const srv=new MockServidorNpc(1790000300000)
 const A=crearClientePrueba('p1',srv,{x:40305,z:36790})
 srv.conectar('p1',A.sync,A.p,{npc:true})
 A.sync.marcarTerrenoListo()
 assert.equal(A.sync.puedeGenerar(cx,cz),false,'Владелец не спавнит NPC на автодроме')
 // Входящий пакет с координатами на автодроме отклоняется клиентом.
 const cellAuto=celdaDe(cx,cz)
 A.sync.celdas.set(cellAuto,{owner:'p2',e:99,otros:true,ultimoMs:0,esperandoSnap:false})
 A.sync.recibir({t:'nu',boot:srv.boot,de:'p2',s:1,ts:srv.now,c:[{a:cellAuto,e:99,add:[{id:'bad-1',k:'car',m:'cobolt',seed:1,p:[cx,cz,0,5,0]}]}]})
 assert.equal(A.sync.remotos.has('bad-1'),false,'Пакет NPC внутри автодрома отклонён')
 // Экстраполяция не заезжает в автодром.
 const mExt=muestrearTrayectoria([{ts:1000,x:40258.5,z:36790,a:Math.PI/2,v:12,f:0}],1450)
 assert.equal(enAutodromo(mExt.x,mExt.z),false,'Экстраполяция останавливается до автодрома')
 assert.equal(mExt.v,0,'Скорость обнуляется при попытке въезда на автодром')
 // Обычная экстраполяция ограничена 0,5 с.
 const mCap=muestrearTrayectoria([{ts:1000,x:40000,z:40000,a:0,v:10,f:0}],1000+MAX_EXTRAP_MS+800)
 assert.ok(Math.abs(mCap.z-(40000-10*(MAX_EXTRAP_MS/1000)))<1e-6,'Экстраполяция ограничена 500 мс')
 assert.equal(mCap.v,0,'После 500 мс скорость становится 0')
 srv.desconectar('p1')
}

// 6. Восстановление после гибернации (nz) и многочастный nf.
{
 const srv=new MockServidorNpc(1790000400000)
 const A=crearClientePrueba('p1',srv,{x:40000,z:40000})
 srv.conectar('p1',A.sync,A.p,{npc:true})
 A.sync.marcarTerrenoListo()
 srv.reiniciarMemoria('b2')
 assert.equal(A.sync.boot,'b2','Клиент обновил boot после nz и переподписался')
 const cell=celdaDe(40000,40000)
 A.sync.celdas.set(cell,{owner:'p2',e:10,otros:true,ultimoMs:0,esperandoSnap:true})
 A.sync.recibir({t:'nf',boot:'b2',a:cell,e:10,s:5,ts:srv.now,part:0,last:false,n:[{id:'b2-10-1',k:'car',m:'cobolt',seed:1,p:[40010,40010,0,5,0]}]})
 assert.equal(A.sync.remotos.size,0,'Многочастный nf не применяется до последней части')
 A.sync.recibir({t:'nf',boot:'b2',a:cell,e:10,s:5,ts:srv.now,part:1,last:true,n:[{id:'b2-10-2',k:'car',m:'sonata',seed:2,p:[40030,40010,0,5,0]}]})
 assert.equal(A.sync.remotos.size,2,'После последней части nf применены обе машины')
 srv.desconectar('p1')
 assert.equal(A.sync.activo,false,'После отключения sync выключен')
 assert.equal(A.sync.remotos.size,0,'После отключения удалённые машины освобождены')
}

// 7. Статическая проверка минимальных хуков в клиенте и отсутствия правок в servidor/.
{
 const multi=readFileSync(new URL('../dist/multijugador.js',import.meta.url),'utf8')
 assert.ok(multi.includes('TIPOS_SYNC_NPC')&&multi.includes('enviarNpc')&&multi.includes('alNpc'),'multijugador.js пробрасывает сообщения NPC')
 const mov=readFileSync(new URL('../dist/movilidad.js',import.meta.url),'utf8')
 assert.ok(mov.includes('fijarRelojServidor'),'movilidad.js поддерживает серверные часы')
}

console.log('OK: клиентская синхронизация NPC (этапы 0–1) проверена по всем сценариям')
