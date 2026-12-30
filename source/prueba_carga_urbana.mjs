// Грузоперевозки, часть 1: ставка по расстоянию, аренда, порог 20 заказов такси и отдельный счётчик.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pagoGruz,ARRIENDO_GRUZ,PEDIDOS_TAXI_GRUZ,PUNTOS_GRUZ,PLATAFORMA_GRUZ,nivelCamion,puntoGuia,elegirPedidoGruz,MAX_REIS_GRUZ,TARIFA_GRUZ} from '../dist/cargaUrbana.js'
import {CLAVES_CUENTA} from '../dist/almacenCuenta.js'

assert.equal(PEDIDOS_TAXI_GRUZ,20)
assert.equal(ARRIENDO_GRUZ,13800)
assert.equal(TARIFA_GRUZ.redondeo,1)
assert.equal(pagoGruz(2000),Math.round(3773+1.258*2000))
assert.equal(pagoGruz(0),3773)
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
console.log('prueba_carga_urbana: ok')

{
 const yard=elegirPedidoGruz(PUNTOS_GRUZ,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z)
 assert.equal(yard.origen.id,'factory-plastotkos')
 assert.equal(yard.destino.id,'warehouse-avtobaza')
 assert.ok(yard.metros<=MAX_REIS_GRUZ)
 const avto=PUNTOS_GRUZ.find(p=>p.id==='warehouse-avtobaza')
 const next=elegirPedidoGruz(PUNTOS_GRUZ,avto.x,avto.z)
 assert.equal(next.origen.id,'warehouse-avtobaza')
 assert.equal(next.destino.id,'factory-plastotkos')
 const mol=PUNTOS_GRUZ.find(p=>p.id==='factory-molzavod')
 const corto=elegirPedidoGruz(PUNTOS_GRUZ,mol.x,mol.z)
 assert.equal(corto.origen.id,'factory-molzavod')
 assert.equal(corto.destino.id,'warehouse-metro')
 for(const punto of PUNTOS_GRUZ){
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,punto.x,punto.z)
  assert.ok(pedido,'есть рейс не длиннее 6,5 км от '+punto.id)
  assert.ok(pedido.metros<=MAX_REIS_GRUZ)
  assert.notEqual(pedido.origen.id,pedido.destino.id)
 }
 const d=Math.hypot(yard.destino.x-yard.origen.x,yard.destino.z-yard.origen.z)
 const ciclo=520.9
 const hourly=pagoGruz(d)*3600/ciclo
 assert.ok(hourly>63000&&hourly<66200,'доход грузоперевозок в час '+hourly)
 console.log('Груз: ставка '+pagoGruz(d)+' ₸ за '+Math.round(d)+' м, около '+Math.round(hourly)+' ₸/ч до аренды')
}
