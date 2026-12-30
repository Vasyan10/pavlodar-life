// Semiancho en metros. Cada división se mide desde el eje de la calzada.
// Los tramos sin pintura (calles locales, ramales estrechos) conservan
// su propia distribución de circulación y estacionamiento.
export function numeroCarriles(ancho,clase){
 // Сатпаева, Кривенко–Естай: полуширина 7,95 м, 6 полос. Шире нельзя: точки служб в 8,64 м от оси.
 if(clase&&Math.round(ancho*100)===795)return 6
 return clase&&ancho>=3?Math.max(2,Math.round(2*ancho/3.52)):1
}
