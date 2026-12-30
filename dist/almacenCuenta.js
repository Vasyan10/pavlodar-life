// Almacenamiento aislado por cuenta y migración segura del guardado anterior.
// Cada cuenta tiene su propio espacio con doble búfer (.0 / .1 + .ptr) para que un fallo
// de cuota o una escritura interrumpida nunca dañe el guardado existente.

export const CLAVES_CUENTA=['arsenal','casas','misiones','embudo','ropero','trabajos','nombre','sala','garaje','carga']
export const CLAVES_COMPARTIDAS=[
 'bogotown.idioma','bogotown.sonido','bogotown.ciclovia',
 'bogota.resolucion','bogota.calidad','bogota.ahorro','bogota.paso','bogota.sliders',
 'bogotown.caida','bogotown.espera','bogotown.jugador'
]
export const CLAVE_RESPALDO_LEGADO='pavlodar.respaldo.legado.v1'
export const CLAVE_MIGRACION_LEGADO='pavlodar.migracion.legado.v1'

const PREFIJO_CUENTA='pavlodar.cuenta.'

let modo='bloqueado' // 'bloqueado' | 'cuenta' | 'legado'
let cuentaActivaId=null
let apodoActivo=''
let congelado=false
let controlEscritura=null
// La pantalla de la cuenta lo instala: sólo guarda la pestaña que tiene el bloqueo.
export function controlarEscritura(f){controlEscritura=f}

function almacenDefecto(){
 try{return globalThis.localStorage||null}catch{return null}
}

export function clasificarErrorAlmacen(e){
 if(!e)return 'error'
 const nombre=String(e.name||'')
 const msg=String(e.message||'')
 if(nombre==='QuotaExceededError'||nombre==='NS_ERROR_DOM_QUOTA_REACHED'||e.code===22||e.code===1014||/quota/i.test(msg))return 'cuota'
 if(nombre==='SecurityError'||/denied|blocked|security|access/i.test(msg))return 'bloqueado'
 return 'error'
}

export function probarAlmacen(almacen=almacenDefecto()){
 if(!almacen)return {ok:false,codigo:'bloqueado'}
 const clave='pavlodar.prueba.'+Math.random().toString(36).slice(2)
 try{
  almacen.setItem(clave,'1')
  const v=almacen.getItem(clave)
  almacen.removeItem(clave)
  return v==='1'?{ok:true}:{ok:false,codigo:'bloqueado'}
 }catch(e){
  try{almacen.removeItem(clave)}catch{}
  return {ok:false,codigo:clasificarErrorAlmacen(e)}
 }
}

// Escritura atómica con doble búfer: primero escribe la copia completa en el hueco libre
// y sólo cuando tiene éxito mueve el puntero (.ptr). Si falla por cuota, el hueco previo queda intacto.
export function escribirAtomico(base,objeto,almacen=almacenDefecto(),permitido=null){
 if(!almacen)return {ok:false,codigo:'bloqueado'}
 let actual='0'
 try{actual=almacen.getItem(base+'.ptr')==='1'?'1':'0'}catch(e){return {ok:false,codigo:clasificarErrorAlmacen(e)}}
 const siguiente=actual==='0'?'1':'0'
 const texto=JSON.stringify(objeto)
 try{
  if(permitido&&!permitido())return {ok:false,codigo:'otra_pestana'}
  almacen.setItem(base+'.datos.'+siguiente,texto)
  if(permitido&&!permitido())return {ok:false,codigo:'otra_pestana'}
  almacen.setItem(base+'.ptr',siguiente)
  return {ok:true,hueco:siguiente}
 }catch(e){
  return {ok:false,codigo:clasificarErrorAlmacen(e)}
 }
}

export function leerAtomico(base,almacen=almacenDefecto()){
 if(!almacen)return null
 try{
  const ptr=almacen.getItem(base+'.ptr')
  const huecos=ptr==='1'?['1','0']:ptr==='0'?['0','1']:['0','1']
  for(const h of huecos){
   const raw=almacen.getItem(base+'.datos.'+h)
   if(raw==null)continue
   try{
    const parsed=JSON.parse(raw)
    if(parsed&&typeof parsed==='object')return parsed
   }catch{}
  }
 }catch{}
 return null
}

function notificarErrorAlmacen(codigo){
 try{
  if(typeof CustomEvent==='function'&&typeof dispatchEvent==='function'){
   dispatchEvent(new CustomEvent('cuenta-error-almacen',{detail:{codigo}}))
  }
 }catch{}
}

export function estadoAlmacen(){
 return {modo,cuentaId:cuentaActivaId,apodo:apodoActivo,congelado}
}

export function apodoCuentaActiva(){
 return apodoActivo
}

export function activarCuenta(cuentaId,apodo='',almacen=almacenDefecto()){
 if(!cuentaId||typeof cuentaId!=='string')throw new Error('cuentaId inválido')
 cuentaActivaId=cuentaId
 apodoActivo=String(apodo||'')
 congelado=false
 modo='cuenta'
 const base=PREFIJO_CUENTA+cuentaId
 if(almacen&&!leerAtomico(base,almacen)){
  const r=escribirAtomico(base,{version:1,claves:{}},almacen)
  if(!r.ok)return r
 }
 return {ok:true}
}

export function activarModoLegado(){
 cuentaActivaId=null
 apodoActivo=''
 congelado=false
 modo='legado'
}

// Bloquea cualquier escritura posterior (por ejemplo al cerrar sesión, antes de recargar),
// para que un temporizador o beforeunload jamás escriba en la siguiente cuenta.
export function congelarCuenta(){
 congelado=true
 cuentaActivaId=null
 apodoActivo=''
 modo='bloqueado'
}

export function leerPartida(clave,almacen=almacenDefecto()){
 if(!CLAVES_CUENTA.includes(clave)||congelado)return null
 if(modo==='legado'){
  try{return almacen?almacen.getItem('bogotown.'+clave):null}catch{return null}
 }
 if(modo!=='cuenta'||!cuentaActivaId)return null
 const reg=leerAtomico(PREFIJO_CUENTA+cuentaActivaId,almacen)
 const val=reg?.claves?.[clave]
 return typeof val==='string'?val:null
}

export function guardarPartida(clave,valor,almacen=almacenDefecto()){
 if(!CLAVES_CUENTA.includes(clave)||congelado)return {ok:false,codigo:'bloqueado'}
 const str=String(valor)
 if(modo==='legado'){
  if(!almacen)return {ok:false,codigo:'bloqueado'}
  try{almacen.setItem('bogotown.'+clave,str);return {ok:true}}catch(e){
   const codigo=clasificarErrorAlmacen(e)
   notificarErrorAlmacen(codigo)
   return {ok:false,codigo}
  }
 }
 if(modo!=='cuenta'||!cuentaActivaId)return {ok:false,codigo:'bloqueado'}
 if(controlEscritura&&!controlEscritura())return {ok:false,codigo:'otra_pestana'}
 const base=PREFIJO_CUENTA+cuentaActivaId
 const actual=leerAtomico(base,almacen)||{version:1,claves:{}}
 const siguiente={...actual,version:1,claves:{...(actual.claves||{}),[clave]:str}}
 const r=escribirAtomico(base,siguiente,almacen,controlEscritura)
 if(!r.ok&&r.codigo!=='otra_pestana')notificarErrorAlmacen(r.codigo)
 return r
}

// Marcas independientes por cuenta para el saldo inicial y el primer encargo.
const TIPOS_INICIO=['saldo','respaldo','mision','licencia','licenciasTrabajo','servidor','colaServidor']
const claveInicio=(tipo,id)=>'pavlodar.inicio.'+tipo+'.v1.'+encodeURIComponent(id)
export function leerInicioCuenta(tipo,conPermiso=false,almacen=almacenDefecto()){
 if(!TIPOS_INICIO.includes(tipo)||congelado||modo!=='cuenta'||!cuentaActivaId||!almacen)return {bloqueado:true,valor:null,puede:false}
 try{
  const valor=almacen.getItem(claveInicio(tipo,cuentaActivaId))
  return {bloqueado:false,valor:tipo==='licencia'?resolverLicencia(valor,almacen):valor,puede:conPermiso?(!controlEscritura||controlEscritura()):true}
 }catch{return {bloqueado:true,valor:null,puede:false}}
}
export function guardarInicioCuenta(tipo,valor,almacen=almacenDefecto()){
 if(!TIPOS_INICIO.includes(tipo)||congelado||modo!=='cuenta'||!cuentaActivaId||!almacen)return {ok:false,codigo:'bloqueado'}
 if(controlEscritura&&!controlEscritura())return {ok:false,codigo:'otra_pestana'}
 try{
  almacen.setItem(claveInicio(tipo,cuentaActivaId),String(valor))
  return {ok:true}
 }catch(e){
  const codigo=clasificarErrorAlmacen(e)
  notificarErrorAlmacen(codigo)
  return {ok:false,codigo}
 }
}

// La compra prepara una marca en la licencia y confirma el cobro y la entrega juntos
// en una sola escritura de la cuenta. Si se interrumpe antes, la marca conserva la licencia anterior.
function resolverLicencia(valor,almacen){
 if(!valor||!valor.includes('compraPendiente'))return valor
 let datos
 try{datos=JSON.parse(valor)}catch{return valor}
 const pendiente=datos?.compraPendiente
 if(!pendiente)return valor
 const reg=leerAtomico(PREFIJO_CUENTA+cuentaActivaId,almacen)
 if(reg?.compraLicencia?.id===pendiente.id)return JSON.stringify(reg.compraLicencia.licencia)
 return pendiente.anterior??null
}

export function guardarCompraLicenciaLocal({precio,arsenal,licencia},almacen=almacenDefecto()){
 if(congelado||modo!=='cuenta'||!cuentaActivaId||!almacen)return {ok:false,codigo:'bloqueado'}
 if(controlEscritura&&!controlEscritura())return {ok:false,codigo:'otra_pestana'}
 const base=PREFIJO_CUENTA+cuentaActivaId,clave=claveInicio('licencia',cuentaActivaId)
 try{
  const anterior=resolverLicencia(almacen.getItem(clave),almacen)
  if(anterior){
   const e=JSON.parse(anterior)
   if(e?.aprobada)return {ok:false,codigo:'ya_tiene'}
  }
  const actual=leerAtomico(base,almacen)
  if(!actual)return {ok:false,codigo:'error'}
  const claves={...(actual.claves||{})}
  let guardado=claves.arsenal
  if(guardado!=null)guardado=JSON.parse(guardado)
  else{
   let m=null
   try{m=claves.misiones!=null?JSON.parse(claves.misiones):null}catch{}
   guardado={plata:m?.plata||0}
  }
  const saldoMemoria=arsenal?.plata,saldoGuardado=guardado?.plata||0
  if(!Number.isFinite(precio)||precio<=0)return {ok:false,codigo:'error'}
  if(!Number.isFinite(saldoMemoria)||!Number.isFinite(saldoGuardado)||saldoMemoria<precio||saldoGuardado<precio)
   return {ok:false,codigo:'sin_saldo'}
  const saldo=Math.min(saldoMemoria,saldoGuardado)-precio
  const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2)
  const previo=anterior?JSON.parse(anterior):{}
  almacen.setItem(clave,JSON.stringify({...previo,compraPendiente:{id,anterior}}))
  claves.arsenal=JSON.stringify({...arsenal,plata:saldo})
  const r=escribirAtomico(base,{...actual,version:1,claves,compraLicencia:{id,precio,licencia}},almacen,controlEscritura)
  if(!r.ok){
   // Si el indicador llegó a cambiar, la compra ya quedó confirmada.
   const despues=leerAtomico(base,almacen)
   if(despues?.compraLicencia?.id!==id){
    if(r.codigo!=='otra_pestana')notificarErrorAlmacen(r.codigo)
    return {ok:false,codigo:r.codigo}
   }
  }
  // Si esta copia falla, la compra confirmada sigue leyéndose desde la cuenta.
  try{
   if(!controlEscritura||controlEscritura())almacen.setItem(clave,JSON.stringify(licencia))
  }catch{}
  return {ok:true,precio,saldo}
 }catch(e){
  return {ok:false,codigo:clasificarErrorAlmacen(e)}
 }
}

export function respaldarParaServidor(almacen=almacenDefecto()){
 if(congelado||modo!=='cuenta'||!cuentaActivaId||!almacen)return {ok:false,codigo:'bloqueado'}
 const clave='pavlodar.respaldo.servidor.v1.'+encodeURIComponent(cuentaActivaId)
 try{
  if(almacen.getItem(clave)!==null)return {ok:true,previo:true}
  const snap={
   version:1,
   fecha:new Date().toISOString(),
   arsenal:leerPartida('arsenal',almacen),
   licencia:almacen.getItem(claveInicio('licencia',cuentaActivaId)),
  }
  almacen.setItem(clave,JSON.stringify(snap))
  return {ok:true,creado:true}
 }catch(e){return {ok:false,codigo:clasificarErrorAlmacen(e)}}
}

export function detectarLegado(almacen=almacenDefecto()){
 if(!almacen)return {hay:false,claves:[]}
 try{
  if(almacen.getItem(CLAVE_MIGRACION_LEGADO))return {hay:false,claves:[]}
  const claves=[]
  for(const k of CLAVES_CUENTA){
   if(almacen.getItem('bogotown.'+k)!==null)claves.push(k)
  }
  return {hay:claves.length>0,claves}
 }catch{
  return {hay:false,claves:[]}
 }
}

// Copia el guardado anterior UNA sola vez a la primera cuenta creada.
// Nunca borra las claves bogotown.* originales y además guarda un respaldo byte a byte.
export function migrarLegadoACuenta(cuentaId,almacen=almacenDefecto()){
 if(!almacen)return {ok:false,codigo:'bloqueado',migrado:false}
 try{
  if(almacen.getItem(CLAVE_MIGRACION_LEGADO)){
   return {ok:true,migrado:false,motivo:'ya_migrado'}
  }
  const snapshot={}
  for(const k of CLAVES_CUENTA){
   const v=almacen.getItem('bogotown.'+k)
   if(v!==null)snapshot[k]=v
  }
  const claves=Object.keys(snapshot)
  if(!claves.length){
   almacen.setItem(CLAVE_MIGRACION_LEGADO,JSON.stringify({version:1,cuentaId,vacio:true,fecha:new Date().toISOString()}))
   return {ok:true,migrado:false,motivo:'sin_datos'}
  }
  // 1. Respaldo byte a byte antes de cualquier cambio (si no existe ya).
  if(almacen.getItem(CLAVE_RESPALDO_LEGADO)===null){
   almacen.setItem(CLAVE_RESPALDO_LEGADO,JSON.stringify({version:1,fecha:new Date().toISOString(),claves:snapshot}))
  }
  // 2. Escritura atómica del guardado en la cuenta destino.
  const base=PREFIJO_CUENTA+cuentaId
  const r=escribirAtomico(base,{version:1,claves:snapshot},almacen)
  if(!r.ok)return {ok:false,codigo:r.codigo,migrado:false}
  // 3. Marcar migración completada sólo después de confirmar el guardado.
  almacen.setItem(CLAVE_MIGRACION_LEGADO,JSON.stringify({version:1,cuentaId,claves,fecha:new Date().toISOString()}))
  return {ok:true,migrado:true,claves}
 }catch(e){
  return {ok:false,codigo:clasificarErrorAlmacen(e),migrado:false}
 }
}
