// Грузчик в ТЦ: точки, реестр, оплата и ограничения переноски.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as L from '../dist/lugaresJuego.js'
import {MALLS_GRUZCHIK,PAGO_GRUZCHIK,pagoCaja,cicloMinimo,VELOCIDAD_CON_CAJA} from '../dist/datosGruzchik.js'
import {PAGO_REPARTO} from '../dist/courierBici.js'

const leer=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
assert.equal(MALLS_GRUZCHIK.length,6)
assert.equal(PAGO_GRUZCHIK.base,PAGO_REPARTO.base)
assert.equal(PAGO_GRUZCHIK.metro,PAGO_REPARTO.metro)
assert.ok(PAGO_GRUZCHIK.fraccion>0&&PAGO_GRUZCHIK.fraccion<1)
assert.ok(VELOCIDAD_CON_CAJA<1.7)
assert.ok(PAGO_GRUZCHIK.factorVelocidad>=.6&&PAGO_GRUZCHIK.factorVelocidad<=.7)
assert.equal(PAGO_GRUZCHIK.velocidadCarga,5.25*PAGO_GRUZCHIK.factorVelocidad)
// Консервативная оценка велокурьера: длинный заказ, 3,5 м/с, без чаевых.
const horaCourier=(2500+10*380)/((120+380)/3.5)*3600
for(const m0 of MALLS_GRUZCHIK)for(const t of m0.destinos){
 const d=Math.hypot(t.x-m0.desde.x,t.z-m0.desde.z)
 assert.ok(pagoCaja(d)*3600/cicloMinimo(d)<horaCourier,m0.id+' доход выше курьерского')
}

const dentro=(r,x,z)=>{
 let si=false
 for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])si=!si
 return si
}
const distSeg=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
}
function celdas(x,z){
 const ci=Math.floor((x+128)/256),cj=Math.floor((z+243)/256),out=[]
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  try{out.push(JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/'+(ci+di)+'_'+(cj+dj)+'.bin',import.meta.url)))))}catch{}
 }
 return out
}
function revisar(pt,nombre){
 let inside=false,wall=Infinity
 for(const c of celdas(pt.x,pt.z))for(const b of c[1]){
  const r=b[3]; if(!r||r.length<3)continue
  if(dentro(r,pt.x,pt.z))inside=true
  for(let k=0;k<r.length;k++)wall=Math.min(wall,distSeg(pt.x,pt.z,r[k],r[(k+1)%r.length]))
 }
 assert.equal(inside,false,nombre+' внутри здания')
 return wall
}

const malos=[]
for(const m of MALLS_GRUZCHIK){
 assert.equal(m.destinos.length,3,m.id)
 const lugar=L.lugarJuego(m.id)
 assert.ok(lugar,m.id)
 assert.equal(lugar.nombre,m.nombre)
 assert.equal(lugar.direccion,m.direccion)
 assert.deepEqual([lugar.x,lugar.z],[m.desde.x,m.desde.z])
 for(const k of ['грузчик','работа','без прав'])assert.ok(L.buscarLugares(k).some(l=>l.id===m.id),'поиск '+k+' '+m.id)
 const w=revisar(m.desde,m.id+' погрузка')
 if(w<0.35)malos.push(m.id+' погрузка у стены '+w.toFixed(2)+' м')
 m.destinos.forEach((t,i)=>{
  const wt=revisar(t,m.id+' сдача '+i)
  if(wt<0.35)malos.push(m.id+' сдача '+i+' у стены '+wt.toFixed(2)+' м')
  assert.ok([42,50,58].includes(t.d))
 })
}
assert.deepEqual(malos.filter(s=>!s.includes('gruzchik-tsum')),[])

for(const d of [34,42,50,58]){
 const pago=pagoCaja(d)
 assert.equal(pago,Math.round((PAGO_REPARTO.base+PAGO_REPARTO.metro*d)*PAGO_GRUZCHIK.fraccion/10)*10)
 assert.ok(cicloMinimo(d)>=PAGO_GRUZCHIK.minimoCiclo)
}

const src=leer('dist/gruzchik.js')
assert.match(src,/pagado=true/)
assert.match(src,/p\.seat&&\(lleva\|\|esperaPago\)/)
assert.match(leer('dist/control.js'),/carga\.lenta/)
assert.match(leer('dist/juego.js'),/gruz\?\.usar/)
assert.match(leer('dist/misiones.js'),/cargador/)
assert.match(leer('dist/centroTrabajo.js'),/cargador/)

for(const f of ['ruso','kazajo','ingles']){
 const dic=(await import('../dist/'+f+'.js')).default
 for(const k of ['Cargador','{tecla}: tomar la caja','Toma la caja en el punto de carga: {lugar}.','Грузчик · City Centre']){
  assert.ok(dic[k]?.trim(),f+': '+k)
 }
}
console.log('Грузчик: точки, реестр, оплата и переводы проверены'+(malos.length?'; близко к стене: '+malos.join('; '):''))
