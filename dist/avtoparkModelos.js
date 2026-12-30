// Готовые модели автопарка. Файл переписывает source/importar_avtopark.py.
// Ключ — id каталога (avto-NN). nombre/anio из spec.json перекрывают список из avtopark.md.
export const AVTOPARK_MODELOS=Object.freeze({
 "avto-31": {
  "modelo": "avto31",
  "n": 31,
  "archivo": "./modelos/avtopark/avto31/car.glb",
  "archivoTrafico": "./modelos/avtopark/avto31/traffic.glb",
  "gta": true,
  "nombre": "Toyota Camry 70 2019",
  "clase": "business",
  "radioRueda": 0.35877,
  "largo": 5.0481,
  "ancho": 2.1469,
  "alto": 1.4946,
  "autor": "AlexeyHIT (исходная 3D-модель TurboSquid)",
  "fuente": "https://www.gta5-mods.com/vehicles/toyota-camry-xse-2018-replce-add-on"
 }
})
