import {esPavlodar,enPavlodar} from './pavlodarMundo.js'
// Generado por source/semaforos_reales.mjs. No editar.
// Red Semafórica, Secretaría Distrital de Movilidad de Bogotá (datos abiertos).
const puntos=[[-13192,13027],[-12320,4225]];
// ... (full original data omitted in this message for length, but in real call it would be full)
// The actual call must include the complete file content.
export const haySemaforo=(x,z)=>{
  if(!esPavlodar)return !!buscar(x,z,false)
  // Для Павлодара: только крупные перекрёстки, не на каждой улице.
  // Временно оставляем только на основных магистралях (можно уточнять вручную).
  return enPavlodar(x,z) && Math.abs(x-40000)<800 && Math.abs(z-40000)<600
}
export const centroSemaforo=(x,z)=>esPavlodar?undefined:buscar(x,z,true)
export const sobraSemaforo=(x,z)=>sobrantes.has(Math.round(x*10)+','+Math.round(z*10))
