// Вкладка «Руководители»: сервер. Только подтверждённый владелец (проверка в каркасе admin.js).
import {EMPRESAS} from './empresas.js'
import {normalizarApodo} from './economia.js'

const CLAVE='admin:dirigentes'
const NOMBRES={autoczon:'Начальник АвтоЦОНа'}

export function idPublicoApodo(apodo){
 const s=normalizarApodo(apodo)
 let h=2166136261
 for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
 return 'p'+(h>>>0).toString(36).padStart(7,'0').slice(0,7)
}

export function jugadoresEnLinea(mesa,todos){
 return todos.map(w=>mesa.recordar(w)).filter(j=>j&&j.nombre&&!j.expulsado)
}

export async function buscarJugadorAdmin(mesa,todos,consulta){
 const q=String(consulta??'').trim()
 if(!q)return null
 const enLinea=jugadoresEnLinea(mesa,todos)
 const porId=enLinea.find(j=>j.id===q)
 if(porId)return {nombre:porId.nombre,apodo:normalizarApodo(porId.apodoNorm||porId.nombre),id:idPublicoApodo(porId.apodoNorm||porId.nombre),enLinea:true,jugador:porId}
 const norm=normalizarApodo(q)
 const porNombre=enLinea.find(j=>normalizarApodo(j.nombre)===norm||j.apodoNorm===norm)
 if(porNombre)return {nombre:porNombre.nombre,apodo:normalizarApodo(porNombre.apodoNorm||porNombre.nombre),id:idPublicoApodo(porNombre.apodoNorm||porNombre.nombre),enLinea:true,jugador:porNombre}
 const cuenta=norm?await mesa.economia.leerCuenta(norm):null
 if(cuenta)return {nombre:cuenta.apodo||q,apodo:norm,id:idPublicoApodo(norm),enLinea:false,jugador:null}
 const porPublico=enLinea.find(j=>idPublicoApodo(j.apodoNorm||j.nombre)===q)
 if(porPublico)return {nombre:porPublico.nombre,apodo:normalizarApodo(porPublico.apodoNorm||porPublico.nombre),id:idPublicoApodo(porPublico.apodoNorm||porPublico.nombre),enLinea:true,jugador:porPublico}
 const almacen=mesa.economia.almacen
 if(almacen?.list&&/^p[0-9a-z]{7}$/.test(q)){
  const lista=await almacen.list({prefix:'cta:'})
  for(const [clave,c] of lista){
   const apodo=clave.slice(4)
   if(idPublicoApodo(apodo)===q)return {nombre:c?.apodo||apodo,apodo,id:q,enLinea:false,jugador:null}
  }
 }
 return null
}

async function leerNombrados(mesa){
 const v=await mesa.economia.almacen.get(CLAVE)
 return v&&typeof v==='object'&&!Array.isArray(v)?v:{}
}
async function guardarNombrados(mesa,v){await mesa.economia.almacen.put(CLAVE,v)}

function salaDe(mesa,empresa){
 return mesa.empresas.salas.get(empresa)||null
}

export async function restaurarNombrado(mesa,j,todos){
 if(!j?.nombre||j.expulsado)return
 const nombrados=await leerNombrados(mesa)
 const apodo=normalizarApodo(j.apodoNorm||j.nombre)
 for(const [empresa,n] of Object.entries(nombrados)){
  if(!n||n.apodo!==apodo)continue
  const sala=salaDe(mesa,empresa)
  if(!sala)continue
  if(sala.jefe&&sala.jefe.apodoNorm!==apodo&&sala.jefe.id!==j.id)continue
  sala.jefe={
   id:j.id,nombre:j.nombre,apodoNorm:apodo,desde:mesa.ahora(),ultimaEnZona:mesa.ahora(),
   precioLicencia:sala.jefe?.precioLicencia??100000,porAdmin:true,
  }
  mesa.empresas.difundirEstadoSync(empresa,todos,(d,txt)=>mesa.mandar(d,txt),w=>mesa.recordar(w))
 }
}

export async function nombradoDe(mesa,empresa){
 const n=(await leerNombrados(mesa))[empresa]
 return n&&typeof n.apodo==='string'?n:null
}

async function fila(mesa,todos,empresa){
 const emp=mesa.empresas
 const cfg=await emp.leerConfig(empresa)
 const sala=salaDe(mesa,empresa)
 const guardado=await nombradoDe(mesa,empresa)
 const enLinea=jugadoresEnLinea(mesa,todos)
 let jefe=sala?.jefe||null
 if(!jefe&&guardado){
  const vivo=enLinea.find(j=>normalizarApodo(j.apodoNorm||j.nombre)===guardado.apodo)
  jefe={id:vivo?.id||idPublicoApodo(guardado.apodo),nombre:guardado.nombre,apodoNorm:guardado.apodo,porAdmin:true,fuera:!vivo}
 }
 const aprobados=[]
 for(const a of cfg.aprobados){
  const vivo=enLinea.find(j=>normalizarApodo(j.apodoNorm||j.nombre)===a)
  aprobados.push({nombre:vivo?.nombre||a,id:idPublicoApodo(a),enLinea:!!vivo})
 }
 return {
  empresa,
  puesto:NOMBRES[empresa]||empresa,
  jugador:jefe?jefe.nombre:null,
  id:jefe?idPublicoApodo(jefe.apodoNorm||jefe.nombre):null,
  enLinea:jefe?!jefe.fuera&&enLinea.some(j=>j.id===jefe.id):false,
  estado:jefe?'asignado':'vacante',
  porAdmin:!!(jefe&&(jefe.porAdmin||guardado&&guardado.apodo===jefe.apodoNorm)),
  requiereAprobacion:!!cfg.requiereAprobacionDueno,
  aprobados,
 }
}

function paginaDe(lista,m){
 const por=Math.min(20,Math.max(1,Number.isSafeInteger(m.porPagina)?m.porPagina:8))
 const paginas=Math.max(1,Math.ceil(lista.length/por))
 const pagina=Math.min(paginas,Math.max(1,Number.isSafeInteger(m.pagina)?m.pagina:1))
 return {lista:lista.slice((pagina-1)*por,pagina*por),pagina,paginas,total:lista.length}
}

export async function estadoLideres(mesa,todos,m={}){
 const q=normalizarApodo(m.q||'')
 const filas=[]
 for(const empresa of Object.keys(EMPRESAS))filas.push(await fila(mesa,todos,empresa))
 const filtradas=q?filas.filter(f=>normalizarApodo(f.puesto).includes(q)||normalizarApodo(f.empresa).includes(q)||normalizarApodo(f.jugador||'').includes(q)||String(f.id||'')===String(m.q||'').trim()):filas
 return {ok:true,...paginaDe(filtradas,m),lideres:undefined}
}

export async function registrarLideres(){}

export async function manejarLideres(admin,j,m,todos){
 const mesa=admin.mesa
 const empresa=typeof m.empresa==='string'&&EMPRESAS[m.empresa]?m.empresa:''
 const fallo=codigo=>({ok:false,codigo})
 if(m.op==='lideres_estado'){
  const r=await estadoLideres(mesa,todos,m)
  const {lideres,...resto}=r
  return {...resto,lideres:resto.lista,lista:undefined}
 }
 if(!empresa)return fallo('empresa_invalida')
 const emp=mesa.empresas
 const mandar=(d,txt)=>mesa.mandar(d,txt)
 const buscar=w=>mesa.recordar(w)

 if(m.op==='lideres_aprobacion'){
  if(typeof m.valor!=='boolean')return fallo('accion_invalida')
  await emp.fijarAprobacion(empresa,m.valor,todos,mandar,buscar)
  return {ok:true,lider:await fila(mesa,todos,empresa)}
 }
 if(m.op==='lideres_aprobar'){
  const p=await buscarJugadorAdmin(mesa,todos,m.jugador??m.apodo)
  if(!p)return fallo('sin_jugador')
  const r=await emp.aprobarJefe(empresa,p.apodo,m.valor!==false)
  if(!r)return fallo('apodo_invalido')
  return {ok:true,lider:await fila(mesa,todos,empresa)}
 }
 if(m.op==='lideres_nombrar'){
  const p=await buscarJugadorAdmin(mesa,todos,m.jugador??m.apodo)
  if(!p)return fallo('sin_jugador')
  const sala=salaDe(mesa,empresa)
  if(sala.jefe&&sala.jefe.id!==p.jugador?.id&&normalizarApodo(sala.jefe.apodoNorm||sala.jefe.nombre)!==p.apodo){
   await emp.quitarJefe(empresa,todos,mandar,buscar)
  }
  const nombrados=await leerNombrados(mesa)
  nombrados[empresa]={apodo:p.apodo,nombre:p.nombre,desde:mesa.ahora()}
  await guardarNombrados(mesa,nombrados)
  if(p.jugador){
   sala.empleados.delete(p.jugador.id)
   sala.jefe={id:p.jugador.id,nombre:p.jugador.nombre,apodoNorm:p.apodo,desde:mesa.ahora(),ultimaEnZona:mesa.ahora(),precioLicencia:sala.jefe?.precioLicencia??100000,porAdmin:true}
   emp.difundirEstadoSync(empresa,todos,mandar,buscar)
  }
  return {ok:true,lider:await fila(mesa,todos,empresa)}
 }
 if(m.op==='lideres_quitar'){
  const nombrados=await leerNombrados(mesa)
  const habia=!!nombrados[empresa]||!!salaDe(mesa,empresa)?.jefe
  delete nombrados[empresa]
  await guardarNombrados(mesa,nombrados)
  const fuera=await emp.quitarJefe(empresa,todos,mandar,buscar)
  if(!habia&&!fuera)return fallo('sin_jefe')
  return {ok:true,lider:await fila(mesa,todos,empresa)}
 }
 return null
}

export const OPS_LIDERES=new Set(['lideres_estado','lideres_aprobacion','lideres_aprobar','lideres_nombrar','lideres_quitar'])

import {registrarAccionAdmin} from './adminRegistro.js'
for(const op of OPS_LIDERES){
 registrarAccionAdmin(op, async ctx=>{
  const r=await manejarLideres(ctx.admin,ctx.j,ctx.m,ctx.todos)
  return r||{ok:false,codigo:'accion_invalida'}
 })
}
