# Pavlodar Life

Тестовая адаптация [Bogotown](https://github.com/juliannunezbarrero/bogotown) с картой Павлодара.

Город выделен из GeoPackage Казахстана Geofabrik от 28 декабря 2026 года по полигону населённого пункта Павлодар (OSM 170089891). Это граница города, а не всей городской администрации или области. Перемещение за границу города ограничено.

48 017 контуров зданий, 5 748 автомобильных дорожных объектов и 3 024 участка загрузки. У 46 917 зданий определены уличные фасады; добавлены 756 витрин и вывесок. Сохранены материалы, модели и механики исходного движка. Высоты без исходной этажности оценочные; это не точная архитектурная модель каждого фасада.

Десять сюжетных заданий, магазины, мастерские, жильё и больницы перенесены в Павлодар. Для 44 точек заданий и услуг проверено расположение вне зданий и проезжей части. На перекрёстках работают светофоры, согласованные с движением машин; это игровая симуляция по дорожной сети, а не официальный перечень светофоров. На Кутузова предусмотрены три полосы в каждом направлении. Бордюры строятся по внешнему контуру объединённых проезжих частей.

Исходный вырезанный GeoPackage находится в `map-source/pavlodar-city.gpkg`. Код преобразования — в `source/pavlodar/`. Ключ 2ГИС хранится только локально, в репозиторий и опубликованный сайт не включён. Для тестового сайта используется геометрия из предоставленного GeoPackage OpenStreetMap/Geofabrik.

## Пересборка карты

Дополнительные данные OSM, их происхождение и сохранённые точки игры находятся в `map-source/`; подробности — в `map-source/README.md`.

~~~sh
python -m pip install -r source/pavlodar/requirements.txt
python source/pavlodar/compilar.py --input map-source/pavlodar-city.gpkg --dist dist
python source/versionar_modulos.py
~~~

## Запуск

```sh
python -m http.server --directory dist 8000
```

Открыть http://localhost:8000/?idioma=ru. WASD — движение, мышь — обзор, G — карта, F — действие, Esc — меню. Публикация GitHub Pages настроена через GitHub Actions.

## Проверки

```sh
node source/prueba_pavlodar.mjs
node source/prueba_pavlodar_jugable.mjs
node source/prueba_pavlodar_trafico.mjs
node source/prueba_pavlodar_direcciones.mjs
node source/prueba_idioma.mjs
node source/prueba_idioma_ruso.mjs
node source/prueba_pavlodar_rotulos.mjs
python source/versionar_modulos.py --revisar
```

Код — MIT. Геоданные — © OpenStreetMap contributors, ODbL 1.0. Авторство исходных моделей, звуков и текстур сохранено в CREDITS.md и встроенных страницах игры. Проект является самостоятельной модификацией и не связан с разработчиками 2ГИС или официальной игрой Bogotown.
