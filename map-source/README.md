# Исходные данные карты Павлодара

Источник: © OpenStreetMap contributors, лицензия [Open Database License 1.0](https://www.openstreetmap.org/copyright).

## GeoPackage

`pavlodar-city.gpkg` — вырезка из GeoPackage Казахстана Geofabrik (данные OSM на 2026-12-28T21:21:02Z).

## Дополнительные данные Overpass

Все файлы получены 30 декабря 2026 года. Время указано по Хельсинки (UTC+2). Из ответов удалены контакты, сайты и другие теги, не относящиеся к сборке. Ответы не содержали сведений об авторах правок; сохранены только идентификаторы OSM, нужные теги и, для адресных точек, координаты.

### `pavlodar_osm_tags.json.gz`

Получено около 02:39 с `https://overpass-api.de/api/interpreter`; данные OSM на 2026-12-30T00:38:19Z. Точный запрос:

~~~
[out:json][timeout:90];
(
  way["building"](52.16,76.80,52.43,77.22);
  relation["building"](52.16,76.80,52.43,77.22);
);
out tags;
~~~

### `pavlodar_osm_addr_nodes.json.gz`

Получено через Overpass около 02:41; данные OSM на 2026-12-30T00:40:18Z. Известно, что запрашивались узлы `node["addr:housenumber"]` и сохранялись их координаты и теги. Полный исходный текст запроса и его ограничивающий прямоугольник не сохранились. В файле 155 адресных точек.

### `pavlodar_osm_road_names.json.gz`

Получено через Overpass около 02:52; данные OSM на 2026-12-30T00:50:36Z. Исходный запрос (из ответа сохранены только именованные дороги и теги названий):

~~~
[out:json][timeout:170];
(way(52.185,76.85,52.46,77.215)[highway];node(52.193,76.86,52.451,77.205)[highway=traffic_signals];);
out tags geom;
~~~

### `pavlodar_osm_road_geometry.json`

Получено 30 декабря 2026 года через `https://api.openstreetmap.org/api/0.6/map.json`. В GeoPackage у некоторых кольцевых проездов сохранилось только само кольцо. В `elements` записаны полные линии OSM 563283776, 1211782695, 1583823225 и 1214017596 вместе с въездами с улицы. `links` содержит четыре съезда OSM для проверки теста доступности. `link_lanes` содержит значения тега `lanes` для съездов.

### pavlodar_osm_road_lanes.json

Получено 30 декабря 2026 года через OpenStreetMap API 0.6; точный запрос записан в поле source. Содержит тег lanes для односторонних дорог 122821231 (улица Каирбаева), 431656875 и 431656880. В GeoPackage этого тега нет.

## Сохранённые данные предыдущей версии

`pavlodar_base_main.json` — снимок из коммита `3ff2841` ветки `main`: 52 точки заданий и служб (`SERVICIOS`), 200 остановок и мест (`PARADAS`), прежние названия парков, а также число дорожных фрагментов в каждом участке для регрессионной проверки. Те же геоданные OSM, ODbL 1.0.

pavlodar_widths_before6.json.gz — ширина и число полос дорог из коммита a5ac2de9, до #6. Для каждой точки записаны x, z, половина ширины в сантиметрах и число полос. Используется тестом source/prueba_pavlodar_direcciones.mjs.

## Сборка

Из корня репозитория:

~~~
python -m pip install -r source/pavlodar/requirements.txt
python source/pavlodar/compilar.py --input map-source/pavlodar-city.gpkg --dist dist
python source/versionar_modulos.py
~~~

При сборке из `.gpkg` компилятор автоматически использует файлы из `map-source/`.
