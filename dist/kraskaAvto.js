// Покрытие кузова: «Глянцевая» (по умолчанию) или «Матовая».
// Глянец: только материалы car_paint* получают общую карту неба (mats.env, уже есть в игре),
// низкую roughness и слабый clearcoat. Матовая: высокая roughness, без отражений.
// Материал клонируется на каждой машине, чтобы не менять другие машины той же модели.
import {T,mats,renderer,hour} from './render.js'

export const POKRYTIE_GLYNEC='glynec'
export const POKRYTIE_MAT='mat'
export const pokrytieIz=v=>v===POKRYTIE_MAT?POKRYTIE_MAT:POKRYTIE_GLYNEC

// Одна общая контрастная карта окружения для глянца: яркое небо, тёмная полоса горизонта и тёмная земля.
// Создаётся один раз (6 граней 32x32), без PMREM и без покадровых кубических камер.
let kartaGlyanca=null
function kartaOkruzheniya(){
 if(kartaGlyanca)return kartaGlyanca
 if(typeof document==='undefined')return mats.env||null
 const N=32,grani=[]
 for(let f=0;f<6;f++){
  const cv=document.createElement('canvas');cv.width=N;cv.height=N
  const g=cv.getContext('2d')
  if(f===2){g.fillStyle='#f4f8ff';g.fillRect(0,0,N,N)}
  else if(f===3){g.fillStyle='#2a2a2c';g.fillRect(0,0,N,N)}
  else{
   const gr=g.createLinearGradient(0,0,0,N)
   gr.addColorStop(0,'#eaf2ff');gr.addColorStop(0.42,'#9fc0ea');gr.addColorStop(0.5,'#1c1f26');gr.addColorStop(0.56,'#34363a');gr.addColorStop(1,'#232325')
   g.fillStyle=gr;g.fillRect(0,0,N,N)
  }
  grani.push(cv)
 }
 const t=new T.CubeTexture(grani)
 t.colorSpace=T.SRGBColorSpace
 t.needsUpdate=true
 // MeshStandard/Physical в этой версии читают окружение только как CubeUV (PMREM).
 // Обычный CubeTexture шейдер не выбирает, поэтому отражения не было.
 try{
  const gen=new T.PMREMGenerator(renderer)
  const rt=gen.fromCubemap(t)
  gen.dispose()
  t.dispose()
  kartaGlyanca=rt.texture
 }catch(e){
  console.warn('gloss pmrem',e)
  kartaGlyanca=t
 }
 return kartaGlyanca
}

const esKuzov=m=>!!m&&/^car_paint/i.test(m.name||'')

function variant(m,pokrytie){
 const src=m.userData?.kraskaIshodnik||m
 let c=src.clone()
 if(pokrytie!==POKRYTIE_MAT&&!c.isMeshPhysicalMaterial){
  const f=new T.MeshPhysicalMaterial()
  T.MeshStandardMaterial.prototype.copy.call(f,src)
  // copy() переносит defines исходного MeshStandardMaterial и стирает PHYSICAL,
  // без которого clearcoat не попадает в шейдер.
  f.defines={STANDARD:'',PHYSICAL:''}
  f.name=src.name
  c=f
 }
 c.userData={...src.userData,kraskaIshodnik:src,kraskaVariant:pokrytie}
 if(pokrytie===POKRYTIE_MAT){
  c.envMap=null
  if('roughness' in c)c.roughness=0.82
  if('metalness' in c)c.metalness=Math.min(c.metalness??0,0.1)
  if('clearcoat' in c)c.clearcoat=0
 }else{
  const karta=kartaOkruzheniya()
  if(karta)c.envMap=karta
  if('envMapIntensity' in c)c.envMapIntensity=hour>.55?0.08:0.45
  if('roughness' in c)c.roughness=0.08
  if('metalness' in c)c.metalness=0.04
  if('clearcoat' in c){c.clearcoat=1;c.clearcoatRoughness=0.08}
 }
 c.needsUpdate=true
 return c
}

// Применить покрытие к загруженной GLB-модели машины q.ertis.obj.
export function primenitPokrytie(q,pokrytie){
 const p=pokrytieIz(pokrytie??q?.pokrytie)
 if(q)q.pokrytie=p
 const root=q?.ertis?.obj
 if(!root)return false
 root.traverse(o=>{
  if(!o.isMesh||!o.material)return
  const zamena=m=>{
   if(!esKuzov(m)&&!esKuzov(m?.userData?.kraskaIshodnik))return m
   if(m.userData?.kraskaVariant===p)return m
   return variant(m,p)
  }
  o.material=Array.isArray(o.material)?o.material.map(zamena):zamena(o.material)
 })
 return true
}

// Покрытие из ve: последний сегмент 'm' — матовая, иначе глянцевая.
export function pokrytieIzVe(ve){
 const partes=String(ve||'').split('/')
 return partes.length>=6&&partes[5]==='m'?POKRYTIE_MAT:POKRYTIE_GLYNEC
}
export function dobavitPokrytieVe(ve,pokrytie){
 return pokrytie===POKRYTIE_MAT&&typeof ve==='string'&&ve.startsWith('c/')?ve+'/m':ve
}
