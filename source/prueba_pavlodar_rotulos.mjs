// Texto de los rótulos de Pavlodar sobre el atlas existente y fachadas comerciales.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import vm from 'node:vm'

const leer=ruta=>readFileSync(new URL(ruta,import.meta.url))
const datos=await import('../dist/pavlodarDatos.js')
const tile=id=>JSON.parse(gunzipSync(leer('../dist/pavlodar/'+id+'.bin')))
function cargar(archivo,contexto,exportar,preparar=s=>s){
 let s=preparar(leer('../dist/'+archivo).toString('utf8'))
 s=s.replace(/^import .*\n/gm,'').replace(/\bexport (?=(?:async )?(?:function|const|class)\b)/g,'')
 return vm.runInContext(s+'\n;({'+exportar.join(',')+'})',contexto,{filename:archivo})
}
function entorno(pavlodar=true){
 const textos=[],lienzos=[]
 const document={createElement(tipo){
  assert.equal(tipo,'canvas')
  const c={width:0,height:0},pila=[]
  const g={canvas:c,font:'10px Arial',m:[1,0,0,1,0,0],
   save(){pila.push({m:[...this.m],font:this.font})},
   restore(){const a=pila.pop();if(a){this.m=a.m;this.font=a.font}},
   translate(x,y){this.m[4]+=this.m[0]*x;this.m[5]+=this.m[3]*y},
   scale(x,y){this.m[0]*=x;this.m[3]*=y},
   beginPath(){},arc(){},ellipse(){},stroke(){},moveTo(){},lineTo(){},fill(){},rect(){},clip(){},fillRect(){},drawImage(){},
   measureText(t){const n=Number(/([\d.]+)px/.exec(this.font)?.[1]||10);return {width:[...String(t)].length*n*.6}},
   fillText(t,x,y,max){textos.push({t,x,y,max,width:this.measureText(t).width,m:[...this.m]})}
  }
  c.getContext=()=>g;lienzos.push(c);return c
 }}
 class CanvasTexture{constructor(c){this.image=c;this.repeat={set(){}};this.offset={y:0}}}
 class Material{constructor(o){Object.assign(this,o)}}
 const T={MeshBasicMaterial:Material,Vector2:class{constructor(x,y){this.x=x;this.y=y}},ShapeUtils:{triangulateShape:p=>p.slice(2).map((_,i)=>[0,i+1,i+2])},CanvasTexture,MeshPhongMaterial:Material,SRGBColorSpace:'srgb'}
 const mats={escaparates:{}}
 const ctx=vm.createContext({console,document,T,mats,addMat(){},esPavlodar:pavlodar,HITOS:datos.HITOS,cristalesParque(){},altura:()=>0,entrepiso:()=>3.65})
 const tiendas=leer('../dist/tiendas.js').toString('utf8')
 const i=tiendas.indexOf('export function frente(')
 const fin=tiendas.indexOf('\n return {b,p,lamina',i)
 assert.ok(i>=0&&fin>i)
 ctx.frente=cargar('tiendas.js',ctx,['frente'],s=>s.slice(i,tiendas.indexOf('\n}\n',fin)+3)).frente
 ctx.reconocidos=[]
 ctx.tiendas=local=>{
  if(local.nombre!=='miniso')return false
  ctx.reconocidos.push(local.txt);return true
 }
 ctx.cafes=()=>false
 Object.assign(ctx,cargar('centrosPavlodar.js',ctx,['centroPropio','dibujarCentro','dibujarCentroLejos','fachadas','FACHADA']))
 Object.assign(ctx,cargar('comerciosPavlodar.js',ctx,['centroComercialPavlodar','pintarNombre','centrosDelSector','construirCentro','edificioDelLocal','nombreProtegido','rotuloInquilino','entradaComercial']))
 const {locales}=cargar('locales.js',ctx,['locales'])
 function construir(d,nivel=2){
  const caras=[],b={g:{userData:{}},face(m,p,c,uv){
   for(const color of Array.isArray(c)?c:[c])assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff,'color no válido')
   caras.push({m,p:p.map(v=>[...v]),c,uv})
  },box(){},rod(){}}
  textos.length=0;lienzos.length=0
  locales(b,d,nivel)
  for(const f of caras)for(const p of f.p)assert.ok(p.every(Number.isFinite),'vértice no finito')
  return {caras,b,textos:[...textos],lienzos:lienzos.length}
 }
 return {construir,ctx}
}
const sector=nombres=>{
 const d=Array.from({length:9},()=>[])
 d[6]=nombres.map((n,i)=>[40000+i*20,40000,0,i===3?5:i===4?4:10,'tienda',n])
 return d
}

const largo='Республиканский научно-практический центр психического здоровья'
{
 const e=entorno(true)
 const nombres=['Аптека','Дәріхана Әдемі Үй','Corner Shop','9',largo,'Сәлем'.repeat(12)]
 const r=e.construir(sector(nombres))
 for(const n of nombres.filter(n=>n!==largo))assert.ok(r.textos.some(t=>t.t===n),'falta '+n)
 const largas=r.textos.filter(t=>largo.includes(t.t)&&t.t.length>5)
 assert.equal(largas.map(t=>t.t).join(' '),largo,'el nombre largo debe conservar todas las palabras')
 assert.equal(largas.length,2,'el nombre largo de una tienda estrecha debe ocupar dos líneas')
 for(const t of r.textos)assert.ok(t.width<=t.max+.01,'texto fuera del rótulo: '+t.t)
 const rotulos=r.caras.filter(c=>c.m==='rotulos')
 assert.equal(rotulos.length,nombres.length)
 assert.equal(r.textos.length>0&&r.b.g.userData.rotulos.map.image.height,112,'todos los rótulos comparten un atlas de dos filas')
 assert.ok(r.b.g.userData.rotulos?.map,'el atlas debe quedar disponible para liberarlo con el sector')
 for(const f of rotulos){
  // La fachada mira hacia -z. Desde la calle, -x queda a la derecha del observador.
  const puntos=f.p.map((p,k)=>({p,u:f.uv[2*k],v:f.uv[2*k+1]})).sort((a,b)=>a.p[0]-b.p[0])
  assert.ok(puntos[0].u>puntos[3].u,'texto reflejado')
  const arriba=puntos.filter(q=>q.p[1]>2.795),abajo=puntos.filter(q=>q.p[1]<2.795)
  assert.ok(arriba[0].v>abajo[0].v,'texto invertido verticalmente')
  for(const q of puntos)assert.ok(q.u>=0&&q.u<=1&&q.v>=0&&q.v<=1)
 }
}
// Bogotá conserva los recorridos anteriores.
{
 const e=entorno(false),r=e.construir(sector(['Аптека','Corner Shop','MINISO']))
 assert.equal(r.textos.length,0)
 assert.equal(r.caras.filter(c=>c.m==='rotulos').length,0)
 assert.equal(e.ctx.reconocidos.length,1)
 assert.equal(e.construir(tile('156_157')).textos.length,0)
}
// Los rótulos reconocidos mantienen su constructor anterior en Pavlodar.
{
 const e=entorno(true),r=e.construir(sector(['MINISO']))
 assert.deepEqual([...e.ctx.reconocidos],['MINISO'])
 assert.equal(r.textos.length,0)
}
// ЦУМ (63, bronce) y Новый ЦУМ (63/1, azul): modelo propio en los tres niveles; rótulos del ЦУМ hacia la calle Сатпаева.
{
 const e=entorno(true),d=tile('156_157'),antes=JSON.stringify(d),r=e.construir(d)
 assert.equal(JSON.stringify(d),antes,'no modificar los datos de la celda')
 const resumen=[],casos=[[2033043091,'156_157'],[2003478866,'156_158']]
 assert.equal(e.ctx.FACHADA[2033043091],'bronce');assert.equal(e.ctx.FACHADA[2003478866],'azul')
 for(const [id,celda] of casos){
  const datosCelda=tile(celda),ring=datosCelda[1].find(p=>p[0]===id)[3]
  assert.ok(e.ctx.centroPropio(id))
  // edificios.js dibuja el modelo propio (nivel 2); locales.js no añade revestimiento ni rótulos genéricos.
  const fuente=leer('../dist/edificios.js').toString('utf8');
  const desde=fuente.indexOf('   if(esPavlodar&&centroPropio(id)){'),hasta=fuente.indexOf('   if(id>=54597533',desde);
  assert.ok(desde>=0&&hasta>desde);
  const dibujar=vm.runInContext('(b,id,ring,nivel)=>{const datos=[[id,null,null,ring]];for(const [id,,,ring] of datos){'+fuente.slice(desde,hasta)+'\n}}',e.ctx);
  const propios=[];
  dibujar({face(m,p,c,uv){propios.push({m,p:p.map(v=>[...v]),c,uv})}},id,ring,2);
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),dentro=c=>c.p.every(p=>p[0]>Math.min(...xs)-1.6&&p[0]<Math.max(...xs)+1.6&&p[2]>Math.min(...zs)-1.6&&p[2]<Math.max(...zs)+1.6)
  const sector=e.construir(datosCelda),local=sector.caras.filter(dentro),encima=[...propios,...local]
  assert.equal(local.filter(c=>c.m==='centrosLetreros').length,0,'дубликат вывески '+id)
  assert.equal(encima.filter(c=>c.m==='rotulos').length,0,'rótulo genérico sobre '+id)
  const modelo=[];e.ctx.dibujarCentro({face(m,p,c,uv){modelo.push(m)}},id,ring,2)
  assert.equal(encima.filter(c=>c.m==='centrosLetreros').length,modelo.filter(m=>m==='centrosLetreros').length,'falta el modelo propio de '+id)
  assert.ok(encima.length>=modelo.length,'modelo incompleto: '+id)
  // Debe tapar la caja genérica de edificios.js: 4 plantas de 3.65 m.
  assert.ok(Math.max(...encima.flatMap(c=>c.p.map(p=>p[1])))>.16+3.65*4+.27+.5,'la caja genérica asoma sobre '+id)
  let previas=Infinity
  for(const nivel of [2,1,0]){
   const caras=[],b={face(m,p,c,uv){for(const q of p)assert.ok(q.every(Number.isFinite),'vértice no finito');assert.ok(Number.isInteger(c)&&c>=0&&c<=0xffffff,'color no válido');caras.push({m,p,c,uv})}}
   assert.equal(e.ctx.dibujarCentro(b,id,ring,nivel),true)
   assert.ok(caras.length>12&&caras.length<previas,'nivel '+nivel+': '+caras.length+' caras');previas=caras.length
   resumen.push(id+'/'+nivel+': '+caras.length)
   if(nivel===2)assert.ok(caras.length<1500,'demasiadas caras: '+caras.length)
   const rotulos=caras.filter(c=>c.m==='centrosLetreros')
   // El edificio azul no muestra rótulo en las fotos.
   assert.equal(rotulos.length,e.ctx.FACHADA[id]==='bronce'?(nivel?3:1):0)
   for(const f of rotulos){
    assert.ok(f.p.every(p=>p[0]<Math.min(...xs)+5),'el rótulo debe mirar a Сатпаева')
    // Desde la calle, al oeste, el norte (z menor) queda a la izquierda.
    assert.ok(f.p[0][2]<f.p[1][2]&&f.uv[0]<f.uv[2],'texto reflejado')
   }
   // Nada sobresale del predio más de lo que ocupa una marquesina.
   for(const c of caras)for(const p of c.p)assert.ok(p[0]>Math.min(...xs)-1.6&&p[0]<Math.max(...xs)+1.6&&p[2]>Math.min(...zs)-1.6&&p[2]<Math.max(...zs)+1.6)
  }
 }
 console.log('Caras del modelo propio (id/nivel): '+resumen.join(', '))
 assert.equal(e.ctx.dibujarCentro({face(){assert.fail()}},2030503213,[[0,0],[1,0],[1,1]],2),false)
 // Los edificios reservados junto a la aparición conservan sus rótulos anteriores.
 for(const n of ['Бургер Кинг','Makdi','Крендель'])assert.ok(!r.textos.some(t=>t.t===n),'cambió el entorno de aparición: '+n)
 assert.equal(e.ctx.centroComercialPavlodar(2005206128),null)
 assert.equal(e.construir(d,1).caras.length,0)
}
// Батыр молл (2039298150) и Greenwich (2023431775), Камзина 67/1: своя модель поверх коробки.
{
 const e=entorno(true),resumen=[]
 assert.equal(e.ctx.FACHADA[2039298150],'batyr');assert.equal(e.ctx.FACHADA[2023431775],'greenwich')
 for(const [id,celda,plantas,rotulos] of [[2039298150,'169_161',2,1],[2023431775,'169_160',4,2]]){
  const datosCelda=tile(celda),antes=JSON.stringify(datosCelda),ring=datosCelda[1].find(p=>p[0]===id)[3]
  assert.ok(e.ctx.centroPropio(id))
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),dentro=c=>c.p.every(p=>p[0]>Math.min(...xs)-2&&p[0]<Math.max(...xs)+2&&p[2]>Math.min(...zs)-2&&p[2]<Math.max(...zs)+2)
  // Ближнюю модель рисует edificios.js, locales.js для своих центров ничего не добавляет.
  const fuente=leer('../dist/edificios.js').toString('utf8')
  const desde=fuente.indexOf('   if(esPavlodar&&centroPropio(id)){'),hasta=fuente.indexOf('   if(id>=54597533',desde)
  assert.ok(desde>=0&&hasta>desde)
  const dibujar=vm.runInContext('(b,id,ring,nivel)=>{const datos=[[id,null,null,ring]];for(const [id,,,ring] of datos){'+fuente.slice(desde,hasta)+'\n}}',e.ctx)
  const propios=[];dibujar({face(m,p,c,uv){propios.push({m,p,c,uv})}},id,ring,2)
  const sector=e.construir(datosCelda),local=sector.caras.filter(dentro)
  assert.equal(local.filter(c=>c.m==='centrosLetreros').length,0,'дубликат модели '+id)
  assert.equal(JSON.stringify(datosCelda),antes,'no modificar los datos de la celda')
  const encima=[...propios,...local]
  assert.equal(encima.filter(c=>c.m==='rotulos').length,0,'rótulo genérico sobre '+id)
  const modelo=[];e.ctx.dibujarCentro({face(m){modelo.push(m)}},id,ring,2)
  assert.ok(modelo.length>12&&encima.filter(c=>c.m==='centrosLetreros').length===modelo.filter(m=>m==='centrosLetreros').length,'falta el modelo propio de '+id)
  // Крыша модели выше обычной коробки из edificios.js.
  assert.ok(Math.max(...encima.flatMap(c=>c.p.map(p=>p[1])))>=.16+3.65*plantas+.27,'la caja genérica asoma sobre '+id)
  let previas=Infinity
  for(const nivel of [2,1,0]){
   const caras=[],b={face(m,p,c,uv){for(const q of p)assert.ok(q.every(Number.isFinite),'vértice no finito');assert.ok(Number.isInteger(c)&&c>=0&&c<=0xffffff,'color no válido');caras.push({m,p,c,uv})}}
   assert.equal(e.ctx.dibujarCentro(b,id,ring,nivel),true)
   assert.ok(caras.length>12&&caras.length<=previas,'nivel '+nivel+': '+caras.length+' caras');previas=caras.length
   assert.ok(caras.length<400,'demasiadas caras: '+caras.length)
   resumen.push(id+'/'+nivel+': '+caras.length)
   const letras=caras.filter(c=>c.m==='centrosLetreros')
   // Вдали ряд плакатов Greenwich на каждом краю нарисован одной панелью атласа.
   assert.equal(letras.length,(id===2039298150?2:rotulos)+(id===2023431775&&nivel===0?2:0))
   for(const f of letras){
    // Западные фасады смотрят на пруд: текст идёт с севера на юг, слева направо.
    if(id===2023431775||f.p[0][0]<43300)assert.ok(f.p[0][2]<f.p[1][2]&&f.uv[0]<f.uv[2],'texto reflejado')
   }
   for(const c of caras)for(const p of c.p)assert.ok(p[0]>Math.min(...xs)-2&&p[0]<Math.max(...xs)+2&&p[2]>Math.min(...zs)-2&&p[2]<Math.max(...zs)+2,'sale del predio '+id)
  }
 }
 console.log('Caras de Батыр/Greenwich (id/nivel): '+resumen.join(', '))
}
function dibujarCentroEsperado(fn,out){fn({face(m,p,c,uv){out.push({m,p,c,uv})}})}
// edificios.js заменяет обычную коробку ЦУМа и Нового ЦУМа на всех уровнях.
{
 const src=leer('../dist/edificios.js').toString('utf8')
 const ini=src.indexOf('   if(esPavlodar&&centroPropio(id)){')
 assert.ok(ini>=0,'нет подключения ЦУМа к edificios.js')
 const fin=src.indexOf('   if(id>=54597533',ini)
 assert.ok(fin>ini)
 const resumen=[]
 for(const pavlodar of [true,false]){
  const e=entorno(pavlodar),ctx=e.ctx

  const ejecutar=vm.runInContext('(function(b,datos,nivel,sector){const otros=[];for(const [id, , ,ring] of datos){\n'+src.slice(ini,fin)+'\n otros.push(id)}return otros})',ctx)
  for(const [id,celda,color] of [[2033043091,'156_157',0x5e4636],[2003478866,'156_158',0x27509a]]){
   const d=tile(celda),antes=JSON.stringify(d),predio=d[1].find(p=>p[0]===id),ring=predio[3]
   for(const nivel of [0,1,2]){
    const caras=[],b={face(m,p,c,uv){caras.push({m,p,c,uv})}}
    const otros=[...ejecutar(b,[predio,[2030503213,4,3,ring]],nivel,d)]
    if(!pavlodar){assert.deepEqual(otros,[id,2030503213]);assert.equal(caras.length,0);continue}
    assert.deepEqual(otros,[2030503213])
    for(const f of caras)for(const p of f.p)assert.ok(p.every(Number.isFinite))
    if(nivel===2){
     const esperado=[];dibujarCentroEsperado(b=>ctx.dibujarCentro(b,id,ring,2),esperado);
     const plano=x=>JSON.stringify(x.map(f=>[f.m,f.p,f.c,f.uv??null]));
     assert.equal(plano(caras),plano(esperado),'ближняя модель должна строиться без locales.js: '+id);
     assert.ok(caras.length>12);
     assert.equal(caras.filter(f=>f.m==='urbano').length,0);
     if(id===2033043091){
      assert.equal(caras.filter(f=>f.m==='centrosLetreros').length,3);
      assert.ok(ctx.mats.centrosLetreros?.map);
     }
     // Вместе с locales.js модель рисуется ровно один раз.
     const junto=caras.slice();
     ctx.construirCentro({b:{face(m,p,c,uv){junto.push({m,p,c,uv})}}},predio,ctx.centroComercialPavlodar(id),d,3.65);
     assert.equal(junto.length,esperado.length,'дубликат модели '+id);
     const tiendas=e.construir(d);
     assert.equal(tiendas.caras.filter(f=>f.m==='centrosLetreros').length,0,'locales.js не должен повторять вывески '+id);
     const только=d.slice();
     только[1]=[predio];
     только[6]=[];
     const отдельно=e.construir(только);
     assert.equal(отдельно.caras.length,0,'общая облицовка или вывеска над '+id);
     continue;
    }
    assert.ok(caras.length<=17,'слишком много граней вдали: '+caras.length)
    assert.equal(caras.filter(f=>f.m==='solid'&&f.c===color).length,ring.length)
    const rotulos=caras.filter(f=>f.m==='centrosLetreros')
    assert.equal(rotulos.length,id===2033043091?1:0)
    for(const f of rotulos){
     assert.ok(f.p[0][2]<f.p[1][2]&&f.uv[0]<f.uv[2],'текст отражён')
     assert.ok(Math.abs(f.p[1][2]-f.p[0][2])>18,'вывеска слишком мала')
    }
    resumen.push(id+'/'+nivel+': '+caras.length)
   }
   if(pavlodar){
    // Без locales.js подробная модель не исчезает.
    let n=0
    ejecutar({face(){n++}},[predio],2,undefined)
    assert.ok(n>0)
   }
   assert.equal(JSON.stringify(d),antes)
  }
 }
 console.log('Средний и дальний вид ЦУМ (id/nivel): '+resumen.join(', '))
}

// Батыр молл и Greenwich вдали (edificios.js, уровни 1 и 0): цвет фасада и надпись к пруду.
{
 const e=entorno(true),resumen=[]
 for(const [id,celda,color,rotulos] of [[2039298150,'169_161',0xb3121f,1],[2023431775,'169_160',0x2f9a3c,2]]){
  const ring=tile(celda)[1].find(p=>p[0]===id)[3]
  for(const nivel of [1,0]){
   const caras=[],b={face(m,p,c,uv){caras.push({m,p,c,uv})}}
   assert.equal(e.ctx.dibujarCentroLejos(b,id,ring,nivel),true)
   assert.equal(caras.filter(f=>f.m==='solid'&&f.c===color).length,ring.length,'цвет фасада вдали '+id)
   const letras=caras.filter(f=>f.m==='centrosLetreros')
   assert.equal(letras.length,(id===2039298150?2:rotulos)+(id===2023431775?2:0))
   for(const f of letras)assert.ok(f.p[0][2]<f.p[1][2]&&f.uv[0]<f.uv[2],'текст отражён')
   if(id===2023431775){
    const крыша=letras.filter(f=>Math.min(...f.p.map(p=>p[1]))>=12.2)
    assert.equal(крыша.length,2,'две вывески на крыше Greenwich')
   }
   assert.ok(caras.length<(id===2039298150?110:60))
   resumen.push(id+'/'+nivel+': '+caras.length)
  }
 }
 assert.equal(e.ctx.dibujarCentroLejos({face(){}},2039298150,tile('169_161')[1].find(p=>p[0]===2039298150)[3],2),false)
 console.log('Батыр/Greenwich вдали (id/nivel): '+resumen.join(', '))
}
// Todos los centros comerciales seleccionados producen geometría finita.
{
 const e=entorno(true),pendientes=datos.HITOS.filter(h=>e.ctx.centroComercialPavlodar(h.id))
 for(const n of ['ЦУМ','Новый ЦУМ','Артур','Квазар','Батыр молл','Атриум'])assert.ok(pendientes.some(h=>h.nombre===n))
 let total=0,maxCaras=0
 const vistos=new Set()
 const t0=performance.now()
 for(const h of pendientes){
  let encontrado=false
  const i0=Math.floor((h.x+128)/256),j0=Math.floor((h.z+243)/256)
  for(let i=i0-1;i<=i0+1&&!encontrado;i++)for(let j=j0-1;j<=j0+1&&!encontrado;j++){
   const id=i+'_'+j
   if(!datos.CELDAS[id])continue
   const d=tile(id)
   if(!d[1].some(b=>b[0]===h.id))continue
   encontrado=true;total++
   if(!vistos.has(id)){
    vistos.add(id)
    const r=e.construir(d)
    maxCaras=Math.max(maxCaras,r.caras.length)
   }
   if(vistos.has(id)&&!e.ctx.centroPropio(h.id)){
    const r=e.construir(d)
    assert.ok(r.textos.some(t=>t.t.toLocaleLowerCase('ru-RU')===h.nombre.toLocaleLowerCase('ru-RU'))||
      r.textos.filter(t=>h.nombre.toLocaleLowerCase('ru-RU').includes(t.t.toLocaleLowerCase('ru-RU'))).length>=1,
      'falta el nombre de '+h.nombre)
   }
  }
  assert.ok(encontrado,'falta el edificio '+h.nombre)
 }
 console.log('Rótulos Pavlodar: texto ruso, kazajo y latino, nombres largos, orientación, Bogotá y aparición correctos; '+total+' centros comerciales, máximo '+maxCaras+' caras por sector, '+Math.round(performance.now()-t0)+' ms')
}

// ТД «Тулпар» (2069855909), Назарбаева 30: своя модель и дальний вид.
{
 const e=entorno(true)
 assert.equal(e.ctx.FACHADA[2069855909],'tulpar')
 assert.ok(e.ctx.centroPropio(2069855909))
 const ring=tile('163_157')[1].find(p=>p[0]===2069855909)[3]
 let previas=Infinity
 const resumen=[]
 for(const nivel of [2,1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentro({face(m,p,c){caras.push({m,p,c})}},2069855909,ring,nivel),true)
  assert.ok(caras.length>12&&caras.length<=previas,'nivel '+nivel)
  previas=caras.length
  assert.equal(caras.filter(c=>c.m==='centrosLetreros').length,nivel===0?2:3,'арка из двух частей и надпись на стекле Тулпара')
  assert.ok(Math.max(...caras.flatMap(c=>c.p.map(p=>p[1])))>=7.73,'крыша Тулпара')
  resumen.push(nivel+': '+caras.length)
 }
 for(const nivel of [1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentroLejos({face(m,p,c){caras.push({m,p,c})}},2069855909,ring,nivel),true)
  assert.equal(caras.filter(c=>c.m==='centrosLetreros').length,2,'две части арки Тулпара вдали')
  assert.ok(caras.some(c=>c.c===0xa7aaa8),'серый фасад Тулпара вдали')
  resumen.push('lejos '+nivel+': '+caras.length)
 }
 assert.equal(e.ctx.dibujarCentroLejos({face(){}},2069855909,ring,2),false)
 {
  // Все три входа есть вблизи и вдали; окна не пересекают двери.
  const варианты=[]
  for(const nivel of [2,1,0]){
   const caras=[];e.ctx.dibujarCentro({face(m,p,c){caras.push({m,p,c})}},2069855909,ring,nivel)
   варианты.push(caras)
  }
  for(const nivel of [1,0]){
   const caras=[];e.ctx.dibujarCentroLejos({face(m,p,c){caras.push({m,p,c})}},2069855909,ring,nivel)
   варианты.push(caras)
  }
  const центр=c=>[0,1,2].map(k=>c.p.reduce((n,p)=>n+p[k],0)/c.p.length)
  const входы=[[41624.89,40034.55,'ниша на юго-западе'],[41647.8,40018.2,'под вывеской'],[41675.4,39936.9,'северное скругление']]
  for(const caras of варианты){
   const двери=caras.filter(c=>c.c===0x477181)
   for(const [x,z,имя] of входы){
    const свои=двери.filter(c=>{const p=центр(c);return Math.hypot(p[0]-x,p[2]-z)<2.5})
    assert.ok(свои.length>0,'вход Тулпара: '+имя)
   }
   assert.equal(двери.length,5,'три входа Тулпара')
   const тёмные=caras.filter(c=>c.c===0x24282a)
   assert.equal(тёмные.length,1,'тёмный вход только в нише')
   assert.ok(Math.hypot(центр(тёмные[0])[0]-41624.89,центр(тёмные[0])[2]-40034.55)<1.5,'тёмный вход в нише')
   assert.ok(caras.some(c=>{
    if(c.c!==0x263033)return false
    const p=центр(c),x=p[0]-41630.68,z=p[2]-40036.33
    const вдоль=(x*.686-z*.728),поперёк=Math.abs(x*.728+z*.686)
    return вдоль>0&&вдоль<8&&поперёк<1.5
   }),'окна на месте прежнего входа')
   for(const d of caras.filter(c=>c.c===0x477181||c.c===0xe6e7df)){
    // Оси вдоль двери и по вертикали.
    const [A,B]=d.p,L=Math.hypot(B[0]-A[0],B[2]-A[2])
    if(L<.01)continue
    const ux=(B[0]-A[0])/L,uz=(B[2]-A[2])/L
    const proj=c=>{
     const u=c.p.map(p=>(p[0]-A[0])*ux+(p[2]-A[2])*uz)
     const v=c.p.map(p=>-(p[0]-A[0])*uz+(p[2]-A[2])*ux)
     const y=c.p.map(p=>p[1])
     return [Math.min(...u),Math.max(...u),Math.min(...v),Math.max(...v),Math.min(...y),Math.max(...y)]
    }
    const a=proj(d)
    for(const w of caras.filter(c=>c.c===0x263033||c.c===0xd8dad5)){
     const b=proj(w)
     const overlap=Math.min(a[1],b[1])-Math.max(a[0],b[0])>.02&&
       Math.min(a[5],b[5])-Math.max(a[4],b[4])>.02
     const рядом=Math.max(b[2],a[2])<=Math.min(b[3],a[3])+.8&&Math.min(b[3],a[3])>=Math.max(b[2],a[2])-.8
     assert.ok(!(overlap&&рядом),'окно Тулпара перекрывает дверь')
    }
   }
  }
 }
 console.log('Тулпар (уровень): '+resumen.join(', '))
}

// ТЦ «Артур» (2069713818), Назарбаева 41: фасад 2021 года, портал ARTUR, полосы, экран и дальний вид.
{
 const e=entorno(true)
 assert.equal(e.ctx.FACHADA[2069713818],'artur')
 assert.ok(e.ctx.centroPropio(2069713818))
 const ring=tile('163_156')[1].find(p=>p[0]===2069713818)[3]
 let previas=Infinity
 const resumen=[]
 for(const nivel of [2,1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentro({face(m,p,c){caras.push({m,p,c})}},2069713818,ring,nivel),true)
  assert.ok(caras.length>12&&caras.length<=previas,'nivel '+nivel+': '+caras.length)
  previas=caras.length
  assert.equal(caras.filter(c=>c.m==='centrosLetreros').length,1,'одна вывеска ARTUR')
  const vyveska=caras.find(c=>c.m==='centrosLetreros')
  assert.ok(Math.min(...vyveska.p.map(p=>p[1]))>=11.6*2/3,'вывеска в верхней трети стекла')
  assert.ok(caras.some(c=>c.m==='glass'&&c.c===0x6c8799),'стекло портала')
  assert.equal(caras.filter(c=>c.c===0xcfd3d6).length,0,'белые панели без швов')
  assert.ok(caras.some(c=>c.c===0x243844),'дверь главного входа')
  const portal=caras.filter(c=>c.c===0x171b1e).flatMap(c=>c.p)
  const pz0=Math.min(...portal.map(p=>p[2])),pz1=Math.max(...portal.map(p=>p[2]))
  assert.ok((()=>{const v=portal.filter(p=>p[1]>11.7).map(p=>p[2]);return Math.max(...v)-Math.min(...v)})()>=13&&(()=>{const v=portal.filter(p=>p[1]>11.7).map(p=>p[2]);return Math.max(...v)-Math.min(...v)})()<=18,'ширина тёмного портала')
  assert.ok(Math.max(...portal.map(p=>p[1]))>11.6,'портал выше кровли')
  assert.ok(pz0<39893.3&&pz1>39893.3,'портал на главном входе')
  assert.ok(caras.filter(c=>c.c===0xf4f5f6).length>=2,'белые панели по сторонам портала')
  assert.ok(caras.some(c=>c.c===0xd9d2c4),'кремовые полосы')
  assert.ok(caras.some(c=>c.c===0x8d6b3c),'золотисто-коричневые вставки')
  assert.ok(caras.some(c=>c.c===0x243c4e),'тёмное стекло')
  assert.ok(caras.some(c=>c.c===0x1b2024),'тёмный цоколь')
  assert.ok(caras.some(c=>Array.isArray(c.c)&&c.c.includes(0x6d4c7d)),'изогнутый экран')
  assert.ok(caras.some(c=>c.c===0x1f4f86),'соты северо-западного угла')
  assert.equal(caras.filter(c=>c.c===0xe4e5df).length,0,'козырька 2017 года нет')
  assert.equal(caras.filter(c=>c.c===0x65879a).length,0,'рядов окон 2017 года нет')
  for(const c of caras.filter(c=>c.c===0xe4e6e8||c.c===0xd9d2c4))assert.equal(c.m,'solid','светлые поверхности solid')
  resumen.push(nivel+': '+caras.length)
 }
 for(const nivel of [1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentroLejos({face(m,p,c){caras.push({m,p,c})}},2069713818,ring,nivel),true)
  assert.ok(caras.some(c=>c.m==='centrosLetreros'),'надпись ARTUR вдали')
  assert.ok(caras.some(c=>c.c===0x171b1e),'портал вдали')
  assert.ok(caras.some(c=>Array.isArray(c.c)&&c.c.includes(0x6d4c7d)),'экран вдали')
  resumen.push('lejos '+nivel+': '+caras.length)
 }
 assert.equal(e.ctx.dibujarCentroLejos({face(){}},2069713818,ring,2),false)
 console.log('Артур (уровень): '+resumen.join(', '))
}

// ТЦ «Квазар» (2010406190), Естая 81: своя модель, надпись, вход и дальний вид.
{
 const e=entorno(true)
 assert.equal(e.ctx.FACHADA[2010406190],'kvazar')
 assert.ok(e.ctx.centroPropio(2010406190))
 const ring=tile('161_158')[1].find(p=>p[0]===2010406190)[3]
 const severA=ring.reduce((m,v)=>v[1]<m[1]?v:m,ring[0])
 const severB=ring.filter(v=>Math.abs(v[0]-41225.71)<.1&&Math.abs(v[1]-40366.34)<.1)[0]
 assert.ok(severB,'западный конец северной стены')
 const dl=Math.hypot(severB[0]-severA[0],severB[1]-severA[1])
 const us=[(severB[0]-severA[0])/dl,(severB[1]-severA[1])/dl]
 const вдоль=v=>(v[0]-severA[0])*us[0]+(v[2]-severA[1])*us[1]
 const центр=c=>c.p.reduce((m,v)=>m+вдоль(v),0)/c.p.length
 const проверитьКрыло=(caras,где)=>{
  const окна=caras.filter(c=>c.c===0xd9d2c4&&c.p.every(v=>v[1]>5&&v[1]<11.2))
  assert.equal(окна.length,6,'шесть окон центральной башенки '+где)
  const bs=окна.flatMap(c=>c.p.map(вдоль))
  assert.ok(Math.abs((Math.min(...bs)+Math.max(...bs))/2-dl/2)<1.5,'башенка по центру '+где)
  const стена=caras.filter(c=>c.c===0xc9b28f&&Math.abs(Math.min(...c.p.map(v=>v[1]))-4.25)<.01&&c.p.every(v=>вдоль(v)>dl/2-5&&вдоль(v)<dl/2+5))
  const ws=стена.flatMap(c=>c.p.map(вдоль))
  assert.ok(ws.length&&Math.abs(Math.max(...ws)-Math.min(...ws)-8)<.05,'ширина башенки 8 м '+где)
  const козырьки=caras.filter(c=>c.c===0xd2a24c)
  assert.ok(козырьки.some(c=>центр(c)<dl/2-8)&&козырьки.some(c=>центр(c)>dl/2+8),'два полосатых козырька '+где)
  assert.ok(caras.some(c=>c.c===0x1d2223&&центр(c)<dl*.25),'арки слева '+где)
  assert.ok(caras.some(c=>c.c===0x1d2223&&центр(c)>dl*.76&&c.p.some(v=>v[1]>4.9)),'арки правого крыла '+где)
  assert.ok(Math.max(...ws)>dl/2,'центр башенки '+где)
  const верх=caras.filter(c=>c.c===0xd2bd9c)
  const высокий=верх.flatMap(c=>c.p).sort((u,v)=>v[1]-u[1])[0]
  assert.ok(высокий&&Math.abs(вдоль(высокий)-dl/2)<.6,'вершина парапета над башенкой '+где)
  const вывески=caras.filter(c=>c.m==='centrosLetreros')
  assert.equal(вывески.length,1,'одна вывеска '+где)
  for(const v of вывески[0].p){
   assert.ok(вдоль(v)>dl/2+4.2&&вдоль(v)<dl*.765,'вывеска целиком на стекле '+где)
   assert.ok(v[1]>4.65&&v[1]<11.4,'вывеска ниже парапета '+где)
  }
  // Сравнить верх вывески с высотой парапета в ближайших точках.
  const правый=Math.max(...вывески[0].p.map(вдоль))
  const верхВывески=Math.max(...вывески[0].p.map(v=>v[1]))
  for(const c of верх)for(const v of c.p){
   if(вдоль(v)>=dl/2+4&&вдоль(v)<=правый&&Math.abs(вдоль(v)-правый)<3)
    assert.ok(верхВывески<12.4+1.7,'вывеска под волной '+где)
  }
 }
 let previas=Infinity
 const resumen=[]
 for(const nivel of [2,1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentro({face(m,p,c){caras.push({m,p,c})}},2010406190,ring,nivel),true)
  assert.ok(caras.length>12&&caras.length<=previas,'nivel '+nivel+': '+caras.length)
  previas=caras.length
  assert.ok(caras.some(c=>c.m==='centrosLetreros'),'надпись «Квазар»')
  assert.ok(caras.some(c=>c.c===0x6f8f9c),'дверь входа')
  assert.ok(caras.some(c=>c.c===0x1d2223),'тёмные арки слева')
  assert.ok(caras.some(c=>c.c===0xd2a24c),'полосатый козырёк')
  const alturas=caras.flatMap(c=>c.p.map(p=>p[1]))
  assert.ok(Math.max(...alturas)>13.8&&Math.max(...alturas)<=14.11,'волнистый парапет выше крыши')
  assert.ok(caras.some(c=>c.c===0x1d2223&&c.p.some(p=>p[1]>4.9)),'высокие арки')
  проверитьКрыло(caras,'уровень '+nivel)
  resumen.push(nivel+': '+caras.length)
 }
 for(const nivel of [1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentroLejos({face(m,p,c){caras.push({m,p,c})}},2010406190,ring,nivel),true)
  assert.ok(caras.some(c=>c.m==='centrosLetreros'),'надпись «Квазар» вдали')
  const vidrio=caras.filter(c=>c.c===0x6f8286)
  assert.ok(vidrio.some(c=>Math.min(...c.p.map(p=>p[1]))<4.5)&&vidrio.length>=8,'основная стеклянная полоса вдали')
  assert.ok(Math.max(...caras.flatMap(c=>c.p.map(p=>p[1])))>13.8,'волнистый парапет вдали')
  проверитьКрыло(caras,'дальний вид '+nivel)
  resumen.push('lejos '+nivel+': '+caras.length)
 }
 assert.equal(e.ctx.dibujarCentroLejos({face(){}},2010406190,ring,2),false)
 console.log('Квазар (уровень): '+resumen.join(', '))
}

// Bayanmall (2090830955), Назарбаева 36: восточный фасад к площади, вход OSM, щит и дальний вид.
{
 const e=entorno(true)
 assert.equal(e.ctx.FACHADA[2090830955],'bayanmall')
 assert.ok(e.ctx.centroPropio(2090830955))
 const ring=tile('163_159')[1].find(p=>p[0]===2090830955)[3]
 const resumen=[]
 const проверить=(caras,где)=>{
  const letras=caras.filter(c=>c.m==='centrosLetreros')
  assert.equal(letras.length,2,'щит и надпись между лентами '+где)
  for(const f of letras){
   assert.ok(Array.isArray(f.uv)&&f.uv.length===8,'UV надписи '+где)
   const pts=f.p.map((p,i)=>({p,u:f.uv[2*i],v:f.uv[2*i+1]}))
   const ys=pts.map(q=>q.p[1]),ysred=(Math.min(...ys)+Math.max(...ys))/2
   const niz=pts.filter(q=>q.p[1]<ysred).sort((a,b)=>a.u-b.u)
   const verh=pts.filter(q=>q.p[1]>ysred)
   assert.equal(niz.length,2,'нижний край надписи '+где)
   assert.ok(niz[1].u>niz[0].u,'U возрастает '+где)
   // Зритель смотрит на запад; его правая сторона — север (-z).
   const dx=niz[1].p[0]-niz[0].p[0],dz=niz[1].p[2]-niz[0].p[2]
   const dl=Math.hypot(dx,dz)
   assert.ok(-dz/dl>.95,'ось U направлена вправо для зрителя '+где)
   assert.ok(verh.every(q=>q.v>Math.max(...niz.map(r=>r.v))),'надпись не перевёрнута '+где)
  }
  const roof=letras.filter(c=>Math.min(...c.p.map(p=>p[1]))>10)
  assert.equal(roof.length,1,'один щит на крыше '+где)
  const znak=roof[0].p
  assert.ok(Math.min(...znak.map(p=>p[0]))>41756,'щит на восточной стене '+где)
  assert.ok(Math.max(...znak.map(p=>p[1]))<15,'щит не выше 15 м '+где)
  assert.ok(caras.some(c=>c.c===0x8fb4c4)&&caras.some(c=>c.c===0x7ea6b8),'две ленты остекления '+где)
  for(const glass of [0x8fb4c4,0x7ea6b8])for(const c of caras.filter(c=>c.c===glass))
   assert.ok(Math.min(...c.p.map(p=>p[1]))>=1.65,'стекло выше подиума '+где)
  const mullions=caras.filter(c=>c.c===0xf2f1ec&&(()=>{
   const xs=c.p.map(p=>p[0]),zs=c.p.map(p=>p[2]),ys=c.p.map(p=>p[1])
   return Math.max(...ys)-Math.min(...ys)>2&&Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))<.2
  })())
  assert.ok(mullions.filter(c=>Math.min(...c.p.map(p=>p[1]))<5).length>=6,'импосты нижней ленты '+где)
  assert.ok(mullions.filter(c=>Math.min(...c.p.map(p=>p[1]))>5).length>=6,'импосты верхней ленты '+где)
  const dver=caras.find(c=>c.c===0x5d7f8e)?.p
  assert.ok(dver,'дверь входа '+где)
  const dz=(Math.min(...dver.map(p=>p[2]))+Math.max(...dver.map(p=>p[2])))/2
  assert.ok(Math.abs(dz-40669.58)<1.2,'вход у узла OSM '+где)
  assert.ok(Math.abs(Math.min(...dver.map(p=>p[1]))-1.65)<.01,'дверь на подиуме '+где)
  const round=caras.filter(c=>c.c===0xd3d5d3).flatMap(c=>c.p)
  assert.ok(round.length&&Math.min(...round.map(p=>p[2]))>40674,'скругление у южного конца восточной стены '+где)
  assert.ok(caras.some(c=>c.c===0xcfc8ba),'лестница '+где)
  assert.ok(caras.some(c=>c.c===0xe0dacb),'светлый подиум '+где)
  assert.ok(caras.some(c=>c.c===0x343638),'тёмные перила '+где)
 }
 for(const nivel of [2,1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentro({face(m,p,c,uv){caras.push({m,p,c,uv})}},2090830955,ring,nivel),true)
  проверить(caras,'вблизи '+nivel)
  resumen.push(nivel+': '+caras.length)
 }
 for(const nivel of [1,0]){
  const caras=[]
  assert.equal(e.ctx.dibujarCentroLejos({face(m,p,c,uv){caras.push({m,p,c,uv})}},2090830955,ring,nivel),true)
  проверить(caras,'вдали '+nivel)
  resumen.push('lejos '+nivel+': '+caras.length)
 }
 const src=leer('../dist/centrosPavlodar.js').toString()
 const atlasText=src.slice(src.indexOf('const ATLAS={'),src.indexOf('function letreros()'))
 const slots=[...atlasText.matchAll(/(\w+):\[(\d+),(\d+),(\d+),(\d+)\]/g)].map(m=>[m[1],...m.slice(2).map(Number)])
 for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
  const [a,x,y,w,h]=slots[i],[b,X,Y,W,H]=slots[j]
  if(!a.startsWith('bayan')&&!b.startsWith('bayan'))continue
  assert.ok(x+w<=X||X+W<=x||y+h<=Y||Y+H<=y,'атлас: '+a+' пересекается с '+b)
 }
 console.log('Bayanmall (уровень): '+resumen.join(', '))
}
