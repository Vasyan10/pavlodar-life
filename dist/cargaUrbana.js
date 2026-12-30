// Городские грузоперевозки, часть 1: аренда грузовика на площадке, заказ NPC, погрузка и доставка.
// Площадка и точки погрузки: /workspace/shared/obekty.json, loadingPoint и accessPath.
// Ставки: /workspace/shared/ceny.json, designSuggestion.city_freight.
// КамАЗ, улучшенный КамАЗ после 10 доставок и фура после 20. Дальнобой после 30 доставок. Свои грузовики работают без аренды. Позже: заказы игроков.
// Модель грузовика nhr и форма прицепа взяты из существующих моделей игры.
import {tr} from './idioma.js'
import {registrarLugar} from './lugaresJuego.js'
import {leerPartida,guardarPartida} from './almacenCuenta.js'
import {arsenal,pesos} from './arsenal.js'
import {doble,glifo} from './leyendas.js'
import {umbralTrabajoAbierto,UMBRALES_TRABAJO} from './umbralesTrabajo.js'
import {precioCamion} from './camionesPrecio.js'
import {camionesServidor,alCambiarCamiones,comprarCamionPropio,textoErrorCamion} from './licenciasTrabajo.js'
import {MIN_DALNOBOI,HORARIO_DALNOBOI,RUTAS_DALNOBOI} from './dalnoboi.js'
import {puedeTrabajarConLicencia,avisoLicenciaTrabajo,estadoLicenciaTrabajoTexto,finLicenciaTrabajo,textoLicenciaTrabajo,pintarBloqueLicenciaTrabajo,posicionDespachadorTrabajo,salirOficinaTrabajo} from './licenciasTrabajo.js'

export const PLATAFORMA_GRUZ={
 id:'gruzPloshadka',
 nombre:'Грузовая площадка',
 direccion:'ул. Бекмаханова, 153/1',
 x:43240.0,
 z:39865.0,
 a:0,
 // Выезд с площадки на юг (+z): грузовик стоит носом к выезду.
 camion:{x:43240.0,z:39865.0,a:3.1416},
}

// Заказы NPC между заводами и складами с точками погрузки World Builder.
// accessPath идёт от loadingPoint к выезду. У молзавода прямой путь перекрыт зданием, объезд с севера.
export const PUNTOS_GRUZ=[
 {"id":"factory-plastotkos","nombre":"Завод ПластОткос","direccion":"ул. Толстого, 143/1","x":43732.8,"z":40121.8,"a":-0.4,"ruta":"direct","accessPath":[[43732.8,40121.8],[43735.8,40124.8],[43737.8,40124.8],[43742.8,40119.8],[43746.1,40117.8]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"factory-molzavod","nombre":"Молзавод","direccion":"Северная промзона, 1","x":38916.3,"z":36630.6,"a":0,"ruta":"detour","accessPath":[[38916.3,36630.6],[38947.3,36599.6],[38949.3,36599.6],[38974.3,36624.6],[38977.4,36626.8]],"truckAccess":{"status":"fixed","semi":true}},
 {"id":"factory-koktem","nombre":"Радиозавод Көктем","direccion":"Проезд В, 50","x":38827.7,"z":36018.3,"a":1.5708,"ruta":"direct","accessPath":[[38827.7,36018.3],[38844.7,36035.3],[38844.7,36036.3],[38830.7,36050.3],[38829.5,36053.7]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-metro","nombre":"Склад METRO","direccion":"ул. Торговая, 1/5","x":38926.8,"z":37006.9,"a":0,"ruta":"direct","accessPath":[[38926.8,37006.9],[38923.8,37003.9],[38921.8,37003.9],[38919.8,37005.9],[38916.2,37007.4]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-astra","nombre":"Склад АСТРА","direccion":"Северная промышленная зона, 7/1а","x":39280.9,"z":32255.8,"a":0,"ruta":"direct","accessPath":[[39280.9,32255.8],[39270.9,32245.8],[39268.9,32245.8],[39260.9,32253.8],[39257.9,32255.9]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-avtobaza","nombre":"Автобаза","direccion":"ул. Парковая, 21","x":41456.1,"z":43918.3,"a":0,"ruta":"direct","accessPath":[[41456.1,43918.3],[41456.1,43894.3],[41454.2,43891]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"industrial-tche-18","nombre":"Локомотивное депо ТЧЭ-18","direccion":"ул. Путейская, 2/1","x":40475.6,"z":38033.8,"a":1.5708,"ruta":"direct","accessPath":[[40475.6,38033.8],[40477.6,38035.8],[40477.6,38037.8],[40470.6,38044.8],[40469.8,38048.4]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-dvin","nombre":"Комплекс Двин","direccion":"ул. Путейская, 2/7","x":41141.7,"z":37639.5,"a":0,"ruta":"detour","accessPath":[[41141.7,37639.5],[41136.7,37634.5],[41135.7,37634.5],[41132.7,37636.5],[41129.5,37638.4]],"truckAccess":{"status":"fixed","semi":true}},
 {"id":"warehouse-universal-zharmenge","nombre":"Ярмарочный комплекс «Универсальный»","direccion":"ул. Торайгырова, 76/1","x":41770.6,"z":38375.1,"a":0.2,"ruta":"direct","accessPath":[[41770.6,38375.1],[41742.6,38402.1],[41741.6,38401.1],[41736.6,38396.1],[41732.9,38395.5]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-forsazh","nombre":"Авторынок «Форсаж»","direccion":"ул. Малая Объездная, 4/5","x":43606,"z":40899.5,"a":0,"ruta":"direct","accessPath":[[43606,40899.5],[43606,40830.5],[43601,40825.5],[43601.1,40821.6]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-jailau","nombre":"Рынок Jailau","direccion":"ул. Торговая, 2/4 к1","x":40264.6,"z":37195.7,"a":0,"ruta":"direct","accessPath":[[40264.6,37195.7],[40264.6,37217.7],[40262.4,37221]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"industrial-depo","nombre":"Депо в Северной промзоне","direccion":"Северная промзона, 2а","x":41224.3,"z":37159.8,"a":1.5708,"ruta":"direct","accessPath":[[41224.3,37159.8],[41264.3,37199.8],[41264.3,37201.8],[41227.3,37238.8],[41224.8,37241.8]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-kaztrastkem","nombre":"Казтрасткем","direccion":"ул. Торговая, 10","x":39851.9,"z":37073,"a":1.5708,"ruta":"detour","accessPath":[[39851.9,37073],[39869.9,37091],[39869.9,37092],[39849.9,37112],[39848.1,37115]],"truckAccess":{"status":"fixed","semi":true}},
 {"id":"warehouse-halyk-bazar","nombre":"Halyq Bazar","direccion":"ул. Академика Чокина, 170/3","x":42878,"z":41707.8,"a":1.5708,"ruta":"direct","accessPath":[[42878,41707.8],[42884,41713.8],[42884,41714.8],[42880,41718.8],[42878.7,41722.1]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-stroymart","nombre":"Строймарт","direccion":"Малайсары батыра, 2","x":41840.2,"z":39709.7,"a":1.5708,"ruta":"direct","accessPath":[[41840.2,39709.7],[41845.2,39714.7],[41845.2,39715.7],[41843.2,39717.7],[41840.9,39720.8]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-keruen","nombre":"ТЦ «Керуен»","direccion":"ул. Камзина, 171","x":43069.8,"z":42436.4,"a":1.5708,"ruta":"direct","accessPath":[[43069.8,42436.4],[43073.8,42440.4],[43073.8,42442.4],[43071.8,42444.4],[43070.1,42447.5]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-sayahat","nombre":"ТЦ «Саяхат»","direccion":"1а","x":41906.8,"z":38249.3,"a":1.5708,"ruta":"direct","accessPath":[[41906.8,38249.3],[41916.8,38239.3],[41916.8,38237.3],[41909.8,38230.3],[41908.7,38226.8]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-vostok","nombre":"ТД Восток","direccion":"ул. Катаева, 53","x":42258,"z":41113.3,"a":1.5708,"ruta":"direct","accessPath":[[42258,41113.3],[42266,41121.3],[42266,41123.3],[42261,41128.3],[42259.3,41131.9]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"warehouse-asia-mall","nombre":"Asia Mall","direccion":"ул. Торайгырова, 28/1","x":39548.7,"z":38608.6,"a":2.2,"ruta":"direct","accessPath":[[39548.7,38608.6],[39542.7,38602.6],[39542.7,38600.6],[39553.7,38589.6],[39555.1,38586]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"industrial-neftekhim","nombre":"Павлодарский нефтехимический завод","direccion":"Северная промзона","x":38093.2,"z":30465.3,"a":0,"ruta":"direct","accessPath":[[38093.2,30465.3],[38098.2,30460.3],[38099.2,30460.3],[38102.2,30463.3],[38105.5,30465.1]],"truckAccess":{"status":"ok","semi":true}},
 {"id":"industrial-kaztransoil","nombre":"КазТрансОйл, нефтепроводное управление","direccion":"Северная промзона","x":36565.1,"z":33267.6,"a":-0.4,"ruta":"direct","accessPath":[[36565.1,33267.6],[36584.1,33286.6],[36586.1,33286.6],[36630.1,33242.6],[36633.5,33241.3]],"truckAccess":{"status":"ok","semi":true}},
]

// Цель ~64 556 ₸/ч до аренды. 628 ₸ покрывают около 35 с на погрузку, выгрузку, разгон и торможение.
// 1,374 ₸ за метр дороги соответствуют средней скорости грузовика около 13,05 м/с.
export const TARIFA_GRUZ={base:628,porMetro:1.374,redondeo:1}
export const MAX_REIS_GRUZ=6500
export const MIN_REIS_GRUZ=1500
export const TOPE_REIS_GRUZ=4000
// Оплачивается не больше 1 км подъезда к погрузке.
export const MAX_PREVIO_GRUZ=1000
export const ARRIENDO_GRUZ=13800
// Доля аренды берётся из trabajos.js (#122): 10% с каждой выплаты, без предоплаты.
export const PEDIDOS_TAXI_GRUZ=20
// Множители оплаты городских грузовиков: ×1 / ×1,1 / ×1,2, чтобы дальнобой был выгоднее.
export const NIVEL_CAMION=[
 {id:'kamaz',desde:0,modelo:'nhr',multiplicador:1,nombre:'KamAZ',color:0xd97706},
 {id:'kamaz_mejor',desde:10,modelo:'nhr',multiplicador:1.1,nombre:'KamAZ mejorado',color:0x2563a8,rendimiento:[13.5,4,4.6]},
 {id:'semi',desde:20,modelo:'nhr',multiplicador:1.2,nombre:'Tractocamión con semirremolque',color:0x9f302b,rendimiento:[13.5,3.2,4]},
]

export const NIVEL_DALNOBOI={...NIVEL_CAMION[2],multiplicador:1,dalnoboi:true}
export const PEDIDOS_DALNOBOI=UMBRALES_TRABAJO.largaDistancia

export function nivelCamionAbierto(nivel,entregas,licencia){
 return !!nivel&&umbralTrabajoAbierto(entregas,nivel.desde,!!licencia)
}

export function puntosParaNivel(lista,nivel=NIVEL_CAMION[0]){
 if(nivel.id!=='semi')return lista
 return lista.filter(p=>{
  const a=p.truckAccess
  return !!a&&(a.status==='ok'||a.status==='fixed')&&!!(a.semi||a.footprint?.semi)
 })
}

export function pagoGruz(metros,multiplicador=1){
 const bruto=(TARIFA_GRUZ.base+TARIFA_GRUZ.porMetro*Math.max(0,metros))*multiplicador
 return Math.round(bruto/TARIFA_GRUZ.redondeo)*TARIFA_GRUZ.redondeo
}

// Длина пути по дорожному графу Павлодара вместе с подъездами, в метрах.
export const RUTAS_GRUZ={
 "factory-plastotkos":{"factory-molzavod":7875,"factory-koktem":8590,"warehouse-metro":7467,"warehouse-avtobaza":6291,"industrial-tche-18":6507,"warehouse-dvin":5488,"warehouse-universal-zharmenge":3718,"warehouse-forsazh":1124,"warehouse-jailau":6273,"industrial-depo":5233,"warehouse-kaztrastkem":6857,"warehouse-halyk-bazar":2569,"warehouse-stroymart":2395,"warehouse-keruen":3386,"warehouse-sayahat":4208,"warehouse-vostok":2509,"warehouse-asia-mall":5767},
 "factory-molzavod":{"factory-plastotkos":7806,"factory-koktem":993,"warehouse-metro":1147,"warehouse-astra":5045,"industrial-tche-18":4505,"warehouse-dvin":3287,"warehouse-universal-zharmenge":4397,"warehouse-forsazh":8262,"warehouse-jailau":1995,"industrial-depo":4675,"warehouse-kaztrastkem":1638,"warehouse-halyk-bazar":8311,"warehouse-stroymart":5406,"warehouse-sayahat":4780,"warehouse-vostok":7105,"warehouse-asia-mall":2533,"industrial-neftekhim":7401,"industrial-kaztransoil":5110},
 "factory-koktem":{"factory-plastotkos":8521,"factory-molzavod":993,"warehouse-metro":1862,"warehouse-astra":4486,"industrial-tche-18":5221,"warehouse-dvin":4002,"warehouse-universal-zharmenge":5112,"warehouse-forsazh":8977,"warehouse-jailau":2710,"industrial-depo":5390,"warehouse-kaztrastkem":2353,"warehouse-halyk-bazar":9027,"warehouse-stroymart":6121,"warehouse-sayahat":5495,"warehouse-vostok":7820,"warehouse-asia-mall":3249,"industrial-neftekhim":6842,"industrial-kaztransoil":4705},
 "warehouse-metro":{"factory-plastotkos":7398,"factory-molzavod":1147,"factory-koktem":1862,"warehouse-astra":5673,"industrial-tche-18":4049,"warehouse-dvin":2879,"warehouse-universal-zharmenge":3989,"warehouse-forsazh":7854,"warehouse-jailau":1588,"industrial-depo":4267,"warehouse-kaztrastkem":1230,"warehouse-halyk-bazar":7904,"warehouse-stroymart":4999,"warehouse-keruen":9019,"warehouse-sayahat":4372,"warehouse-vostok":6697,"warehouse-asia-mall":2077,"industrial-neftekhim":8029,"industrial-kaztransoil":5232},
 "warehouse-astra":{"factory-molzavod":5045,"factory-koktem":4486,"warehouse-metro":5673,"industrial-tche-18":9031,"warehouse-dvin":7812,"warehouse-universal-zharmenge":8923,"warehouse-jailau":6521,"industrial-depo":9201,"warehouse-kaztrastkem":6164,"warehouse-sayahat":9306,"warehouse-asia-mall":7059,"industrial-neftekhim":2962,"industrial-kaztransoil":5764},
 "warehouse-avtobaza":{"factory-plastotkos":6248,"industrial-tche-18":7938,"warehouse-dvin":7856,"warehouse-universal-zharmenge":6252,"warehouse-forsazh":5387,"warehouse-jailau":8640,"industrial-depo":7600,"warehouse-halyk-bazar":3685,"warehouse-stroymart":4901,"warehouse-keruen":3118,"warehouse-sayahat":6682,"warehouse-vostok":3739,"warehouse-asia-mall":6464},
 "industrial-tche-18":{"factory-plastotkos":6584,"factory-molzavod":4423,"factory-koktem":5138,"warehouse-metro":4015,"warehouse-astra":8949,"warehouse-avtobaza":7776,"warehouse-dvin":4764,"warehouse-universal-zharmenge":3207,"warehouse-forsazh":7040,"warehouse-jailau":4846,"industrial-depo":4508,"warehouse-kaztrastkem":4488,"warehouse-halyk-bazar":7090,"warehouse-stroymart":4185,"warehouse-keruen":8205,"warehouse-sayahat":3590,"warehouse-vostok":5883,"warehouse-asia-mall":2764,"industrial-kaztransoil":8743},
 "warehouse-dvin":{"factory-plastotkos":4914,"factory-molzavod":4426,"factory-koktem":5141,"warehouse-metro":4018,"warehouse-astra":8952,"warehouse-avtobaza":7158,"industrial-tche-18":3822,"warehouse-universal-zharmenge":1506,"warehouse-forsazh":5370,"warehouse-jailau":2824,"industrial-depo":1783,"warehouse-kaztrastkem":3408,"warehouse-halyk-bazar":5420,"warehouse-stroymart":2515,"warehouse-keruen":6535,"warehouse-sayahat":1889,"warehouse-vostok":4213,"warehouse-asia-mall":3289,"industrial-kaztransoil":8919},
 "warehouse-universal-zharmenge":{"factory-plastotkos":3718,"factory-molzavod":4552,"factory-koktem":5267,"warehouse-metro":4144,"warehouse-astra":9078,"warehouse-avtobaza":6313,"industrial-tche-18":3184,"warehouse-dvin":2165,"warehouse-forsazh":4169,"warehouse-jailau":2950,"industrial-depo":1910,"warehouse-kaztrastkem":3534,"warehouse-halyk-bazar":4575,"warehouse-stroymart":1669,"warehouse-keruen":5690,"warehouse-sayahat":592,"warehouse-vostok":3368,"warehouse-asia-mall":2444},
 "warehouse-forsazh":{"factory-plastotkos":1124,"factory-molzavod":8325,"factory-koktem":9041,"warehouse-metro":7917,"warehouse-avtobaza":5433,"industrial-tche-18":6958,"warehouse-dvin":5939,"warehouse-universal-zharmenge":4169,"warehouse-jailau":6723,"industrial-depo":5683,"warehouse-kaztrastkem":7308,"warehouse-halyk-bazar":1737,"warehouse-stroymart":2845,"warehouse-keruen":2810,"warehouse-sayahat":4658,"warehouse-vostok":1787,"warehouse-asia-mall":6218},
 "warehouse-jailau":{"factory-plastotkos":6204,"factory-molzavod":1996,"factory-koktem":2711,"warehouse-metro":1588,"warehouse-astra":6521,"warehouse-avtobaza":8448,"industrial-tche-18":4946,"warehouse-dvin":1685,"warehouse-universal-zharmenge":2795,"warehouse-forsazh":6660,"industrial-depo":3073,"warehouse-kaztrastkem":851,"warehouse-halyk-bazar":6710,"warehouse-stroymart":3804,"warehouse-keruen":7825,"warehouse-sayahat":3178,"warehouse-vostok":5503,"warehouse-asia-mall":2974,"industrial-kaztransoil":6488},
 "industrial-depo":{"factory-plastotkos":6146,"factory-molzavod":3496,"factory-koktem":4211,"warehouse-metro":3088,"warehouse-astra":8022,"warehouse-avtobaza":8390,"industrial-tche-18":5053,"warehouse-dvin":1627,"warehouse-universal-zharmenge":2737,"warehouse-forsazh":6602,"warehouse-jailau":1894,"warehouse-kaztrastkem":2478,"warehouse-halyk-bazar":6652,"warehouse-stroymart":3746,"warehouse-keruen":7767,"warehouse-sayahat":3120,"warehouse-vostok":5445,"warehouse-asia-mall":4474,"industrial-kaztransoil":7989},
 "warehouse-kaztrastkem":{"factory-plastotkos":6788,"factory-molzavod":1638,"factory-koktem":2354,"warehouse-metro":1230,"warehouse-astra":6164,"industrial-tche-18":4589,"warehouse-dvin":2269,"warehouse-universal-zharmenge":3379,"warehouse-forsazh":7244,"warehouse-jailau":851,"industrial-depo":3657,"warehouse-halyk-bazar":7294,"warehouse-stroymart":4389,"warehouse-keruen":8409,"warehouse-sayahat":3762,"warehouse-vostok":6087,"warehouse-asia-mall":2617,"industrial-neftekhim":8521,"industrial-kaztransoil":6131},
 "warehouse-halyk-bazar":{"factory-plastotkos":2569,"factory-molzavod":8457,"factory-koktem":9172,"warehouse-metro":8049,"warehouse-avtobaza":3736,"industrial-tche-18":7089,"warehouse-dvin":6070,"warehouse-universal-zharmenge":4466,"warehouse-forsazh":1734,"warehouse-jailau":6855,"industrial-depo":5814,"warehouse-kaztrastkem":7439,"warehouse-stroymart":3115,"warehouse-keruen":1159,"warehouse-sayahat":4896,"warehouse-vostok":1229,"warehouse-asia-mall":6349},
 "warehouse-stroymart":{"factory-plastotkos":2642,"factory-molzavod":5510,"factory-koktem":6225,"warehouse-metro":5102,"warehouse-avtobaza":5442,"industrial-tche-18":4142,"warehouse-dvin":3123,"warehouse-universal-zharmenge":1519,"warehouse-forsazh":2933,"warehouse-jailau":3908,"industrial-depo":2867,"warehouse-kaztrastkem":4492,"warehouse-halyk-bazar":2987,"warehouse-keruen":4128,"warehouse-sayahat":1949,"warehouse-vostok":1804,"warehouse-asia-mall":3402},
 "warehouse-keruen":{"factory-plastotkos":3386,"warehouse-metro":9168,"warehouse-avtobaza":3163,"industrial-tche-18":8208,"warehouse-dvin":7190,"warehouse-universal-zharmenge":5586,"warehouse-forsazh":2810,"warehouse-jailau":7974,"industrial-depo":6934,"warehouse-kaztrastkem":8558,"warehouse-halyk-bazar":1159,"warehouse-stroymart":4235,"warehouse-sayahat":6016,"warehouse-vostok":2429,"warehouse-asia-mall":7468},
 "warehouse-sayahat":{"factory-plastotkos":4208,"factory-molzavod":4782,"factory-koktem":5497,"warehouse-metro":4374,"warehouse-astra":9308,"warehouse-avtobaza":6802,"industrial-tche-18":3674,"warehouse-dvin":2395,"warehouse-universal-zharmenge":592,"warehouse-forsazh":4658,"warehouse-jailau":3180,"industrial-depo":2140,"warehouse-kaztrastkem":3764,"warehouse-halyk-bazar":5064,"warehouse-stroymart":2159,"warehouse-keruen":6180,"warehouse-vostok":3858,"warehouse-asia-mall":2934},
 "warehouse-vostok":{"factory-plastotkos":2509,"factory-molzavod":7234,"factory-koktem":7949,"warehouse-metro":6826,"warehouse-avtobaza":3789,"industrial-tche-18":5866,"warehouse-dvin":4848,"warehouse-universal-zharmenge":3244,"warehouse-forsazh":1834,"warehouse-jailau":5632,"industrial-depo":4592,"warehouse-kaztrastkem":6216,"warehouse-halyk-bazar":1229,"warehouse-stroymart":1804,"warehouse-keruen":2428,"warehouse-sayahat":3674,"warehouse-asia-mall":5126},
 "warehouse-asia-mall":{"factory-plastotkos":5821,"factory-molzavod":2538,"factory-koktem":3253,"warehouse-metro":2130,"warehouse-astra":7063,"warehouse-avtobaza":6464,"industrial-tche-18":2764,"warehouse-dvin":4001,"warehouse-universal-zharmenge":2444,"warehouse-forsazh":6277,"warehouse-jailau":2960,"industrial-depo":3745,"warehouse-kaztrastkem":2603,"warehouse-halyk-bazar":6327,"warehouse-stroymart":3422,"warehouse-keruen":7442,"warehouse-sayahat":2827,"warehouse-vostok":5120,"industrial-kaztransoil":6857},
 "industrial-neftekhim":{"factory-molzavod":7401,"factory-koktem":6842,"warehouse-metro":8029,"warehouse-astra":2962,"warehouse-kaztrastkem":8520,"industrial-kaztransoil":8120},
 "industrial-kaztransoil":{"factory-molzavod":4956,"factory-koktem":4576,"warehouse-metro":5010,"warehouse-astra":7557,"industrial-tche-18":8538,"warehouse-dvin":7558,"warehouse-jailau":6267,"industrial-depo":8946,"warehouse-kaztrastkem":5910,"warehouse-asia-mall":6566,"industrial-neftekhim":9424},
 "gruzPloshadka":{"factory-plastotkos":789,"factory-molzavod":7196,"factory-koktem":7911,"warehouse-metro":6788,"warehouse-avtobaza":6014,"industrial-tche-18":5828,"warehouse-dvin":4809,"warehouse-universal-zharmenge":3039,"warehouse-forsazh":1486,"warehouse-jailau":5594,"industrial-depo":4554,"warehouse-kaztrastkem":6178,"warehouse-halyk-bazar":2329,"warehouse-stroymart":1716,"warehouse-keruen":3383,"warehouse-sayahat":3529,"warehouse-vostok":2265,"warehouse-asia-mall":5088},
}
const distPuntos=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

export function metrosRutaGruz(a,b){
 if(a===b||a?.id&&a.id===b?.id)return 0
 const ruta=RUTAS_GRUZ[a.id]?.[b.id]
 if(Number.isFinite(ruta))return ruta
 return Math.round(distPuntos(a,b)*1.27)
}

// Погрузка в ближайшей точке, откуда есть рейс 1,5–4 км по дороге.
// Доставка только в этом диапазоне. Не возвращаемся сразу к предыдущей точке,
// если есть другой вариант. Расстояния и оплата фиксируются при выдаче заказа.
export function elegirPedidoGruz(lista,x,z,historial=[],nivel=NIVEL_CAMION[0]){
 if(!lista?.length)return null
 const todas=lista
 lista=puntosParaNivel(lista,nivel)
 const opciones=new Map()
 for(const origen of lista){
  const out=[]
  for(const punto of lista){
   if(punto===origen)continue
   const d=distPuntos(origen,punto)
   if(nivel.dalnoboi){
    const larga=RUTAS_DALNOBOI[origen.id]?.[punto.id]
    if(larga&&larga[0]>=MIN_DALNOBOI)out.push({punto,d,ruta:larga[0],tiempo:larga[1]})
    continue
   }
   const ruta=metrosRutaGruz(origen,punto)
   if(ruta<MIN_REIS_GRUZ||ruta>TOPE_REIS_GRUZ||d>MAX_REIS_GRUZ)continue
   out.push({punto,d,ruta})
  }
  out.sort((a,b)=>a.ruta-b.ruta)
  opciones.set(origen,out)
 }
 let origen=null,mejor=Infinity
 for(const punto of lista){
  if(!opciones.get(punto).length)continue
  const d=Math.hypot(punto.x-x,punto.z-z)
  if(d<mejor){mejor=d;origen=punto}
 }
 if(!origen)return null
 const todos=opciones.get(origen)
 const anterior=historial.at(-1)
 let candidatos=todos.filter(o=>!anterior||o.punto.id!==anterior.origen)
 if(!candidatos.length)candidatos=todos
 // Сначала ближайшие ещё не посещённые точки, затем та, где давно не были.
 // Не везти груз в точку без продолжения, если есть другой вариант.
 const siguen=candidatos.filter(o=>opciones.get(o.punto).length)
 const elegidos=siguen.length?siguen:candidatos
 const ultimo=id=>{
  for(let i=historial.length-1;i>=0;i--){
   if(historial[i].destino===id)return i*2+1
   if(historial[i].origen===id)return i*2
  }
  return -1
 }
 let elegido=elegidos[0],masAntiguo=Infinity
 for(const o of elegidos){
  const u=ultimo(o.punto.id)
  if(u<masAntiguo){masAntiguo=u;elegido=o}
 }
 let previo=0
 if(mejor>=16){
  const conocido=[PLATAFORMA_GRUZ,...todas].find(q=>Math.hypot(q.x-x,q.z-z)<16)
  previo=conocido?metrosRutaGruz(conocido,origen):Math.round(mejor*1.27)
 }
 previo=Math.min(MAX_PREVIO_GRUZ,Math.max(0,previo))
 if(nivel.dalnoboi){
  const tiempo=elegido.tiempo+6+previo/12
  return {origen,destino:elegido.punto,metros:elegido.d,ruta:elegido.ruta,previo,tiempo,bruta:Math.round(HORARIO_DALNOBOI*tiempo/3600)}
 }
 return {origen,destino:elegido.punto,metros:elegido.d,ruta:elegido.ruta,previo,bruta:pagoGruz(elegido.ruta+previo,nivel.multiplicador)}
}

export function nivelCamion(entregas){
 let nivel=NIVEL_CAMION[0]
 for(const n of NIVEL_CAMION)if(entregas>=n.desde)nivel=n
 return nivel
}

export function etiquetaPunto(p){
 return p.direccion?p.nombre+', '+p.direccion:p.nombre
}

registrarLugar({
 id:PLATAFORMA_GRUZ.id,
 nombre:PLATAFORMA_GRUZ.nombre,
 direccion:PLATAFORMA_GRUZ.direccion,
 x:PLATAFORMA_GRUZ.x,
 z:PLATAFORMA_GRUZ.z,
 a:PLATAFORMA_GRUZ.a,
 color:'#e0a030',
 palabrasClave:['грузоперевозки','грузовик','камаз','груз','площадка'],
})


export function puntoGuia(punto,x,z){
 if(!punto)return null
 const path=punto.accessPath
 if(punto.ruta!=='detour'||!path||path.length<2)return punto
 if(Math.hypot(x-punto.x,z-punto.z)<5)return punto
 let mejor=0,dist=Infinity
 for(let i=0;i<path.length;i++){
  const d=Math.hypot(x-path[i][0],z-path[i][1])
  if(d<dist){dist=d;mejor=i}
 }
 const i=dist<14&&mejor>0?mejor-1:mejor
 return {x:path[i][0],z:path[i][1]}
}

const RADIO=16
const QUIETO=2.2

// Прицеп в стиле существующих фургонов bosaOrientePiezas.js. Нос машины смотрит в -z.
function prepararCamion(T,q,nivel){
 if(nivel.id==='kamaz')return ()=>{}
 const antes={semilargo:q.semilargo,centroZ:q.centroZ,rendimiento:q.rendimiento}
 if(nivel.rendimiento)q.rendimiento=nivel.rendimiento
 let grupo=null
 if(nivel.id==='semi'&&q.obj?.add&&T.Group&&T.BoxGeometry){
  grupo=new T.Group()
  grupo.name='semirremolqueGruz'
  const materiales=new Map()
  const caja=(color,x,y,z,w,h,l)=>{
   if(!materiales.has(color))materiales.set(color,new T.MeshLambertMaterial({color}))
   const m=new T.Mesh(new T.BoxGeometry(w,h,l),materiales.get(color))
   m.position.set(x,y,z)
   grupo.add(m)
  }
  caja(0xe4e4df,0,2.62,8.45,2.5,2.7,10.5)
  caja(0x2b2d2e,0,1.08,8.2,1.1,.3,10.8)
  caja(0x2b2d2e,0,.9,3.1,1.2,.25,1.2)
  for(const z of [10.5,11.8,13.1])for(const x of [-1.05,1.05])caja(0x17191a,x,.5,z,.42,1,1)
  for(const x of [-.7,.7])caja(0x9b1c1c,x,1.2,13.72,.35,.18,.05)
  q.obj.add(grupo)
  q.obj.matrixWorldNeedsUpdate=true
  // Общая длина от переднего бампера до задней части полуприцепа: около 16,5 м.
  q.semilargo=8.25
  q.centroZ=5.45
  q.contorno=null
 }
 return ()=>{
  if(grupo){
   q.obj.remove(grupo)
   const materiales=new Set()
   grupo.traverse(n=>{if(n.isMesh){n.geometry.dispose();materiales.add(n.material)}})
   for(const m of materiales)m.dispose()
   q.obj.matrixWorldNeedsUpdate=true
   q.semilargo=antes.semilargo;q.centroZ=antes.centroZ;q.contorno=null
  }
  if('rendimiento' in q){
   if(antes.rendimiento===undefined)delete q.rendimiento
   else q.rendimiento=antes.rendimiento
  }
 }
}

export function cargaUrbana({T,scene,p,altura,say,hud,gente,parqueo,ubicarAuto,puntoMini,camello,tieneLicencia=()=>true,soltarAuto,activo=true,prueba=false,ocupado=()=>false,arriendo=0.1}){
 if(!activo)return {usar:()=>false,actualizar(){},viajar(){},mini(){},puntos:()=>[],estado:()=>({activo:false})}

 let registro={}
 try{registro=JSON.parse(leerPartida('carga'))||{}}catch{}
 const totales={entregas:registro.entregas|0,ganado:registro.ganado||0,dalnoboi:registro.dalnoboi|0,ganadoDalnoboi:registro.ganadoDalnoboi||0,
  camiones:camionesServidor()??(Array.isArray(registro.camiones)?registro.camiones.filter(id=>precioCamion(id)):[])}
 const guardar=()=>guardarPartida('carga',JSON.stringify(totales))
 let propioTurno=false,emitirPropio=false,comprandoCamion=false,confirmarCamion=null
 const tieneCamion=id=>(camionesServidor()??[]).includes(id)
 const tarifaArriendo=()=>propioTurno?0:arriendo
 alCambiarCamiones(camiones=>{
  if(JSON.stringify(totales.camiones)!==JSON.stringify(camiones)){totales.camiones=camiones;guardar()}
  if(abierto&&!turno)pintarПанель()
 })

 const estilo=document.createElement('style')
 estilo.textContent='#cargaPanel{max-height:82vh;overflow:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:min(460px,92vw);pointer-events:auto;background:#0c171cf2;border:1px solid #e0a03080;border-radius:18px;padding:15px 17px;box-shadow:0 12px 38px #000a;font-size:14px;line-height:1.4;z-index:12;color:#fff}'
  +'#cargaPanel header{display:flex;justify-content:space-between;align-items:center;gap:10px}'
  +'#cargaPanel h3{margin:0;font-size:18px;color:#ffd089}'
  +'#cargaPanel p{margin:8px 0}'
  +'#cargaPanel button{padding:7px 14px;border-radius:16px;background:#e0a030;color:#1d1402;font-weight:700;margin:6px 6px 0 0}'
  +'#cargaPanel button.salir{background:#ffffff24;color:#fff}'
  +'#cargaHud{position:absolute;right:max(22px,env(safe-area-inset-right));top:calc(var(--top) + 168px);width:min(300px,62vw);pointer-events:auto;background:#1a1208e6;border:1px solid #f59e0b88;border-radius:16px;padding:10px 14px;text-align:left;font-size:14px;line-height:1.35;color:#fff6e8}'
  +'#cargaHud b{display:block;color:#ffd089}'
  +'#cargaHud button{margin-top:8px;padding:6px 12px;border-radius:14px;background:#ffffff24;color:#fff}'
 document.head.appendChild(estilo)

 const caja=document.createElement('div')
 caja.id='cargaPanel';caja.hidden=true
 caja.addEventListener('pointerdown',e=>e.stopPropagation())
 hud.appendChild(caja)
 const hudTurno=document.createElement('div')
 hudTurno.id='cargaHud';hudTurno.hidden=true
 hud.appendChild(hudTurno)

 const marca=new T.Mesh(new T.CylinderGeometry(2.2,2.2,28,18,1,true),new T.MeshBasicMaterial({color:0xf0a030,transparent:true,opacity:.32,depthWrite:false}))
 marca.visible=false
 scene.add(marca)

 const despachador=gente.crear({
  nombre:'Диспетчер',
  modelo:0,
  persona:'oficina05',
  a:PLATAFORMA_GRUZ.a,
  ...posicionDespachadorTrabajo('carga',{x:PLATAFORMA_GRUZ.x+4,z:PLATAFORMA_GRUZ.z}),
  color:0xe0a030,
  etiqueta:PLATAFORMA_GRUZ.nombre+', '+PLATAFORMA_GRUZ.direccion,
  alHablar(){abrir()}
 })

 let abierto=false
 const panel={get q(){return abierto?despachador:null},e:cerrar,raton:true,cerrar(){caja.hidden=true;abierto=false}}

 let turno=false,camion=null,fase='',origen=null,destino=null,pedidoFijo=null,cargado=false,turnoViajes=0,turnoPago=0,confirmar=0
 let pruebaSalto=false
 let historial=[]
 let nivelElegido=NIVEL_CAMION[0],nivelTurno=NIVEL_CAMION[0]
 let restaurarCamion=null

 const pedidosTaxi=()=>camello?.totales?.taxi|0
 let largo=false
 const tipoLicencia=()=>largo?'dalnoboi':'carga'
 const puertaAbierta=()=>largo
  ?umbralTrabajoAbierto(totales.entregas,PEDIDOS_DALNOBOI,!!tieneLicencia())
  :prueba&&pruebaSalto || umbralTrabajoAbierto(pedidosTaxi(),PEDIDOS_TAXI_GRUZ,!!tieneLicencia())

 function ponerMarca(q){
  marca.visible=!!q
  if(q)marca.position.set(q.x,altura(q.x,q.z)+14,q.z)
 }

 function elegirPedido(){
  if(!puedeTrabajarConLicencia(tipoLicencia())){terminar(finLicenciaTrabajo());return}
  const x=camion?.x??p.x, z=camion?.z??p.z
  const pedido=elegirPedidoGruz(PUNTOS_GRUZ,x,z,historial,nivelTurno)
  if(!pedido){
   origen=destino=null;pedidoFijo=null
   cargado=false
   fase='recoger'
   ponerMarca(null)
   return
  }
  origen=pedido.origen;destino=pedido.destino;pedidoFijo=pedido
  historial.push({origen:origen.id,destino:destino.id})
  if(historial.length>40)historial.shift()
  cargado=false
  fase='recoger'
  ponerMarca(origen)
  say(tr('Pedido: recoge la carga en {lugar}',{lugar:etiquetaPunto(origen)}))
 }

 function liberar(){
  if(!camion)return
  const q=camion
  camion=null
  soltarAuto?.(q)
  restaurarCamion?.()
  restaurarCamion=null
  q.deTrabajo=null
  parqueo.quitar(q)
 }

 function terminar(motivo){
  if(!turno)return
  turno=false;fase='';origen=destino=null;pedidoFijo=null;cargado=false;confirmar=0
  ponerMarca(null)
  liberar()
  hudTurno.hidden=true
  const итог=turnoViajes?tr(' · viajes: {n}, {plata}',{n:turnoViajes,plata:pesos(turnoPago)}):''
  say((motivo||tr('Terminó el turno de carga urbana'))+итог)
 }

 function арендовать(){
  if(turno){say(tr('Ya estás en un turno de carga urbana'));cerrar();return}
  if(!tieneLicencia()){say(tr('Para carga urbana se requiere licencia de conducir'));cerrar();return}
  if(!puedeTrabajarConLicencia(tipoLicencia())){say(avisoLicenciaTrabajo(tipoLicencia()));return}
  if(!puertaAbierta()){
   if(largo)say(tr('La larga distancia se abre después de {n} entregas de carga urbana. Ahora: {m}',{n:PEDIDOS_DALNOBOI,m:totales.entregas}))
   else say(tr('La carga urbana se abre después de {n} pedidos de taxi. Ahora: {m}',{n:PEDIDOS_TAXI_GRUZ,m:pedidosTaxi()}))
   cerrar();return
  }
  if(ocupado()||camello?.activo){say(tr('Termina primero el trabajo actual'));cerrar();return}
  const nivel=largo?NIVEL_DALNOBOI:nivelElegido
  if(!nivelCamionAbierto(nivel,totales.entregas,tieneLicencia())){
   say(tr('Este camión se abre después de {n} entregas',{n:nivel.desde}));return
  }
  const propio=typeof emitirPropio!=='undefined'&&emitirPropio
  if(propio&&!tieneCamion(nivel.id)){say(tr('Este camión no está comprado'));return}
  if(!salirOficinaTrabajo()){say(textoLicenciaTrabajo('salida'));return}
  const q=parqueo.prestar({modelo:nivel.modelo,color:nivel.color??0xd97706,placa:'KZ 153 GR'})
  if(!q){
   say(tr('No hay un camión libre ahora'))
   cerrar();return
  }
  const L=PLATAFORMA_GRUZ.camion
  nivelTurno=nivel
  if(typeof propioTurno!=='undefined')propioTurno=propio
  restaurarCamion=prepararCamion(T,q,nivel)
  q.deTrabajo='carga'
  q.salud=100;q.desplazado=false;q.tomado=false
  if(ubicarAuto)ubicarAuto(q,L.x,L.z,L.a);else{q.x=L.x;q.z=L.z;q.a=L.a}
  q.obj.visible=true
  camion=q
  turno=true;turnoViajes=0;turnoPago=0;fase='abordar';historial=[]
  ponerMarca(camion)
  say(tr(propio?'Camión propio listo, sin alquiler. Sube al camión.':'Camión alquilado. El alquiler del 10% se descuenta de cada pago. Sube al camión.'))
  cerrar()
  pintarHud()
 }

 async function comprarCamion(){
  if(turno||comprandoCamion)return
  const nivel=largo?NIVEL_DALNOBOI:nivelElegido
  if(!tieneLicencia()){say(tr('Para carga urbana se requiere licencia de conducir'));return}
  if(!puedeTrabajarConLicencia(tipoLicencia())){say(avisoLicenciaTrabajo(tipoLicencia()));return}
  if(!puertaAbierta()||!nivelCamionAbierto(nivel,totales.entregas,tieneLicencia())){
   say(tr('Este camión aún no está disponible'));return
  }
  if(tieneCamion(nivel.id))return
  const precio=precioCamion(nivel.id)
  if(arsenal.plata<precio){say(tr('Te faltan {plata}',{plata:pesos(precio-(arsenal.plata||0))}));return}
  if(confirmarCamion!==nivel.id){confirmarCamion=nivel.id;pintarПанель();return}
  confirmarCamion=null
  comprandoCamion=true
  const trabajo=tipoLicencia()
  try{
   const r=await comprarCamionPropio(nivel.id,trabajo,{confirmado:true})
   if(r.ok)say(tr('Comprado: {camion}',{camion:tr(nivel.nombre)}))
   else if(r.codigo==='sin_saldo')say(tr('Te faltan {plata}',{plata:pesos(Math.max(0,precio-(arsenal.plata||0)))}))
   else if(r.codigo==='sin_licencia_trabajo')say(avisoLicenciaTrabajo(trabajo))
   else if(r.codigo!=='ya_tiene')say(textoErrorCamion(r.codigo))
  }finally{
   comprandoCamion=false
   if(abierto)pintarПанель()
  }
 }

 function abrir(){
  abierto=true
  pintarПанель()
  caja.hidden=false
  gente.abrir(panel)
 }
 function cerrar(){
  if(!abierto)return
  gente.soltar(panel)
  panel.cerrar()
 }
 function pintarПанель(){
  const abiertoДоступ=puertaAbierta()
  const лицензия=tieneLicencia()
  let estado=''
  if(!лицензия)estado=tr('Se requiere licencia de conducir.')
  else if(!abiertoДоступ)estado=largo
   ?tr('La larga distancia se abre después de {n} entregas de carga urbana. Ahora: {m}',{n:PEDIDOS_DALNOBOI,m:totales.entregas})
   :tr('Se abre después de {n} pedidos de taxi. Ahora: {m}.',{n:PEDIDOS_TAXI_GRUZ,m:pedidosTaxi()})
  else estado=tr('Alquiler del camión: 10% de cada pago, sin adelanto.')
  const eleccion=turno?'':largo?'<p>'+tr('Tractocamión con semirremolque')+'</p>':'<div><p>'+tr('Elige un camión')+'</p>'+NIVEL_CAMION.map(n=>{
   const libre=nivelCamionAbierto(n,totales.entregas,tieneLicencia())||(prueba&&pruebaSalto&&n.id==='kamaz')
   const elegido=nivelElegido===n
   const pago=Math.round(n.multiplicador*100)
   const texto=tr(n.nombre)+' · '+tr('{pago}% de pago',{pago})+(libre?'':' · '+tr('desde {n} entregas',{n:n.desde}))
   return '<div><button data-nivel="'+n.id+'" aria-pressed="'+elegido+'"'+(libre&&abiertoДоступ?'':' disabled')+
    ' style="'+(elegido?'outline:2px solid #fff;':'')+(!libre||!abiertoДоступ?'opacity:.5;cursor:default;':'')+'">'+texto+'</button></div>'
  }).join('')+'</div>'
  const accion=turno
   ?'<button data-fin="1">'+tr('Terminar turno')+'</button>'
   :'<button data-rent="1"'+(лицензия&&abiertoДоступ?'':' disabled')+'>'+tr(largo?'Alquilar tractocamión':'Alquilar camión')+'</button>'
  const nivelPanel=largo?NIVEL_DALNOBOI:nivelElegido
  const licenciaTrabajo=puedeTrabajarConLicencia(tipoLicencia())
  const puedePanel=лицензия&&abiertoДоступ&&nivelCamionAbierto(nivelPanel,totales.entregas,лицензия)&&licenciaTrabajo
  const propioPanel=turno?'':'<div>'+(tieneCamion(nivelPanel.id)
   ?'<button data-propio="1"'+(puedePanel?'':' disabled')+'>'+tr('Trabajar en mi camión: {camion} (sin alquiler)',{camion:tr(nivelPanel.nombre)})+'</button>'
   :'<button data-comprar-camion="'+nivelPanel.id+'"'+(puedePanel&&!comprandoCamion?'':' disabled')+'>'+tr(confirmarCamion===nivelPanel.id?'Confirmar compra del camión: {precio}':'Comprar {camion} por {precio}',{camion:tr(nivelPanel.nombre),precio:pesos(precioCamion(nivelPanel.id))})+'</button>')+'</div>'
  const modos=turno?'':'<div>'+[['carga',tr('Carga urbana'),!largo],['dalnoboi',tr('Larga distancia'),largo]].map(([id,nombre,activo])=>
   '<button data-modo="'+id+'" aria-pressed="'+activo+'"'+(activo?' style="outline:2px solid #fff"':'')+'>'+nombre+'</button>').join('')+'</div>'
  caja.innerHTML='<header><h3>'+tr(largo?'Larga distancia':'Carga urbana')+'</h3><button class="salir">'+doble(tr('Salir (F)'),tr('Salir')+' '+glifo('B'))+'</button></header>'
   +'<p>'+PLATAFORMA_GRUZ.nombre+', '+PLATAFORMA_GRUZ.direccion+'</p>'
   +modos
   +'<p>'+estado+'</p>'
   +'<p>'+tr('Viajes completados: {n}',{n:largo?totales.dalnoboi:totales.entregas})+'</p>'
   +eleccion
   +accion
   +propioPanel
  pintarBloqueLicenciaTrabajo(caja,tipoLicencia(),{jugador:p,say})
  for(const boton of caja.querySelectorAll?.('[data-modo]')??[]){
   boton.onclick=()=>{
    if(turno)return
    largo=boton.dataset?.modo==='dalnoboi'
    confirmarCamion=null
    pintarПанель()
   }
  }
  caja.querySelector('.salir').onclick=cerrar
  for(const boton of caja.querySelectorAll?.('[data-nivel]')??[]){
   boton.onclick=()=>{
    const n=NIVEL_CAMION.find(n=>n.id===boton.dataset?.nivel||n.id===boton.getAttribute?.('data-nivel'))
    if(!n||turno)return
    if(!nivelCamionAbierto(n,totales.entregas,tieneLicencia()))return
    nivelElegido=n
    confirmarCamion=null
    pintarПанель()
   }
  }
  const rent=caja.querySelector('[data-rent]')
  if(rent)rent.onclick=арендовать
  const comprar=caja.querySelector('[data-comprar-camion]')
  if(comprar)comprar.onclick=comprarCamion
  const propio=caja.querySelector('[data-propio]')
  if(propio)propio.onclick=()=>{
   emitirPropio=true
   try{арендовать()}finally{emitirPropio=false}
  }
  const fin=caja.querySelector('[data-fin]')
  if(fin)fin.onclick=()=>{terminar();cerrar()}
 }

 function cerca(q){
  return q&&Math.hypot(p.x-q.x,p.z-q.z)<RADIO
 }

 function usar(){
  if(!turno||!camion)return false
  if(p.seat!==camion)return false
  if(Math.abs(p.v||0)>QUIETO)return false
  if(fase==='recoger'&&cerca(origen)){
   cargado=true
   fase='llevar'
   ponerMarca(destino)
   say(tr('Carga recogida. Llévala a {lugar}',{lugar:etiquetaPunto(destino)}))
   pintarHud()
   return true
  }
  if(fase==='llevar'&&cargado&&cerca(destino)){
   const bruto=pedidoFijo.bruta
   const alquiler=Math.round(bruto*tarifaArriendo())
   const pago=bruto-alquiler
   arsenal.sumar(pago)
   turnoViajes++;turnoPago+=pago
   if(largo){totales.dalnoboi++;totales.ganadoDalnoboi+=pago}
   else{totales.entregas++;totales.ganado+=pago}
   guardar()
   cargado=false
   say(propioTurno?tr('Entregado: {lugar}. +{plata}',{lugar:etiquetaPunto(destino),plata:pesos(pago)}):tr('Entregado: {lugar}. +{plata} · alquiler 10%: −{renta}',{lugar:etiquetaPunto(destino),plata:pesos(pago),renta:pesos(alquiler)}))
   elegirPedido()
   pintarHud()
   return true
  }
  return false
 }

 function pintarHud(){
  if(!turno){hudTurno.hidden=true;return}
  hudTurno.hidden=false
  let obj=''
  if(fase==='abordar')obj=tr(propioTurno?'Sube a tu camión':'Sube al camión alquilado')
  else if(fase==='recoger')obj=tr('Carga: {lugar}. Detente y pulsa F',{lugar:etiquetaPunto(origen)})
  else if(fase==='llevar')obj=tr('Entrega: {lugar}. Detente y pulsa F',{lugar:etiquetaPunto(destino)})
  const meta=fase==='llevar'?destino:fase==='recoger'?origen:camion
  const dist=meta?Math.round(Math.hypot(meta.x-p.x,meta.z-p.z))+' м':''
  hudTurno.innerHTML='<b>'+tr(largo?'Larga distancia':'Carga urbana')+'</b><div>'+obj+'</div><div>'+dist+' · '+pesos(turnoPago)+' · '+tr('viajes: {n}',{n:largo?totales.dalnoboi:totales.entregas})+'</div>'
   +(pedidoFijo?'<div>'+tr(propioTurno?'Pedido: {km} km por carretera · {plata}, sin alquiler':'Pedido: {km} km por carretera · {plata} después del alquiler',{km:(pedidoFijo.ruta/1000).toFixed(1),plata:pesos(pedidoFijo.bruta-Math.round(pedidoFijo.bruta*tarifaArriendo()))})+'</div>':'')
   +'<div>'+estadoLicenciaTrabajoTexto(tipoLicencia())+'</div>'
   +(puedeTrabajarConLicencia(tipoLicencia())?'':'<div>'+textoLicenciaTrabajo('terminar')+'</div>')
   +'<button data-fin="1">'+tr('Terminar turno')+'</button>'
  hudTurno.querySelector('[data-fin]').onclick=e=>{e.stopPropagation();terminar()}
 }

 function actualizar(){
  if(!turno)return
  if(camion&&camion.salud===0){terminar(tr('El camión se averió, terminó el turno'));return}
  if(fase==='abordar'&&p.seat===camion){
   elegirPedido()
  }
  if(fase==='recoger')ponerMarca(puntoGuia(origen,p.x,p.z))
  if(fase==='llevar')ponerMarca(puntoGuia(destino,p.x,p.z))
  pintarHud()
 }

 function camionCercano(){
  if(!turno||!camion||p.seat||abierto||camion.salud===0)return null
  if(Math.abs((p.nivel||0)-(camion.nivel||0))>1.25)return null
  return Math.hypot(p.x-camion.x,p.z-camion.z)<=5.5?camion:null
 }

 const api={
  usar,
  camionCercano,
  actualizar,
  viajar(){if(turno)terminar(tr('Terminó el turno de carga urbana'))},
  mini(map,scale){
   if(puntoMini&&Math.hypot(PLATAFORMA_GRUZ.x-p.x,PLATAFORMA_GRUZ.z-p.z)<900)puntoMini(map,p,PLATAFORMA_GRUZ.x,PLATAFORMA_GRUZ.z,scale,'#e0a030')
   const d=fase==='llevar'?destino:fase==='recoger'?origen:fase==='abordar'?camion:null
   if(turno&&d&&puntoMini)puntoMini(map,p,d.x,d.z,scale,'#f0a030')
  },
  puntos(){
   const lista=[{x:PLATAFORMA_GRUZ.x,z:PLATAFORMA_GRUZ.z,nombre:PLATAFORMA_GRUZ.nombre+', '+PLATAFORMA_GRUZ.direccion,color:'#e0a030'}]
   const d=fase==='llevar'?destino:fase==='recoger'?origen:null
   if(turno&&d)lista.push({x:d.x,z:d.z,nombre:etiquetaPunto(d),color:'#f0a030'})
   return lista
  },
  terminar,
  estado:()=>({propio:propioTurno,camiones:[...totales.camiones],modo:largo?'dalnoboi':'carga',dalnoboi:totales.dalnoboi,nivel:nivelTurno.id,turno,fase,origen,destino,ruta:pedidoFijo?.ruta??null,previo:pedidoFijo?.previo??null,bruta:pedidoFijo?.bruta??null,entregas:totales.entregas,taxi:pedidosTaxi(),camion:camion?{x:camion.x,z:camion.z,visible:camion.obj?.visible,deTrabajo:camion.deTrabajo,modelo:camion.real,largo:(camion.semilargo||0)*2,remolque:!!camion.obj?.getObjectByName?.('semirremolqueGruz')}:null,pruebaSalto,plata:arsenal.plata,jugador:{x:p.x,z:p.z,a:p.a,v:p.v,seat:p.seat===camion}}),
  abrirPrueba(){if(prueba){pruebaSalto=true;abrir();return true}return false},
  pruebaIr(x,z){
   if(!prueba)return false
   p.x=x;p.z=z;p.v=0
   if(p.seat&&camion&&p.seat===camion){camion.x=x;camion.z=z;camion.marcha=0}
   return true
  },
  pruebaSest(){
   if(!prueba||!camion)return false
   camion.desplazado=true
   camion.tomado=true
   camion.marcha=0
   Object.assign(p,{seat:camion,x:camion.x,z:camion.z,a:camion.a,v:0,steer:0})
   return true
  },
  pruebaDinero(){return arsenal.plata},
 }
 globalThis.__gruz=api
 return api
}
