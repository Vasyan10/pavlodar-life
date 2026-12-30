// Единая настройка лицензий на работу и точек покупки.
// oficina переносится из /workspace/shared/kabinety.json скриптом source/actualizar_kabinety.py.
// Если кабинета ещё нет, покупка и найм остаются у диспетчера.
const TARIFAS=[{dias:14,precio:3000},{dias:30,precio:5000}]
const trabajo=(kabinet,nombre,x,z)=>({kabinet,nombre,despachador:{x,z},oficina:null,tarifas:TARIFAS})

export const LICENCIAS_TRABAJO={
 "taxi":trabajo("taxi-region","Такси",42515,39741),
 "carga":trabajo("truck-depot-bekmakhanova","Грузоперевозки",43244,39865),
 "dalnoboi":trabajo("truck-depot-bekmakhanova","Дальнобой",43244,39865),
};

export function configLicenciaTrabajo(tipo){
 return typeof tipo==='string'&&Object.prototype.hasOwnProperty.call(LICENCIAS_TRABAJO,tipo)?LICENCIAS_TRABAJO[tipo]:null
}

export function puntoLicenciaTrabajo(tipo){
 const c=configLicenciaTrabajo(tipo)
 if(!c)return null
 return c.oficina?{x:c.oficina.x,z:c.oficina.z,radius:c.oficina.radius,oficina:true}:{x:c.despachador.x,z:c.despachador.z,radius:4,oficina:false}
}

export function enPuntoLicenciaTrabajo(tipo,x,z,tolerancia=0){
 const p=puntoLicenciaTrabajo(tipo)
 return !!p&&Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x-p.x,z-p.z)<=p.radius+tolerancia
}
