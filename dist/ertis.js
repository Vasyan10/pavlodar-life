// Общий загрузчик моделей ERTIS (17 машин, CC0, основа Mint).
// Грузит GLB по требованию с кешированием прототипа; поддерживает детальные и облегчённые (traffic) версии.
// Координаты исходника: +Z вперёд, +Y вверх, ноль на земле; обёртка разворачивает на Math.PI под систему игры (-Z вперёд).
import {T} from './render.js'
import {primenitPokrytie} from './kraskaAvto.js'
import {AVTOPARK_MODELOS} from './avtoparkModelos.js'

const BASE_URL='./modelos/ertis/'

export const ERTIS_CATALOGO=Object.freeze([
 Object.freeze({id:'ertis-01',nombre:'ERTIS Dala',clase:'executive',archivo:'ertis-01-dala.glb',archivoTrafico:'traffic/ertis-01-dala-traffic.glb',radioRueda:0.36619,largo:4.82,ancho:2.0566,alto:1.5621}),
 Object.freeze({id:'ertis-02',nombre:'ERTIS Saryarqa',clase:'sedan',archivo:'ertis-02-saryarqa.glb',archivoTrafico:'traffic/ertis-02-saryarqa-traffic.glb',radioRueda:0.33506,largo:4.48,ancho:1.9598,alto:1.4776}),
 Object.freeze({id:'ertis-03',nombre:'ERTIS Alatau',clase:'crossover',archivo:'ertis-03-alatau.glb',archivoTrafico:'traffic/ertis-03-alatau-traffic.glb',radioRueda:0.41879,largo:4.63,ancho:2.2902,alto:1.8476}),
 Object.freeze({id:'ertis-04',nombre:'ERTIS Burabay',clase:'crossover',archivo:'ertis-04-burabay.glb',archivoTrafico:'traffic/ertis-04-burabay-traffic.glb',radioRueda:0.38856,largo:4.64,ancho:2.2206,alto:1.7245}),
 Object.freeze({id:'ertis-05',nombre:'ERTIS Bayan',clase:'crossover',archivo:'ertis-05-bayan.glb',archivoTrafico:'traffic/ertis-05-bayan-traffic.glb',radioRueda:0.42211,largo:4.47,ancho:2.1577,alto:1.9456}),
 Object.freeze({id:'ertis-06',nombre:'ERTIS Samal',clase:'sedan',archivo:'ertis-06-samal.glb',archivoTrafico:'traffic/ertis-06-samal-traffic.glb',radioRueda:0.3698,largo:4.68,ancho:2.1525,alto:1.5764}),
 Object.freeze({id:'ertis-07',nombre:'ERTIS Altai',clase:'box_suv',archivo:'ertis-07-altai.glb',archivoTrafico:'traffic/ertis-07-altai-traffic.glb',radioRueda:0.46173,largo:4.88,ancho:2.338,alto:2.0591}),
 Object.freeze({id:'ertis-08',nombre:'ERTIS Zhol',clase:'sedan',archivo:'ertis-08-zhol.glb',archivoTrafico:'traffic/ertis-08-zhol-traffic.glb',radioRueda:0.36402,largo:4.46,ancho:2.0892,alto:1.5514}),
 Object.freeze({id:'ertis-09',nombre:'ERTIS Turan',clase:'crossover',archivo:'ertis-09-turan.glb',archivoTrafico:'traffic/ertis-09-turan-traffic.glb',radioRueda:0.38263,largo:4.53,ancho:2.1232,alto:1.6179}),
 Object.freeze({id:'ertis-10',nombre:'ERTIS Aral',clase:'crossover',archivo:'ertis-10-aral.glb',archivoTrafico:'traffic/ertis-10-aral-traffic.glb',radioRueda:0.37996,largo:4.25,ancho:2.0541,alto:1.7387}),
 Object.freeze({id:'ertis-11',nombre:'ERTIS Esil',clase:'hatchback',archivo:'ertis-11-esil.glb',archivoTrafico:'traffic/ertis-11-esil-traffic.glb',radioRueda:0.34,largo:4.20,ancho:1.9981,alto:1.5035}),
 Object.freeze({id:'ertis-12',nombre:'ERTIS Tau',clase:'box_suv',archivo:'ertis-12-tau.glb',archivoTrafico:'traffic/ertis-12-tau-traffic.glb',radioRueda:0.47517,largo:4.95,ancho:2.3177,alto:2.1898}),
 Object.freeze({id:'ertis-13',nombre:'ERTIS Asu',clase:'box_suv',archivo:'ertis-13-asu.glb',archivoTrafico:'traffic/ertis-13-asu-traffic.glb',radioRueda:0.48912,largo:4.79,ancho:2.322,alto:2.7255}),
 Object.freeze({id:'ertis-14',nombre:'ERTIS Qala',clase:'sedan',archivo:'ertis-14-qala.glb',archivoTrafico:'traffic/ertis-14-qala-traffic.glb',radioRueda:0.33779,largo:4.39,ancho:2.0668,alto:1.4784}),
 Object.freeze({id:'ertis-15',nombre:'ERTIS Arai',clase:'sedan',archivo:'ertis-15-arai.glb',archivoTrafico:'traffic/ertis-15-arai-traffic.glb',radioRueda:0.32428,largo:4.42,ancho:1.9078,alto:1.3616}),
 Object.freeze({id:'ertis-16',nombre:'ERTIS Aqsu',clase:'classic',archivo:'ertis-16-aqsu.glb',archivoTrafico:'traffic/ertis-16-aqsu-traffic.glb',radioRueda:0.31921,largo:4.32,ancho:1.8283,alto:1.3903}),
 Object.freeze({id:'ertis-17',nombre:'ERTIS Sunkar',clase:'box_suv',archivo:'ertis-17-sunkar.glb',archivoTrafico:'traffic/ertis-17-sunkar-traffic.glb',radioRueda:0.45489,largo:4.99,ancho:2.3999,alto:1.9962}),
])

export const ERTIS_POR_ID=new Map(ERTIS_CATALOGO.map(m=>[m.id,m]))

// Отдельные модели вне каталога автосалона и трафика (например, личная машина владельца).
const MODELOS_PROPIOS=new Map([
 ['grandeur2017',Object.freeze({
  id:'grandeur2017',
  nombre:'Hyundai Grandeur 2017',
  clase:'executive',
  url:'./modelos/owner/azera.glb',
  radioRueda:0.32864,
  largo:4.93,
  ancho:1.9706,
  alto:1.4634,
 })],
])

// Автопарк: модели avtoNN (N = 01..50, без 32) из dist/avtoparkModelos.js. Ключ загрузчика — spec.modelo каталога.
const MODELOS_AVTOPARK=new Map()
for(const [idCatalogo,m] of Object.entries(AVTOPARK_MODELOS||{})){
 if(!m||typeof m.modelo!=='string'||!m.archivo)continue
 if(m.modelo==='grandeur2017'||MODELOS_PROPIOS.has(m.modelo))continue
 MODELOS_AVTOPARK.set(m.modelo,Object.freeze({
  id:m.modelo,
  idCatalogo,
  nombre:m.nombre||idCatalogo,
  clase:m.clase||'',
  url:m.archivo,
  // Без traffic.glb машина продаётся, но в трафик не идёт: тяжёлую car.glb туда не подставляем.
  urlTrafico:typeof m.archivoTrafico==='string'&&m.archivoTrafico&&m.archivoTrafico!==m.archivo?m.archivoTrafico:null,
  radioRueda:Number(m.radioRueda)>0?Number(m.radioRueda):0.34,
  largo:Number(m.largo)>0?Number(m.largo):4.6,
  ancho:Number(m.ancho)>0?Number(m.ancho):1.9,
  alto:Number(m.alto)>0?Number(m.alto):1.5,
  volteado:!!m.volteado,
  gta:m.gta!==false,
 }))
}

export function esModeloErtis(id){
 return typeof id==='string'&&(ERTIS_POR_ID.has(id)||MODELOS_PROPIOS.has(id)||MODELOS_AVTOPARK.has(id))
}

export function obtenerSpecErtis(id){
 return ERTIS_POR_ID.get(id)||MODELOS_PROPIOS.get(id)||MODELOS_AVTOPARK.get(id)||null
}

export function modelosAvtopark(){
 return [...MODELOS_AVTOPARK.keys()]
}

// Слишком повреждённые traffic.glb: не ставить в городской трафик. В автосалоне остаются.
const ИСКЛЮЧЕНЫ_ИЗ_ТРАФИКА=new Set(['avto01','avto02','avto03','avto08','avto09','avto18','avto20','avto46','avto47','avto50'])

// Машины автопарка, у которых есть traffic.glb: только их можно ставить в трафик.
export function modelosAvtoparkTrafico(){
 return [...MODELOS_AVTOPARK.values()].filter(m=>m.urlTrafico&&!ИСКЛЮЧЕНЫ_ИЗ_ТРАФИКА.has(m.id)).map(m=>m.id)
}

export function hayTraficoAvtopark(id){
 const m=MODELOS_AVTOPARK.get(id)
 return !!(m&&m.urlTrafico&&!ИСКЛЮЧЕНЫ_ИЗ_ТРАФИКА.has(id))
}

export function urlModeloErtis(id,{trafico=false}={}){
 const spec=obtenerSpecErtis(id)
 if(!spec)return ''
 if(spec.url){
  if(trafico&&MODELOS_AVTOPARK.has(id)&&!spec.urlTrafico)return ''
  return trafico&&spec.urlTrafico?spec.urlTrafico:spec.url
 }
 return BASE_URL+(trafico?spec.archivoTrafico:spec.archivo)
}


// Материалы конвертированных GTA V моделей (как у Azera владельца): металл без карты окружения
// в движке игры выглядит тёмным и пятнистым, поэтому металл приглушается, а стекло остаётся прозрачным.
function podgotovitMaterialGta(m){
 if(!m||m.userData?.gtaGotov)return
 m.userData={...m.userData,gtaGotov:true}
 if(typeof m.metalness==='number'&&m.metalness>0.45&&!m.metalnessMap){
  const steklo=m.transparent||/glass|lens|стекл/i.test(m.name||'')
  if(!steklo){
   m.metalness=0.45
   if(typeof m.roughness==='number')m.roughness=Math.max(m.roughness,0.28)
  }
 }
 if(m.transparent&&m.opacity<1)m.depthWrite=false
 m.needsUpdate=true
}

let promesaLoader=null
function obtenerLoader(){
 if(!promesaLoader){
  promesaLoader=import('./GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader())
 }
 return promesaLoader
}

const cachePrototipos=new Map()

async function cargarPrototipo(id,trafico){
 const clave=id+(trafico?':t':':d')
 let p=cachePrototipos.get(clave)
 if(!p){
  const url=urlModeloErtis(id,{trafico})
  if(!url)throw new Error('Modelo ERTIS desconocido: '+id)
  p=obtenerLoader().then(loader=>loader.loadAsync(url)).then(gltf=>{
   const spec=obtenerSpecErtis(id)
   gltf.scene.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=false
    o.receiveShadow=true
    if(spec?.gta)for(const m of [].concat(o.material||[]))podgotovitMaterialGta(m)
   })
   return gltf.scene
  }).catch(err=>{
   cachePrototipos.delete(clave)
   throw err
  })
  cachePrototipos.set(clave,p)
 }
 return p
}

function instanciarDesdePrototipo(proto,spec){
 const modelo=proto.clone(true)
 modelo.rotation.y=spec.volteado?0:Math.PI
 const raiz=new T.Group()
 raiz.name='ertis:'+spec.id
 raiz.add(modelo)

 // Клонируем только материалы фар и стоп-сигналов, чтобы свет у каждой машины был независимым.
 const lamps=new Set(),brakes=new Set(),clonados=new Map()
 modelo.traverse(o=>{
  if(!o.isMesh)return
  o.matrixAutoUpdate=o.matrixWorldAutoUpdate=true
  const mats=Array.isArray(o.material)?o.material:[o.material]
  let cambio=false
  const nuevos=mats.map(m=>{
   if(!m||(m.name!=='headlights'&&m.name!=='brakelights'))return m
   let c=clonados.get(m)
   if(!c){
    c=m.clone()
    clonados.set(m,c)
    if(c.name==='headlights')lamps.add(c)
    else brakes.add(c)
   }
   cambio=true
   return c
  })
  if(cambio)o.material=Array.isArray(o.material)?nuevos:nuevos[0]
 })

 const wheels=['FL','FR','RL','RR'].map(k=>modelo.getObjectByName('wheel_'+k))
 const steering=['FL','FR'].map(k=>modelo.getObjectByName('steer_'+k))
 const radio=spec.radioRueda||0.36
 let luzOn=null,frenoOn=null

 return {
  obj:raiz,
  spec,
  setSteering(angle){
   const a=Number.isFinite(angle)?angle:0
   for(const pivot of steering)if(pivot)pivot.rotation.y=-a // Курс игры растёт вправо, поворот Y в Three.js — влево.
  },
  roll(distance){
   if(!Number.isFinite(distance)||distance===0)return
   const delta=(spec.volteado?-distance:distance)/radio
   for(const wheel of wheels)if(wheel)wheel.rotation.x+=delta
  },
  setLights(on){
   const v=!!on
   if(v===luzOn)return
   luzOn=v
   for(const lamp of lamps)lamp.emissiveIntensity=v?4:.12
  },
  setBraking(on){
   const v=!!on
   if(v===frenoOn)return
   frenoOn=v
   for(const brake of brakes)brake.emissiveIntensity=v?3:.28
  },
  dispose(){
   raiz.removeFromParent()
   for(const c of clonados.values())c.dispose()
   clonados.clear();lamps.clear();brakes.clear()
  }
 }
}

export async function cargarErtis(id,{trafico=false}={}){
 const spec=obtenerSpecErtis(id)
 if(!spec)return null
 const proto=await cargarPrototipo(id,trafico)
 return instanciarDesdePrototipo(proto,spec)
}

export function quitarErtis(q){
 if(!q)return
 q._ertisToken=(q._ertisToken||0)+1
 if(q.ertis){
  q.ertis.dispose()
  q.ertis=null
 }
 q.ertisId=null
}

export function aplicarErtis(q,id,{trafico=false}={}){
 if(!q||!esModeloErtis(id))return Promise.resolve(null)
 if(q.ertisId===id&&q.ertis)return Promise.resolve(q.ertis)
 quitarErtis(q)
 const spec=obtenerSpecErtis(id)
 const token=(q._ertisToken||0)+1
 q._ertisToken=token
 q.ertisId=id
 q.semiancho=spec.ancho/2
 q.semilargo=spec.largo/2
 q.centroZ=0
 q.contorno=null
 // Скрываем водителя и базовую оболочку пока/после загрузки ERTIS.
 if(q.persona)q.persona.visible=q.persona.matrixWorldAutoUpdate=false
 if(q.sombra){
  q.sombra.scale.set(spec.ancho*1.54/2.92,spec.largo*1.29/5.93,1)
  q.sombra.position.z=0
  q.sombra.updateMatrix()
 }
 return cargarErtis(id,{trafico}).then(inst=>{
  if(!inst)return null
  if(q._ertisToken!==token||q.ertisId!==id){
   inst.dispose()
   return null
  }
  const sx=q.obj?.scale?.x||1,sy=q.obj?.scale?.y||1,sz=q.obj?.scale?.z||1
  inst.obj.scale.set(1/sx,1/sy,1/sz)
  // ubicarAuto поднимает корень машины на ground+.187: на этой высоте стоят
  // колёса процедурных машин, и это видимая поверхность дороги. Модели GLB
  // сделаны с началом координат на земле, поэтому смещение не нужно.
  // Прежняя компенсация -0.187/sy опускала колёса примерно на 0.19 м под дорогу.
  inst.obj.position.set(0,0,0)
  inst.obj.matrixAutoUpdate=inst.obj.matrixWorldAutoUpdate=true
  q.obj.add(inst.obj)
  q.ertis=inst
  primenitPokrytie(q)
  if(q.lejos)for(const m of q.lejos)m.visible=m.matrixWorldAutoUpdate=false
  if(q.detalles)for(const m of q.detalles)m.visible=m.matrixWorldAutoUpdate=false
  if(q.persona)q.persona.visible=q.persona.matrixWorldAutoUpdate=false
  q.obj.matrixWorldNeedsUpdate=true
  return inst
 }).catch(err=>{
  console.warn('ERTIS load failed:',id,err)
  return null
 })
}

// Ближние машины городского трафика и парковок: car.glb вместо traffic.glb.
// Общий лимит для движущихся и припаркованных; traffic остаётся видимым до загрузки детали.
export function crearDetalleFlota({T,scene,mobile=false}={}){
 const записи=new Map(),припаркованные=new Map()
 const предел=mobile?4:6,вход=30,выход=36
 const поз=new T.Vector3()
 let последняя=-Infinity,последнийP=null
 let загрузок=0

 function вСцене(o){
  for(;o;o=o.parent){
   if(!o.visible)return false
   if(o===scene||o.isScene)return true
  }
  return false
 }
 function скрытьПарковку(r,скрыть){
  for(const e of r.части){
   const a=e.malla.instanceMatrix
   if(скрыть||r.c.fuera)for(let k=0;k<12;k++)a.array[e.i*16+k]=0
   else a.array.set(e.m,e.i*16)
   a.needsUpdate=true
  }
 }
 function снятьДеталь(r){
  r.нужна=false
  r.поколение++
  if(!r.деталь){
   // Даже если деталь ещё не пришла, исходный трафик не тронут.
   return
  }
  r.деталь.obj.removeFromParent()
  r.деталь.dispose()
  for(const m of r.краски)m.dispose()
  r.деталь=null;r.краски=[]
  if(r.c)скрытьПарковку(r,false)
  else for(const o of r.скрытые)o.visible=true
  r.скрытые=[]
 }
 function поставитьДеталь(r,inst){
  const цвет=new T.Color()
  if(r.c){
   const краска=r.части.find(e=>e.краска)
   if(краска&&краска.malla.instanceColor)краска.malla.getColorAt(краска.i,цвет)
   else цвет.setRGB(1,1,1)
  }else if(r.краска)цвет.copy(r.краска.color)
  else цвет.setRGB(1,1,1)
  primenitPokrytie({ertis:inst,pokrytie:r.q?.pokrytie})
  const замены=new Map()
  inst.obj.traverse(o=>{
   if(!o.isMesh||!o.material)return
   const заменить=m=>{
    if(!m||!/^car_paint/i.test(m.name||''))return m
    if(!замены.has(m)){
     // traffic запекает цвет краски модели и умножает его на цвет конкретной машины.
     let c=m
     if(!m.userData?.kraskaVariant)c=m.clone()
     c.color.multiply(цвет)
     замены.set(m,c)
    }
    return замены.get(m)
   }
   o.material=Array.isArray(o.material)?o.material.map(заменить):заменить(o.material)
  })
  r.краски=[...new Set(замены.values())]
  if(r.c){
   const e=r.части[0]
   const m=new T.Matrix4().fromArray(e.m)
   m.decompose(inst.obj.position,inst.obj.quaternion,inst.obj.scale)
   e.malla.parent.add(inst.obj)
   скрытьПарковку(r,true)
  }else{
   for(const o of r.группа.children){
    if(o.visible&&o!==r.знак){o.visible=false;r.скрытые.push(o)}
   }
   r.группа.add(inst.obj)
  }
  r.деталь=inst
 }
 function загрузить(r){
  if(r.деталь||r.грузится||r.ошибка)return
  r.нужна=true
  r.грузится=true
  const gen=r.поколение
  загрузок++
  cargarErtis(r.id,{trafico:false}).then(inst=>{
   if(!inst){r.ошибка=true;return}
   const жива=записи.has(r.ключ)&&записи.get(r.ключ)===r
   if(!жива||!r.нужна||gen!==r.поколение||!доступна(r)){
    inst.dispose()
    return
   }
   поставитьДеталь(r,inst)
  }).catch(err=>{
   r.ошибка=true
   console.warn('ERTIS detail load failed:',r.id,err)
  }).finally(()=>{
   загрузок--
   r.грузится=false
  })
 }
 function доступна(r){
  if(r.c)return !r.c.fuera&&r.части.length>0&&вСцене(r.части[0].malla)
  return вСцене(r.группа)
 }
 function позиция(r){
  if(r.c){
   const e=r.части[0],parent=e.malla.parent
   поз.set(e.m[12],e.m[13],e.m[14])
   return parent.localToWorld(поз)
  }
  return r.группа.getWorldPosition(поз)
 }
 function создать(данные){
  const r={...данные,деталь:null,нужна:false,грузится:false,ошибка:false,поколение:0,скрытые:[],краски:[]}
  записи.set(r.ключ,r)
  return r
 }

 return {
  добавитьМашину(q,id,группа,краска){
   const знак=q.taxi?группа.children.find(o=>o.isMesh&&o.geometry?.type==='BoxGeometry'&&o.position.y>0):null
   создать({ключ:q,q,id,группа,краска,знак})
  },
  убратьМашину(q){
   const r=записи.get(q)
   if(!r)return
   снятьДеталь(r)
   записи.delete(q)
  },
  добавитьПарковку(c,id,части){
   if(!части.length)return
   const r=создать({ключ:c,c,id,части})
   припаркованные.set(c,r)
  },
  обновить(p,presion=false){
   if(!p)return
   const t=performance.now()
   // Припаркованную машину могли забрать: сразу скрыть её детальную копию.
   for(const r of припаркованные.values()){
    if(r.деталь){
     if(r.c.fuera){снятьДеталь(r);continue}
     // sacar() мог вернуть матрицы трафика; держим их скрытыми, пока стоит деталь.
     const e=r.части[0],a=e.malla.instanceMatrix.array,o=e.i*16
     let есть=false
     for(let k=0;k<12;k++)if(a[o+k]!==0){есть=true;break}
     if(есть)скрытьПарковку(r,true)
    }
   }
   if(t-последняя<500)return
   последняя=t;последнийP=p
   const лимит=presion&&mobile?4:предел
   const кандидаты=[]
   const родители=new Map()
   for(const r of записи.values()){
    if(r.c){
     if(r.c.fuera)continue
     const e=r.части[0],parent=e.malla.parent
     if(!parent)continue
     // Большинство парковочных секторов не сдвинуты; быстро отсекаем далёкие.
    }
    if(!доступна(r))continue
    let x,z
    if(r.c){
     const e=r.части[0],parent=e.malla.parent
     let mw=родители.get(parent)
     if(!mw){parent.updateWorldMatrix(true,false);mw=parent.matrixWorld;родители.set(parent,mw)}
     поз.set(e.m[12],e.m[13],e.m[14]).applyMatrix4(mw)
    }else r.группа.getWorldPosition(поз)
    x=поз.x;z=поз.z
    const d=Math.hypot(x-p.x,z-p.z)
    const активна=r.нужна||!!r.деталь
    if(d>(активна?выход:вход))continue
    кандидаты.push({r,d,score:активна?d-5:d})
   }
   кандидаты.sort((a,b)=>a.score-b.score)
   const выбраны=new Set(кандидаты.slice(0,лимит).map(c=>c.r))
   for(const r of записи.values()){
    if(!выбраны.has(r)&&(r.нужна||r.деталь))снятьДеталь(r)
   }
   for(const c of кандидаты.slice(0,лимит))загрузить(c.r)
  },
  состояние(){
   return {детальные:[...записи.values()].filter(r=>r.деталь).length,
    загрузок,припаркованных:припаркованные.size,
    машины:[...записи.values()].filter(r=>r.деталь).map(r=>({id:r.id,парковка:!!r.c}))}
  }
 }
}
