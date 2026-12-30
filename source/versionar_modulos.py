"""Actualiza rutas de módulos y precargas con el hash de su contenido, y escribe version.js y en.html, la portada en inglés. --revisar no escribe: sale con 1 si falta."""
from hashlib import sha256
import json
from pathlib import Path
import re,sys

dist=Path(__file__).resolve().parents[1]/'dist'
p=dist/'index.html'
html=original=p.read_text(encoding='utf-8')
html=re.sub(r'<script type="importmap">.*?</script>\n','',html)
# La versión también va en un módulo, para que graficos.js reconozca una página anterior.
pv=dist/'version.js'
version="// Lo escribe source/versionar_modulos.py con la versión de index.html.\nexport const VERSION='"+re.search(r'<html[^>]* data-version="(V[\d.]+)"',html)[1]+"'\n"
if '--revisar' not in sys.argv:pv.write_text(version,encoding='utf-8',newline="\n")
elif not pv.exists() or pv.read_text(encoding='utf-8')!=version:sys.exit('sin actualizar: dist/version.js')
imports={}
for f in [*sorted(dist.glob('*.js'),key=lambda f:f.name), dist/'calle/indice.js']:
 if f.name.endswith('.min.js'):continue
 ruta='./'+f.relative_to(dist).as_posix()
 # Git publica LF; el sello debe coincidir incluso si la copia local conserva CRLF.
 imports[ruta]=ruta+'?m='+sha256(f.read_bytes().replace(b'\r\n',b'\n')).hexdigest()[:10]
html=re.sub(r'(<link rel="modulepreload" href=")(\./[\w.\-]+\.js)(?:\?m=[0-9a-f]+)?(">)',
            lambda m:m[1]+imports.get(m[2],m[2])+m[3],html)
insercion='<script type="importmap">'+json.dumps({'imports':imports},separators=(',',':'))+'</script>\n'
inicio=html.index('<link rel="modulepreload"')
nuevo=html[:inicio]+insercion+html[inicio:]
# La portada en inglés, /en: sólo cambia lo que leen Google y las redes. Los textos del juego los traduce idioma.js.
SITIO='https://vasyan10.github.io/pavlodar-life/'
INGLES=[('<html lang="es"','<html lang="en"',1),
 (f'<link rel="canonical" href="{SITIO}">',f'<link rel="canonical" href="{SITIO}en">',1),
 (f'<meta property="og:url" content="{SITIO}">',f'<meta property="og:url" content="{SITIO}en">',1),
 ('og:locale" content="ru_RU"','og:locale" content="en_US"',1),('og:locale:alternate" content="en_US"','og:locale:alternate" content="ru_RU"',1),
 ('Исследуй Павлодар в 3D пешком, на машине или мотоцикле, работай в такси и доставке. Бесплатно, прямо в браузере, без установки.',
  'Explore Pavlodar in 3D on foot, by car or motorcycle, and work as a taxi driver or courier. Free, right in your browser, nothing to install.',3),
 ('"Открытый мир","Симулятор"','"Open world","Simulation"',1),('"Веб-браузер"','"Web browser"',1),
 ('Любая с браузером, который поддерживает WebGL 2','Any with a WebGL 2 browser',1)]
ingles=nuevo
for es,en,n in INGLES:
 if ingles.count(es)!=n:sys.exit(f'en.html: se esperaba {n} vez o veces en index.html: {es}')
 ingles=ingles.replace(es,en)
pe=dist/'en.html'
if '--revisar' in sys.argv:
 if nuevo!=original:sys.exit('sin actualizar: dist/index.html')
 if not pe.exists() or pe.read_text(encoding='utf-8')!=ingles:sys.exit('sin actualizar: dist/en.html')
else:p.write_text(nuevo,encoding='utf-8',newline="\n");pe.write_text(ingles,encoding='utf-8',newline="\n")
