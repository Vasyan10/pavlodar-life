// Грузоперевозки, часть 1: ставка по расстоянию, аренда, порог 20 заказов такси и отдельный счётчик.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pagoGruz,ARRIENDO_GRUZ,PEDIDOS_TAXI_GRUZ,PUNTOS_GRUZ,PLATAFORMA_GRUZ,nivelCamion,puntoGuia} from '../dist/cargaUrbana.js'
import {CLAVES_CUENTA} from '../dist/almacenCuenta.js'

assert.equal(PEDIDOS_TAXI_GRUZ,20)
assert.equal(ARRIENDO_GRUZ,13800)
assert.equal(pagoGruz(2000),6900+4600)
assert.equal(pagoGruz(0),6900)
assert.equal(pagoGruz(100)%50,0)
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
