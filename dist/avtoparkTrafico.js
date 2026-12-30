// Новый автопарк в городском трафике, на парковках, в такси и автошколе.
// Модели берутся из modelosAvtoparkTrafico(): следующие партии каталога подхватываются сами.
// ERTIS, Veloster и личная grandeur2017 сюда не попадают.
import {mergeGeometries} from './BufferGeometryUtils.js'
import {lotes,vincular} from './cupos.js'

const СТАРЫЕ=new Set(['duster1','logan2','picanto3','swift','mazda3','corollacross','twingo','grandi10','hb20','sportage4','tucson','cx5','corsa','polo','symbol','ecosport','vitara','prado150','dolphin','spin','fortuner','modely'])
const КЛАСС={bich:'bich',norm:'norm',komfort:'komfort',biznes:'biznes',sport:'sport',business:'biznes',economy:'bich',comfort:'komfort',normal:'norm'}
const ВЕС={bich:38,norm:36,komfort:16,biznes:8,sport:2}
const ПОРЯДОК=['bich','norm','komfort','biznes','sport']
const ATLAS=256

export function классМодели(spec){
 const c=КЛАСС[String(spec?.clase||'').toLowerCase()]
 if(c)return c
 const n=Number(spec?.n||String(spec?.id||'').replace(/\D/g,''))
 if(n>=1&&n<=10)return 'bich'
 if(n>=11&&n<=20)return 'norm'
 if(n>=21&&n<=30)return 'komfort'
 if(n>=31&&n<=40)return 'biznes'
 if(n>=41&&n<=50)return 'sport'
 return 'norm'
}
export function стараяЛегковая(clave){return СТАРЫЕ.has(clave)}
function хеш(s){
 let h=2166136261
 for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)
 return (h>>>0)/4294967296
}
export function выбратьМодель(модели,ключ,{простая=false}={}){
 if(!модели.length)return null
 if(простая){
  return [...модели].sort((a,b)=>ПОРЯДОК.indexOf(a.clase)-ПОРЯДОК.indexOf(b.clase)||(a.largo||9)-(b.largo||9)||a.id.localeCompare(b.id))[0].id
 }
 const по=new Map()
 for(const m of модели){if(!по.has(m.clase))по.set(m.clase,[]);по.get(m.clase).push(m)}
 const классы=ПОРЯДОК.filter(k=>по.has(k))
 const сумма=классы.reduce((s,k)=>s+ВЕС[k],0)
 let t=хеш(ключ)*сумма,класс=классы[классы.length-1]
 for(const k of классы){t-=ВЕС[k];if(t<=0){класс=k;break}}
 const список=по.get(класс)
 return список[Math.floor(хеш(ключ+'#m')*список.length)%список.length].id
}
export function доляЗамены(n){return n>0?1:0}

function холст(w,h){
 if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h)
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
function пиксели(image,цвет){
 const c=холст(ATLAS,ATLAS),g=c.getContext('2d',{willReadFrequently:true})
 if(image){try{g.drawImage(image,0,0,ATLAS,ATLAS)}catch{g.fillStyle='#888';g.fillRect(0,0,ATLAS,ATLAS)}}
 else{
  const col=цвет||[1,1,1]
  g.fillStyle='rgb('+col.map(v=>Math.round(Math.min(1,Math.max(0,v))*255)).join(',')+')'
  g.fillRect(0,0,ATLAS,ATLAS)
 }
 return g.getImageData(0,0,ATLAS,ATLAS).data
}

export function испечь(T,inst){
 const корень=inst.obj
 корень.updateMatrixWorld(true)
 const inv=new T.Matrix4().copy(корень.matrixWorld).invert()
 const группы={кузов:[],стекло:[],краска:[]}
 const кэш=new Map()
 function холстОбраз(image){
  if(кэш.has(image))return кэш.get(image)
  const c=холст(image.width||256,image.height||256)
  const g=c.getContext('2d',{willReadFrequently:true})
  try{g.drawImage(image,0,0)}
  catch{}
  const data=g.getImageData(0,0,c.width,c.height)
  const rec={data,w:c.width,h:c.height}
  кэш.set(image,rec)
  return rec
 }
 function выборка(image,u,v){
  const rec=холстОбраз(image)
  const uu=u-Math.floor(u), vv=v-Math.floor(v)
  const x=Math.min(rec.w-1,Math.max(0,Math.floor(uu*rec.w)))
  const y=Math.min(rec.h-1,Math.max(0,Math.floor(vv*rec.h)))
  const i=(y*rec.w+x)*4
  return [rec.data[i]/255,rec.data[i+1]/255,rec.data[i+2]/255]
 }
 корень.traverse(o=>{
  if(!o.isMesh||!o.geometry||!o.geometry.attributes.position)return
  const mat=Array.isArray(o.material)?o.material[0]:o.material
  const имя=mat&&mat.name||''
  const стекло=(mat&&mat.transparent&&mat.opacity<1)||/glass/i.test(имя)
  const краска=!стекло&&имя==='car_paint'
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(!g.attributes.normal)g.computeVertexNormals()
  const n=g.attributes.position.count
  const col=new Float32Array(n*3)
  const base=mat&&mat.color?[mat.color.r,mat.color.g,mat.color.b]:[1,1,1]
  const src=g.attributes.color
  const uv=g.attributes.uv
  const image=mat&&mat.map&&mat.map.image
  for(let i=0;i<n;i++){
   let r=base[0],gg=base[1],b=base[2]
   if(src){r*=src.getX(i);gg*=src.getY(i);b*=src.getZ(i)}
   if(image&&uv){const t=выборка(image,uv.getX(i),uv.getY(i));r*=t[0];gg*=t[1];b*=t[2]}
   col[i*3]=r;col[i*3+1]=gg;col[i*3+2]=b
  }
  g.setAttribute('color',new T.BufferAttribute(col,3))
  for(const k of Object.keys(g.attributes))if(!['position','normal','color'].includes(k))g.deleteAttribute(k)
  группы[краска?'краска':стекло?'стекло':'кузов'].push(g)
 })
 const собрать=s=>s.length?mergeGeometries(s,false):null
 return {
  id:inst.spec.id,spec:inst.spec,
  кузов:собрать(группы.кузов),краска:собрать(группы.краска),стекло:собрать(группы.стекло),
  матКузов:new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.12}),
  матКраска:new T.MeshStandardMaterial({color:0xffffff,roughness:.32,metalness:.28}),
  матСтекло:new T.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.35,transparent:true,opacity:.62,depthWrite:false})
 }
}

export function создатьФлот({T,scene,mobile=false}={}){
 const модели=new Map()
 const испечённые=new Map()
 const состояния=new Map()
 const активные=new Map()
 const очередь=[]
 let cargando=0,api=null,apiНет=false,последнийСписок='',набор=[]
 let деталиФлота=null
 const парковки=new WeakSet()
 let последнееСканирование=0
 const матрица=new T.Matrix4()
 const цвет=new T.Color()

 async function загрузчик(){
  if(api||apiНет)return api
  try{
   const m=await import('./ertis.js')
   if(typeof m.modelosAvtoparkTrafico!=='function'){apiНет=true;return null}
   api=m
  }catch{apiНет=true}
  return api
 }

 function обновитьСписок(){
  if(!api)return
  const ids=api.modelosAvtoparkTrafico().filter(id=>/^avto\d+$/.test(id)&&id!=='avto32')
  const ключ=ids.join(',')
  if(ключ===последнийСписок)return
  последнийСписок=ключ
  модели.clear()
  for(const id of ids){
   const spec=api.obtenerSpecErtis(id)
   if(!spec||spec.id==='grandeur2017')continue
   модели.set(id,{id,clase:классМодели(spec),largo:spec.largo||4.5,spec})
  }
  const лимит=mobile?4:8
  const все=[...модели.values()]
  const выбран=[]
  const по=new Map()
  for(const m of все){if(!по.has(m.clase))по.set(m.clase,[]);по.get(m.clase).push(m)}
  for(const список of по.values())список.sort((a,b)=>a.id.localeCompare(b.id))
  const взять=(класс,сколько)=>{
   const список=по.get(класс)||[]
   for(let i=0;i<сколько&&выбран.length<лимит&&список.length;i++){
    const m=i%2?список[список.length-1-Math.floor(i/2)]:список[Math.floor(i/2)]
    if(m&&!выбран.includes(m))выбран.push(m)
   }
  }
  взять('bich',3);взять('norm',3);взять('komfort',1);взять('biznes',1)
  if(выбран.length<лимит)взять('sport',1)
  for(const m of все)if(выбран.length<лимит&&!выбран.includes(m))выбран.push(m)
  const простая=выбратьМодель(все,'taxi',{простая:true})
  if(простая&&!выбран.some(m=>m.id===простая)){
   if(выбран.length>=лимит)выбран.pop()
   выбран.push(модели.get(простая))
  }
  набор=выбран.map(m=>m.id)
 }

 function грузить(id){
  if(состояния.has(id)||!api)return
  состояния.set(id,'грузится')
  очередь.push(id)
  качать()
 }
 function качать(){
  while(cargando<2&&очередь.length){
   const id=очередь.shift()
   cargando++
   Promise.resolve().then(()=>api.cargarErtis(id,{trafico:true})).then(inst=>{
    if(!inst)throw new Error('пусто')
    let печь
    try{печь=испечь(T,inst)}finally{inst.dispose()}
    if(!печь.кузов&&!печь.краска)throw new Error('пусто')
    испечённые.set(id,печь)
    состояния.set(id,'готово')
   }).catch(()=>{состояния.set(id,'ошибка')}).finally(()=>{cargando--;качать()})
  }
 }

 function доступные(){
  return набор.filter(id=>состояния.get(id)!=='ошибка').map(id=>модели.get(id)).filter(Boolean)
 }
 function готовые(){return доступные().filter(m=>испечённые.has(m.id))}

 function подходит(q){
  if(!q||!q.obj||q.bus||q.ambulancia||q.sport||q.tm||q.deGaraje||q.personalId)return false
  if(q.real==='grandeur2017'||q.real==='ambulancia')return false
  if(q.ertisId&&!активные.has(q)&&String(q.ertisId).indexOf('avto')!==0)return false
  if(!стараяЛегковая(q.real)&&!q.taxi)return false
  if(q.x>9e4)return false
  return true
 }
 function роль(q){
  if(q.taxi||q.taxiNpc)return 'такси'
  if(q.deTrabajo==='examen'||q.num==='KZ 014 UC')return 'школа'
  return 'город'
 }
 function назначить(q){
  const все=готовые()
  if(!все.length){
   for(const m of доступные())грузить(m.id)
   return null
  }
  const простая=роль(q)!=='город'
  return выбратьМодель(все,q.num||q.real||'x',{простая})
 }

 function спрятатьСтарое(q){
  for(const m of q.lejos||[])if(m.visible)m.visible=m.matrixWorldAutoUpdate=false
  if(q.detalles)for(const m of q.detalles)if(m.visible)m.visible=m.matrixWorldAutoUpdate=false
  if(q.persona&&q.persona.visible)q.persona.visible=q.persona.matrixWorldAutoUpdate=false
 }

 function габарит(q,s){
  const sx=q.obj.scale.x||1,sz=q.obj.scale.z||1
  q.semiancho=s.ancho/2/sx
  q.semilargo=s.largo/2/sz
  q.centroZ=0
  q.contorno={ancho:s.ancho/2,largo:s.largo/2,centro:0,sx,sz,eje:(s.largo-s.ancho)/2}
 }

 function поставитьБлизко(q,id){
  const печь=испечённые.get(id)
  if(!печь)return
  let a=активные.get(q)
  if(a&&a.id===id&&a.группа){a.группа.visible=true;return}
  if(a)снять(q)
  const группа=new T.Group()
  группа.name='flota:'+id
  const sx=q.obj.scale.x||1,sy=q.obj.scale.y||1,sz=q.obj.scale.z||1
  группа.scale.set(1/sx,1/sy,1/sz)
  const добавить=(geo,mat)=>{
   if(!geo)return
   const m=new T.Mesh(geo,mat)
   m.receiveShadow=true
   группа.add(m)
  }
  добавить(печь.кузов,печь.матКузов)
  const краска=печь.матКраска.clone()
  if(q.pintura&&q.pintura.color)краска.color.copy(q.pintura.color)
  if(q.taxi)краска.color.setHex(0xf0c000)
  добавить(печь.краска,краска)
  добавить(печь.стекло,печь.матСтекло)
  if(q.taxi){
   const знак=new T.Mesh(new T.BoxGeometry(.55,.16,.28),new T.MeshStandardMaterial({color:0xf2c200}))
   знак.position.set(0,(печь.spec.alto||1.5)+.08,0)
   группа.add(знак)
  }
  q.obj.add(группа)
  a={id,группа,краска,semiancho:q.semiancho,semilargo:q.semilargo,centroZ:q.centroZ,contorno:q.contorno,sombra:q.sombra?{sx:q.sombra.scale.x,sz:q.sombra.scale.z,z:q.sombra.position.z}:null}
  активные.set(q,a)
  деталиФлота?.добавитьМашину(q,id,группа,краска)
  q.flota=id
  габарит(q,печь.spec)
  if(q.sombra){
   q.sombra.scale.set(печь.spec.ancho*1.54/2.92/sx,печь.spec.largo*1.29/5.93/sz,q.sombra.scale.z)
   q.sombra.position.z=0
   q.sombra.updateMatrix()
  }
  q.obj.matrixWorldNeedsUpdate=true
 }

 function снять(q){
  const a=активные.get(q)
  if(a){
   деталиФлота?.убратьМашину(q)
   активные.delete(q)
   if(a.группа)a.группа.removeFromParent()
   if(a.краска)a.краска.dispose()
   q.semiancho=a.semiancho;q.semilargo=a.semilargo;q.centroZ=a.centroZ;q.contorno=a.contorno
   if(q.sombra&&a.sombra){
    q.sombra.scale.set(a.sombra.sx,q.sombra.scale.y,a.sombra.sz)
    q.sombra.position.z=a.sombra.z
    q.sombra.updateMatrix()
   }
   q.cerca=false
  }
  q.flota=null
  if(q.obj)q.obj.matrixWorldNeedsUpdate=true
 }

 const дальние=new Map()
 function лот(id){
  let L=дальние.get(id)
  if(L)return L
  const печь=испечённые.get(id)
  if(!печь)return null
  const сделать=(geo,mat,цвета)=>{
   if(!geo)return null
   const m=new T.InstancedMesh(geo,mat,16)
   m.frustumCulled=false
   m.count=0
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   if(цвета)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(16*3),3)
   scene.add(m)
   return m
  }
  L={кузов:сделать(печь.кузов,печь.матКузов),краска:сделать(печь.краска,печь.матКраска,true),стекло:сделать(печь.стекло,печь.матСтекло),n:0}
  дальние.set(id,L)
  return L
 }
 function расширить(m,n){
  if(!m||n<=m.instanceMatrix.count)return m
  const cap=Math.ceil(n*1.5)+4
  const next=new T.InstancedMesh(m.geometry,m.material,cap)
  next.frustumCulled=false
  next.instanceMatrix.setUsage(T.DynamicDrawUsage)
  if(m.instanceColor)next.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3),3)
  scene.add(next)
  scene.remove(m)
  m.dispose()
  return next
 }
 function кадрДальних(список){
  for(const L of дальние.values())L.n=0
  for(const item of список){
   const q=item.q,id=item.id
   const L=лот(id)
   if(!L)continue
   const i=L.n++
   L.кузов=расширить(L.кузов,L.n)
   L.краска=расширить(L.краска,L.n)
   L.стекло=расширить(L.стекло,L.n)
   матрица.compose(q.obj.position,q.obj.quaternion,q.obj.scale)
   const f=q.alfaNpc??1
   if(f<1)матрица.elements[3]=2+Math.max(0,f)
   for(const m of [L.кузов,L.краска,L.стекло])if(m)m.setMatrixAt(i,матрица)
   if(L.краска){
    if(q.pintura&&q.pintura.color)цвет.copy(q.pintura.color)
    else цвет.setHex(0xd0d0d0)
    if(q.taxi)цвет.setHex(0xf0c000)
    L.краска.setColorAt(i,цвет)
   }
  }
  for(const L of дальние.values()){
   for(const m of [L.кузов,L.краска,L.стекло])if(m){
    m.count=L.n
    m.visible=L.n>0
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
   }
  }
 }

 function скрытьИнстанс(malla,i,cupo){
  const a=malla.instanceMatrix.array
  a.fill(0,i*16,i*16+12)
  malla.instanceMatrix.needsUpdate=true
  if(cupo)for(const e of cupo.mallas)if(e.malla===malla&&e.i===i)for(let k=0;k<12;k++)e.m[k]=0
 }

 function заменитьПарковки(){
  const есть=готовые()
  if(!есть.length)return
  const доля=доляЗамены(модели.size)
  const поМешу=new Map()
  for(const lote of lotes.values())for(const c of lote.cupos||[]){
   if(!стараяЛегковая(c.modelo))continue
   for(const e of c.mallas||[]){
    if(!поМешу.has(e.malla))поМешу.set(e.malla,[])
    поМешу.get(e.malla).push({c,e})
   }
  }
  for(const [malla,список] of поМешу){
   if(парковки.has(malla)||!malla.parent)continue
   const часть=(malla.name||'').split(' · ').pop()
   if(часть!=='chapa'&&часть!=='compacto')continue
   парковки.add(malla)
   const группы=new Map()
   for(const {c,e} of список){
    if(!c.taxi&&доля<1&&хеш(c.id)>доля)continue
    const id=выбратьМодель(есть,c.id,{простая:!!c.taxi})
    if(!id)continue
    скрытьИнстанс(malla,e.i,c)
    for(const otro of c.mallas){
     const n=(otro.malla.name||'').split(' · ').pop()
     if(n!=='chapa'&&n!=='compacto'&&n!=='sombra')скрытьИнстанс(otro.malla,otro.i,c)
    }
    if(!группы.has(id))группы.set(id,[])
    группы.get(id).push({c,m:e.m.slice()})
   }
   for(const [id,поз] of группы){
    const печь=испечённые.get(id)
    const родитель=malla.parent
    const куски=[['кузов',печь.кузов,печь.матКузов],['краска',печь.краска,печь.матКраска],['стекло',печь.стекло,печь.матСтекло]]
    const частиПарковки=поз.map(()=>[])
    for(const [вид,geo,mat] of куски){
     if(!geo)continue
     const inst=new T.InstancedMesh(geo,mat,поз.length)
     inst.name='Флот · '+id+' · '+вид
     поз.forEach((p,i)=>{
      матрица.fromArray(p.m)
      inst.setMatrixAt(i,матрица)
      if(вид==='краска'){
       цвет.setHex(p.c.taxi?0xf0c000:(p.c.color??0xd0d0d0))
       inst.setColorAt(i,цвет)
      }
      vincular(p.c,inst,i,матрица)
      частиПарковки[i].push({malla:inst,i,m:Array.from(матрица.elements),краска:вид==='краска'})
     })
     родитель.add(inst)
    }
    поз.forEach((p,i)=>деталиФлота?.добавитьПарковку(p.c,id,частиПарковки[i]))
   }
  }
 }

 let занят=false
 async function обновить(списки,p,presion=false){
  if(занят)return
  занят=true
  try{await обновитьВнутри(списки,p,presion)}finally{занят=false}
 }
 async function обновитьВнутри(списки,p,presion=false){
  await загрузчик()
  if(!api||!p)return
  if(!деталиФлота&&typeof api.crearDetalleFlota==='function')деталиФлота=api.crearDetalleFlota({T,scene,mobile})
  обновитьСписок()
  if(!модели.size)return
  for(const id of набор)if(!состояния.has(id))грузить(id)
  const доля=доляЗамены(модели.size)
  const радиус=presion?(mobile?36:52):(mobile?48:72)
  const предел=presion?(mobile?4:8):(mobile?6:12)
  const кандидаты=[]
  const видно=new Set()
  for(const список of списки)for(const q of список||[]){
   if(!q||!q.obj||!q.obj.visible||q.inactivo||!подходит(q)){if(q&&активные.has(q)&&(!q.obj||!q.obj.visible))снять(q);continue}
   видно.add(q)
   const простая=роль(q)!=='город'
   if(!простая&&доля<1&&хеш(q.num||String(q.x))>доля){if(активные.has(q)||q.flota)снять(q);continue}
   const id=назначить(q)
   if(!id)continue
   const d=Math.hypot(q.x-p.x,q.z-p.z)
   if(d>(mobile?340:530)){if(q.flota)спрятатьСтарое(q);continue}
   кандидаты.push({q,id,d})
  }
  for(const q of [...активные.keys()])if(!видно.has(q))снять(q)
  кандидаты.sort((a,b)=>a.d-b.d)
  let близко=0
  const дальниеСписок=[]
  const рядомНабор=new Set()
  for(const c of кандидаты){
   if(c.d<радиус&&близко<предел){
    близко++
    рядомНабор.add(c.q)
    поставитьБлизко(c.q,c.id)
   }else{
    const a=активные.get(c.q)
    if(a&&a.группа)a.группа.visible=false
    c.q.flota=c.id
    const s=испечённые.get(c.id)&&испечённые.get(c.id).spec
    if(s)габарит(c.q,s)
    дальниеСписок.push(c)
   }
  }
  кадрДальних(дальниеСписок)
  деталиФлота?.обновить(p,presion)
  const t=performance.now()
  if(t-последнееСканирование>800){последнееСканирование=t;заменитьПарковки()}
 }

 function скрытьЕслиФлот(q){
  if(!q.flota)return false
  спрятатьСтарое(q)
  const предел=mobile?340:530
  const далеко=false
  if(q.sombra)q.sombra.visible=true
  return true
 }

 return {обновить,скрытьЕслиФлот,состояние:()=>({модели:[...модели.keys()],набор,готовы:[...испечённые.keys()],активны:активные.size,ошибки:[...состояния].filter(x=>x[1]==='ошибка').map(x=>x[0])})}
}
