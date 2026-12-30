// Проверка общего модуля кабинетов и расположения таксопарка Region (Естая 150/1).
import assert from 'node:assert/strict'
import {KABINETY,registrarKabinet,puntoOficinaDe} from '../dist/kabinety.js'
import {CENTRO_TRABAJO} from '../dist/centroTrabajo.js'

const reg=registrarKabinet({
 id:'taxi-region',
 nombre:'Таксопарк Region · Кабинет',
 entrada:{x:42500.2,z:39741.2,a:-Math.PI/2,r:2.3,etiqueta:'Войти в кабинет · Таксопарк Region'},
 salida:{x:42500.6,z:39741.2,a:Math.PI/2},
 sitio:{x:42490.0,z:39736.0,sobre:24},
 oficina:{u:3.0,v:2.45,r:2.2,a:Math.PI,etiqueta:'Стол диспетчера'},
})
assert.ok(KABINETY.some(k=>k.id==='taxi-region'),'taxi-region должен регистрироваться')
const pt=puntoOficinaDe(reg)
assert.equal(pt.x,42493)
assert.equal(pt.z,39738.45)
assert.equal(pt.height,24)
assert.equal(pt.radius,2.2)

assert.ok(Math.hypot(reg.entrada.x-CENTRO_TRABAJO.x,reg.entrada.z-CENTRO_TRABAJO.z)>10,'Вход не должен накладываться на диспетчера')
const parking={x0:42499.5,x1:42521.5,z0:39747.5,z1:39762.5}
const enPark=p=>p.x>=parking.x0-1&&p.x<=parking.x1+1&&p.z>=parking.z0-1&&p.z<=parking.z1+1
assert.equal(enPark(CENTRO_TRABAJO),false,'Парковка не должна перекрывать диспетчера')
for(const p of CENTRO_TRABAJO.puestos)assert.equal(enPark(p),false,'Парковка не должна перекрывать место выдачи такси')
for(const p of CENTRO_TRABAJO.camiones)assert.equal(enPark(p),false,'Парковка не должна перекрывать место грузовиков')

registrarKabinet({
 id:'test-extra',
 nombre:'Тест',
 entrada:{x:40000,z:40000,a:0,r:2},
 salida:{x:40001,z:40000,a:0},
 sitio:{x:40000,z:40000,sobre:18},
})
assert.ok(KABINETY.some(k=>k.id==='test-extra'),'Доп. кабинет должен добавляться конфигом')
console.log('prueba_kabinety ok')
