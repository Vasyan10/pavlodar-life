// Дорожные знаки Казахстана для Павлодара. Рисуются на canvas, без чужих картинок.
// Номера по ПДД РК (приказ, опубликованный на adilet.zan.kz, V2300033003):
// 2.4 «Уступите дорогу», 2.5 «Движение без остановки запрещено» (STOP),
// 3.24 «Ограничение максимальной скорости», 3.28 «Стоянка запрещена»,
// 3.1 «Въезд запрещён», 5.5 «Дорога с односторонним движением», 5.16.1 «Пешеходный переход».
// В России переход — 5.19, в Казахстане 5.19 — тупик.
// Ставятся 2.4, 3.1 и 5.5 (rasstanovkaKz.js).
export const ANCHO_KZ=1024, ALTO_KZ=2048
const uv=(x,y,w,h)=>{
 const a=x/ANCHO_KZ,d=(x+w)/ANCHO_KZ,e=1-y/ALTO_KZ,f=1-(y+h)/ALTO_KZ
 return [a,f,d,f,d,e,a,e]
}
const celda=(i,j)=>[256*i,256*j,256,256]
// Прямоугольники атласа в пикселях: [x, y, ширина, высота].
export const CELDAS_KZ={
 stop:celda(0,0), noParquear:celda(1,0), v30:celda(2,0), v50:celda(3,0),
 ceder:celda(0,1), dorsoOcho:celda(1,1), dorsoCirculo:celda(2,1), dorsoTriangulo:celda(3,1),
 noEntrar:[0,1536,256,256],
 unaVia:celda(0,2), paso:celda(1,2), dorsoCuadrado:celda(2,2), fondoPlaca:[790,534,212,212],
}
export const tableroKz={pare:uv(...CELDAS_KZ.stop),parquear:uv(...CELDAS_KZ.noParquear),v30:uv(...CELDAS_KZ.v30),v50:uv(...CELDAS_KZ.v50),
 noEntrar:uv(...CELDAS_KZ.noEntrar),
 ceder:uv(...CELDAS_KZ.ceder),unaVia:uv(...CELDAS_KZ.unaVia),paso:uv(...CELDAS_KZ.paso)}
export const dorsosKz={ocho:uv(...CELDAS_KZ.dorsoOcho),circulo:uv(...CELDAS_KZ.dorsoCirculo),triangulo:uv(...CELDAS_KZ.dorsoTriangulo),cuadrado:uv(...CELDAS_KZ.dorsoCuadrado)}
const fondoPlaca=uv(...CELDAS_KZ.fondoPlaca)

// Кириллица, казахские буквы в обоих регистрах, латиница, цифры и знаки из названий улиц.
export const LETRAS_KZ=[...'0123456789',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',...'abcdefghijklmnopqrstuvwxyz',
 ...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',...'абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
 ...'ӘҒҚҢӨҰҮҺІ',...'әғқңөұүһі',...' ().,-/№«»']
const COLS=16, PASO_X=64, PASO_Y=72, LETRAS_Y=776
export const CELDAS_LETRAS_KZ=LETRAS_KZ.map((c,k)=>({c,x:(k%COLS)*PASO_X,y:LETRAS_Y+PASO_Y*Math.floor(k/COLS),w:PASO_X,h:PASO_Y}))

// Казахские названия улиц из адресов домов (пятое поле ficha, PR №6).
// Только пары, которые есть в данных; переводы не придумываются.
export const NOMBRES_KK=new Map(Object.entries({
"Набережная улица":"Набережная көшесі",
"Шевченко көшесі":"Шевченко көшесі",
"проспект Нурсултана Назарбаева":"Нұрсұлтан Назарбаев даңғылы",
"улица Абая":"Абай көшесі",
"улица Айманова":"Айманов көшесі",
"улица Академика Бектурова":"Академик Бектұров көшесі",
"улица Академика Маргулана":"Академик Марғұлан көшесі",
"улица Академика Сатпаева":"Академик Сәтбаев көшесі",
"улица Астана":"Астана көшесі",
"улица Баян батыра":"Баян батыр көшесі",
"улица Бекмаханова":"Бекмаханов көшесі",
"улица Бокейхана":"Бөкейхан көшесі",
"улица Бухар жырау":"Бұқар жырау көшесі",
"улица Генерала Дюсенова":"Генерал Дүйсенов көшесі",
"улица Ермакова":"Ермаков көшесі",
"улица Естая":"Естай көшесі",
"улица Желтоксан":"Желтоқсан көшесі",
"улица Жибек Жолы":"Жібек Жолы көшесі",
"улица Жусипбека Аймаутова":"Жүсіпбек Аймауытұлы көшесі",
"улица Кабдеша Нуркина":"Қабдеш Нұркин көшесі",
"улица Каирбаева":"Қайырбаев көшесі",
"улица Космонавтов":"Космонавтов көшесі",
"улица Кривенко":"Кривенко көшесі",
"улица Лермонтова":"Лермонтов көшесі",
"улица Ломова":"Ломов көшесі",
"улица Луначарского":"Луначарский көшесі",
"улица Малайсары батыра":"Малайсары батыр көшесі",
"улица Машхура Жусупа":"Мәшһүр Жүсіп көшесі",
"улица Михаила Исиналиева":"Исиналиев Михаил көшесі",
"улица Олжабай батыра":"Олжабай батыр көшесі",
"улица Сагадата Нурмагамбетова":"Сағадат Нұрмағамбетов көшесі",
"улица Сураганова":"Сұрағанов көшесі",
"улица Толстого":"Толстой көшесі",
"улица Торайгырова":"Торайғыров көшесі",
"улица Шакарима Кудайбердыулы":"Шәкәрім Құдайбердіұлы көшесі",
}))

// Строки таблички: казахская сверху, если она есть и отличается, затем название дороги как в данных.
export function lineasPlaca(nombre){
 const n=String(nombre??'').replace(/\s+/g,' ').trim()
 const kk=NOMBRES_KK.get(nombre)??NOMBRES_KK.get(n)
 return kk&&kk!==n?[kk,n]:[n]
}

const letras=new Map()
export const letrasKz=letras

export function pintarAtlasKz(lienzo){
 lienzo.width=ANCHO_KZ;lienzo.height=ALTO_KZ
 const g=lienzo.getContext('2d')
 const rojo='#d71920',azul='#0b5cad',blanco='#f7f7f4',negro='#111111',zinc='#a3a9aa'
 const poli=(pts)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()}
 const octagono=(x,y,r)=>{
  // Восьмиугольник с горизонтальной верхней стороной.
  const p=[]
  for(let k=0;k<8;k++){const a=Math.PI/8+k*Math.PI/4;p.push([x+r*Math.cos(a),y+r*Math.sin(a)])}
  return p
 }
 const disco=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill()}
 const triangulo=(x,y,r)=>[[x-r,y-r*.62],[x+r,y-r*.62],[x,y+r*.98]]
 const cuadrado=(x,y,r,c,rad=14)=>{g.beginPath();g.roundRect(x-r,y-r,2*r,2*r,rad);g.fillStyle=c;g.fill()}
 const centro=(i,j)=>[256*i+128,256*j+128]
 g.textAlign='center';g.textBaseline='middle'

 // 2.5 STOP: красный восьмиугольник с белой каймой и белой надписью STOP.
 {
  const [x,y]=centro(0,0)
  poli(octagono(x,y,126));g.fillStyle=blanco;g.fill()
  poli(octagono(x,y,112));g.fillStyle=rojo;g.fill()
  g.fillStyle=blanco;g.font='bold 78px Arial';g.fillText('STOP',x,y+4,190)
 }
 // 3.28: синий круг, красная кайма, одна красная полоса сверху слева вниз направо.
 {
  const [x,y]=centro(1,0)
  disco(x,y,126,blanco);disco(x,y,124,rojo);disco(x,y,98,blanco);disco(x,y,94,azul)
  g.save();g.beginPath();g.arc(x,y,96,0,Math.PI*2);g.clip()
  g.translate(x,y);g.rotate(Math.PI/4);g.fillStyle=blanco;g.fillRect(-110,-15,220,30);g.fillStyle=rojo;g.fillRect(-110,-11,220,22);g.restore()
 }
 // 3.24: белый круг, красная кайма, число без «km/h».
 for(const [i,t] of [[2,'30'],[3,'50']]){
  const [x,y]=centro(i,0)
  disco(x,y,126,blanco);disco(x,y,124,rojo);disco(x,y,96,blanco)
  g.fillStyle=negro;g.font='bold 128px Arial';g.fillText(t,x,y+6,170)
 }
 // 2.4: перевёрнутый треугольник, белый с красной каймой.
 {
  const [x,y]=centro(0,1)
  const t=triangulo(x,y,128),m=triangulo(x,y+4,100)
  poli(t);g.fillStyle=blanco;g.fill()
  g.lineJoin='round';g.lineWidth=26;g.strokeStyle=rojo;poli(m);g.stroke();g.fillStyle=blanco;g.fill()
 }
 // Обратные стороны: серый металл той же формы.
 {const [x,y]=centro(1,1);poli(octagono(x,y,126));g.fillStyle=zinc;g.fill()}
 {const [x,y]=centro(2,1);disco(x,y,126,zinc)}
 {const [x,y]=centro(3,1);poli(triangulo(x,y,128));g.fillStyle=zinc;g.fill()}
 {const [x,y]=centro(2,2);cuadrado(x,y,124,zinc,10)}
 // 3.1: красный круг с белой горизонтальной полосой.
 {
  const [X,Y,W,H]=CELDAS_KZ.noEntrar,x=X+W/2,y=Y+H/2
  disco(x,y,126,blanco);disco(x,y,120,rojo)
  g.fillStyle=blanco;g.fillRect(x-88,y-23,176,46)
 }
 // 5.5: синий квадрат с белой стрелкой вверх.
 {
  const [x,y]=centro(0,2)
  cuadrado(x,y,126,blanco,16);cuadrado(x,y,118,azul,12)
  g.fillStyle=blanco;g.beginPath()
  g.moveTo(x,y-92);g.lineTo(x+62,y-18);g.lineTo(x+24,y-18);g.lineTo(x+24,y+92);g.lineTo(x-24,y+92);g.lineTo(x-24,y-18);g.lineTo(x-62,y-18);g.closePath();g.fill()
 }
 // 5.16.1: синий квадрат, белый треугольник, чёрный пешеход на переходе.
 {
  const [x,y]=centro(1,2)
  cuadrado(x,y,126,blanco,16);cuadrado(x,y,118,azul,12)
  poli([[x,y-100],[x+104,y+84],[x-104,y+84]]);g.fillStyle=blanco;g.fill()
  g.fillStyle=negro
  disco(x-4,y-52,13,negro)
  g.beginPath();g.moveTo(x-16,y-36);g.lineTo(x+12,y-36);g.lineTo(x+20,y+8);g.lineTo(x+6,y+10);g.lineTo(x+2,y-8)
  g.lineTo(x-2,y+18);g.lineTo(x+22,y+52);g.lineTo(x+8,y+60);g.lineTo(x-16,y+26);g.lineTo(x-30,y+60);g.lineTo(x-46,y+54)
  g.lineTo(x-26,y+8);g.lineTo(x-22,y-20);g.lineTo(x-40,y-2);g.lineTo(x-48,y-12);g.closePath();g.fill()
  for(const [dx,w] of [[-92,22],[-58,22],[-24,22],[10,22],[44,22],[76,18]])g.fillRect(x+dx,y+66,w,14)
 }
 // Фон указателя улицы: синий с белой каймой. Цвет взят как допустимый вариант,
 // точный стандарт оформления табличек улиц источником не подтверждён.
 {
  const [x,y,w,h]=CELDAS_KZ.fondoPlaca
  g.fillStyle=blanco;g.fillRect(x,y,w,h)
  g.fillStyle=azul;g.fillRect(x+8,y+8,w-16,h-16)
 }
 // Буквы.
 letras.clear()
 for(const {c,x,y,w,h} of CELDAS_LETRAS_KZ){
  let px=50
  g.font='bold '+px+'px Arial'
  let ancho=g.measureText(c).width
  if(ancho>w-8){px=Math.floor(px*(w-8)/ancho);g.font='bold '+px+'px Arial';ancho=g.measureText(c).width}
  g.fillStyle=blanco
  if(c!==' ')g.fillText(c,x+w/2,y+h/2+2)
  const lw=Math.max(ancho,px*.3)
  letras.set(c,[uv(x+w/2-lw/2-1,y+4,lw+2,h-8),(lw+2)/64])
 }
}

// Табличка улицы: синяя с двух сторон, казахская строка сверху, если она есть в данных.
export function nombreViaKz(b,C,fx,fz,texto,placaVia){
 const lineas=lineasPlaca(texto)
 const medir=s=>{let a=0;for(const c of s)a+=letras.get(c)?.[1]??.3;return a}
 const ancho=Math.max(...lineas.map(medir),.1)
 // Боковой отступ: текст не шире 0,72 м при табличке 0,92 м, до белой каймы остаётся поле.
 const H=Math.min(lineas.length>1?.1:.19,.72/ancho)
 for(const s of [1,-1]){
  const ux=fx*s,uz=fz*s,rx=uz,rz=-ux
  placaVia(b,[C[0]+ux*.006,C[1],C[2]+uz*.006],ux,uz,.92,.25,fondoPlaca)
  lineas.forEach((linea,i)=>{
   const dy=lineas.length>1?(i===0?.056:-.056):0
   let t=-medir(linea)*H/2
   for(const c of linea){
    const letra=letras.get(c),w=(letra?.[1]??.3)*H
    if(letra&&c!==' '){
     const k=t+w/2
     placaVia(b,[C[0]+ux*.014+rx*k,C[1]+dy,C[2]+uz*.014+rz*k],ux,uz,w,H,letra[0])
    }
    t+=w
   }
  })
 }
}
