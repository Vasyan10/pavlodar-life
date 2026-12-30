// node source/prueba_pavlodar_sentidos.mjs
// Sentidos únicos sobre las vías reales de Pavlodar; los peatones pueden ir en ambos sentidos.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {crearGrafo,calcularRuta} from '../dist/rutas.js'
import {enPavlodar,PAVLODAR,HITOS} from '../dist/pavlodarMundo.js'

const [vias]=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))))
const grafo=crearGrafo(vias,enPavlodar)
const unicas=vias.filter(v=>v[3])
assert.ok(unicas.length>=224,'faltan sentidos únicos en atlas.bin: '+unicas.length)

const S=100,grid=new Map()
for(const [,nombre,path,dir=0] of vias)for(let i=1;i<path.length;i++){
 const [x,z]=path[i-1],[X,Z]=path[i],dx=X-x,dz=Z-z,l2=dx*dx+dz*dz
 if(l2<1e-4)continue
 const seg={x,z,dx,dz,l2,dir:dir||0,nombre}
 for(let a=Math.floor(Math.min(x,X)/S);a<=Math.floor(Math.max(x,X)/S);a++)
 for(let b=Math.floor(Math.min(z,Z)/S);b<=Math.floor(Math.max(z,Z)/S);b++){
  const k=a+','+b
  if(!grid.has(k))grid.set(k,[])
  grid.get(k).push(seg)
 }
}

// Comprueba la geometría completa, incluido el tramo inicial desde mitad de calle.
function verificar(r,etiqueta){
 let wrong=0,unknown=0,one=0
 for(let i=1;i<r.puntos.length;i++){
  const [x,z]=r.puntos[i-1],[X,Z]=r.puntos[i],dx=X-x,dz=Z-z,l=Math.hypot(dx,dz)
  if(l<.05)continue
  const n=Math.max(1,Math.ceil(l/10))
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,mx=x+dx*t,mz=z+dz*t
   let good=false,goodOne=false,bad=false
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)
   for(const s of grid.get((Math.floor(mx/S)+a)+','+(Math.floor(mz/S)+b))||[]){
    const u=Math.max(0,Math.min(1,((mx-s.x)*s.dx+(mz-s.z)*s.dz)/s.l2))
    if(Math.hypot(s.x+u*s.dx-mx,s.z+u*s.dz-mz)>.35)continue
    const dot=dx*s.dx+dz*s.dz
    if(Math.abs(dot)/(l*Math.sqrt(s.l2))<.95)continue
    if(!s.dir)good=true
    else if(Math.sign(dot)===s.dir){good=true;goodOne=true}
    else bad=true
   }
   if(good){if(goodOne)one++}
   else if(bad)wrong++
   else unknown++
  }
 }
 return {wrong,unknown,one,etiqueta}
}

const punto=(s,t)=>[s.x1+s.dx*t,s.z1+s.dz*t]
const unicos=grafo.segmentos.filter(s=>s.sentido&&s.l>=40)
let rutas=0,rodeos=0,sinRuta=0,peatonContra=0
const paso=Math.max(1,Math.floor(unicos.length/16))
for(let i=0;i<unicos.length;i+=paso){
 const s=unicos[i]
 const atras=punto(s,s.sentido>0?.2:.8),delante=punto(s,s.sentido>0?.8:.2)
 const directa=calcularRuta(grafo,...atras,...delante)
 assert.ok(directa,'ruta directa ausente: '+s.nombre)
 const pie=calcularRuta(grafo,...delante,...atras,{pie:true})
 assert.ok(pie,'ruta peatonal ausente')
 assert.ok(Math.abs(pie.distancia-s.l*.6)<1,'a pie debe ir directo por '+s.nombre+': '+pie.distancia)
 peatonContra+=verificar(pie,'pie').wrong

 for(const [a,b,modo] of [[atras,delante,'directa'],[delante,atras,'vuelta']]){
  const r=modo==='directa'?directa:calcularRuta(grafo,...a,...b)
  if(!r){assert.equal(modo,'vuelta');sinRuta++;continue}
  const c=verificar(r,s.nombre+' '+modo)
  assert.equal(c.wrong,0,'vehículo en contra: '+JSON.stringify({c,a,b}))
  assert.equal(c.unknown,0,'ruta fuera de las vías: '+JSON.stringify({c,a,b}))
  assert.ok(Math.hypot(r.puntos[0][0]-a[0],r.puntos[0][1]-a[1])<2,'inicio mal ajustado: '+s.nombre)
  if(modo==='directa')assert.ok(Math.abs(r.distancia-s.l*.6)<1,'ruta permitida demasiado larga: '+s.nombre)
  else{assert.ok(r.distancia>s.l*.6+1,'debe rodear: '+s.nombre);rodeos++}
  rutas++
 }
}
assert.ok(rutas>=20)
assert.ok(rodeos>=8,'pocos rodeos comprobados: '+rodeos)
assert.ok(peatonContra>0,'el verificador debe detectar trayectos en contra')

// El mismo dato real codificado como -1 debe conservar sus restricciones.
const invertidas=crearGrafo(vias.map(v=>v[3]?[v[0],v[1],[...v[2]].reverse(),-v[3]]:v),enPavlodar)
const tsum=HITOS.find(h=>h.nombre==='ЦУМ')
const [sx,sz]=PAVLODAR.spawn
const coche=calcularRuta(grafo,sx,sz,tsum.x,tsum.z)
const cocheInv=calcularRuta(invertidas,sx,sz,tsum.x,tsum.z)
const andando=calcularRuta(grafo,sx,sz,tsum.x,tsum.z,{pie:true})
assert.ok(coche&&cocheInv&&andando)
assert.ok(Math.abs(coche.distancia-cocheInv.distancia)<1,'-1 debe equivaler a invertir la línea')
for(const r of [coche,cocheInv]){
 const c=verificar(r,'ЦУМ')
 assert.equal(c.wrong+c.unknown,0,JSON.stringify(c))
}
assert.ok(andando.distancia<300,'desvío peatonal al ЦУМ: '+andando.distancia)
assert.ok(andando.distancia<coche.distancia)

// Salida hacia Омск: no hay camino legal de vuelta al centro.
const pr=PAVLODAR.projection
const omsk=[pr.offset_x+(76.8667-pr.origin_lon)*pr.meters_per_degree_lon,pr.offset_z-(52.4011-pr.origin_lat)*pr.meters_per_degree_lat]
const t0=performance.now()
assert.equal(calcularRuta(grafo,...omsk,sx,sz),null,'no debe devolver una ruta ilegal desde Омск - Павлодар')
assert.ok(performance.now()-t0<1000,'la ausencia de ruta debe detectarse sin bloquear el juego')
assert.ok(calcularRuta(grafo,sx,sz,...omsk),'sí debe existir la ida hacia Омск')
assert.ok(calcularRuta(grafo,...omsk,sx,sz,{pie:true}),'a pie se puede volver desde la salida a Омск')

console.log('Pavlodar sentidos: '+unicas.length+' vías únicas; '+rutas+' rutas legales desde mitad de tramo, '+rodeos+' rodeos, '+sinRuta+' sin ruta; ЦУМ coche '+Math.round(coche.distancia)+' m, a pie '+Math.round(andando.distancia)+' m; Омск OK')
