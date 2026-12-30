// Inicio en Pavlodar: saldo único por cuenta y primer encargo.
// Claves separadas por cuenta; el formato de los guardados existentes no cambia.
import {leerPartida,guardarPartida,leerInicioCuenta,guardarInicioCuenta} from './almacenCuenta.js'
import {registrarLugar} from './lugaresJuego.js'

export const SALDO_INICIAL=50000

// Entrada del АвтоЦОН: aquí también será el registro para el examen.
export const ENTRADA_AUTOCZON=Object.freeze({x:40325.0,z:36650.2,nombre:'АвтоЦОН'})

export const MISION_INICIAL=Object.freeze({
 id:'inicio-autoczon',
 titulo:'Ve al АвтоЦОН',
 pago:0,
 pasos:Object.freeze([
  Object.freeze({id:'llegar',tipo:'ir',lugar:ENTRADA_AUTOCZON,radio:15,texto:'Llega a: {lugar}',lugarId:'autoczon'}),
 ]),
 // El siguiente encargo (examen teórico y práctico) empezará aquí.
 siguiente:'examen-autoczon',
})

registrarLugar({
 id:'autoczon',
 get nombre(){return ENTRADA_AUTOCZON.nombre},
 direccion:'ул. Космонавтов, 2',
 get x(){return ENTRADA_AUTOCZON.x},
 get z(){return ENTRADA_AUTOCZON.z},
 color:'#35c9bc',
 palabrasClave:['права','экзамен','автошкола','автоцон','цон','пдд','водительские права','жүргізуші куәлігі','куәлік','емтихан','автомектеп','жқе','avtoczon','autoczon','driving school','exam','license','licence','driving test'],
})

// Sólo cuentas de Pavlodar en el juego normal. ?prueba y Bogotá conservan su comportamiento.
export function inicioHabilitado({pavlodar,prueba,modo}){
 return !!pavlodar&&!prueba&&modo==='cuenta'
}

export function otorgarSaldoInicial(){
 try{
  const previo=leerInicioCuenta('saldo')
  if(previo.bloqueado)return {ok:false,codigo:'bloqueado'}
  // Cualquier marca presente significa que ya se procesó: nunca volver a conceder.
  if(previo.valor!==null)return {ok:true,concedido:false}
  if(!leerInicioCuenta('saldo',true).puede)return {ok:false,codigo:'otra_pestana'}

  const raw=leerPartida('arsenal')
  let d={}
  if(raw!==null){
   d=JSON.parse(raw)
   if(!d||typeof d!=='object'||Array.isArray(d))return {ok:false,codigo:'datos'}
  }else{
   const m=leerPartida('misiones')
   if(m!==null){
    const viejo=JSON.parse(m)
    if(viejo?.plata!=null)d.plata=viejo.plata
   }
  }
  const antes=d.plata==null?0:Number(d.plata)
  if(!Number.isFinite(antes))return {ok:false,codigo:'datos'}
  const despues=Math.max(antes,SALDO_INICIAL)
  const cambiado=despues!==antes
  if(cambiado){
   if(raw!==null&&leerInicioCuenta('respaldo').valor===null){
    const b=guardarInicioCuenta('respaldo',raw)
    if(!b.ok)return b
   }
   const w=guardarPartida('arsenal',JSON.stringify({...d,plata:despues}))
   if(!w.ok)return w
  }
  const marca=guardarInicioCuenta('saldo',JSON.stringify({version:1,antes,despues,fecha:new Date().toISOString()}))
  if(!marca.ok){
   if(cambiado)guardarPartida('arsenal',JSON.stringify({...d,plata:antes}))
   return marca
  }
  return {ok:true,concedido:true,cambiado,antes,plata:despues}
 }catch(e){
  return {ok:false,codigo:'error'}
 }
}

export function progresoInicial(){
 const {valor,bloqueado}=leerInicioCuenta('mision')
 if(bloqueado)return null
 if(valor!==null){
  try{
   const d=JSON.parse(valor)
   if(d&&typeof d.paso==='string')return d
  }catch{}
  // Una marca ilegible no debe reiniciar el encargo.
  return {version:1,paso:MISION_INICIAL.siguiente}
 }
 return {version:1,paso:MISION_INICIAL.pasos[0].id}
}

export function completarLlegadaInicial(){
 const actual=progresoInicial()
 if(!actual)return false
 if(actual.paso!==MISION_INICIAL.pasos[0].id)return true
 return guardarInicioCuenta('mision',JSON.stringify({version:1,paso:MISION_INICIAL.siguiente,llegada:new Date().toISOString()})).ok
}
