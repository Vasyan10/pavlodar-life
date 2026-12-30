// Каталог нового автопарка (владелец 31.12 00:34, /workspace/shared/avtopark.md): 49 продаваемых машин.
// №32 Hyundai Grandeur IG 2018 — только машина владельца (grandeur2017), в продажу и трафик не ставится.
// Продаются только машины, чья модель уже импортирована (dist/avtoparkModelos.js, source/importar_avtopark.py).

export const CLASES_AVTOPARK=Object.freeze([
 Object.freeze({id:'bich',nombre:'Эконом',precio:[250000,1500000]}),
 Object.freeze({id:'norm',nombre:'Норм',precio:[2500000,5000000]}),
 Object.freeze({id:'komfort',nombre:'Комфорт',precio:[5000000,10000000]}),
 Object.freeze({id:'biznes',nombre:'Бизнес',precio:[8000000,25000000]}),
 Object.freeze({id:'sport',nombre:'Спорт',precio:[25000000,60000000]}),
])

// [№, название, год, класс, цена ₸, макс. км/ч, двигатель]
const LISTA=[
 [1,'ВАЗ 2107',2005,'bich',350000,125,'1.5 L'],
 [2,'ВАЗ 2114',2008,'bich',550000,130,'1.6 L'],
 [3,'Lada Priora',2010,'bich',900000,140,'1.6 L'],
 [4,'Lada Granta',2013,'bich',1000000,142,'1.6 L'],
 [5,'Daewoo Nexia N150',2011,'bich',800000,138,'1.5 L'],
 [6,'Chevrolet Lanos',2008,'bich',450000,128,'1.5 L'],
 [7,'Chevrolet Aveo T250',2009,'bich',700000,135,'1.4 L'],
 [8,'Hyundai Accent LC',2004,'bich',400000,126,'1.5 L'],
 [9,'Renault Logan',2008,'bich',650000,133,'1.4 L'],
 [10,'Chevrolet Lacetti',2008,'bich',1200000,145,'1.6 L'],
 [11,'Chevrolet Cobalt',2022,'norm',3200000,155,'1.5 L'],
 [12,'Hyundai Accent RB',2018,'norm',3000000,153,'1.6 L'],
 [13,'Kia Rio',2018,'norm',3600000,158,'1.6 L'],
 [14,'Volkswagen Polo Sedan',2018,'norm',3800000,160,'1.6 L'],
 [15,'Skoda Rapid',2019,'norm',4000000,162,'1.6 L'],
 [16,'Lada Vesta',2019,'norm',2800000,152,'1.6 L'],
 [17,'Nissan Almera G15',2017,'norm',2600000,150,'1.6 L'],
 [18,'Toyota Corolla E170',2017,'norm',4800000,168,'1.6 L'],
 [19,'Chevrolet Onix',2023,'norm',3400000,156,'1.5 L'],
 [20,'Hyundai Elantra AD',2018,'norm',4400000,165,'1.6 L'],
 [21,'Hyundai Sonata DN8',2021,'komfort',7500000,185,'2.5 L'],
 [22,'Kia K5 DL3',2022,'komfort',8000000,188,'2.5 L'],
 [23,'Hyundai Tucson NX4',2022,'komfort',9000000,185,'2.5 L'],
 [24,'Kia Sportage NQ5',2023,'komfort',9500000,186,'2.5 L'],
 [25,'Toyota RAV4 XA50',2021,'komfort',9800000,188,'2.5 L'],
 [26,'Mazda 6 GJ',2021,'komfort',8500000,190,'2.5 L'],
 [27,'Skoda Octavia A8',2021,'komfort',7000000,184,'1.4 TSI'],
 [28,'Hyundai Santa Fe TM',2021,'komfort',10000000,186,'2.5 L'],
 [29,'Haval Jolion',2022,'komfort',6000000,180,'1.5 T'],
 [30,'Changan CS55 Plus',2023,'komfort',6500000,182,'1.5 T'],
 [31,'Toyota Camry 70',2019,'biznes',13000000,210,'2.5 L'],
 [33,'Lexus ES 250',2020,'biznes',16000000,215,'2.5 L'],
 [34,'Mercedes-Benz E-Class W213',2018,'biznes',20000000,225,'2.0 L'],
 [35,'BMW 5 Series G30',2018,'biznes',21000000,228,'2.0 L'],
 [36,'Audi A6 C8',2019,'biznes',22000000,230,'2.0 L'],
 [37,'Lexus RX 350',2019,'biznes',23000000,215,'3.5 L'],
 [38,'Toyota Land Cruiser Prado 150',2019,'biznes',19000000,200,'2.8 D'],
 [39,'Toyota Land Cruiser 200',2018,'biznes',25000000,205,'4.5 D'],
 [40,'Hyundai Palisade',2020,'biznes',17000000,202,'3.5 L'],
 [41,'BMW M3 G80',2021,'sport',45000000,270,'3.0 T'],
 [42,'BMW M4 G82',2021,'sport',47000000,272,'3.0 T'],
 [43,'BMW M5 F90',2021,'sport',52000000,278,'4.4 T'],
 [44,'Mercedes-AMG C63 S W205',2020,'sport',40000000,265,'4.0 T'],
 [45,'Audi RS6 C8',2021,'sport',55000000,280,'4.0 T'],
 [46,'Ford Mustang GT S550',2020,'sport',30000000,250,'5.0 L'],
 [47,'Chevrolet Camaro SS',2020,'sport',32000000,250,'6.2 L'],
 [48,'Nissan GT-R R35',2020,'sport',58000000,282,'3.8 T'],
 [49,'Toyota GR Supra A90',2021,'sport',35000000,250,'3.0 T'],
 [50,'Porsche 911 Carrera 992',2021,'sport',60000000,285,'3.0 T'],
]

export const idAvtopark=n=>'avto-'+String(n).padStart(2,'0')
export const modeloAvtopark=n=>'avto'+String(n).padStart(2,'0')

export const AVTOPARK=Object.freeze(LISTA.map(([n,nombre,anio,clase,precio,velocidadMaxKmh,motor])=>Object.freeze({
 n,id:idAvtopark(n),modelo:modeloAvtopark(n),nombre,anio,clase,precio,velocidadMaxKmh,motor,
})))

export const AVTOPARK_POR_ID=new Map(AVTOPARK.map(a=>[a.id,a]))
export const NUMERO_DUENO=32

// 31.12 04:22 владелец: в продаже и в трафике только эти 25 машин (плюс личная машина владельца №32).
// Остальные сняты с продажи и из трафика; файлы моделей и архивы не удаляются.
// Уже купленные снятые машины остаются у владельцев: гараж ищет их в полном каталоге.
export const AVTOPARK_RAZRESHENY=Object.freeze([1,2,3,5,7,12,15,16,18,20,22,31,33,34,35,36,37,38,39,40,41,44,46,48,50])
const RAZRESHENY=new Set(AVTOPARK_RAZRESHENY)
export function avtoparkRazreshen(nOrId){
 if(typeof nOrId==='number')return RAZRESHENY.has(nOrId)
 if(typeof nOrId!=='string')return false
 const m=/^avto-?(\d+)$/.exec(nOrId)
 return !!m&&RAZRESHENY.has(Number(m[1]))
}

// Старые машины автосалона и ERTIS: класс для замены при снятии с продажи.
export const CLASE_ANTIGUOS=Object.freeze({
 dealer_used_nexia_15:'bich',
 dealer_cobalt_15:'norm',
 dealer_sonata_20:'komfort',
 dealer_k5_25:'komfort',
 dealer_camry_25:'biznes',
 dealer_camry_35:'biznes',
 dealer_ertis_16_aqsu:'bich',
 dealer_ertis_02_saryarqa:'norm',
 dealer_ertis_03_alatau:'komfort',
 dealer_ertis_17_sunkar:'biznes',
})
export const ERTIS_EN_VENTA=Object.freeze(['dealer_ertis_16_aqsu','dealer_ertis_02_saryarqa','dealer_ertis_03_alatau','dealer_ertis_17_sunkar'])
export const ANTIGUOS_6=Object.freeze(['dealer_cobalt_15','dealer_sonata_20','dealer_k5_25','dealer_camry_25','dealer_camry_35','dealer_used_nexia_15'])
