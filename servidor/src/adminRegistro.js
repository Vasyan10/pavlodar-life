// Серверный журнал админ-панели и реестр новых действий.
const TOPE=300
const acciones=new Map()

export function registrarAccionAdmin(op,fn){
 if(typeof op==='string'&&typeof fn==='function')acciones.set(op,fn)
}

export function accionAdmin(op){return acciones.get(op)||null}

function limpio(v,n=80){
 return String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n)
}

export async function escribirRegistro(mesa,entrada){
 const eco=mesa.economia
 const prev=await eco.almacen.get('admin:registro')
 const lista=Array.isArray(prev)?prev:[]
 const fila={
  t:mesa.ahora(),
  admin:limpio(entrada?.admin,40),
  accion:limpio(entrada?.accion,40),
  objetivo:limpio(entrada?.objetivo,80),
  ok:entrada?.ok!==false,
  codigo:limpio(entrada?.codigo,40),
  monto:Number.isSafeInteger(entrada?.monto)?entrada.monto:null
 }
 lista.push(fila)
 if(lista.length>TOPE)lista.splice(0,lista.length-TOPE)
 await eco.almacen.put('admin:registro',lista)
 return fila
}

export async function leerRegistro(mesa,pagina=1,tam=8){
 const prev=await mesa.economia.almacen.get('admin:registro')
 const lista=Array.isArray(prev)?prev.slice().reverse():[]
 const paginas=Math.max(1,Math.ceil(lista.length/tam))
 const p=Math.min(paginas,Math.max(1,Number.isSafeInteger(pagina)?pagina:1))
 return {registro:lista.slice((p-1)*tam,p*tam),pagina:p,paginas,total:lista.length}
}
