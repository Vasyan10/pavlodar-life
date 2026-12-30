// Модель Hyundai Grandeur IG (2017, дорестайлинг, 6-е поколение), 4930×1865×1470 мм (база 2845 мм).
// Адаптация открытого седана Mazda 3 BM (David_Holiday, CC BY 4.0, https://sketchfab.com/3d-models/0811f0d3785243a5ad05bd1b84457273)
// с доработкой кузова и деталями Grandeur IG (MIT). Формат буфера совместим с geometria() из autosReales.js.
import * as T from './three.module.min.js'

const lineal=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)
const colores=Float32Array.from({length:256},(_,i)=>lineal(i/255))

let meta=null,buffer=null,baseDatos=0
const cache=new Map()

function decodificar(datos,base,[desde,nv,ni],escala,marcas){
 const inicio=base+desde,dv=new DataView(datos,inicio,nv*16)
 const p=new Float32Array(nv*3),n=new Float32Array(nv*3),c=new Float32Array(nv*3),uv=marcas?new Float32Array(nv*2):null
 for(let i=0,o=0;i<nv;i++,o+=16){
  const j=i*3
  p[j]=dv.getInt16(o,true)/escala;p[j+1]=dv.getInt16(o+2,true)/escala;p[j+2]=dv.getInt16(o+4,true)/escala
  n[j]=dv.getInt8(o+6)/127;n[j+1]=dv.getInt8(o+7)/127;n[j+2]=dv.getInt8(o+8)/127
  c[j]=colores[dv.getUint8(o+10)];c[j+1]=colores[dv.getUint8(o+11)];c[j+2]=colores[dv.getUint8(o+12)]
  if(uv){uv[i*2]=dv.getUint8(o+13)/32;uv[i*2+1]=dv.getUint8(o+14)/32}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('normal',new T.BufferAttribute(n,3))
 g.setAttribute('color',new T.BufferAttribute(c,3))
 if(uv)g.setAttribute('uv',new T.BufferAttribute(uv,2))
 g.setIndex(new T.BufferAttribute(new Uint16Array(datos,inicio+nv*16,ni).slice(),1))
 return g
}

export async function cargarGrandeur(leer,version=''){
 try{
  const ab=await leer('autos/grandeur2017.bin'+version,'arrayBuffer')
  const dv=new DataView(ab)
  const hLen=dv.getUint32(0,true)
  const jsonText=new TextDecoder('utf-8').decode(new Uint8Array(ab,4,hLen))
  meta=JSON.parse(jsonText)
  buffer=ab
  baseDatos=4+hLen
  cache.clear()
  return true
 }catch(e){
  console.warn('modelo grandeur2017 no disponible',e)
  meta=null;buffer=null
  return false
 }
}

export const grandeurMeta=()=>meta
export const grandeurListo=()=>!!(meta&&buffer)

export function grandeurReal(detalle){
 if(!meta||!buffer)return null
 const k=detalle?'cerca':'lejos'
 if(cache.has(k))return cache.get(k)
 const tabla=detalle?meta.cerca:meta.lejos
 const base=baseDatos+(detalle?0:meta.baseLejos)
 const partes={}
 for(const [pieza,info] of Object.entries(tabla)){
  partes[pieza]=decodificar(buffer,base,info,meta.escala,pieza==='luna'||pieza==='faro')
 }
 const [[,,z0],[,alto,z1]]=meta.caja
 const listo={
  partes,
  dimensiones:new T.Vector4(...meta.ejes),
  real:'grandeur2017',
  conductor:meta.conductor||[0,0,0],
  placas:(meta.placas?.length||0)>0,
  largo:z1-z0,
  centroZ:(z0+z1)/2,
  ancho:2*meta.ejes[0]+meta.anchoRueda+.12,
  alto,
 }
 if(detalle&&partes.luna){
  partes.luna.computeBoundingBox()
  listo.techo=partes.luna.boundingBox.max.y
 }
 cache.set(k,listo)
 return listo
}
