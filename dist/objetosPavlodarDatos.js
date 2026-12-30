// Объекты Павлодара по реальным адресам: автосалон, агентство недвижимости, банки, АЗС, магазины еды, ТЦ, грузовая площадка, заводы и склады.
// Только данные для механик. Метки на карте здесь не регистрируются.
// Координаты: x на восток, z на юг, метры. heading как у машин: вперёд (sin a, −cos a).
// Источник координат и адресов: OpenStreetMap, © участники OpenStreetMap, ODbL 1.0.
export const OBJETOS_PAVLODAR=[
 {
  "id": "autodealer-aster",
  "type": "autodealer",
  "nombre": "Автосалон Aster.kz",
  "direccion": "ул. Торговая, 1",
  "palabrasClave": [
   "автосалон",
   "машины",
   "купить машину",
   "aster",
   "астер",
   "мультибрендовый",
   "chevrolet",
   "шевроле",
   "hyundai",
   "хендай",
   "kia",
   "киа",
   "toyota",
   "тойота",
   "авто"
  ],
  "x": 39005.3,
  "z": 37341.6,
  "heading": -1.6025,
  "lat": 52.3083807,
  "lon": 76.9267933,
  "building": {
   "gameId": 2069710679,
   "osm": 169710679
  },
  "sign": {
   "x": 39004.0,
   "z": 37344.2,
   "heading": 1.5391
  },
  "vehiclePoint": {
   "x": 38980.07,
   "z": 37402.25,
   "heading": -0.6571,
   "street": "Проезд",
   "distance": 65.7,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 2825.8,
  "lot": {
   "center": {
    "x": 39014.0,
    "z": 37340.0
   },
   "width": 29.0,
   "length": 12.5,
   "heading": 1.5388,
   "polygon": [
    [
     39007.29,
     37325.71
    ],
    [
     39008.22,
     37354.69
    ],
    [
     39020.71,
     37354.29
    ],
    [
     39019.78,
     37325.31
    ]
   ],
   "exit": {
    "x": 38980.07,
    "z": 37402.25,
    "heading": -0.6571,
    "street": "Проезд"
   }
  }
 },
 {
  "id": "real-estate-avangard",
  "type": "real_estate_agent",
  "nombre": "Агентство недвижимости",
  "direccion": "ул. Академика Сатпаева, 136",
  "palabrasClave": [
   "недвижимость",
   "агентство",
   "квартира",
   "аренда",
   "риелтор",
   "avangard"
  ],
  "building": {
   "gameId": 2086593118,
   "osm": 786593118
  },
  "approximate": true,
  "x": 39959.6,
  "z": 40153.6,
  "heading": -1.6235,
  "lat": 52.2831202,
  "lon": 76.9408067,
  "distanceFromSpawn": 171.2,
  "sign": {
   "x": 39959.8,
   "z": 40156.8,
   "heading": 1.515
  },
  "vehiclePoint": {
   "x": 39984.7,
   "z": 40152.0,
   "heading": -0.0619,
   "street": "улица Академика Сатпаева",
   "distance": 25.1,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "bank-vtb-city-centre",
  "type": "bank",
  "nombre": "Большой банк",
  "direccion": "ул. Академика Сатпаева, 130",
  "palabrasClave": [
   "банк",
   "втб",
   "большой банк"
  ],
  "x": 39936.9,
  "z": 40081.9,
  "heading": 3.0883,
  "lat": 52.2837647,
  "lon": 76.940473,
  "building": {
   "gameId": 2005206128,
   "osm": 705206128
  },
  "sign": {
   "x": 39934.0,
   "z": 40076.0,
   "heading": -0.0533
  },
  "vehiclePoint": {
   "x": 39956.2,
   "z": 40080.5,
   "heading": 3.0719,
   "street": "Проезд",
   "distance": 19.3,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": {
   "group": "misiones",
   "nombre": "ВТБ Банк",
   "x": 39959.2,
   "z": 40075.7,
   "distance": 23.1
  },
  "distanceFromSpawn": 113.4
 },
 {
  "id": "bank-jusan-pobedy",
  "type": "bank",
  "nombre": "Свой банк",
  "direccion": "Площадь Победы, 5",
  "palabrasClave": [
   "банк",
   "jusan",
   "жусан",
   "свой банк"
  ],
  "x": 40228.3,
  "z": 39737.7,
  "heading": -0.0739,
  "lat": 52.286856,
  "lon": 76.9447521,
  "building": {
   "gameId": 2055293029,
   "osm": 355293029
  },
  "sign": {
   "x": 40225.1,
   "z": 39738.0,
   "heading": 3.0677
  },
  "vehiclePoint": {
   "x": 40229.5,
   "z": 39754.7,
   "heading": -1.6425,
   "street": "улица Каирбаева",
   "distance": 17.0,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 338.7
 },
 {
  "id": "bank-bcc-satpaeva",
  "type": "bank",
  "nombre": "Центральный кредит",
  "direccion": "ул. Академика Сатпаева, 156/1",
  "palabrasClave": [
   "банк",
   "центркредит",
   "bcc",
   "центральный кредит"
  ],
  "x": 39943.0,
  "z": 40408.5,
  "heading": -0.044,
  "lat": 52.2808304,
  "lon": 76.9405624,
  "building": {
   "gameId": 2010537340,
   "osm": 1210537340
  },
  "sign": {
   "x": 39939.8,
   "z": 40408.6,
   "heading": 3.0976
  },
  "vehiclePoint": {
   "x": 39943.5,
   "z": 40416.1,
   "heading": -1.6459,
   "street": "улица Естая",
   "distance": 7.6,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 425.2
 },
 {
  "id": "bank-halyk-estaya",
  "type": "bank",
  "nombre": "Не народный банк",
  "direccion": "ул. Естая, 40",
  "palabrasClave": [
   "банк",
   "halyk",
   "халык",
   "не народный банк"
  ],
  "x": 40225.4,
  "z": 40359.6,
  "heading": 3.0811,
  "lat": 52.2812697,
  "lon": 76.9447103,
  "building": {
   "gameId": 2033043082,
   "osm": 333043082
  },
  "sign": {
   "x": 40228.6,
   "z": 40359.4,
   "heading": -0.0605
  },
  "vehiclePoint": {
   "x": 40224.9,
   "z": 40350.5,
   "heading": 1.5137,
   "street": "Проезд",
   "distance": 9.1,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 436.0
 },
 {
  "id": "bank-forte-lermontova",
  "type": "bank",
  "nombre": "Крепкий банк",
  "direccion": "ул. Лермонтова, 46",
  "palabrasClave": [
   "банк",
   "forte",
   "форте",
   "крепкий банк"
  ],
  "x": 40038.0,
  "z": 39291.8,
  "heading": 3.0747,
  "lat": 52.2908618,
  "lon": 76.9419581,
  "building": {
   "gameId": 2055255561,
   "osm": 355255561
  },
  "sign": {
   "x": 40041.2,
   "z": 39291.6,
   "heading": -0.0669
  },
  "vehiclePoint": {
   "x": 40037.3,
   "z": 39285.7,
   "heading": 1.4636,
   "street": "Проезд",
   "distance": 6.2,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 696.3
 },
 {
  "id": "bank-bereke-lermontova",
  "type": "bank",
  "nombre": "Банк достатка",
  "direccion": "ул. Лермонтова, 53/1",
  "palabrasClave": [
   "банк",
   "bereke",
   "береке",
   "достаток"
  ],
  "x": 40545.7,
  "z": 39338.4,
  "heading": -2.6769,
  "lat": 52.2904431,
  "lon": 76.9494127,
  "building": {
   "gameId": 2055287767,
   "osm": 355287767
  },
  "sign": {
   "x": 40545.7,
   "z": 39338.4,
   "heading": 0.4647
  },
  "vehiclePoint": {
   "x": 40545.4,
   "z": 39333.6,
   "heading": 1.5093,
   "street": "Проезд",
   "distance": 4.8,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 848.2
 },
 {
  "id": "bank-kaspi-lunacharskogo",
  "type": "bank",
  "nombre": "Кредит банк",
  "direccion": "ул. Луначарского, 9",
  "palabrasClave": [
   "банк",
   "kaspi",
   "каспи",
   "кредит банк"
  ],
  "x": 39944.8,
  "z": 40849.2,
  "heading": 3.0643,
  "lat": 52.2768718,
  "lon": 76.9405899,
  "building": {
   "gameId": 2052651626,
   "osm": 352651626
  },
  "sign": {
   "x": 39948.0,
   "z": 40848.9,
   "heading": -0.0773
  },
  "vehiclePoint": {
   "x": 39944.1,
   "z": 40835.6,
   "heading": 1.5154,
   "street": "улица Луначарского",
   "distance": 13.6,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 863.9
 },
 {
  "id": "bank-freedom-bekturova",
  "type": "bank",
  "nombre": "Вольный банк",
  "direccion": "ул. Академика Бектурова, 50/1",
  "palabrasClave": [
   "банк",
   "freedom",
   "фридом",
   "вольный банк"
  ],
  "x": 40353.6,
  "z": 39345.4,
  "heading": 3.0863,
  "lat": 52.2903802,
  "lon": 76.9465931,
  "building": {
   "gameId": 2055293053,
   "osm": 355293053
  },
  "sign": {
   "x": 40356.8,
   "z": 39345.2,
   "heading": -0.0553
  },
  "vehiclePoint": {
   "x": 40338.9,
   "z": 39350.4,
   "heading": -0.0298,
   "street": "Проезд",
   "distance": 15.6,
   "mainNetwork": true
  },
  "approximate": false,
  "existing": null,
  "distanceFromSpawn": 733.1
 },
 {
  "id": "fuel-krivenko-23-5",
  "type": "fuel_station",
  "nombre": "АЗС на Кривенко",
  "direccion": "ул. Кривенко, 23/5",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2029928351,
   "osm": 529928351
  },
  "approximate": false,
  "x": 39848.5,
  "z": 40073.7,
  "heading": 1.5597,
  "lat": 52.2838379,
  "lon": 76.9391753,
  "distanceFromSpawn": 173.7,
  "sign": {
   "x": 39848.5,
   "z": 40070.5,
   "heading": -1.5839
  },
  "vehiclePoint": {
   "x": 39834.1,
   "z": 40074.5,
   "heading": -0.0582,
   "street": "улица Астана",
   "distance": 14.4,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 39844.2,
    "z": 40072.5
   },
   "length": 16,
   "width": 8,
   "heading": 0.0,
   "polygon": [
    [
     39840.2,
     40080.5
    ],
    [
     39840.2,
     40064.5
    ],
    [
     39848.2,
     40064.5
    ],
    [
     39848.2,
     40080.5
    ]
   ],
   "exit": {
    "x": 39834.0,
    "z": 40073.1,
    "street": "улица Астана",
    "heading": -0.0582
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-pegas-promzona",
  "type": "fuel_station",
  "nombre": "АЗС Pegas",
  "direccion": "Центральная промзона, 168/1",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2091471122,
   "osm": 391471122
  },
  "approximate": false,
  "x": 39042.5,
  "z": 37553.2,
  "heading": 0.8747,
  "lat": 52.3064799,
  "lon": 76.9273396,
  "distanceFromSpawn": 2615.0,
  "sign": {
   "x": 39040.4,
   "z": 37550.7,
   "heading": -2.2667
  },
  "vehiclePoint": {
   "x": 39053.0,
   "z": 37544.0,
   "heading": 2.4209,
   "street": "Проезд",
   "distance": 13.9,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 39057.2,
    "z": 37562.4
   },
   "length": 16,
   "width": 8,
   "heading": -0.7854,
   "polygon": [
    [
     39060.0,
     37570.9
    ],
    [
     39048.7,
     37559.6
    ],
    [
     39054.4,
     37553.9
    ],
    [
     39065.7,
     37565.3
    ]
   ],
   "exit": {
    "x": 39063.9,
    "z": 37556.5,
    "street": "Проезд",
    "heading": 2.4209
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-rk-oil-promzona",
  "type": "fuel_station",
  "nombre": "АЗС РК Ойл",
  "direccion": "Центральная промзона, 168/1",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2032002155,
   "osm": 532002155
  },
  "approximate": true,
  "x": 39073.3,
  "z": 37463.8,
  "heading": 1.1077,
  "lat": 52.307283,
  "lon": 76.9277919,
  "distanceFromSpawn": 2687.6,
  "sign": {
   "x": 39071.9,
   "z": 37460.9,
   "heading": -2.0303
  },
  "vehiclePoint": {
   "x": 39074.5,
   "z": 37470.7,
   "heading": -1.7423,
   "street": "Проезд",
   "distance": 7.0,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 39089.6,
    "z": 37456.2
   },
   "length": 16,
   "width": 8,
   "heading": 1.2,
   "polygon": [
    [
     39080.7,
     37455.3
    ],
    [
     39095.6,
     37449.5
    ],
    [
     39098.5,
     37457.0
    ],
    [
     39083.6,
     37462.8
    ]
   ],
   "exit": {
    "x": 39091.6,
    "z": 37467.7,
    "street": "Проезд",
    "heading": -1.7423
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-mashkhur-386",
  "type": "fuel_station",
  "nombre": "АЗС на Машхура Жусупа",
  "direccion": "ул. Машхур Жусупа, 386/1",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2086273883,
   "osm": 786273883
  },
  "approximate": false,
  "x": 40899.3,
  "z": 42543.1,
  "heading": 0.0906,
  "lat": 52.261655,
  "lon": 76.9546058,
  "distanceFromSpawn": 2710.0,
  "sign": {
   "x": 40896.1,
   "z": 42542.8,
   "heading": -3.0504
  },
  "vehiclePoint": {
   "x": 40889.9,
   "z": 42543.7,
   "heading": -0.0689,
   "street": "улица Машхура Жусупа",
   "distance": 9.4,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 40907.4,
    "z": 42542.2
   },
   "length": 16,
   "width": 8,
   "heading": 0.7854,
   "polygon": [
    [
     40898.9,
     42545.1
    ],
    [
     40910.2,
     42533.8
    ],
    [
     40915.9,
     42539.4
    ],
    [
     40904.6,
     42550.7
    ]
   ],
   "exit": {
    "x": 40889.9,
    "z": 42543.4,
    "street": "улица Машхура Жусупа",
    "heading": -0.0689
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-torgovaya",
  "type": "fuel_station",
  "nombre": "АЗС на Торговой",
  "direccion": "ул. Торговая, 6а",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2005835311,
   "osm": 1505835311
  },
  "approximate": true,
  "x": 39152.3,
  "z": 37216.6,
  "heading": 0.383,
  "lat": 52.3095036,
  "lon": 76.9289519,
  "distanceFromSpawn": 2896.9,
  "sign": {
   "x": 39149.3,
   "z": 37215.4,
   "heading": -2.7599
  },
  "vehiclePoint": {
   "x": 39145.3,
   "z": 37215.0,
   "heading": 0.2269,
   "street": "Проезд",
   "distance": 7.2,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 39159.6,
    "z": 37220.9
   },
   "length": 16,
   "width": 8,
   "heading": 1.5708,
   "polygon": [
    [
     39151.6,
     37216.9
    ],
    [
     39167.6,
     37216.9
    ],
    [
     39167.6,
     37224.9
    ],
    [
     39151.6,
     37224.9
    ]
   ],
   "exit": {
    "x": 39144.8,
    "z": 37216.9,
    "street": "Проезд",
    "heading": 0.2577
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-qazaq-oil-kamzina",
  "type": "fuel_station",
  "nombre": "АЗС Qazaq Oil",
  "direccion": "ул. Камзина, 53",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2090842475,
   "osm": 390842475
  },
  "approximate": true,
  "x": 42888.6,
  "z": 40796.4,
  "heading": -1.6386,
  "lat": 52.2773458,
  "lon": 76.9838176,
  "distanceFromSpawn": 3000.8,
  "sign": {
   "x": 42888.8,
   "z": 40799.6,
   "heading": 1.5008
  },
  "vehiclePoint": {
   "x": 42891.6,
   "z": 40792.1,
   "heading": 2.1748,
   "street": "Проезд",
   "distance": 5.3,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 42879.9,
    "z": 40779.9
   },
   "length": 16,
   "width": 8,
   "heading": 1.5708,
   "polygon": [
    [
     42871.9,
     40775.9
    ],
    [
     42887.9,
     40775.9
    ],
    [
     42887.9,
     40783.9
    ],
    [
     42871.9,
     40783.9
    ]
   ],
   "exit": {
    "x": 42879.6,
    "z": 40788.6,
    "street": "Проезд",
    "heading": 1.6032
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-gelios-bayan",
  "type": "fuel_station",
  "nombre": "АЗС Гелиос",
  "direccion": "ул. Баян батыр, 30",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2031975151,
   "osm": 531975151
  },
  "approximate": true,
  "x": 38861.7,
  "z": 37074.2,
  "heading": 1.7749,
  "lat": 52.3107828,
  "lon": 76.9246846,
  "distanceFromSpawn": 3127.0,
  "sign": {
   "x": 38862.3,
   "z": 37071.1,
   "heading": -1.3663
  },
  "vehiclePoint": {
   "x": 38854.1,
   "z": 37080.7,
   "heading": -0.7061,
   "street": "Проезд",
   "distance": 10.0,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 38874.8,
    "z": 37065.0
   },
   "length": 16,
   "width": 8,
   "heading": 0.7854,
   "polygon": [
    [
     38866.4,
     37067.8
    ],
    [
     38877.7,
     37056.5
    ],
    [
     38883.3,
     37062.1
    ],
    [
     38872.0,
     37073.4
    ]
   ],
   "exit": {
    "x": 38874.5,
    "z": 37040.9,
    "street": "Проезд",
    "heading": 1.5581
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-satpaeva-285",
  "type": "fuel_station",
  "nombre": "АЗС на Сатпаева",
  "direccion": "ул. Академика Сатпаева, 285/1",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2081584461,
   "osm": 781584461
  },
  "approximate": false,
  "x": 40493.7,
  "z": 43091.1,
  "heading": 2.3094,
  "lat": 52.2567323,
  "lon": 76.9486497,
  "distanceFromSpawn": 3143.3,
  "sign": {
   "x": 40495.9,
   "z": 43088.7,
   "heading": -0.8336
  },
  "vehiclePoint": {
   "x": 40487.1,
   "z": 43083.3,
   "heading": -2.2762,
   "street": "Проезд",
   "distance": 10.2,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 40498.8,
    "z": 43126.5
   },
   "length": 16,
   "width": 8,
   "heading": -0.7854,
   "polygon": [
    [
     40501.6,
     43135.0
    ],
    [
     40490.3,
     43123.7
    ],
    [
     40496.0,
     43118.1
    ],
    [
     40507.3,
     43129.4
    ]
   ],
   "exit": {
    "x": 40488.2,
    "z": 43134.9,
    "street": "улица Академика Сатпаева",
    "heading": 2.4786
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-monolit-tsiolkovskogo",
  "type": "fuel_station",
  "nombre": "АЗС Монолит",
  "direccion": "ул. Циолковского, 24/2",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2066367599,
   "osm": 1566367599
  },
  "approximate": true,
  "x": 42959.5,
  "z": 41489.8,
  "heading": -0.2215,
  "lat": 52.271117,
  "lon": 76.9848588,
  "distanceFromSpawn": 3320.1,
  "sign": {
   "x": 42956.4,
   "z": 41490.5,
   "heading": 2.9189
  },
  "vehiclePoint": {
   "x": 42957.4,
   "z": 41481.4,
   "heading": 1.3222,
   "street": "Проезд",
   "distance": 8.7,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 42976.5,
    "z": 41484.2
   },
   "length": 16,
   "width": 8,
   "heading": 0.7854,
   "polygon": [
    [
     42968.1,
     41487.0
    ],
    [
     42979.4,
     41475.7
    ],
    [
     42985.0,
     41481.3
    ],
    [
     42973.7,
     41492.7
    ]
   ],
   "exit": {
    "x": 42969.0,
    "z": 41477.5,
    "street": "Проезд",
    "heading": 0.7231
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-monolit-promzona",
  "type": "fuel_station",
  "nombre": "АЗС Монолит",
  "direccion": "Северная промзона, 85",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2031975147,
   "osm": 531975147
  },
  "approximate": false,
  "x": 38501.6,
  "z": 36757.9,
  "heading": 0.9449,
  "lat": 52.3136241,
  "lon": 76.9193967,
  "distanceFromSpawn": 3559.4,
  "sign": {
   "x": 38499.7,
   "z": 36755.3,
   "heading": -2.1983
  },
  "vehiclePoint": {
   "x": 38488.4,
   "z": 36767.7,
   "heading": -0.6401,
   "street": "Омск - Павлодар",
   "distance": 16.5,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 38502.3,
    "z": 36764.1
   },
   "length": 16,
   "width": 8,
   "heading": -0.7854,
   "polygon": [
    [
     38505.1,
     36772.6
    ],
    [
     38493.8,
     36761.3
    ],
    [
     38499.4,
     36755.6
    ],
    [
     38510.7,
     36766.9
    ]
   ],
   "exit": {
    "x": 38491.6,
    "z": 36772.0,
    "street": "Омск - Павлодар",
    "heading": -0.6401
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-bip-sever",
  "type": "fuel_station",
  "nombre": "АЗС BIP",
  "direccion": "Проезд А, 1",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2091471115,
   "osm": 391471115
  },
  "approximate": true,
  "x": 38414.0,
  "z": 36653.6,
  "heading": 0.9412,
  "lat": 52.3145611,
  "lon": 76.9181104,
  "distanceFromSpawn": 3691.0,
  "sign": {
   "x": 38412.1,
   "z": 36651.0,
   "heading": -2.1983
  },
  "vehiclePoint": {
   "x": 38407.2,
   "z": 36658.7,
   "heading": -0.6401,
   "street": "Омск - Павлодар",
   "distance": 8.5,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 38411.9,
    "z": 36639.6
   },
   "length": 16,
   "width": 8,
   "heading": 0.7854,
   "polygon": [
    [
     38403.5,
     36642.4
    ],
    [
     38414.8,
     36631.1
    ],
    [
     38420.4,
     36636.7
    ],
    [
     38409.1,
     36648.0
    ]
   ],
   "exit": {
    "x": 38399.7,
    "z": 36648.7,
    "street": "Омск - Павлодар",
    "heading": -0.6401
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "fuel-gelios-nazarbayeva",
  "type": "fuel_station",
  "nombre": "АЗС Гелиос",
  "direccion": "Нурсултана Назарбаева пр., 231а",
  "palabrasClave": [
   "азс",
   "заправка",
   "бензин",
   "топливо"
  ],
  "building": {
   "gameId": 2029206865,
   "osm": 529206865
  },
  "approximate": false,
  "x": 42379.5,
  "z": 43861.1,
  "heading": 0.8709,
  "lat": 52.2498153,
  "lon": 76.9763418,
  "distanceFromSpawn": 4547.0,
  "sign": {
   "x": 42377.4,
   "z": 43858.6,
   "heading": -2.2666
  },
  "vehiclePoint": {
   "x": 42375.9,
   "z": 43864.5,
   "heading": -0.756,
   "street": "Проезд",
   "distance": 5.0,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 42377.3,
    "z": 43839.1
   },
   "length": 16,
   "width": 8,
   "heading": 0.7854,
   "polygon": [
    [
     42368.8,
     43841.9
    ],
    [
     42380.2,
     43830.6
    ],
    [
     42385.8,
     43836.2
    ],
    [
     42374.5,
     43847.5
    ]
   ],
   "exit": {
    "x": 42383.0,
    "z": 43845.4,
    "street": "Проезд",
    "heading": -2.2961
   },
   "description": "Площадка у АЗС для подъезда машины."
  },
  "existing": null
 },
 {
  "id": "food-small-satpaeva-47",
  "type": "food_shop",
  "nombre": "Small",
  "direccion": "ул. Академика Сатпаева, 47",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "small"
  ],
  "building": {
   "gameId": 2055293039,
   "osm": 9504445871
  },
  "approximate": false,
  "x": 39996.2,
  "z": 39709.9,
  "heading": -1.6485,
  "lat": 52.287106,
  "lon": 76.9413442,
  "distanceFromSpawn": 277.1,
  "sign": {
   "x": 39996.5,
   "z": 39713.1,
   "heading": 1.4903
  },
  "vehiclePoint": {
   "x": 40004.8,
   "z": 39709.3,
   "heading": 3.0686,
   "street": "Проезд",
   "distance": 8.6,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-small-margulana-113",
  "type": "food_shop",
  "nombre": "Small",
  "direccion": "ул. Академика Маргулана, 113",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "small"
  ],
  "building": {
   "gameId": 2097043224,
   "osm": 9504445836
  },
  "approximate": false,
  "x": 40173.6,
  "z": 40440.9,
  "heading": 1.564,
  "lat": 52.2805393,
  "lon": 76.9439492,
  "distanceFromSpawn": 486.3,
  "sign": {
   "x": 40173.6,
   "z": 40437.7,
   "heading": -1.5777
  },
  "vehiclePoint": {
   "x": 40154.2,
   "z": 40443.6,
   "heading": 3.0009,
   "street": "улица Академика Маргулана",
   "distance": 19.6,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-madiyar-bekturova-75",
  "type": "food_shop",
  "nombre": "Мадияр",
  "direccion": "ул. Академик Бектұров, 75",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "мадияр"
  ],
  "building": {
   "gameId": 2065144961,
   "osm": 1211776333
  },
  "approximate": false,
  "x": 40443.7,
  "z": 39554.4,
  "heading": -1.5851,
  "lat": 52.2885029,
  "lon": 76.9479155,
  "distanceFromSpawn": 620.4,
  "sign": {
   "x": 40443.7,
   "z": 39557.6,
   "heading": 1.5586
  },
  "vehiclePoint": {
   "x": 40451.5,
   "z": 39554.1,
   "heading": 3.0984,
   "street": "Проезд",
   "distance": 7.8,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-inmart-krivenko-49",
  "type": "food_shop",
  "nombre": "Inmart",
  "direccion": "ул. Кривенко, 49",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "inmart"
  ],
  "building": {
   "gameId": 2085686258,
   "osm": 13072721699
  },
  "approximate": false,
  "x": 40658.1,
  "z": 39982.4,
  "heading": -0.4255,
  "lat": 52.2846581,
  "lon": 76.9510639,
  "distanceFromSpawn": 659.1,
  "sign": {
   "x": 40655.2,
   "z": 39983.7,
   "heading": 2.7122
  },
  "vehiclePoint": {
   "x": 40658.1,
   "z": 39988.6,
   "heading": -1.5677,
   "street": "Проезд",
   "distance": 6.2,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-small-satpaeva-21",
  "type": "food_shop",
  "nombre": "Small",
  "direccion": "ул. Академика Сатпаева, 21",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "small"
  ],
  "building": {
   "gameId": 2055256706,
   "osm": 9504445872
  },
  "approximate": false,
  "x": 40059.4,
  "z": 39040.0,
  "heading": 3.0659,
  "lat": 52.2931238,
  "lon": 76.9422723,
  "distanceFromSpawn": 948.9,
  "sign": {
   "x": 40062.6,
   "z": 39039.8,
   "heading": -0.0701
  },
  "vehiclePoint": {
   "x": 40059.0,
   "z": 39033.8,
   "heading": 1.5072,
   "street": "Проезд",
   "distance": 6.2,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-rubikom-miras",
  "type": "food_shop",
  "nombre": "Рубиком",
  "direccion": "ул. Абая, 150",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "рубиком"
  ],
  "building": {
   "gameId": 2070431925,
   "osm": 3939671405
  },
  "approximate": false,
  "x": 40878.1,
  "z": 40505.8,
  "heading": 3.0972,
  "lat": 52.2799563,
  "lon": 76.9542945,
  "distanceFromSpawn": 1020.8,
  "sign": {
   "x": 40881.3,
   "z": 40505.7,
   "heading": -0.0438
  },
  "vehiclePoint": {
   "x": 40877.9,
   "z": 40499.7,
   "heading": -1.6076,
   "street": "Проезд",
   "distance": 6.1,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-ekler-satpaeva-174",
  "type": "food_shop",
  "nombre": "Ekler",
  "direccion": "ул. Академика Сатпаева, 174/3",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "ekler"
  ],
  "building": {
   "gameId": 2086593101,
   "osm": 786593101
  },
  "approximate": false,
  "x": 40012.2,
  "z": 40777.9,
  "heading": -1.6029,
  "lat": 52.277512,
  "lon": 76.9415792,
  "distanceFromSpawn": 791.0,
  "sign": {
   "x": 40012.3,
   "z": 40781.1,
   "heading": 1.5402
  },
  "vehiclePoint": {
   "x": 40026.6,
   "z": 40777.2,
   "heading": -0.0491,
   "street": "улица Академика Сатпаева",
   "distance": 14.4,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-small-gorkogo-29",
  "type": "food_shop",
  "nombre": "Small",
  "direccion": "ул. Максима Горького, 29/4",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "small"
  ],
  "building": {
   "gameId": 2085841905,
   "osm": 785841905
  },
  "approximate": false,
  "x": 40357.0,
  "z": 41483.8,
  "heading": -0.0756,
  "lat": 52.2711709,
  "lon": 76.9466424,
  "distanceFromSpawn": 1539.0,
  "sign": {
   "x": 40353.8,
   "z": 41484.0,
   "heading": 3.068
  },
  "vehiclePoint": {
   "x": 40371.8,
   "z": 41482.8,
   "heading": 3.075,
   "street": "улица Генерала Дюсенова",
   "distance": 14.9,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-small-mira-48",
  "type": "food_shop",
  "nombre": "Small",
  "direccion": "ул. Мира, 48",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "small"
  ],
  "building": {
   "gameId": 2055320525,
   "osm": 9504445868
  },
  "approximate": false,
  "x": 40695.3,
  "z": 38452.8,
  "heading": -1.7366,
  "lat": 52.2983987,
  "lon": 76.9516101,
  "distanceFromSpawn": 1684.8,
  "sign": {
   "x": 40695.8,
   "z": 38456.0,
   "heading": 1.4085
  },
  "vehiclePoint": {
   "x": 40701.1,
   "z": 38457.4,
   "heading": 0.3222,
   "street": "Проезд",
   "distance": 7.3,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-inmart-lermontova-106",
  "type": "food_shop",
  "nombre": "Inmart",
  "direccion": "ул. Лермонтова, 106",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "inmart"
  ],
  "building": {
   "gameId": 2039717783,
   "osm": 13769751544
  },
  "approximate": false,
  "x": 41486.1,
  "z": 39192.8,
  "heading": 3.0767,
  "lat": 52.2917512,
  "lon": 76.9632226,
  "distanceFromSpawn": 1685.9,
  "sign": {
   "x": 41489.3,
   "z": 39192.6,
   "heading": -0.0619
  },
  "vehiclePoint": {
   "x": 41485.5,
   "z": 39185.3,
   "heading": -1.6541,
   "street": "Проезд",
   "distance": 7.6,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-small-kataeva-51",
  "type": "food_shop",
  "nombre": "Small",
  "direccion": "ул. Катаева, 51",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "small"
  ],
  "building": {
   "gameId": 2039315278,
   "osm": 339315278
  },
  "approximate": false,
  "x": 42316.7,
  "z": 41050.1,
  "heading": -0.8583,
  "lat": 52.2750668,
  "lon": 76.9754196,
  "distanceFromSpawn": 2549.9,
  "sign": {
   "x": 42314.6,
   "z": 41052.5,
   "heading": 2.2849
  },
  "vehiclePoint": {
   "x": 42337.1,
   "z": 41049.2,
   "heading": -0.0424,
   "street": "Проезд",
   "distance": 20.5,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "food-greenwich-kamzina",
  "type": "food_shop",
  "nombre": "Greenwich",
  "direccion": "ул. Камзина, 67/1",
  "palabrasClave": [
   "еда",
   "магазин",
   "продукты",
   "супермаркет",
   "greenwich"
  ],
  "building": {
   "gameId": 2023431775,
   "osm": 323431775
  },
  "approximate": false,
  "x": 43241.3,
  "z": 40968.1,
  "heading": 1.5127,
  "lat": 52.2758034,
  "lon": 76.9889969,
  "distanceFromSpawn": 3387.5,
  "sign": {
   "x": 43241.1,
   "z": 40964.9,
   "heading": -1.6293
  },
  "vehiclePoint": {
   "x": 43232.5,
   "z": 40968.7,
   "heading": -0.0633,
   "street": "Проезд",
   "distance": 8.9,
   "mainNetwork": true
  },
  "existing": null
 },
 {
  "id": "mall-city-centre",
  "type": "mall",
  "nombre": "City Centre",
  "direccion": "ул. Академика Сатпаева, 130",
  "palabrasClave": [
   "тц",
   "торговый центр",
   "грузчик",
   "продавец",
   "city centre"
  ],
  "building": {
   "gameId": 2005206128,
   "osm": 705206128
  },
  "approximate": true,
  "x": 39940.0,
  "z": 40068.0,
  "heading": -2.0831,
  "lat": 52.2838891,
  "lon": 76.9405189,
  "distanceFromSpawn": 100.2,
  "sign": {
   "x": 39941.6,
   "z": 40070.8,
   "heading": 1.0585
  },
  "vehiclePoint": {
   "x": 39955.2,
   "z": 40066.9,
   "heading": 3.0719,
   "street": "Проезд",
   "distance": 15.2,
   "mainNetwork": true
  },
  "loaderFrom": {
   "x": 39884.7,
   "z": 40076.4,
   "heading": 1.8041,
   "description": "Откуда грузчик берёт коробку, снаружи вдоль фасада."
  },
  "loaderTo": {
   "x": 39889.3,
   "z": 40116.0,
   "heading": 0.627,
   "description": "Куда грузчик несёт коробку: первое место из loaderTargets."
  },
  "sellerCounter": {
   "x": 39940.0,
   "z": 40068.0,
   "heading": -2.0831,
   "description": "Прилавок продавца у входа, снаружи здания."
  },
  "existing": {
   "group": "misiones",
   "nombre": "City Centre",
   "x": 39957.8,
   "z": 40055.5,
   "distance": 21.7
  },
  "loaderTargets": [
   {
    "x": 39889.3,
    "z": 40116.0,
    "heading": 0.627,
    "distance": 42.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 39897.3,
    "z": 40115.5,
    "heading": 0.4541,
    "distance": 50.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 39905.3,
    "z": 40115.0,
    "heading": 0.24,
    "distance": 58.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   }
  ]
 },
 {
  "id": "mall-tsum",
  "type": "mall",
  "nombre": "ЦУМ",
  "direccion": "ул. Академика Сатпаева, 63",
  "palabrasClave": [
   "тц",
   "торговый центр",
   "грузчик",
   "продавец",
   "цум"
  ],
  "building": {
   "gameId": 2033043091,
   "osm": 333043091
  },
  "approximate": true,
  "x": 40060.6,
  "z": 40200.6,
  "heading": -1.7779,
  "lat": 52.282698,
  "lon": 76.9422899,
  "distanceFromSpawn": 222.3,
  "sign": {
   "x": 40061.3,
   "z": 40203.7,
   "heading": 1.3622
  },
  "vehiclePoint": {
   "x": 40068.5,
   "z": 40194.8,
   "heading": 2.5086,
   "street": "Проезд",
   "distance": 9.7,
   "mainNetwork": true
  },
  "loaderFrom": {
   "x": 40028.6,
   "z": 40186.5,
   "heading": 2.7864,
   "description": "Откуда грузчик берёт коробку, снаружи вдоль северного фасада."
  },
  "loaderTo": {
   "x": 40013.5,
   "z": 40212.7,
   "heading": 1.2716,
   "description": "Куда грузчик несёт коробку: первое место из loaderTargets."
  },
  "sellerCounter": {
   "x": 40060.6,
   "z": 40200.6,
   "heading": -1.7779,
   "description": "Прилавок продавца у входа, снаружи здания."
  },
  "existing": {
   "group": "talleres",
   "nombre": "ЦУМ",
   "x": 40045.1,
   "z": 40178.1,
   "distance": 27.3
  },
  "loaderTargets": [
   {
    "x": 40013.5,
    "z": 40212.7,
    "heading": 1.2716,
    "distance": 42.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 40014.0,
    "z": 40220.7,
    "heading": 0.9716,
    "distance": 50.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 40014.6,
    "z": 40228.7,
    "heading": 0.7486,
    "distance": 58.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   }
  ]
 },
 {
  "id": "mall-novy-tsum",
  "type": "mall",
  "nombre": "Новый ЦУМ",
  "direccion": "ул. Академика Сатпаева, 63/1",
  "palabrasClave": [
   "тц",
   "торговый центр",
   "грузчик",
   "продавец",
   "новый цум"
  ],
  "building": {
   "gameId": 2003478866,
   "osm": 1203478866
  },
  "approximate": true,
  "x": 40084.1,
  "z": 40236.0,
  "heading": -1.9134,
  "lat": 52.28238,
  "lon": 76.942635,
  "distanceFromSpawn": 263.1,
  "sign": {
   "x": 40083.0,
   "z": 40233.0,
   "heading": 1.2275
  },
  "vehiclePoint": {
   "x": 40088.2,
   "z": 40235.4,
   "heading": 2.9998,
   "street": "Проезд",
   "distance": 4.2,
   "mainNetwork": true
  },
  "loaderFrom": {
   "x": 40084.2,
   "z": 40236.2,
   "heading": -1.9074,
   "description": "Откуда грузчик берёт коробку, снаружи вдоль фасада."
  },
  "loaderTo": {
   "x": 40082.3,
   "z": 40274.2,
   "heading": -0.8205,
   "description": "Куда грузчик несёт коробку: первое место из loaderTargets."
  },
  "sellerCounter": {
   "x": 40084.1,
   "z": 40236.0,
   "heading": -1.9134,
   "description": "Прилавок продавца у входа, снаружи здания."
  },
  "existing": {
   "group": "ropa",
   "nombre": "Новый ЦУМ",
   "x": 40084.7,
   "z": 40247.1,
   "distance": 11.1
  },
  "loaderTargets": [
   {
    "x": 40082.3,
    "z": 40274.2,
    "heading": -0.8205,
    "distance": 42.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 40074.4,
    "z": 40274.7,
    "heading": -0.6526,
    "distance": 50.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 40066.4,
    "z": 40275.2,
    "heading": -0.4367,
    "distance": 58.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   }
  ]
 },
 {
  "id": "mall-tulpar",
  "type": "mall",
  "nombre": "Тулпар",
  "direccion": "пр. Нурсултана Назарбаева, 30",
  "palabrasClave": [
   "тц",
   "торговый центр",
   "грузчик",
   "продавец",
   "тулпар"
  ],
  "building": {
   "gameId": 2069855909,
   "osm": 169855909
  },
  "approximate": true,
  "entrances": [
   {
    "x": 41647.8,
    "z": 40018.2,
    "osm": "11101853849"
   },
   {
    "x": 41675.4,
    "z": 39936.9,
    "osm": "2481219565"
   }
  ],
  "x": 41647.8,
  "z": 40021.7,
  "heading": -0.0015,
  "lat": 52.2843051,
  "lon": 76.9655971,
  "distanceFromSpawn": 1649.2,
  "sign": {
   "x": 41644.6,
   "z": 40021.7,
   "heading": 3.1401
  },
  "vehiclePoint": {
   "x": 41652.9,
   "z": 40027.5,
   "heading": -2.2949,
   "street": "Проезд",
   "distance": 7.7,
   "mainNetwork": true
  },
  "loaderFrom": {
   "x": 41647.9,
   "z": 40021.3,
   "heading": -0.0028,
   "description": "Откуда грузчик берёт коробку, снаружи вдоль фасада."
  },
  "loaderTo": {
   "x": 41675.6,
   "z": 39991.5,
   "heading": -0.6722,
   "description": "Куда грузчик несёт коробку: первое место из loaderTargets."
  },
  "sellerCounter": {
   "x": 41647.8,
   "z": 40021.7,
   "heading": -0.0015,
   "description": "Прилавок продавца у входа, снаружи здания."
  },
  "existing": null,
  "loaderTargets": [
   {
    "x": 41675.6,
    "z": 39991.5,
    "heading": -0.6722,
    "distance": 42.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 41676.6,
    "z": 39983.6,
    "heading": -0.816,
    "distance": 50.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 41674.6,
    "z": 39976.1,
    "heading": -0.9395,
    "distance": 58.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   }
  ]
 },
 {
  "id": "mall-batyr",
  "type": "mall",
  "nombre": "Батыр молл",
  "direccion": "ул. Камзина, 67/1",
  "palabrasClave": [
   "тц",
   "торговый центр",
   "грузчик",
   "продавец",
   "батыр молл"
  ],
  "building": {
   "gameId": 2039298150,
   "osm": 339298150
  },
  "approximate": true,
  "x": 43318.5,
  "z": 41124.5,
  "heading": 0.5296,
  "lat": 52.2743985,
  "lon": 76.9901305,
  "distanceFromSpawn": 3509.0,
  "sign": {
   "x": 43315.7,
   "z": 41122.9,
   "heading": -2.6112
  },
  "vehiclePoint": {
   "x": 43321.8,
   "z": 41131.5,
   "heading": -0.0204,
   "street": "Проезд",
   "distance": 7.8,
   "mainNetwork": true
  },
  "loaderFrom": {
   "x": 43318.5,
   "z": 41124.2,
   "heading": 0.5331,
   "description": "Откуда грузчик берёт коробку, снаружи вдоль фасада."
  },
  "loaderTo": {
   "x": 43314.5,
   "z": 41160.4,
   "heading": 0.3572,
   "description": "Куда грузчик несёт коробку: первое место из loaderTargets."
  },
  "sellerCounter": {
   "x": 43318.5,
   "z": 41124.5,
   "heading": 0.5296,
   "description": "Прилавок продавца у входа, снаружи здания."
  },
  "existing": null,
  "loaderTargets": [
   {
    "x": 43314.5,
    "z": 41160.4,
    "heading": 0.3572,
    "distance": 42.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 43310.4,
    "z": 41164.4,
    "heading": 0.3839,
    "distance": 50.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 43302.4,
    "z": 41164.8,
    "heading": 0.4608,
    "distance": 58.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   }
  ]
 },
 {
  "id": "mall-greenwich",
  "type": "mall",
  "nombre": "Greenwich",
  "direccion": "ул. Камзина, 67/1",
  "palabrasClave": [
   "тц",
   "торговый центр",
   "грузчик",
   "продавец",
   "greenwich"
  ],
  "building": {
   "gameId": 2023431775,
   "osm": 323431775
  },
  "approximate": true,
  "x": 43241.3,
  "z": 40957.6,
  "heading": 1.7433,
  "lat": 52.2758978,
  "lon": 76.9889969,
  "distanceFromSpawn": 3384.5,
  "sign": {
   "x": 43241.8,
   "z": 40954.4,
   "heading": -1.3988
  },
  "vehiclePoint": {
   "x": 43232.1,
   "z": 40957.1,
   "heading": 0.0008,
   "street": "Проезд",
   "distance": 9.2,
   "mainNetwork": true
  },
  "loaderFrom": {
   "x": 43241.0,
   "z": 40957.6,
   "heading": 1.7418,
   "description": "Откуда грузчик берёт коробку, снаружи вдоль фасада."
  },
  "loaderTo": {
   "x": 43243.5,
   "z": 40999.5,
   "heading": 0.901,
   "description": "Куда грузчик несёт коробку: первое место из loaderTargets."
  },
  "sellerCounter": {
   "x": 43241.3,
   "z": 40957.6,
   "heading": 1.7433,
   "description": "Прилавок продавца у входа, снаружи здания."
  },
  "existing": null,
  "loaderTargets": [
   {
    "x": 43243.5,
    "z": 40999.5,
    "heading": 0.901,
    "distance": 42.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 43243.9,
    "z": 41007.5,
    "heading": 0.7913,
    "distance": 50.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   },
   {
    "x": 43244.4,
    "z": 41015.5,
    "heading": 0.6993,
    "distance": 58.0,
    "description": "Место сдачи коробки вдоль фасада того же ТЦ."
   }
  ]
 },
 {
  "id": "truck-depot-bekmakhanova",
  "type": "truck_depot",
  "nombre": "Грузовая площадка",
  "direccion": "ул. Бекмаханова, 153/1",
  "palabrasClave": [
   "грузовик",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "депо",
   "фура"
  ],
  "x": 43240.0,
  "z": 39865.0,
  "heading": 0.4366,
  "lat": 52.2857127,
  "lon": 76.9889778,
  "building": {
   "gameId": 2067768591,
   "osm": 467768591
  },
  "sign": {
   "x": 43237.1,
   "z": 39863.6,
   "heading": -2.705
  },
  "vehiclePoint": {
   "x": 43241.5,
   "z": 39900.9,
   "heading": 1.5281,
   "street": "Проезд",
   "distance": 35.9,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 43240.0,
    "z": 39865.0
   },
   "length": 36,
   "width": 14,
   "heading": 0.0,
   "polygon": [
    [
     43233.0,
     39883.0
    ],
    [
     43233.0,
     39847.0
    ],
    [
     43247.0,
     39847.0
    ],
    [
     43247.0,
     39883.0
    ]
   ],
   "exit": {
    "x": 43241.5,
    "z": 39900.9,
    "street": "Проезд",
    "heading": 1.5281
   },
   "description": "Площадка под фуру около 36 × 14 м, выезд на юг к проезду основной сети."
  },
  "approximate": true,
  "existing": null,
  "distanceFromSpawn": 3243.3,
  "distanceToTaxiPark": 735.5
 },
 {
  "id": "factory-plastotkos",
  "type": "industrial",
  "nombre": "Завод ПластОткос",
  "direccion": "ул. Толстого, 143/1",
  "palabrasClave": [
   "завод",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "фура"
  ],
  "building": {
   "gameId": 2036391891,
   "osm": 336391891
  },
  "approximate": false,
  "x": 43711.7,
  "z": 40115.5,
  "heading": 2.6159,
  "lat": 52.2834625,
  "lon": 76.9959045,
  "distanceFromSpawn": 3714.9,
  "sign": {
   "x": 43714.5,
   "z": 40113.9,
   "heading": -0.5231
  },
  "vehiclePoint": {
   "x": 43702.1,
   "z": 40119.7,
   "heading": -0.4116,
   "street": "Проезд",
   "distance": 10.5,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 43732.8,
    "z": 40121.8
   },
   "length": 32,
   "width": 12,
   "heading": -0.4,
   "polygon": [
    [
     43733.5,
     40138.9
    ],
    [
     43721.1,
     40109.4
    ],
    [
     43732.1,
     40104.8
    ],
    [
     43744.6,
     40134.2
    ]
   ],
   "exit": {
    "x": 43746.1,
    "z": 40117.8,
    "street": "Проезд",
    "heading": -0.2967
   },
   "description": "Площадка под грузовик или фуру, выезд на связную дорогу."
  },
  "distanceToTaxiPark": 1253.9,
  "existing": null
 },
 {
  "id": "factory-molzavod",
  "type": "industrial",
  "nombre": "Молзавод",
  "direccion": "Северная промзона, 1",
  "palabrasClave": [
   "завод",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "фура"
  ],
  "building": {
   "gameId": 2031975149,
   "osm": 531975149
  },
  "approximate": false,
  "x": 38909.5,
  "z": 36617.9,
  "heading": -2.2345,
  "lat": 52.3148818,
  "lon": 76.9253866,
  "distanceFromSpawn": 3540.9,
  "sign": {
   "x": 38911.5,
   "z": 36620.4,
   "heading": 0.9063
  },
  "vehiclePoint": {
   "x": 38976.5,
   "z": 36613.7,
   "heading": 3.0788,
   "street": "Проезд Р",
   "distance": 67.2,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 38916.3,
    "z": 36630.6
   },
   "length": 32,
   "width": 12,
   "heading": 0.0,
   "polygon": [
    [
     38910.3,
     36646.6
    ],
    [
     38910.3,
     36614.6
    ],
    [
     38922.3,
     36614.6
    ],
    [
     38922.3,
     36646.6
    ]
   ],
   "exit": {
    "x": 38977.4,
    "z": 36626.8,
    "street": "Проезд Р",
    "heading": 3.0788
   },
   "description": "Площадка под грузовик или фуру, выезд на связную дорогу."
  },
  "distanceToTaxiPark": 4770.1,
  "existing": null
 },
 {
  "id": "factory-koktem",
  "type": "industrial",
  "nombre": "Радиозавод Көктем",
  "direccion": "Проезд В, 50",
  "palabrasClave": [
   "завод",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "фура"
  ],
  "building": {
   "gameId": 2025968214,
   "osm": 525968214
  },
  "approximate": true,
  "x": 38828.2,
  "z": 36011.6,
  "heading": -0.0326,
  "lat": 52.3203282,
  "lon": 76.9241927,
  "distanceFromSpawn": 4144.2,
  "sign": {
   "x": 38825.0,
   "z": 36011.7,
   "heading": 3.1087
  },
  "vehiclePoint": {
   "x": 38830.4,
   "z": 36053.7,
   "heading": -1.622,
   "street": "Дорога",
   "distance": 42.1,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 38827.7,
    "z": 36018.3
   },
   "length": 32,
   "width": 12,
   "heading": 1.5708,
   "polygon": [
    [
     38811.7,
     36012.3
    ],
    [
     38843.7,
     36012.3
    ],
    [
     38843.7,
     36024.3
    ],
    [
     38811.7,
     36024.3
    ]
   ],
   "exit": {
    "x": 38829.5,
    "z": 36053.7,
    "street": "Дорога",
    "heading": -1.622
   },
   "description": "Площадка под грузовик или фуру, выезд на связную дорогу."
  },
  "distanceToTaxiPark": 5244.1,
  "existing": null
 },
 {
  "id": "warehouse-metro",
  "type": "warehouse",
  "nombre": "Склад METRO",
  "direccion": "ул. Торговая, 1/5",
  "palabrasClave": [
   "завод",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "фура"
  ],
  "building": {
   "gameId": 2062063127,
   "osm": 362063127
  },
  "approximate": false,
  "x": 38976.9,
  "z": 37065.1,
  "heading": -0.0013,
  "lat": 52.3108645,
  "lon": 76.9263763,
  "distanceFromSpawn": 3095.5,
  "sign": {
   "x": 38973.7,
   "z": 37065.1,
   "heading": 3.1401
  },
  "vehiclePoint": {
   "x": 38977.5,
   "z": 37076.1,
   "heading": -1.6293,
   "street": "Проезд",
   "distance": 11.1,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 38926.8,
    "z": 37006.9
   },
   "length": 32,
   "width": 12,
   "heading": 0.0,
   "polygon": [
    [
     38920.8,
     37022.9
    ],
    [
     38920.8,
     36990.9
    ],
    [
     38932.8,
     36990.9
    ],
    [
     38932.8,
     37022.9
    ]
   ],
   "exit": {
    "x": 38916.2,
    "z": 37007.4,
    "street": "Проезд",
    "heading": 3.0941
   },
   "description": "Площадка под грузовик или фуру, выезд на связную дорогу."
  },
  "distanceToTaxiPark": 4436.1,
  "existing": null
 },
 {
  "id": "warehouse-astra",
  "type": "warehouse",
  "nombre": "Склад АСТРА",
  "direccion": "Северная промышленная зона, 7/1а",
  "palabrasClave": [
   "завод",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "фура"
  ],
  "building": {
   "gameId": 2041104905,
   "osm": 441104905
  },
  "approximate": true,
  "x": 39304.0,
  "z": 32253.8,
  "heading": -1.5724,
  "lat": 52.354085,
  "lon": 76.9311796,
  "distanceFromSpawn": 7764.4,
  "sign": {
   "x": 39304.0,
   "z": 32257.0,
   "heading": 1.5732
  },
  "vehiclePoint": {
   "x": 39320.4,
   "z": 32271.7,
   "heading": -3.1257,
   "street": "Проезд",
   "distance": 24.3,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 39280.9,
    "z": 32255.8
   },
   "length": 32,
   "width": 12,
   "heading": 0.0,
   "polygon": [
    [
     39274.9,
     32271.8
    ],
    [
     39274.9,
     32239.8
    ],
    [
     39286.9,
     32239.8
    ],
    [
     39286.9,
     32271.8
    ]
   ],
   "exit": {
    "x": 39257.9,
    "z": 32255.9,
    "street": "Дорога",
    "heading": 3.1345
   },
   "description": "Площадка под грузовик или фуру, выезд на связную дорогу."
  },
  "distanceToTaxiPark": 8146.7,
  "existing": null
 },
 {
  "id": "warehouse-avtobaza",
  "type": "warehouse",
  "nombre": "Автобаза",
  "direccion": "ул. Парковая, 21",
  "palabrasClave": [
   "завод",
   "склад",
   "грузоперевозки",
   "дальнобой",
   "фура"
  ],
  "building": {
   "gameId": 2027888287,
   "osm": 527888287
  },
  "approximate": true,
  "x": 41435.2,
  "z": 43912.8,
  "heading": 1.5063,
  "lat": 52.2493509,
  "lon": 76.9624752,
  "distanceFromSpawn": 4180.3,
  "sign": {
   "x": 41435.0,
   "z": 43909.6,
   "heading": -1.6368
  },
  "vehiclePoint": {
   "x": 41427.3,
   "z": 43913.3,
   "heading": 3.0828,
   "street": "Ленская улица",
   "distance": 7.9,
   "mainNetwork": true
  },
  "lot": {
   "center": {
    "x": 41456.1,
    "z": 43918.3
   },
   "length": 32,
   "width": 12,
   "heading": 0.0,
   "polygon": [
    [
     41450.1,
     43934.3
    ],
    [
     41450.1,
     43902.3
    ],
    [
     41462.1,
     43902.3
    ],
    [
     41462.1,
     43934.3
    ]
   ],
   "exit": {
    "x": 41454.2,
    "z": 43891.0,
    "street": "улица Мукагали Макатаева",
    "heading": 1.5029
   },
   "description": "Площадка под грузовик или фуру, выезд на связную дорогу."
  },
  "distanceToTaxiPark": 4309.3,
  "existing": null
 }
]
export const objetoPavlodar=id=>OBJETOS_PAVLODAR.find(o=>o.id===id)||null
export const objetosPavlodarPorTipo=tipo=>OBJETOS_PAVLODAR.filter(o=>o.type===tipo)
