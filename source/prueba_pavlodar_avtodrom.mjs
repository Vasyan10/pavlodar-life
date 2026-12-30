// АвтоЦОН и автодром: ни один твёрдый объект ландшафта (ограждение, фонари, знаки, деревья) и его коллизия
// не стоят на проездах автодрома и маршруте экзамена; в ограждении есть проём у входа.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Все секторы ландшафта собираются по настоящим данным; коллизии сверяются с построенными мешами.
{
 const {readdirSync}=await import('node:fs')
 const {gunzipSync}=await import('node:zlib')
 const {register}=await import('node:module')
 const {performance}=await import('node:perf_hooks')
 const T=await import('../dist/three.module.min.js')
 const names=new Set()
 for(const f of readdirSync(new URL('../dist/',import.meta.url)).filter(f=>f.endsWith('.js')&&!f.startsWith('three.'))){
  const s=readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
  for(const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*render[.]js['"]/g))
   for(const part of m[1].split(',')){const n=part.trim().split(/\s+as\s+/)[0];if(n)names.add(n)}
 }
 names.delete('T');names.delete('scene')
 const three=new URL('../dist/three.module.min.js',import.meta.url).href
 const stub='import * as T from '+JSON.stringify(three)+';\nexport {T};\nexport const scene=new T.Group();\n'+
  'const px=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:px,apply:()=>px,construct:()=>px,set:()=>true});\n'+
  [...names].map(n=>'export const '+n+'=px;').join('\n')
 const hook='export async function resolve(s,c,next){if(/render[.]js$/.test(s))return {url:"stub:kolizii-render",shortCircuit:true};return next(s,c)}\n'+
  'export async function load(u,c,next){if(u==="stub:kolizii-render")return {format:"module",shortCircuit:true,source:'+JSON.stringify(stub)+'};return next(u,c)}'
 register('data:text/javascript,'+encodeURIComponent(hook))
 globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
 globalThis.fetch=async f=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../dist/'+String(f).split('?')[0],import.meta.url),'utf8'))})
 const E=await import('../dist/espacio.js')
 const L=await import('../dist/paisajePavlodar.js')
 const dir=new URL('../dist/',import.meta.url)
 const leer=(f)=>JSON.parse(readFileSync(new URL(f,dir),'utf8'))
 const city=(id)=>{
  try{const raw=readFileSync(new URL('pavlodar/'+id+'.bin',dir));return JSON.parse((raw[0]===31&&raw[1]===139?gunzipSync(raw):raw).toString())}catch{return [[],[],[],[],[],[],[],[],[]]}
 }
 for(let a=156;a<=158;a++)for(let b=143;b<=145;b++){const key=a+'_'+b;E.registrar(key,[city(key)[0],[],[],[]])}
 const hit=(x,z,r=0)=>E.bloqueo(x,z,r,null,false)!==0
 L.prepararPaisaje('157_144')
 await new Promise(r=>setTimeout(r,100))
 const g=new T.Group();new T.Group().add(g)
 L.montarPaisaje({id:'157_144'},city('157_144'),2,g)
 const Z111=JSON.parse(readFileSync('/workspace/shared/avtoczon-zona.json','utf8'))
 const A=g.userData.avtodrom
 assert.ok(A,'автодром не построен в клетке 157_144')
 assert.ok(A.ograda>70,'мало секций ограждения: '+A.ograda)
 assert.ok(A.fonari>=8,'мало фонарей: '+A.fonari)
 assert.ok(A.znaki>=3,'мало знаков: '+A.znaki)
 assert.equal(A.konusy,0,'свои конусы дублируют конусы PR #111')
 assert.ok(A.kust.length>=10,'мало кустов: '+A.kust.length)
 assert.ok(g.children.some(o=>o.name==='avtodrom-gazon'),'нет газона')

 // Маршрут экзамена и выезд с учебной площадки: полоса шириной 3,5 м (радиус 1,75 м) свободна от коллизий.
 const J=JSON.parse(readFileSync('/workspace/shared/autoescuela.json','utf8').toString())
 const linii=[J.route.path,J.lot.exit.path]
 let prob=0,tochek=0
 for(const pts of linii)for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l
  for(let t=0;t<=l;t+=.5){
   const x=a[0]+(b[0]-a[0])*t/l,z=a[1]+(b[1]-a[1])*t/l
   for(const s of [-1.75,-.9,0,.9,1.75]){
    tochek++
    if(hit(x+nx*s,z+nz*s,.05)){prob++;if(prob<6)console.error('препятствие на маршруте',(x+nx*s).toFixed(2),(z+nz*s).toFixed(2))}
   }
  }
 }
 assert.equal(prob,0,'на маршруте экзамена есть препятствия: '+prob)

 // Все записанные твёрдые объекты: запас до края проезда не меньше 1 м, и у каждого есть коллизия.
 for(const o of A.tverdye){
  const zap=L.avtodromZapas(o.x,o.z)-o.r
  assert.ok(zap>=(o.tip==='ograda'?.8:1.0)-1e-6,o.tip+' близко к проезду: '+o.x.toFixed(2)+','+o.z.toFixed(2)+' запас '+zap.toFixed(2))
  assert.ok(hit(o.x,o.z,.01),'нет коллизии '+o.tip+' '+o.x+','+o.z)
 }
 for(const [x,z] of A.kust)assert.ok(L.avtodromZapas(x,z)-.9>=.8,'куст близко к проезду '+x+','+z)

 // Проём в северном ограждении: точки проёма проходимы, рядом ограждение держит.
 for(let x=40312;x<=40321.5;x+=.5)assert.ok(!hit(x,36728.4,.2),'проём закрыт у '+x)
 assert.ok(hit(40308.4,36728.6,.05)&&hit(40326,36728.3,.05),'нет ограждения рядом с проёмом')
 // Пеший проход от входа (ширина 3 м) проходит через проём.
 const wp=Z111.paths.find(q=>q.id==='entrance-to-lot')
 for(let i=1;i<wp.points.length;i++){
  const a=wp.points[i-1],b=wp.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l
  for(let t=0;t<=l;t+=.5)for(const s of [-1.3,0,1.3]){
   const x=a[0]+(b[0]-a[0])*t/l+nx*s,z=a[1]+(b[1]-a[1])*t/l+nz*s
   if(z>36700)assert.ok(!hit(x,z,.05),'пеший проход перекрыт '+x.toFixed(2)+','+z.toFixed(2))
  }
 }
 // Проём у стартовых ворот World Builder на южной стороне.
 for(let x=40313;x<=40320;x+=.5)assert.ok(!hit(x,36854.4,.2),'южный проём закрыт у '+x)
 // Ничего из ландшафта не стоит на занятых местах PR #111 (кроме коридора маршрута, он проверяется по проездам).
 const dz=(p,a,b)=>{const dx=b[0]-a[0],dd=b[1]-a[1],l=dx*dx+dd*dd,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dd)/l)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dd)}
 const zanyato=(x,z,r)=>[...Z111.props,...Z111.collisionProps,...Z111.interactionAreas].some(q=>Math.hypot(q.x-x,q.z-z)<q.radius+r)
  ||Z111.cones.some(q=>Math.hypot(q.x-x,q.z-z)<.6+r)
  ||Z111.paths.filter(q=>q.id!=='exam-route').some(q=>q.points.some((b,i)=>i&&dz([x,z],q.points[i-1],b)<q.radius+r))
 for(const o of A.tverdye)assert.ok(!zanyato(o.x,o.z,o.tip==='ograda'?.3:o.r),o.tip+' на месте PR #111 '+o.x.toFixed(2)+','+o.z.toFixed(2))
 for(const [x,z] of A.kust)assert.ok(!zanyato(x,z,.8),'куст на месте PR #111 '+x+','+z)
 console.log('OK avtodrom:',{ograda:A.ograda,fonari:A.fonari,znaki:A.znaki,konusy:A.konusy,kust:A.kust.length,derevya:A.derevya.length,tochekMarshruta:tochek})
}
