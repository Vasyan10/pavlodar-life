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
   beginPath(){},rect(){},clip(){},fillRect(){},drawImage(){},
   measureText(t){const n=Number(/([\d.]+)px/.exec(this.font)?.[1]||10);return {width:[...String(t)].length*n*.6}},
   fillText(t,x,y,max){textos.push({t,x,y,max,width:this.measureText(t).width,m:[...this.m]})}
  }
  c.getContext=()=>g;lienzos.push(c);return c
 }}
 class CanvasTexture{constructor(c){this.image=c;this.repeat={set(){}};this.offset={y:0}}}
 class Material{constructor(o){Object.assign(this,o)}}
 const T={CanvasTexture,MeshPhongMaterial:Material,SRGBColorSpace:'srgb'}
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
// ЦУМ: rótulo grande con su nombre en el propio edificio.
{
 const e=entorno(true),d=tile('156_157'),antes=JSON.stringify(d),r=e.construir(d)
 assert.equal(JSON.stringify(d),antes,'no modificar los datos de la celda')
 const grandes=r.caras.filter(c=>c.m==='rotulos'&&c.p.every(p=>p[1]>5))
 assert.ok(grandes.some(c=>c.p.every(p=>p[0]>40013&&p[0]<40059&&p[2]<40191&&p[2]>40186)),'falta el rótulo grande del ЦУМ')
 assert.ok(r.textos.some(t=>t.t==='ЦУМ'))
 // Los edificios reservados junto a la aparición conservan sus rótulos anteriores.
 for(const n of ['Бургер Кинг','Makdi','Крендель'])assert.ok(!r.textos.some(t=>t.t===n),'cambió el entorno de aparición: '+n)
 assert.equal(e.ctx.centroComercialPavlodar(2005206128),null)
 assert.equal(e.construir(d,1).caras.length,0)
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
   if(vistos.has(id)){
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
