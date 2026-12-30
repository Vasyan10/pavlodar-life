#!/usr/bin/env python3
"""Импорт готовых моделей автопарка в репозиторий.

  python3 source/importar_avtopark.py [--src /workspace/shared/avtopark/glb] [--repo .] [--dry-run]

Каждая папка <№>-<имя>/ содержит car.glb, traffic.glb и spec.json.
Копирует модели в dist/modelos/avtopark/avtoNN/ (car.glb, traffic.glb),
переписывает dist/avtoparkModelos.js и дописывает авторов в dist/autos/creditos.html.
№32 (Grandeur владельца) не импортируется.
"""
import argparse, json, os, re, shutil, struct, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def glb_ok(path):
    with open(path, 'rb') as f:
        head = f.read(12)
    if len(head) < 12:
        return False
    magic, version, _ = struct.unpack('<III', head)
    return magic == 0x46546C67 and version == 2

def num(spec, *keys):
    for k in keys:
        v = spec.get(k)
        if isinstance(v, (int, float)) and v > 0:
            return v
    return None

def text(spec, *keys):
    for k in keys:
        v = spec.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ''

def js_str(s):
    return json.dumps(s, ensure_ascii=False)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default='/workspace/shared/avtopark/glb')
    ap.add_argument('--repo', default=ROOT)
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()

    modelos_path = os.path.join(args.repo, 'dist', 'avtoparkModelos.js')
    existing = {}
    if os.path.exists(modelos_path):
        src = open(modelos_path, encoding='utf-8').read()
        m = re.search(r'AVTOPARK_MODELOS\s*=\s*Object\.freeze\((\{.*\})\)', src, re.S)
        if m:
            try:
                existing = json.loads(m.group(1))
            except json.JSONDecodeError:
                existing = {}

    if not os.path.isdir(args.src):
        sys.exit('нет папки ' + args.src)

    imported, skipped = [], []
    for name in sorted(os.listdir(args.src)):
        folder = os.path.join(args.src, name)
        if not os.path.isdir(folder):
            continue
        mm = re.match(r'^(\d+)', name)
        if not mm:
            skipped.append((name, 'нет номера'))
            continue
        n = int(mm.group(1))
        if n == 32:
            skipped.append((name, '№32 — машина владельца, не импортируется'))
            continue
        if n < 1 or n > 50:
            skipped.append((name, 'номер вне 1..50'))
            continue
        car = os.path.join(folder, 'car.glb')
        traffic = os.path.join(folder, 'traffic.glb')
        spec_path = os.path.join(folder, 'spec.json')
        if not (os.path.isfile(car) and os.path.isfile(spec_path)):
            skipped.append((name, 'нет car.glb или spec.json'))
            continue
        if not glb_ok(car):
            skipped.append((name, 'car.glb не GLB 2.0'))
            continue
        if os.path.isfile(traffic) and not glb_ok(traffic):
            skipped.append((name, 'traffic.glb не GLB 2.0'))
            continue
        spec = json.load(open(spec_path, encoding='utf-8'))
        modelo = 'avto%02d' % n
        idc = 'avto-%02d' % n
        dest_dir = os.path.join(args.repo, 'dist', 'modelos', 'avtopark', modelo)
        entry = {
            'modelo': modelo,
            'n': n,
            'archivo': './modelos/avtopark/%s/car.glb' % modelo,
            'archivoTrafico': './modelos/avtopark/%s/traffic.glb' % modelo if os.path.isfile(traffic) else None,
            'gta': True,
        }
        nombre = text(spec, 'nombre', 'name', 'displayName')
        if nombre:
            entry['nombre'] = nombre
        anio = spec.get('anio', spec.get('year'))
        if isinstance(anio, int):
            entry['anio'] = anio
        clase = text(spec, 'clase', 'class', 'bodyStyle')
        if clase:
            entry['clase'] = clase
        for key, keys in (('radioRueda', ('radioRueda', 'wheelRadius')), ('largo', ('largo', 'length')), ('ancho', ('ancho', 'width')), ('alto', ('alto', 'height'))):
            v = num(spec, *keys)
            if v:
                entry[key] = v
        if spec.get('sourceAxisFlipped') or spec.get('volteado'):
            entry['volteado'] = True
        autor = text(spec, 'autor', 'author')
        fuente = text(spec, 'fuente', 'source', 'url', 'link', 'ссылка')
        if autor:
            entry['autor'] = autor
        if fuente:
            entry['fuente'] = fuente
        if not args.dry_run:
            os.makedirs(dest_dir, exist_ok=True)
            shutil.copy2(car, os.path.join(dest_dir, 'car.glb'))
            dest_traffic = os.path.join(dest_dir, 'traffic.glb')
            if os.path.isfile(traffic):
                shutil.copy2(traffic, dest_traffic)
            elif os.path.isfile(dest_traffic):
                # Сломанный traffic.glb убран из источника: удаляем ранее импортированный.
                os.remove(dest_traffic)
        # Заглушка из имени папки («23-tucson») или пустое имя в spec.json не должно
        # затирать уже импортированные настоящие метаданные при повторном импорте.
        prev = existing.get(idc) or {}
        prev_nombre = prev.get('nombre') if isinstance(prev.get('nombre'), str) else ''
        if (not nombre or re.match(r'^\d{1,2}-', nombre)) and prev_nombre and not re.match(r'^\d{1,2}-', prev_nombre):
            for k in ('nombre', 'anio', 'autor', 'fuente'):
                if k in prev and k not in entry:
                    entry[k] = prev[k]
            entry['nombre'] = prev_nombre
        existing[idc] = entry
        imported.append((idc, nombre or name, os.path.getsize(car), os.path.getsize(traffic) if os.path.isfile(traffic) else 0))

    present = set()
    if os.path.isdir(args.src):
        for name in os.listdir(args.src):
            mm = re.match(r'^(\d+)', name)
            folder = os.path.join(args.src, name)
            if mm and os.path.isdir(folder) and os.path.isfile(os.path.join(folder, 'car.glb')) and os.path.isfile(os.path.join(folder, 'spec.json')):
                present.add('avto-%02d' % int(mm.group(1)))
    for idc in list(existing):
        if idc not in present:
            existing.pop(idc)
            print('убрано из реестра (нет готовой папки в источнике): %s' % idc)
            if not args.dry_run:
                shutil.rmtree(os.path.join(args.repo, 'dist', 'modelos', 'avtopark', 'avto' + idc[5:]), ignore_errors=True)

    if not args.dry_run:
        lines = [
            '// Готовые модели автопарка. Файл переписывает source/importar_avtopark.py.',
            '// Ключ — id каталога (avto-NN). nombre/anio из spec.json перекрывают список из avtopark.md.',
            'export const AVTOPARK_MODELOS=Object.freeze(' + json.dumps(existing, ensure_ascii=False, indent=1) + ')',
            '',
        ]
        open(modelos_path, 'w', encoding='utf-8').write('\n'.join(lines))
        write_credits(args.repo, existing)

    print('импортировано: %d' % len(imported))
    for idc, nombre, a, b in imported:
        print('  %s %s  car %d KB  traffic %d KB' % (idc, nombre, a // 1024, b // 1024))
    if skipped:
        print('пропущено: %d' % len(skipped))
        for name, why in skipped:
            print('  %s: %s' % (name, why))

def write_credits(repo, modelos):
    path = os.path.join(repo, 'dist', 'autos', 'creditos.html')
    if not os.path.exists(path):
        return
    html = open(path, encoding='utf-8').read()
    start = '<!-- avtopark-start -->'
    end = '<!-- avtopark-end -->'
    rows = []
    for idc in sorted(modelos):
        m = modelos[idc]
        autor = m.get('autor') or 'автор не указан'
        fuente = m.get('fuente') or ''
        nombre = m.get('nombre') or idc
        link = ('<a href="%s" target="_blank" rel="noopener">источник</a>' % fuente.replace('"', '')) if fuente.startswith('http') else fuente
        rows.append('<tr><td>%s</td><td>%s</td><td>мод GTA V, предоставлен владельцем</td><td>%s</td></tr>' % (nombre, autor, link))
    block = start + '\n<h2>Автопарк</h2>\n<table><tr><th>Автомобиль</th><th>Автор</th><th>Лицензия</th><th>Источник</th></tr>\n' + '\n'.join(rows) + '\n</table>\n' + end
    if start in html and end in html:
        html = re.sub(re.escape(start) + r'.*?' + re.escape(end), block, html, flags=re.S)
    else:
        html = html.replace('</body>', block + '\n</body>') if '</body>' in html else html + '\n' + block + '\n'
    open(path, 'w', encoding='utf-8').write(html)

if __name__ == '__main__':
    main()
