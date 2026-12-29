"""Comprueba el acceso de 2GIS sin publicar la clave ni descargar una ciudad entera."""
from pathlib import Path
import argparse
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request

RAIZ = Path(__file__).resolve().parents[2]
HOST = 'https://catalog.api.2gis.com'


def cargar_clave(raiz=RAIZ):
    clave = os.environ.get('DGIS_API_KEY', '').strip()
    if not clave:
        archivo = raiz / '.env.2gis.local'
        if archivo.exists():
            for linea in archivo.read_text(encoding='utf-8-sig').splitlines():
                if linea.startswith('DGIS_API_KEY='):
                    clave = linea.split('=', 1)[1].strip().strip('\"\'')
    if not clave:
        raise ValueError('Falta DGIS_API_KEY en .env.2gis.local o en el entorno.')
    return clave


def limpiar(valor, clave):
    texto = str(valor).replace(clave, '[CLAVE OCULTA]')
    texto = re.sub(r'(?i)(key=)[^&\s\"<>]+', r'\1[OCULTA]', texto)
    return texto[:600]


def consultar(clave, parametros):
    url = HOST + '/3.0/items?' + urllib.parse.urlencode({**parametros, 'key': clave})
    peticion = urllib.request.Request(url, headers={'User-Agent': 'PavlodarLife-Local/1.0'})
    try:
        with urllib.request.urlopen(peticion, timeout=25) as respuesta:
            return respuesta.status, json.load(respuesta)
    except urllib.error.HTTPError as error:
        try:
            datos = json.loads(error.read())
        except (ValueError, OSError):
            datos = {'meta': {'code': error.code, 'error': {'message': 'Error HTTP de 2GIS'}}}
        return error.code, datos
    except (urllib.error.URLError, TimeoutError, OSError):
        return None, {'meta': {'error': {'message': 'No se pudo conectar con catalog.api.2gis.com'}}}


def comprobar(raiz=RAIZ):
    clave = cargar_clave(raiz)
    parametros = {'q': 'Павлодар, Академика Сатпаева, 55', 'type': 'building', 'page_size': 1}
    http, datos = consultar(clave, parametros)
    meta = datos.get('meta', {})
    informe = {'provider': '2GIS', 'http_status': http, 'api_code': meta.get('code'),
               'message': limpiar(meta.get('error', {}).get('message', ''), clave),
               'objects_received': len(datos.get('result', {}).get('items', []))}
    if http == 200 and meta.get('code') == 200:
        parametros['fields'] = 'items.point,items.geometry.selection,items.floors'
        http, ampliado = consultar(clave, parametros)
        objetos = ampliado.get('result', {}).get('items', [])
        informe['geometry_probe'] = {'http_status': http, 'api_code': ampliado.get('meta', {}).get('code'),
            'message': limpiar(ampliado.get('meta', {}).get('error', {}).get('message', ''), clave),
            'has_geometry': any(o.get('geometry', {}).get('selection') for o in objetos),
            'has_floors': any('floors' in o for o in objetos),
            'has_coordinates': any('point' in o for o in objetos)}
    return informe


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    try:
        informe = comprobar()
    except ValueError as error:
        raise SystemExit(str(error)) from None
    salida = json.dumps(informe, ensure_ascii=False, indent=2)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(salida + '\n', encoding='utf-8')
    print(salida)
