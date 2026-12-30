// Районы, п. 1: 5 выбранных АЗС и 5 мест еды (ТЗ /workspace/shared/tz-rayony.md).
// АЗС: механика заправки уже в pribory.js (F в машине у АЗС). Здесь только заметный навес с колонками
// в стиле крытой АЗС Bogotown (estacion69.js) и метка в реестре мест (карта, поиск, маршрут).
// Еда: продавец у магазина, F — покупка через ту же оплату arsenal.pagar, что и уличная еда Bogotown,
// здоровье восстанавливает jugadorSalud.curar. Цена — игровое значение food_meal из ceny.json.
import {T,scene,Batch} from './render.js'
import {altura} from './relieve.js'
import {registrarLugar,lugarJuego} from './lugaresJuego.js'
import {AZS} from './pribory.js'
import {pesos} from './arsenal.js'

export const CENA_EDY=3100
export const ZDOROVIE_EDY=35

// Восточная АЗС: ближайшая реальная к (41600, 39800) по OSM — way 1375173709, Qazaq Oil, ул. Кривенко, 109.
export const AZS_VOSTOK={id:'fuel-qazaq-oil-krivenko-109',nombre:'Qazaq Oil Кривенко',direccion:'ул. Кривенко, 109',x:41585.0,z:39854.8}
if(!AZS.some(a=>a.id===AZS_VOSTOK.id))AZS.push({id:AZS_VOSTOK.id,nombre:AZS_VOSTOK.nombre,x:AZS_VOSTOK.x,z:AZS_VOSTOK.z})

export const AZS_RAYONOV=[
 {raion:'Центр',id:'fuel-krivenko-23-5',nombre:'АЗС на Кривенко',direccion:'ул. Кривенко, 23/5',x:39844.2,z:40072.5},
 {raion:'Север',id:'fuel-torgovaya',nombre:'АЗС на Торговой',direccion:'ул. Торговая, 6а',x:39159.6,z:37220.9},
 {raion:'Восток',id:AZS_VOSTOK.id,nombre:'АЗС Qazaq Oil',direccion:AZS_VOSTOK.direccion,x:AZS_VOSTOK.x,z:AZS_VOSTOK.z},
 {raion:'Камзина',id:'fuel-qazaq-oil-kamzina',nombre:'АЗС Qazaq Oil',direccion:'ул. Камзина, 53',x:42879.9,z:40779.9},
 {raion:'Юг',id:'fuel-mashkhur-386',nombre:'АЗС на Машхура Жусупа',direccion:'ул. Машхур Жусупа, 386/1',x:40907.4,z:42542.2},
]

// Южная еда: ближайший названный магазин OSM к (40700, 42600) — node 14024448861, Greenwich (супермаркет).
// Два ближайших магазина OSM (184 и 211 м) без названия. Номера дома у Greenwich в OSM нет, указана улица.
export const EDA_RAYONOV=[
 {raion:'Центр',id:'food-small-satpaeva-47',nombre:'Small',direccion:'ул. Академика Сатпаева, 47',x:39996.2,z:39709.9},
 {raion:'Север',id:'food-small-mira-48',nombre:'Small',direccion:'ул. Мира, 48',x:40695.3,z:38452.8},
 {raion:'Восток',id:'food-inmart-lermontova-106',nombre:'Inmart',direccion:'ул. Лермонтова, 106',x:41486.1,z:39192.8},
 {raion:'Камзина',id:'food-small-kataeva-51',nombre:'Small',direccion:'ул. Катаева, 51',x:42316.7,z:41050.1},
 {raion:'Юг',id:'food-greenwich-pionerov',nombre:'Greenwich',direccion:'Пионеров переулок',x:40836.8,z:42339.0},
]

const SLOVA_AZS=['азс','заправка','бензин','жанармай','gas','fuel']
const SLOVA_EDA=['еда','магазин','продукты','тамақ','food','shop']

function naves(b,x,z,y){
 const krasnyy=0xc11f2c,belyy=0xedeae0,seryy=0x343c40
 // Навес 12×8 м на четырёх колоннах, красный пояс по краю.
 b.box('solid',belyy,x,y+5.0,z,12,.5,8)
 b.box('solid',krasnyy,x,y+4.55,z,12.2,.45,8.2)
 for(const dx of [-4,4])for(const dz of [-2.4,2.4])b.box('solid',belyy,x+dx,y,z+dz,.55,4.4,.55)
 // Две колонки на островках.
 for(const dx of [-2.2,2.2]){
  b.box('solid',0x939087,x+dx,y,z,2.6,.18,1.1)
  b.box('solid',belyy,x+dx,y+.18,z,.9,1.9,.6)
  b.box('solid',krasnyy,x+dx,y+1.55,z,.94,.4,.64)
  b.box('solid',seryy,x+dx,y+.95,z+.31,.5,.35,.02)
 }
 // Стела с красным верхом.
 b.box('solid',seryy,x+7.2,y,z+4.6,.4,7,.9)
 b.box('solid',krasnyy,x+7.2,y+5.6,z+4.6,.6,1.6,1.8)
}

export function rayonyTochki({gente,arsenal,say,zdorovie,pokupka}){
 const b=new Batch()
 for(const a of AZS_RAYONOV){
  naves(b,a.x,a.z,altura(a.x,a.z))
  if(!lugarJuego(a.id))registrarLugar({id:a.id,nombre:a.nombre,direccion:a.direccion,color:'#f97316',palabrasClave:SLOVA_AZS,x:a.x,z:a.z})
 }
 const g=b.finish()
 g.name='rayony-azs'
 scene.add(g)
 const prodavcy=[]
 for(const e of EDA_RAYONOV){
  if(!lugarJuego(e.id))registrarLugar({id:e.id,nombre:e.nombre,direccion:e.direccion,color:'#22c55e',palabrasClave:SLOVA_EDA,x:e.x,z:e.z})
  const podpis=`${e.nombre}, ${e.direccion}`
  prodavcy.push(gente.crear({
   nombre:'Продавец',modelo:1,x:e.x,z:e.z,color:0x22c55e,radioHablar:3.5,
   etiqueta:`Купить еду · ${pesos(CENA_EDY)} · ${podpis}`,
   alHablar(){
    if(zdorovie.vida>=100){say?.('Вы не голодны: здоровье полное');return}
    if(!arsenal.pagar(CENA_EDY)){say?.(`Не хватает денег на еду (${pesos(CENA_EDY)})`);return}
    zdorovie.curar(ZDOROVIE_EDY)
    pokupka?.()
    say?.(`Куплена еда в «${e.nombre}» · +${ZDOROVIE_EDY} здоровья`)
   }
  }))
 }
 return {prodavcy,naves:g}
}
