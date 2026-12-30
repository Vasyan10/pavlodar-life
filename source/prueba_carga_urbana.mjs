// Грузоперевозки, часть 1: ставка по расстоянию, аренда, порог 20 заказов такси и отдельный счётчик.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {crearGrafo,calcularRuta} from '../dist/rutas.js'
import {enPavlodar} from '../dist/pavlodarMundo.js'
import {pagoGruz,ARRIENDO_GRUZ,PEDIDOS_TAXI_GRUZ,PUNTOS_GRUZ,PLATAFORMA_GRUZ,nivelCamion,puntoGuia,elegirPedidoGruz,MAX_REIS_GRUZ,MIN_REIS_GRUZ,TOPE_REIS_GRUZ,MAX_PREVIO_GRUZ,TARIFA_GRUZ,metrosRutaGruz,RUTAS_GRUZ} from '../dist/cargaUrbana.js'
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
assert.equal(PUNTOS_GRUZ.length,21)
assert.deepEqual(PUNTOS_GRUZ.map(p=>p.id).sort(),["factory-koktem", "factory-molzavod", "factory-plastotkos", "industrial-depo", "industrial-kaztransoil", "industrial-neftekhim", "industrial-tche-18", "warehouse-asia-mall", "warehouse-astra", "warehouse-avtobaza", "warehouse-dvin", "warehouse-forsazh", "warehouse-halyk-bazar", "warehouse-jailau", "warehouse-kaztrastkem", "warehouse-keruen", "warehouse-metro", "warehouse-sayahat", "warehouse-stroymart", "warehouse-universal-zharmenge", "warehouse-vostok"].sort())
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



for(const id of ['factory-molzavod','warehouse-dvin','warehouse-kaztrastkem']){
 const q=PUNTOS_GRUZ.find(p=>p.id===id)
 assert.equal(q.ruta,'detour',id)
 const exit=q.accessPath.at(-1)
 const g=puntoGuia(q,exit[0],exit[1])
 assert.notEqual(g,q,'объезд к '+id)
 assert.ok(q.accessPath.some(a=>a[0]===g.x&&a[1]===g.z))
}
assert.ok(Math.abs(Math.abs(PLATAFORMA_GRUZ.camion.a)-Math.PI)<.001,'грузовик стоит носом к южному выезду')
assert.match(juego,/camionGruz[\s\S]*enter\(piso,bajarConductor,camionGruz\)/)

// Расчётное время nhr по дорожному графу, без остановок на F.
const TIEMPOS=[
 ["factory-plastotkos","warehouse-universal-zharmenge",318.7],
 ["factory-plastotkos","warehouse-halyk-bazar",222.3],
 ["factory-plastotkos","warehouse-stroymart",195.9],
 ["factory-plastotkos","warehouse-keruen",290.0],
 ["factory-plastotkos","warehouse-vostok",222.7],
 ["factory-molzavod","warehouse-dvin",287.2],
 ["factory-molzavod","warehouse-jailau",183.5],
 ["factory-molzavod","warehouse-kaztrastkem",163.5],
 ["factory-molzavod","warehouse-asia-mall",225.2],
 ["factory-koktem","warehouse-metro",166.3],
 ["factory-koktem","warehouse-jailau",234.1],
 ["factory-koktem","warehouse-kaztrastkem",214.2],
 ["factory-koktem","warehouse-asia-mall",275.9],
 ["warehouse-metro","factory-koktem",166.5],
 ["warehouse-metro","warehouse-dvin",243.1],
 ["warehouse-metro","warehouse-universal-zharmenge",332.7],
 ["warehouse-metro","warehouse-jailau",139.3],
 ["warehouse-metro","warehouse-asia-mall",179.1],
 ["warehouse-astra","industrial-neftekhim",247.9],
 ["warehouse-avtobaza","warehouse-halyk-bazar",306.5],
 ["warehouse-avtobaza","warehouse-keruen",272.7],
 ["warehouse-avtobaza","warehouse-vostok",315.5],
 ["industrial-tche-18","warehouse-universal-zharmenge",293.8],
 ["industrial-tche-18","warehouse-sayahat",329.6],
 ["industrial-tche-18","warehouse-asia-mall",250.0],
 ["warehouse-dvin","industrial-tche-18",371.0],
 ["warehouse-dvin","warehouse-universal-zharmenge",153.9],
 ["warehouse-dvin","warehouse-jailau",267.9],
 ["warehouse-dvin","industrial-depo",189.7],
 ["warehouse-dvin","warehouse-kaztrastkem",318.6],
 ["warehouse-dvin","warehouse-stroymart",238.6],
 ["warehouse-dvin","warehouse-sayahat",188.6],
 ["warehouse-dvin","warehouse-asia-mall",273.3],
 ["warehouse-universal-zharmenge","factory-plastotkos",317.7],
 ["warehouse-universal-zharmenge","industrial-tche-18",287.8],
 ["warehouse-universal-zharmenge","warehouse-dvin",212.6],
 ["warehouse-universal-zharmenge","warehouse-jailau",261.9],
 ["warehouse-universal-zharmenge","industrial-depo",183.8],
 ["warehouse-universal-zharmenge","warehouse-kaztrastkem",312.7],
 ["warehouse-universal-zharmenge","warehouse-stroymart",182.5],
 ["warehouse-universal-zharmenge","warehouse-vostok",292.1],
 ["warehouse-universal-zharmenge","warehouse-asia-mall",209.9],
 ["warehouse-forsazh","warehouse-halyk-bazar",172.3],
 ["warehouse-forsazh","warehouse-stroymart",233.1],
 ["warehouse-forsazh","warehouse-keruen",243.7],
 ["warehouse-forsazh","warehouse-vostok",168.0],
 ["warehouse-jailau","factory-molzavod",184.2],
 ["warehouse-jailau","factory-koktem",233.9],
 ["warehouse-jailau","warehouse-metro",138.7],
 ["warehouse-jailau","warehouse-dvin",157.1],
 ["warehouse-jailau","warehouse-universal-zharmenge",246.5],
 ["warehouse-jailau","industrial-depo",282.2],
 ["warehouse-jailau","warehouse-stroymart",330.9],
 ["warehouse-jailau","warehouse-sayahat",281.1],
 ["warehouse-jailau","warehouse-asia-mall",250.2],
 ["industrial-depo","factory-molzavod",304.5],
 ["industrial-depo","warehouse-metro",258.9],
 ["industrial-depo","warehouse-dvin",164.3],
 ["industrial-depo","warehouse-universal-zharmenge",253.9],
 ["industrial-depo","warehouse-jailau",173.5],
 ["industrial-depo","warehouse-kaztrastkem",224.3],
 ["industrial-depo","warehouse-stroymart",338.3],
 ["industrial-depo","warehouse-sayahat",288.5],
 ["warehouse-kaztrastkem","factory-molzavod",163.3],
 ["warehouse-kaztrastkem","factory-koktem",212.9],
 ["warehouse-kaztrastkem","warehouse-dvin",206.9],
 ["warehouse-kaztrastkem","warehouse-universal-zharmenge",296.3],
 ["warehouse-kaztrastkem","industrial-depo",331.8],
 ["warehouse-kaztrastkem","warehouse-sayahat",330.9],
 ["warehouse-kaztrastkem","warehouse-asia-mall",229.2],
 ["warehouse-halyk-bazar","factory-plastotkos",221.9],
 ["warehouse-halyk-bazar","warehouse-avtobaza",310.5],
 ["warehouse-halyk-bazar","warehouse-forsazh",176.6],
 ["warehouse-halyk-bazar","warehouse-stroymart",251.9],
 ["warehouse-stroymart","factory-plastotkos",232.1],
 ["warehouse-stroymart","warehouse-dvin",272.6],
 ["warehouse-stroymart","warehouse-universal-zharmenge",145.4],
 ["warehouse-stroymart","warehouse-forsazh",255.3],
 ["warehouse-stroymart","warehouse-jailau",322.0],
 ["warehouse-stroymart","industrial-depo",243.9],
 ["warehouse-stroymart","warehouse-halyk-bazar",256.9],
 ["warehouse-stroymart","warehouse-sayahat",180.3],
 ["warehouse-stroymart","warehouse-vostok",152.0],
 ["warehouse-stroymart","warehouse-asia-mall",278.7],
 ["warehouse-keruen","factory-plastotkos",290.0],
 ["warehouse-keruen","warehouse-avtobaza",275.5],
 ["warehouse-keruen","warehouse-forsazh",245.1],
 ["warehouse-keruen","warehouse-vostok",211.5],
 ["warehouse-sayahat","industrial-tche-18",333.7],
 ["warehouse-sayahat","warehouse-dvin",230.3],
 ["warehouse-sayahat","warehouse-jailau",279.7],
 ["warehouse-sayahat","industrial-depo",201.6],
 ["warehouse-sayahat","warehouse-kaztrastkem",330.5],
 ["warehouse-sayahat","warehouse-stroymart",228.4],
 ["warehouse-sayahat","warehouse-vostok",338.1],
 ["warehouse-sayahat","warehouse-asia-mall",255.8],
 ["warehouse-vostok","factory-plastotkos",222.3],
 ["warehouse-vostok","warehouse-avtobaza",318.9],
 ["warehouse-vostok","warehouse-universal-zharmenge",281.3],
 ["warehouse-vostok","warehouse-forsazh",178.3],
 ["warehouse-vostok","warehouse-stroymart",151.5],
 ["warehouse-vostok","warehouse-keruen",212.9],
 ["warehouse-vostok","warehouse-sayahat",316.4],
 ["warehouse-asia-mall","factory-molzavod",224.6],
 ["warehouse-asia-mall","factory-koktem",274.3],
 ["warehouse-asia-mall","warehouse-metro",188.5],
 ["warehouse-asia-mall","industrial-tche-18",250.3],
 ["warehouse-asia-mall","warehouse-universal-zharmenge",211.1],
 ["warehouse-asia-mall","warehouse-jailau",260.7],
 ["warehouse-asia-mall","industrial-depo",310.7],
 ["warehouse-asia-mall","warehouse-kaztrastkem",240.7],
 ["warehouse-asia-mall","warehouse-stroymart",299.0],
 ["warehouse-asia-mall","warehouse-sayahat",247.1],
 ["industrial-neftekhim","warehouse-astra",248.3],
 ["gruzPloshadka","factory-plastotkos",72.9]
]
const tiempo=new Map(TIEMPOS.map(([a,b,t])=>[a+'>'+b,t]))
const porId=new Map([PLATAFORMA_GRUZ,...PUNTOS_GRUZ].map(p=>[p.id,p]))
const largoCamino=path=>path?path.reduce((n,q,i)=>i?n+Math.hypot(q[0]-path[i-1][0],q[1]-path[i-1][1]):0,0):0
const dentro=h=>h>=64556*.85&&h<=64556*1.15

{
 const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/atlas.bin',import.meta.url))).toString('utf8'))
 const grafo=crearGrafo(atlas[0],enPavlodar)
 const fin=p=>p.accessPath?.at(-1)??[p.x,p.z]
 let minimo=Infinity,maximo=0,pares=0
 for(const a of PUNTOS_GRUZ)for(const b of PUNTOS_GRUZ){
  if(a===b)continue
  const guardado=RUTAS_GRUZ[a.id]?.[b.id]
  const d=Math.hypot(a.x-b.x,a.z-b.z)
  if(d<=4000)assert.ok(Number.isFinite(guardado),'сохранена дорога '+a.id+' > '+b.id)
  if(!Number.isFinite(guardado)||guardado<MIN_REIS_GRUZ||guardado>TOPE_REIS_GRUZ)continue
  const r=calcularRuta(grafo,...fin(a),...fin(b))
  assert.ok(r)
  const esperado=r.distancia+largoCamino(a.accessPath)+largoCamino(b.accessPath)
  assert.ok(Math.abs(guardado-esperado)<=3,'длина дороги '+a.id+' > '+b.id)
  const t=tiempo.get(a.id+'>'+b.id)
  assert.ok(Number.isFinite(t))
  const pago=pagoGruz(guardado),h=pago*3600/(t+6)
  assert.ok(Number.isInteger(pago))
  assert.ok(dentro(h),a.id+' > '+b.id+': '+Math.round(h)+' ₸/ч')
  minimo=Math.min(minimo,h);maximo=Math.max(maximo,h);pares++
 }
 assert.equal(pares,TIEMPOS.length-1)

 const tiene=q=>PUNTOS_GRUZ.some(b=>b!==q&&metrosRutaGruz(q,b)>=MIN_REIS_GRUZ&&metrosRutaGruz(q,b)<=TOPE_REIS_GRUZ)
 const comprobar=pedido=>{
  assert.ok(pedido)
  assert.notEqual(pedido.origen,pedido.destino)
  assert.ok(pedido.ruta>=1500&&pedido.ruta<=4000,'длина '+pedido.ruta)
  assert.ok(pedido.previo>=0&&pedido.previo<=MAX_PREVIO_GRUZ)
  assert.ok(Number.isInteger(pedido.bruta))
  assert.equal(pedido.bruta,pagoGruz(pedido.ruta+pedido.previo))
 }

 const yard=elegirPedidoGruz(PUNTOS_GRUZ,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z)
 comprobar(yard)
 assert.equal(yard.origen.id,'factory-plastotkos')
 assert.equal(yard.previo,RUTAS_GRUZ.gruzPloshadka['factory-plastotkos'])
 const firstH=yard.bruta*3600/(tiempo.get('gruzPloshadka>'+yard.origen.id)+tiempo.get(yard.origen.id+'>'+yard.destino.id)+6)
 assert.ok(dentro(firstH),'первый рейс '+Math.round(firstH))

 for(const punto of PUNTOS_GRUZ){
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,punto.x,punto.z)
  comprobar(pedido)
  if(tiene(punto)){assert.equal(pedido.origen,punto);assert.equal(pedido.previo,0)}
  else{
   assert.ok(tiene(pedido.origen))
   const candidatos=PUNTOS_GRUZ.filter(tiene)
   const d=Math.min(...candidatos.map(q=>Math.hypot(q.x-punto.x,q.z-punto.z)))
   assert.ok(Math.abs(Math.hypot(pedido.origen.x-punto.x,pedido.origen.z-punto.z)-d)<1e-6)
  }
 }
 for(let x=36000;x<=46000;x+=500)for(let z=30000;z<=45000;z+=500){
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,x,z)
  comprobar(pedido)
  const d=Math.min(...PUNTOS_GRUZ.filter(tiene).map(q=>Math.hypot(q.x-x,q.z-z)))
  assert.ok(Math.abs(Math.hypot(pedido.origen.x-x,pedido.origen.z-z)-d)<1e-6)
 }

 // Далёкий подъезд не увеличивает оплату сверх ограничения.
 const pl=porId.get('factory-plastotkos')
 const corto=[{id:'a',x:0,z:0},{id:'b',x:2000,z:0}]
 const limites=[{id:'a',x:0,z:0},{id:'b',x:700,z:0},{id:'c',x:5000,z:0}]
 assert.equal(elegirPedidoGruz(limites,0,0),null)
 comprobar(elegirPedidoGruz(corto,0,0))
 const lejos=elegirPedidoGruz(PUNTOS_GRUZ,90000,90000)
 assert.equal(MAX_PREVIO_GRUZ,1000)
 assert.equal(lejos.previo,1000)
 const muyLejos=elegirPedidoGruz(corto,-30000,0)
 assert.equal(muyLejos.previo,1000)
 assert.equal(muyLejos.bruta,pagoGruz(muyLejos.ruta+1000))
 assert.equal(elegirPedidoGruz(PUNTOS_GRUZ,pl.x,pl.z).previo,0)

 // Последовательность рейсов от каждой точки: без немедленного возврата, если есть выбор.
 let total=0,sumaRuta=0,distintos=new Set()
 for(const inicio of PUNTOS_GRUZ){
  let pos=inicio
  const historia=[]
  for(let i=0;i<20;i++){
   const pedido=elegirPedidoGruz(PUNTOS_GRUZ,pos.x,pos.z,historia)
   comprobar(pedido)
   const prev=historia.at(-1)
   if(prev&&pedido.destino.id===prev.origen){
    const otros=PUNTOS_GRUZ.filter(b=>{
     if(b===pedido.origen||b.id===prev.origen)return false
     const r=metrosRutaGruz(pedido.origen,b)
     return r>=1500&&r<=4000
    })
    assert.equal(otros.length,0,'возврат без необходимости')
   }
   historia.push({origen:pedido.origen.id,destino:pedido.destino.id})
   if(historia.length>6)historia.shift()
   const h=pedido.bruta*3600/(tiempo.get(pedido.origen.id+'>'+pedido.destino.id)+(pedido.previo?pedido.previo/12:0)+6)
   if(pedido.previo===0)assert.ok(dentro(h))
   total++;sumaRuta+=pedido.ruta;distintos.add(pedido.origen.id+'>'+pedido.destino.id)
   pos=pedido.destino
  }
 }
 assert.ok(distintos.size>=36,'разнообразие рейсов '+distintos.size)
 assert.match(src,/const bruto=pedidoFijo\.bruta/)
 console.log('Все допустимые пары: '+pares+', '+Math.round(minimo)+'–'+Math.round(maximo)+' ₸/ч до аренды; первый рейс '+Math.round(firstH)+' ₸/ч')
 console.log('Симуляция: '+total+' рейсов, средняя длина '+Math.round(sumaRuta/total)+' м, разных пар '+distintos.size)
}
import {NIVEL_CAMION,puntosParaNivel} from '../dist/cargaUrbana.js'
{
 const [base,mejor,semi]=NIVEL_CAMION
 assert.deepEqual(NIVEL_CAMION.map(n=>[n.desde,n.multiplicador]),[[0,1],[10,1.15],[20,1.3]])
 assert.ok(64556*semi.multiplicador<84204)
 const inicial=elegirPedidoGruz(PUNTOS_GRUZ,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z,[],base)
 for(const n of [mejor,semi]){
  const q=elegirPedidoGruz(PUNTOS_GRUZ,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z,[],n)
  assert.equal(q.bruta,pagoGruz(q.ruta+q.previo,n.multiplicador))
  assert.ok(Math.abs(q.bruta-inicial.bruta*n.multiplicador)<=1)
 }
 const cerradas=new Set([inicial.origen.id,inicial.destino.id])
 const lista=PUNTOS_GRUZ.map(p=>cerradas.has(p.id)?{...p,truckAccess:{status:'ok',semi:false}}:p)
 for(const punto of PUNTOS_GRUZ){
  const q=elegirPedidoGruz(lista,punto.x,punto.z,[],semi)
  assert.ok(q)
  assert.ok(!cerradas.has(q.origen.id)&&!cerradas.has(q.destino.id))
  assert.ok(q.ruta>=1500&&q.ruta<=4000)
 }
 assert.equal(puntosParaNivel(lista,base).length,PUNTOS_GRUZ.length)
 assert.equal(elegirPedidoGruz(PUNTOS_GRUZ.map(p=>({...p,truckAccess:undefined})),0,0,[],semi),null)
}

console.log('prueba_carga_urbana: ok')
