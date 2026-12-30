// Registro único de lugares del juego en Pavlodar.
// Cada lugar nuevo se registra aquí o desde su módulo con registrarLugar().
import {tr} from './idioma.js'

const lugares=new Map()
let fijarRuta=null,quitarRuta=null

export function registrarLugar(lugar){
 if(!lugar?.id)throw new Error('lugar sin id')
 if(lugares.has(lugar.id))throw new Error('lugar repetido: '+lugar.id)
 lugares.set(lugar.id,lugar)
 return lugar
}
export const lugarJuego=id=>lugares.get(id)||null
export const listarLugares=()=>[...lugares.values()]

const texto=v=>typeof v==='function'?v():v
export const nombreLugar=l=>l?tr(texto(l.nombre)||''):''
export const direccionLugar=l=>l?tr(texto(l.direccion)||''):''
export function etiquetaLugar(l){
 if(typeof l==='string')l=lugarJuego(l)
 if(!l)return ''
 return [nombreLugar(l),direccionLugar(l)].filter(Boolean).join(', ')
}

// Lee el centro de trabajo tal como está: no sustituye su ubicación temporal por una dirección futura.
export function datosCentro(c){
 const nombre=c.nombre??'Centro de empleo'
 const direccion=c.direccion??c.calle??''
 return {nombre,direccion,x:c.x,z:c.z}
}

export function normalizarBusqueda(v){
 return String(v??'').normalize('NFC').toLowerCase().replace(/ё/g,'е')
  .replace(/(^|[^\p{L}\p{N}])(улица|ул|проспект|пр-т|пр|көшесі|street|st)(?=$|[^\p{L}\p{N}])/gu,'$1 ')
  .replace(/[^\p{L}\p{N}/]+/gu,' ').replace(/\s*\/\s*/g,'/').trim()
}

export function buscarLugares(consulta){
 const q=normalizarBusqueda(consulta)
 if(!q)return []
 const partes=q.split(' ')
 return listarLugares().filter(l=>{
  const campos=[texto(l.nombre),texto(l.direccion),nombreLugar(l),direccionLugar(l),...(texto(l.palabrasClave)||[]),...(l.alias||[])]
  const todo=normalizarBusqueda(campos.filter(Boolean).join(' '))
  return partes.every(p=>todo.includes(p))
 })
}

const destinos=new WeakMap()
export function destinoLugar(l){
 let d=destinos.get(l)
 if(!d){d=['','',0,0,l.a||0,.065];destinos.set(l,d)}
 d[0]=texto(l.nombre)||'';d[1]=direccionLugar(l);d[2]=+l.x;d[3]=+l.z
 return d
}

export function conectarRutaLugares(fn){fijarRuta=fn}
export function marcarLugar(id){
 const l=typeof id==='string'?lugarJuego(id):id
 if(!l||!fijarRuta)return false
 return !!fijarRuta(l)
}
export function conectarLimpiezaRuta(fn){quitarRuta=fn}
export function desmarcarLugar(l){
 if(!l||!quitarRuta)return false
 return !!quitarRuta(l)
}
