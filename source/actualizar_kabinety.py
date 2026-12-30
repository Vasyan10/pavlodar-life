#!/usr/bin/env python3
# Переносит кабинеты из общего kabinety.json в единый конфиг лицензий на работу.
import json, math, sys
from pathlib import Path

src=Path(sys.argv[1] if len(sys.argv)>1 else '/workspace/shared/kabinety.json')
dst=Path(__file__).resolve().parents[1]/'dist/licenciasTrabajoConfig.js'
data=json.loads(src.read_text(encoding='utf-8'))
entries={e['id']:e for e in data.get('kabinety',[]) if isinstance(e,dict) and 'id' in e}
aliases={'taxi':['taxi-region','region','centroTrabajo'],'carga':['truck-depot-bekmakhanova','carga','gruzPloshadka'],'dalnoboi':['truck-depot-bekmakhanova','carga','gruzPloshadka']}
lines=dst.read_text(encoding='utf-8').splitlines()
for i,line in enumerate(lines):
 for tipo,keys in aliases.items():
  prefix=' '+json.dumps(tipo)+':'
  if not line.startswith(prefix):continue
  a=line.index('trabajo(')+len('trabajo(')
  depth=1;b=a
  while depth:
   if line[b]=='(':depth+=1
   elif line[b]==')':depth-=1
   b+=1
  args=line[a:b-1]
  e=next((entries[k] for k in keys if k in entries),None)
  if not e:
   lines[i]=prefix+'trabajo('+args+'),'
   continue
  o=e['office'];en=e.get('entrance') or o
  value={'x':float(o['x']),'z':float(o['z']),'radius':float(e.get('radius',2.5)),'entrada':{'x':float(en['x']),'z':float(en['z'])}}
  for k in ['height','heading']:
   v=o.get(k,e.get(k))
   if v is not None:value[k]=float(v)
  nums=[value['x'],value['z'],value['radius'],value['entrada']['x'],value['entrada']['z']]+[value[k] for k in ['height','heading'] if k in value]
  if not all(map(math.isfinite,nums)) or value['radius']<=0:raise SystemExit('Некорректные координаты: '+tipo)
  lines[i]=prefix+'{...trabajo('+args+'),oficina:'+json.dumps(value,separators=(',',':'))+'},'
dst.write_text(chr(10).join(lines)+chr(10),encoding='utf-8')
