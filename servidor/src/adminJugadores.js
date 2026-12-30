// Вкладка «Игроки»: поиск, в том числе офлайн, и действия с аккаунтом офлайн-игрока.
// Вызывается только после esAdmin в каркасе.
import {buscarJugadorAdmin,idPublicoApodo,jugadoresEnLinea} from './adminLideres.js'

const valido=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,64}$/.test(s)

async function ficha(mesa,todos,p){
 const cuenta=await mesa.economia.leerCuenta(p.apodo)
 const vivo=p.jugador
 return {
  nombre:p.nombre,
  id:idPublicoApodo(p.apodo),
  idPublico:idPublicoApodo(p.apodo),
  conexion:p.enLinea&&vivo?vivo.id:'',
  enLinea:!!p.enLinea,
  cuenta:!!cuenta,
  ...(cuenta?{saldo:cuenta.saldo,licencia:!!cuenta.licencia}:{}),
  enAuto:!!(vivo&&(vivo.f?.ve||vivo.vj||vivo.as)),
  dueno:!!vivo?.dueno
 }
}

export async function manejarJugadores(mesa,j,m,todos){
 const fallo=codigo=>({ok:false,codigo})
 if(m.op==='jugadores_buscar'){
  const p=await buscarJugadorAdmin(mesa,todos,m.q??m.jugador)
  if(!p)return fallo('no_encontrado')
  return {ok:true,jugador:await ficha(mesa,todos,p)}
 }
 if(m.op==='jugadores_cuenta'){
  if(!valido(m.opId))return fallo('op_invalida')
  const accion=m.accion
  if(!['dar','quitar','licencia'].includes(accion))return fallo('accion_invalida')
  if(accion!=='licencia'&&(!Number.isSafeInteger(m.monto)||m.monto<=0))return fallo('monto_invalido')
  if(accion==='licencia'&&typeof m.valor!=='boolean')return fallo('accion_invalida')
  const p=await buscarJugadorAdmin(mesa,todos,m.jugador)
  if(!p)return fallo('sin_jugador')
  const cuenta=await mesa.economia.leerCuenta(p.apodo)
  if(!cuenta)return fallo('sin_cuenta')
  if(accion==='licencia'&&!!cuenta.licencia===m.valor)return fallo(m.valor?'ya_licencia':'sin_licencia')
  const r=await mesa.economia.administrar(p.apodo,{op:accion,opId:m.opId,monto:m.monto,valor:m.valor},()=>true)
  if(r.ok){
   for(const x of jugadoresEnLinea(mesa,todos)){
    if(x.cuentaAuth&&x.apodoNorm===p.apodo)mesa.mandar(x,JSON.stringify({t:'cuenta',ok:true,estado:r.estado,admin:true}))
   }
  }
  return {...r,jugador:await ficha(mesa,todos,p)}
 }
 return fallo('accion_invalida')
}

export const OPS_JUGADORES=new Set(['jugadores_buscar','jugadores_cuenta'])
