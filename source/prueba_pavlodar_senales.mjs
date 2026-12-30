// Дорожные знаки и таблички улиц Павлодара: каждая буква названий улиц есть в наборе,
// ячейки атласа не перекрываются, казахские названия берутся только из данных адресов.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

globalThis.location={href:'http://localhost/?idioma=ru',search:'?idioma=ru'}
const {esPavlodar}=await import('../dist/pavlodarMundo.js')
assert.equal(esPavlodar,true,'тест должен идти в режиме Павлодара')
const kz=await import('../dist/senalesKz.js')

const dir=new URL('../dist/pavlodar/',import.meta.url)
const nombres=new Set(), pares=new Map()
for(const f of readdirSync(dir)){
 if(!f.endsWith('.bin')||f==='atlas.bin')continue
 const raw=readFileSync(new URL(f,dir))
 const d=JSON.parse(raw[0]===31&&raw[1]===139?gunzipSync(raw):raw)
 for(const v of d[0])if(v[2])nombres.add(v[2])
 for(const o of d[1]??[])for(const e of o){
  if(Array.isArray(e)&&e.length===5&&typeof e[0]==='string'&&typeof e[4]==='string'&&e[4]){
   if(!pares.has(e[0]))pares.set(e[0],new Set())
   pares.get(e[0]).add(e[4])
  }
 }
}
assert.ok(nombres.size>100,'названия улиц не прочитаны')

const набор=new Set(kz.LETRAS_KZ)
const faltan=new Set()
for(const n of nombres)for(const c of n)if(!набор.has(c))faltan.add(c)
for(const ks of pares.values())for(const n of ks)for(const c of n)if(!набор.has(c))faltan.add(c)
assert.equal(faltan.size,0,'нет букв в наборе табличек: '+[...faltan].join(''))
for(const c of 'ӘҒҚҢӨҰҮҺІәғқңөұүһі')assert.ok(набор.has(c),'нет казахской буквы '+c)

// Ячейки атласа: знаки, фоны и буквы внутри холста и без пересечений.
const celdas=[...Object.entries(kz.CELDAS_KZ).map(([n,[x,y,w,h]])=>({n,x,y,w,h})),
 ...kz.CELDAS_LETRAS_KZ.map(q=>({n:'буква '+q.c,...q}))]
for(const c of celdas)assert.ok(c.x>=0&&c.y>=0&&c.x+c.w<=kz.ANCHO_KZ&&c.y+c.h<=kz.ALTO_KZ,'ячейка вне атласа: '+c.n)
for(let i=0;i<celdas.length;i++)for(let j=i+1;j<celdas.length;j++){
 const a=celdas[i],b=celdas[j]
 const cruz=a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h
 assert.ok(!cruz,'ячейки перекрываются: '+a.n+' и '+b.n)
}

// Казахское название только там, где оно записано в адресах, и без выдуманных пар.
for(const [ru,ks] of kz.NOMBRES_KK){
 assert.ok(pares.has(ru)&&pares.get(ru).has(ks),'казахское название не из данных: '+ru+' → '+ks)
 assert.equal(pares.get(ru).size,1,'неоднозначное казахское название: '+ru)
}
for(const n of nombres){
 const l=kz.lineasPlaca(n)
 if(pares.has(n)&&[...pares.get(n)][0]!==n.replace(/\s+/g,' ').trim())assert.deepEqual(l,[[...pares.get(n)][0],n.replace(/\s+/g,' ').trim()])
 else assert.equal(l.length,1,'лишняя строка у '+n)
}

// Павлодар подключает новый атлас, Богота рисует прежний.
const arb=readFileSync(new URL('../dist/arborizacion.js',import.meta.url),'utf8')
assert.match(arb,/from '\.\/senalesKz\.js'/)
assert.match(arb,/if\(esPavlodar\)\{nombreViaKz/)
assert.match(arb,/const juego='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz/,'набор букв Боготы изменён')

const conKk=[...nombres].filter(n=>pares.has(n)).length
console.log('Pavlodar señales: '+nombres.size+' названий улиц, все буквы есть в наборе из '+kz.LETRAS_KZ.length+'; '+celdas.length+' ячеек без перекрытий; казахское название есть у '+conKk+' улиц')
