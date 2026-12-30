// Грузоперевозки, часть 1: ставка по расстоянию, аренда, порог 20 заказов такси и отдельный счётчик.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {crearGrafo,calcularRuta} from '../dist/rutas.js'
import {enPavlodar} from '../dist/pavlodarMundo.js'
import {pagoGruz,ARRIENDO_GRUZ,PEDIDOS_TAXI_GRUZ,PUNTOS_GRUZ,PLATAFORMA_GRUZ,nivelCamion,puntoGuia,elegirPedidoGruz,MAX_REIS_GRUZ,TARIFA_GRUZ,metrosRutaGruz,RUTAS_GRUZ} from '../dist/cargaUrbana.js'
import {CLAVES_CUENTA} from '../dist/almacenCuenta.js'

assert.equal(PEDIDOS_TAXI_GRUZ,20)
assert.equal(ARRIENDO_GRUZ,13800)
assert.equal(TARIFA_GRUZ.redondeo,1)
assert.equal(pagoGruz(2000),Math.round(628+1.374*2000))
assert.equal(pagoGruz(0),628)
assert.equal(MAX_REIS_GRUZ,6500)
assert.equal(nivelCamion(0).id,'kamaz')
assert.equal(nivelCamion(10).id,'kamaz_mejor')
assert.equal(nivelCamion(20).id,'semi')
assert.equal(PLATAFORMA_GRUZ.direccion,'ул. Бекмаханова, 153/1')
assert.equal(PUNTOS_GRUZ.length,6)
assert.deepEqual(PUNTOS_GRUZ.map(p=>p.id).sort(),['factory-koktem','factory-molzavod','factory-plastotkos','warehouse-astra','warehouse-avtobaza','warehouse-metro'])
const mol=PUNTOS_GRUZ.find(p=>p.id==='factory-molzavod')
assert.equal(mol.ruta,'detour')
assert.deepEqual(mol.accessPath[1],[38947.3,36599.6])
const guia=puntoGuia(mol,38977.4,36626.8)
assert.ok(Math.hypot(guia.x-mol.x,guia.z-mol.z)>5,'у выезда молзавода метка ведёт по объезду, а не сквозь здание')
const juegoSrc=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.match(juegoSrc,/arriendo:ARRIENDO_VEHICULO/)
for(const p of PUNTOS_GRUZ){
 assert.ok(p.nombre&&p.direccion,'у точки есть имя и адрес')
 assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.z))
}
assert.ok(CLAVES_CUENTA.includes('carga'))

const src=readFileSync(new URL('../dist/cargaUrbana.js',import.meta.url),'utf8')
assert.match(src,/totales\?\.taxi/)
assert.match(src,/abrirPrueba/)
assert.doesNotMatch(src,/obj\?\.visible===false/)
assert.match(src,/Terminar turno/)
const ruso=readFileSync(new URL('../dist/ruso.js',import.meta.url),'utf8')
assert.match(ruso,/Закончить смену/)
const juego=readFileSync(new URL('../dist/juego.js',import.meta.url),'utf8')
assert.match(juego,/gruzPerevozka\?\.usar\(\)/)
assert.match(juego,/prueba:modoPrueba/)


// Время движения грузовика nhr по дорожному графу, секунды, без остановки на F.
const TIEMPOS=[
 ["factory-plastotkos","factory-molzavod",636.8],
 ["factory-plastotkos","factory-koktem",686.7],
 ["factory-plastotkos","warehouse-metro",591.4],
 ["factory-plastotkos","warehouse-astra",972.2],
 ["factory-plastotkos","warehouse-avtobaza",513.0],
 ["factory-molzavod","factory-plastotkos",663.3],
 ["factory-molzavod","factory-koktem",108.6],
 ["factory-molzavod","warehouse-metro",115.3],
 ["factory-molzavod","warehouse-astra",421.5],
 ["factory-molzavod","warehouse-avtobaza",712.5],
 ["factory-koktem","factory-plastotkos",714.1],
 ["factory-koktem","factory-molzavod",108.6],
 ["factory-koktem","warehouse-metro",166.1],
 ["factory-koktem","warehouse-astra",363.2],
 ["factory-koktem","warehouse-avtobaza",763.3],
 ["warehouse-metro","factory-plastotkos",619.4],
 ["warehouse-metro","factory-molzavod",116.7],
 ["warehouse-metro","factory-koktem",166.5],
 ["warehouse-metro","warehouse-astra",452.1],
 ["warehouse-metro","warehouse-avtobaza",666.6],
 ["warehouse-astra","factory-plastotkos",999.0],
 ["warehouse-astra","factory-molzavod",421.0],
 ["warehouse-astra","factory-koktem",362.6],
 ["warehouse-astra","warehouse-metro",451.1],
 ["warehouse-astra","warehouse-avtobaza",1048.3],
 ["warehouse-avtobaza","factory-plastotkos",516.7],
 ["warehouse-avtobaza","factory-molzavod",710.8],
 ["warehouse-avtobaza","factory-koktem",760.7],
 ["warehouse-avtobaza","warehouse-metro",674.8],
 ["warehouse-avtobaza","warehouse-astra",1046.4],
 ["gruzPloshadka","factory-plastotkos",72.7],
 ["gruzPloshadka","factory-molzavod",584.0],
 ["gruzPloshadka","factory-koktem",633.8],
 ["gruzPloshadka","warehouse-metro",538.5],
 ["gruzPloshadka","warehouse-astra",919.3],
 ["gruzPloshadka","warehouse-avtobaza",496.3]
]
const tiempo=new Map(TIEMPOS.map(([a,b,t])=>[a+'>'+b,t]))
const todos=[PLATAFORMA_GRUZ,...PUNTOS_GRUZ]
const porId=new Map(todos.map(p=>[p.id,p]))
const largoCamino=path=>path?path.reduce((n,q,i)=>i?n+Math.hypot(q[0]-path[i-1][0],q[1]-path[i-1][1]):0,0):0

{
 const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))).toString('utf8'))
 const grafo=crearGrafo(atlas[0],enPavlodar)
 const fin=p=>p.accessPath?.at(-1)??[p.x,p.z]
 let minimo=Infinity,maximo=0,pares=0
 for(const [ai,bi,t] of TIEMPOS){
  const a=porId.get(ai),b=porId.get(bi)
  const r=calcularRuta(grafo,...fin(a),...fin(b))
  assert.ok(r,'есть дорога '+ai+' > '+bi)
  let esperado=r.distancia+largoCamino(a.accessPath)+largoCamino(b.accessPath)
  const guardado=RUTAS_GRUZ[ai]?.[bi]
  assert.ok(Number.isFinite(guardado),'сохранена дорога '+ai+' > '+bi)
  // От площадки путь может отличаться на короткий участок до дороги.
  assert.ok(Math.abs(guardado-esperado)<=(a===PLATAFORMA_GRUZ?100:3),'длина дороги '+ai+' > '+bi+': '+guardado+' / '+Math.round(esperado))
  if(a===PLATAFORMA_GRUZ)continue
  pares++
  const pago=pagoGruz(guardado)
  const hourly=pago*3600/(t+6)
  assert.ok(Number.isInteger(pago))
  assert.ok(hourly>=64556*.85&&hourly<=64556*1.15,ai+' > '+bi+': '+Math.round(hourly)+' ₸/ч')
  minimo=Math.min(minimo,hourly);maximo=Math.max(maximo,hourly)
 }
 assert.equal(pares,PUNTOS_GRUZ.length*(PUNTOS_GRUZ.length-1))

 const yard=elegirPedidoGruz(PUNTOS_GRUZ,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z)
 assert.equal(yard.origen.id,'factory-plastotkos')
 assert.equal(yard.destino.id,'warehouse-avtobaza')
 assert.equal(yard.previo,RUTAS_GRUZ.gruzPloshadka['factory-plastotkos'])
 const firstH=yard.bruta*3600/(tiempo.get('gruzPloshadka>'+yard.origen.id)+tiempo.get(yard.origen.id+'>'+yard.destino.id)+6)
 assert.ok(firstH>=64556*.85&&firstH<=64556*1.15,'первый рейс '+Math.round(firstH)+' ₸/ч')

 for(const punto of PUNTOS_GRUZ){
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,punto.x,punto.z)
  assert.ok(pedido,'есть рейс не длиннее 6,5 км от '+punto.id)
  assert.equal(pedido.origen,punto)
  assert.notEqual(pedido.origen.id,pedido.destino.id)
  assert.ok(pedido.metros<=MAX_REIS_GRUZ&&pedido.ruta<=MAX_REIS_GRUZ)
  assert.equal(pedido.previo,0)
  assert.equal(pedido.ruta,metrosRutaGruz(pedido.origen,pedido.destino))
  assert.equal(pedido.bruta,pagoGruz(pedido.ruta))
  const h=pedido.bruta*3600/(tiempo.get(punto.id+'>'+pedido.destino.id)+6)
  console.log(punto.id+' > '+pedido.destino.id+': '+pedido.ruta+' м по дороге, '+pedido.bruta+' ₸, '+Math.round(h)+' ₸/ч')
 }
 // Заказы из произвольных мест: всегда ближайшая погрузка и допустимая доставка.
 for(let x=38000;x<=45000;x+=500)for(let z=31500;z<=44500;z+=500){
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,x,z)
  assert.ok(pedido)
  const cerca=Math.min(...PUNTOS_GRUZ.map(q=>Math.hypot(q.x-x,q.z-z)))
  assert.ok(Math.abs(Math.hypot(pedido.origen.x-x,pedido.origen.z-z)-cerca)<1e-6)
  assert.ok(pedido.ruta<=MAX_REIS_GRUZ&&pedido.metros<=MAX_REIS_GRUZ)
  assert.ok(Number.isInteger(pedido.bruta))
 }
 const koktem=porId.get('factory-koktem')
 assert.equal(elegirPedidoGruz(PUNTOS_GRUZ,koktem.x,koktem.z).destino.id,'warehouse-astra')
 const lejos=[{id:'a',x:0,z:0},{id:'b',x:6600,z:0}]
 assert.equal(elegirPedidoGruz(lejos,0,0),null)
 assert.match(src,/const bruto=pedidoFijo\.bruta/)
 console.log('Все пары: '+pares+', '+Math.round(minimo)+'–'+Math.round(maximo)+' ₸/ч до аренды; первый рейс '+Math.round(firstH)+' ₸/ч')
}
console.log('prueba_carga_urbana: ok')
