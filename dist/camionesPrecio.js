// Цены своих грузовиков: /workspace/shared/ceny.json, цены game.
export const PRECIOS_CAMION={kamaz:14950000,kamaz_mejor:23850000,semi:24850000}
export function precioCamion(id){
 return typeof id==='string'&&Object.prototype.hasOwnProperty.call(PRECIOS_CAMION,id)?PRECIOS_CAMION[id]:null
}
