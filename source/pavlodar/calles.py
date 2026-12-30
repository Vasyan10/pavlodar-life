"""Unifica las calles de las direcciones con nombres documentados en OSM."""
import re
from collections import Counter, defaultdict

TIPOS={
 'улица':'street','ул':'street','көшесі':'street','көше':'street',
 'проспект':'avenue','просп':'avenue','даңғылы':'avenue','даңғыл':'avenue',
 'переулок':'lane','пер':'lane','аллея':'alley','аллеясы':'alley',
}
LETRAS=str.maketrans({'ә':'а','ғ':'г','қ':'к','ң':'н','ө':'о','ұ':'у','ү':'у','һ':'х','і':'и','ё':'е'})
KAZAJO=re.compile(r'[әғқңөұүһіӘҒҚҢӨҰҮҺІ]|\b(көшесі|көше|даңғылы|даңғыл|тас жолы|шағынауданы)\b',re.I)

def normal(s):
 return ' '.join((s or '').casefold().split())

def analizar(s,plegar=False):
 t=normal(s).replace('\\',' ')
 if plegar:t=t.translate(LETRAS)
 palabras=re.findall(r'[\w-]+',t,re.U)
 if not palabras:return '',()
 tipos={k.translate(LETRAS) if plegar else k:v for k,v in TIPOS.items()}
 if len(palabras)>1 and palabras[0] in tipos:
  return tipos[palabras[0]],tuple(palabras[1:])
 if len(palabras)>1 and palabras[-1] in tipos:
  return tipos[palabras[-1]],tuple(palabras[:-1])
 return '',tuple(palabras)

def misma_declinacion(a,b):
 """Sólo admite una terminación rusa de genitivo distinta: Машхур / Машхура."""
 if not a or len(a)!=len(b) or a==b:return False
 for x,y in zip(a,b):
  if x==y:continue
  corto,largo=sorted((x,y),key=len)
  if len(corto)<4 or not re.fullmatch('[а-я]+',corto):return False
  if largo not in (corto+'а',corto+'я'):return False
 return True

def es_kazajo(s):
 return bool(KAZAJO.search(s or ''))

class Calles:
 def __init__(self,vias):
  self.vias=vias
  self.indices=[defaultdict(list) for _ in range(3)]
  for i,v in enumerate(vias):
   for a in v['aliases']:
    self.indices[0][normal(a)].append(i)
    for j,plegar in ((1,False),(2,True)):
     k=analizar(a,plegar)
     if k[1]:self.indices[j][k].append(i)
  self.kazajos=defaultdict(set)
  for v in vias:
   if v.get('kk'):self.kazajos[v['nombre']].add(v['kk'])
  self.cache={}

 def resolver(self,calle,forma):
  calle=(calle or '').strip()
  if not calle or not self.vias:return calle,None,False
  if calle not in self.cache:self.cache[calle]=self._candidatas(calle)
  niveles=self.cache[calle]
  for nivel,candidatas in niveles:
   distancias={}
   for i in sorted(set(candidatas)):
    v=self.vias[i]
    dist=v['linea'].distance(forma)
    n=v['nombre']
    if n not in distancias or dist<distancias[n][0]:distancias[n]=(dist,i)
   if not distancias:continue
   orden=sorted(distancias.items(),key=lambda q:(q[1][0],q[0]))
   nombre,(dist,i)=orden[0]
   # Las variantes inferidas requieren cercanía a la vía documentada.
   if nivel>=3:
    cercanas=[q for q in orden if q[1][0]<=200]
    if len(cercanas)!=1:continue
    nombre,(dist,i)=cercanas[0]
   elif nivel in (1,2):
    # Una variante de escritura sólo se unifica con una vía cercana.
    cercanas=[q for q in orden if q[1][0]<=300]
    if not cercanas:continue
    nombre,(dist,i)=cercanas[0]
   elif len(orden)>1 and dist>300 and calle not in distancias:
    continue
   # No sustituir una dirección por un nombre kazajo si no hay traducción rusa.
   if es_kazajo(nombre) and not self.vias[i].get('ru'):
    if nombre==calle:return calle,self.kazajo(nombre,i),True
    return calle,self.kazajo(nombre,i) if nivel==0 else None,False
   return nombre,self.kazajo(nombre,i),True
  return calle,None,False

 def _candidatas(self,calle):
  niveles=[]
  n=normal(calle)
  if n in self.indices[0]:niveles.append((0,self.indices[0][n]))
  for j,plegar in ((1,False),(2,True)):
   k=analizar(calle,plegar)
   if k[1] and k in self.indices[j]:niveles.append((j,self.indices[j][k]))
  tipo,nucleo=analizar(calle)
  if nucleo:
   if not tipo:
    c=[]
    for (t,k),ids in self.indices[1].items():
     if k==nucleo and t:c.extend(ids)
    if c:niveles.append((3,c))
   if tipo:
    c=[]
    for (t,k),ids in self.indices[1].items():
     if t==tipo and misma_declinacion(nucleo,k):c.extend(ids)
    if c:niveles.append((4,c))
  return niveles

 def kazajo(self,nombre,i):
  v=self.vias[i]
  if v.get('kk'):return v['kk']
  # Otro tramo con el mismo nombre ruso puede documentar el nombre kazajo.
  c=self.kazajos.get(nombre,set())
  if len(c)==1:return next(iter(c))
  return None
