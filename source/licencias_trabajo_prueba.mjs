// Выдаёт тестовые лицензии на работу так же, как ответ серверного кошелька.
import * as A from '../dist/almacenCuenta.js'
export * from '../dist/licenciasTrabajo.js'
import {conectarLicenciasTrabajo} from '../dist/licenciasTrabajo.js'

export function concederLicenciasPrueba(activo=true){
 const m=new Map()
 if(A.estadoAlmacen().modo!=='cuenta'){
  A.activarCuenta('prueba-licencias-trabajo','Prueba',{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)})
 }
 let hora=Date.now()
 const est={licenciasTrabajo:activo?{taxi:hora+30*86400000,carga:hora+30*86400000}:{taxi:hora-1,carga:hora-1}}
 conectarLicenciasTrabajo({activo:()=>true,estado:()=>est,horaServidor:()=>hora,alEstado(){return ()=>{}}})
}
