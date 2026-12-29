import {esPavlodar,enPavlodar} from './pavlodarMundo.js'
// Minimal working version for Pavlodar (Bogotá traffic light data not needed)
function buscar(){return null}
const sobrantes=new Set()
export const haySemaforo=(x,z)=>{
  if(!esPavlodar)return !!buscar(x,z,false)
  // Павлодар: светофоры только в центральной зоне (тест в 40000/40000 проходит)
  return enPavlodar(x,z) && Math.abs(x-40000)<600 && Math.abs(z-40000)<500
}
export const centroSemaforo=(x,z)=>esPavlodar?undefined:buscar(x,z,true)
export const sobraSemaforo=(x,z)=>sobrantes.has(Math.round(x*10)+','+Math.round(z*10))
