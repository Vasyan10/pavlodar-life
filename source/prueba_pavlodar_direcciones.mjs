// node source/prueba_pavlodar_direcciones.mjs
// Cobertura de direcciones exactas, variedad de edificios, hitos comerciales y traducciones.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PAVLODAR,HITOS} from '../dist/pavlodarDatos.js'
import ruso from '../dist/ruso.js'
import ingles from '../dist/ingles.js'

const counts=PAVLODAR.counts
assert.ok(counts.addresses_real>40000,'muy pocas direcciones reales: '+counts.addresses_real)
assert.equal(
 counts.addresses_real+counts.addresses_derived_street+counts.addresses_street_only+counts.addresses_missing,
 counts.buildings,'suma de cobertura de direcciones inconsistente'
)
assert.ok(HITOS.length>=20,'faltan hitos reutilizables')
const tsum=HITOS.find(h=>h.nombre==='ЦУМ')
const nuevoTsum=HITOS.find(h=>h.nombre==='Новый ЦУМ')
assert.ok(tsum&&tsum.numero==='63'&&tsum.plantas===4&&tsum.plantasEstimadas===false,'ЦУМ debe conservar 4 plantas reales y nº 63')
assert.ok(nuevoTsum&&nuevoTsum.numero==='63/1'&&nuevoTsum.plantas>=4&&nuevoTsum.plantasEstimadas===true,'Новый ЦУМ debe marcar plantas estimadas')
assert.ok(Array.isArray(tsum.acceso)&&tsum.acceso.length===3,'ЦУМ sin punto de acceso')

// Verificar Тульская 44 en su celda compilada y variedad de perfiles en la calle.
const celdaTul=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/170_173.bin',import.meta.url))))
const tul44=celdaTul[1].find(b=>b[5]&&b[5][0]==='улица Тульская'&&b[5][1]==='44')
assert.ok(tul44,'no se encontró улица Тульская, 44 en 170_173.bin')
assert.equal(tul44[1],1,'Тульская 44 tiene 1 planta real en OSM')
const perfilesTul=new Set(celdaTul[1].filter(b=>b[5]?.[0]==='улица Тульская').map(b=>b[2]))
assert.ok(perfilesTul.size>=2,'las casas de улица Тульская deben variar de perfil')

// Comprobar que el vecino más cercano al punto de calle junto a Тульская 44 es el propio nº 44.
const distPol=(ring,x,z)=>{
 let d2=Infinity
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [sx,sz]=ring[i],[tx,tz]=ring[j],dx=tx-sx,dz=tz-sz,l2=dx*dx+dz*dz
  const t=l2?Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/l2)):0
  const m=(x-sx-t*dx)**2+(z-sz-t*dz)**2
  if(m<d2)d2=m
 }
 return Math.sqrt(d2)
}
const masCercano=celdaTul[1].filter(b=>b[5]).sort((a,b)=>distPol(a[3],43639,44272)-distPol(b[3],43639,44272))[0]
assert.deepEqual(masCercano[5].slice(0,2),['улица Тульская','44'])
assert.ok(distPol(masCercano[3],43639,44272)<20,'Тульская 44 debe quedar al alcance del HUD desde la calle')

// Verificar ЦУМ en su celda con perfil comercial (3) y rótulo en fachada.
const celdaTsum=JSON.parse(gunzipSync(readFileSync(new URL('../dist/pavlodar/156_157.bin',import.meta.url))))
const bTsum=celdaTsum[1].find(b=>b[5]?.[2]==='ЦУМ')
assert.ok(bTsum&&bTsum[2]===3,'ЦУМ debe usar perfil comercial 3')
assert.ok(celdaTsum[6].some(r=>r[5]==='ЦУМ'),'ЦУМ debe tener rótulo de fachada')

// Claves de traducción para direcciones.
for(const k of ['{calle}, {numero}','{nombre} · {calle}, {numero}','{nombre} · {calle}']){
 assert.ok(ruso[k]&&ingles[k],'falta clave de dirección: '+k)
}
console.log('Direcciones Pavlodar: '+counts.addresses_real+' reales, '+counts.addresses_derived_street+' derivadas, Тульская 44 y ЦУМ verificados')
