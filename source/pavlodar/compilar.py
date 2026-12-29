"""Convierte OpenStreetMap a celdas del motor sin cambiar sus materiales."""
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import math
import re
from collections import defaultdict
from shapely.geometry import Polygon, LineString, Point, box, shape
from shapely.ops import polygonize, unary_union, triangulate, transform
from shapely import make_valid
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree

RAIZ=Path(__file__).resolve().parents[2]
LAT,LON=52.2845,76.9414
OX,OZ=40000,40000
ESCALA_X=111320*math.cos(math.radians(LAT))
ESCALA_Z=111320
BBOX=(52.16,76.80,52.43,77.22)

def proyectar(lon,lat):return (OX+(lon-LON)*ESCALA_X,OZ-(lat-LAT)*ESCALA_Z)
def celda(x,z):return (math.floor((x+128)/256),math.floor((z+243)/256))
def anillo(poly):return [[round(x,2),round(z,2)] for x,z in list(orient(poly,sign=1).exterior.coords)[:-1]]
def partes(g,tipo):
    if g.is_empty:return []
    if g.geom_type==tipo:return [g]
    if hasattr(g,'geoms'):return [p for q in g.geoms for p in partes(q,tipo)]
    return []
def numero(v,defecto):
    try:return float(re.search(r'[\d.]+',str(v).replace(',','.'))[0])
    except (TypeError,ValueError):return defecto
def escribir_bin(ruta,datos):
    contenido=json.dumps(datos,ensure_ascii=False,separators=(',',':')).encode()
    ruta.parent.mkdir(parents=True,exist_ok=True)
    ruta.write_bytes(gzip.compress(contenido,mtime=0))
    return hashlib.sha256(contenido).hexdigest()[:12]

def compilar(archivo,salida,enriquecer=None):
    with gzip.open(archivo,'rt',encoding='utf-8') as f:datos=json.load(f)
    elementos=datos['elements']
    if enriquecer:
        with gzip.open(enriquecer,'rt',encoding='utf-8') as f:complemento=json.load(f)
        etiquetas={e['id']:e.get('tags',{}) for e in complemento['elements'] if e['type']=='way'}
        for e in elementos:
            if e['type']=='way' and e['id'] in etiquetas:e['tags'].update(etiquetas[e['id']])
    a,b=proyectar(BBOX[1],BBOX[0]),proyectar(BBOX[3],BBOX[2])
    limite=transform(lambda x,y,z=None:proyectar(x,y),shape(datos['boundary'])) if datos.get('boundary') else box(min(a[0],b[0]),min(a[1],b[1]),max(a[0],b[0]),max(a[1],b[1]))
    celdas=defaultdict(lambda:[[],[],[],[],[],[],[],[],[]])
    vias_atlas,zonas_atlas,lugares=[],[],[]
    for nombre,lon,lat,clase in datos.get('places',[]):
        x,z=proyectar(lon,lat)
        if limite.covers(Point(x,z)):lugares.append([nombre,'Павлодар',round(x,2),round(z,2),0,.09])
    alturas_reales=0;huellas=0;vias=0;ids=set();poligonos=[];caminos=[]
    anchuras={'motorway':7,'trunk':7,'primary':7,'secondary':7,'tertiary':3.5,'residential':3.5,'unclassified':3.5,'living_street':3.5,'service':3.5,'track':3.5}
    def ficha_via(t):
        via=t.get('highway');unica=t.get('oneway') in ('yes','1','true','-1')
        kutuzov=bool(re.search('кутуз|kutuz',t.get('name','')+' '+t.get('old_name','')+' '+t.get('name:ru',''),re.I))
        carriles=3 if kutuzov and unica else 6 if kutuzov else (2 if numero(t.get('lanes'),0)>=2 or via in ('motorway','trunk','primary','secondary') else 1) if unica else 4 if numero(t.get('lanes'),0)>=4 or via in ('motorway','trunk','primary','secondary') else 2
        return carriles*1.76,unica,carriles
    # La unión completa evita bordillos transversales en cruces y costuras de celdas.
    superficies=[];ejes=[]
    for e in elementos:
        t=e.get('tags',{});g=e.get('geometry',[])
        if e['type']=='way' and t.get('highway') in anchuras and len(g)>1:
            linea=LineString([proyectar(p['lon'],p['lat']) for p in g]).intersection(limite)
            mitad,_,_=ficha_via(t)
            for tramo in partes(linea,'LineString'):
                superficies.append(tramo.buffer(mitad,cap_style=2,join_style=2));ejes.append(tramo)
    calzadas=unary_union(superficies);reserva_calzadas=calzadas.buffer(.12);indice_vias=STRtree(ejes)
    def casillas(g,margen=0):
        x0,z0,x1,z1=g.bounds
        i0,j0=celda(x0-margen,z0-margen);i1,j1=celda(x1+margen,z1+margen)
        for i in range(i0,i1+1):
            for j in range(j0,j1+1):
                yield i,j,box(i*256-128,j*256-243,i*256+128,j*256+13)
    def zona(g,tipo):
        if tipo!=3:g=g.difference(reserva_calzadas)
        for poly in partes(make_valid(g.intersection(limite)),'Polygon'):
            if poly.area<1:continue
            zonas_atlas.append([tipo,anillo(poly)])
            for i,j,caja in casillas(poly):
                for parte in partes(poly.intersection(caja),'Polygon'):
                    if parte.area<.2:continue
                    # El formato del motor admite anillos simples. Triangular sólo los retazos con islas.
                    piezas=[p for p in triangulate(parte) if parte.covers(p)] if parte.interiors else [parte]
                    for pieza in piezas:celdas[f'{i}_{j}'][2].append([tipo,anillo(pieza)])
    aguas_rel=set()
    for e in elementos:
        if e['type']!='relation' or e.get('tags',{}).get('natural')!='water':continue
        lineas=[];huecos=[]
        for m in e.get('members',[]):
            g=m.get('geometry',[])
            if len(g)<2:continue
            try:l=LineString([proyectar(p['lon'],p['lat']) for p in g])
            except (KeyError,ValueError):continue
            (huecos if m.get('role')=='inner' else lineas).append(l)
            aguas_rel.add(m['ref'])
        if lineas:
            agua=unary_union(list(polygonize(unary_union(lineas))))
            if huecos:agua=agua.difference(unary_union(list(polygonize(unary_union(huecos)))))
            zona(agua,3)
    for e in elementos:
        t=e.get('tags',{});geometria=e.get('geometry',[])
        if e['type']!='way' or len(geometria)<2:continue
        puntos=[proyectar(p['lon'],p['lat']) for p in geometria]
        nombre=t.get('name:ru') or t.get('name') or ''
        if 'building' in t and len(puntos)>=4:
            try:formas=partes(make_valid(Polygon(puntos).intersection(limite)),'Polygon')
            except ValueError:continue
            for forma in formas:
                if forma.area<4:continue
                centro=forma.representative_point();i,j=celda(centro.x,centro.y)
                id_=2000000000+e['id']%100000000
                while id_ in ids:id_+=1
                ids.add(id_)
                real='building:levels' in t or 'height' in t
                plantas=numero(t.get('building:levels'),numero(t.get('height'),0)/3.12)
                if plantas<=0:plantas=5 if t['building'] in ('apartments','dormitory') else 2 if t['building'] in ('commercial','office','retail','school','hospital') else 1
                plantas=max(1,min(40,round(plantas)))
                perfil=6 if t['building'] in ('industrial','warehouse','hangar') else 2 if t['building']=='office' else 3 if t['building'] in ('commercial','retail','supermarket') else 4 if t['building'] in ('school','hospital','civic','public','university') else 1 if plantas>2 else 0
                # Приоритет для узнаваемых объектов Павлодара
                nombre_lower = (nombre or '').lower()
                if any(k in nombre_lower for k in ('цум','тц','торговый центр','мол','гипермаркет','супермаркет')):
                    perfil = 3
                    if plantas < 4: plantas = 5
                ring=anillo(forma);frentes=[]
                for k,(x,z) in enumerate(ring):
                    X,Z=ring[(k+1)%len(ring)];l=math.hypot(X-x,Z-z)
                    if l<2.1:continue
                    medio=Point((x+X)/2,(z+Z)/2);via_cerca=ejes[indice_vias.nearest(medio)]
                    q=via_cerca.interpolate(via_cerca.project(medio))
                    if medio.distance(q)<65 and (q.x-medio.x)*(Z-z)-(q.y-medio.y)*(X-x)>l:
                        frentes.append(k)
                celdas[f'{i}_{j}'][1].append([id_,plantas,perfil,ring,frentes])
                poligonos.append(forma);huellas+=1;alturas_reales+=real
                calle=t.get('addr:street','');numero_casa=t.get('addr:housenumber','')
                etiqueta=nombre or (calle+' '+numero_casa).strip()
                if nombre and (t['building'] not in ('yes','house','garage') or plantas>4):
                    lugares.append([nombre,calle,round(centro.x,2),round(centro.y,2),0,.09])
        via=t.get('highway')
        if via in anchuras:
            linea=LineString(puntos).intersection(limite)
            mitad,unica,carriles=ficha_via(t)
            if t.get('oneway')=='-1':linea=LineString(list(reversed(puntos))).intersection(limite)
            tipo=3 if via in ('motorway','trunk','primary') else 2 if via in ('secondary','tertiary') else 1
            nombre=nombre or ('Проезд' if via=='service' else 'Дорога')
            for tramo in partes(linea,'LineString'):
                if tramo.length<.1:continue
                vias+=1;caminos.append((tramo,mitad,nombre))
                vias_atlas.append([tipo,nombre,[[round(x,2),round(z,2)] for x,z in tramo.coords]])
                for i,j,caja in casillas(tramo,mitad+3):
                    for pieza in partes(tramo.intersection(caja.buffer(mitad+3,join_style=2)),'LineString'):
                        if pieza.length<.15:continue
                        camino=[[round(x,2),round(z,2)] for x,z in pieza.coords]
                        celdas[f'{i}_{j}'][0].append([round(mitad*100),tipo,nombre,camino,int(unica),None,0,carriles])
        elif via in ('footway','pedestrian','path','cycleway'):
            zona(LineString(puntos).buffer(1.2,cap_style=2),5)
        if len(puntos)>=4 and puntos[0]==puntos[-1] and 'building' not in t:
            try:poly=make_valid(Polygon(puntos))
            except ValueError:continue
            if t.get('natural')=='water' and e['id'] not in aguas_rel:zona(poly,3)
            elif t.get('leisure') in ('park','garden','playground') or t.get('landuse') in ('grass','forest','meadow','recreation_ground') or t.get('natural')=='wood':
                zona(poly,1 if t.get('leisure') in ('park','garden') else 2)
                if nombre:
                    centro=poly.representative_point()
                    if limite.contains(centro):lugares.append([nombre,'Павлодар',round(centro.x,2),round(centro.y,2),0,.09])
    for pol in partes(calzadas,'Polygon'):
        for i,j,caja in casillas(pol):
            for borde in partes(pol.boundary.intersection(caja),'LineString'):
                if borde.length>.2:celdas[f'{i}_{j}'][4].append([[round(x,2),round(z,2)] for x,z in borde.coords])
    from servicios import compilar_servicios
    compilar_servicios(salida,caminos,poligonos,limite,lugares,celdas,calzadas)
    # Árboles decorativos en zonas verdes, nunca sobre la red vial ni las huellas.
    import random
    rng=random.Random(20261230)
    for id_,d in celdas.items():
        ocupacion=unary_union([Polygon(p[3]) for p in d[1]]+[LineString(v[3]).buffer(v[0]/100+2) for v in d[0]])
        for tipo,ring,*_ in d[2]:
            if tipo not in (1,2):continue
            poly=Polygon(ring)
            if poly.area<40:continue
            x0,z0,x1,z1=poly.bounds
            for _ in range(min(110,round(poly.area/180))):
                x,z=rng.uniform(x0,x1),rng.uniform(z0,z1);p=Point(x,z)
                if poly.contains(p) and not ocupacion.contains(p):d[3].append([round(x,2),round(z,2),round(rng.uniform(5,11),1),rng.choice([0,1,2])])
    # Un inicio transitable junto a la calle de la captura del usuario.
    objetivo=Point(*proyectar(76.9409,52.2838))
    candidatos=sorted(caminos,key=lambda c:c[0].distance(objetivo))
    unidos=unary_union([p for p in poligonos if p.distance(objetivo)<500])
    inicio=None
    for linea,mitad,nombre in candidatos[:20]:
        if mitad<4:continue
        s=linea.project(objetivo)
        for delta in (0,12,-12,25,-25,40,-40):
            q=linea.interpolate(max(1,min(linea.length-1,s+delta)))
            a=linea.interpolate(max(0,s+delta-1));b=linea.interpolate(min(linea.length,s+delta+1))
            dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz)
            if l<.1:continue
            for lado in (1,-1):
                x,z=q.x+lado*dz/l*(mitad+2),q.y-lado*dx/l*(mitad+2)
                if unidos.distance(Point(x,z))>1.2:
                    inicio=[round(x,2),round(z,2),math.atan2(-dx,dz),.09];break
            if inicio:break
        if inicio:break
    assert inicio,'No se encontró un punto de aparición libre'
    sellos={}
    for id_,d in celdas.items():
        d.append({'source':'OSM','id':id_})
        sellos[id_]=escribir_bin(salida/'pavlodar'/f'{id_}.bin',d)
    atlas_sello=escribir_bin(salida/'pavlodar'/'atlas.bin',[vias_atlas,zonas_atlas,lugares])
    calles=defaultdict(list)
    for tipo,nombre,path in vias_atlas:
        if len(path)>1 and nombre not in ('Проезд','Дорога'):calles[nombre].append(path)
    destacados=sorted(lugares,key=lambda q:math.hypot(q[2]-inicio[0],q[3]-inicio[1]))[:200]
    frontera=[{'outer':anillo(p),'holes':[[[round(x,2),round(z,2)] for x,z in list(h.coords)[:-1]] for h in p.interiors]} for p in partes(limite,'Polygon')]
    manifiesto={'source':'User-provided Geofabrik GeoPackage / OpenStreetMap contributors','license':'ODbL-1.0','osm_timestamp':datos.get('osm3s',{}).get('timestamp_osm_base'),'boundary':frontera,
      'projection':{'origin_lat':LAT,'origin_lon':LON,'offset_x':OX,'offset_z':OZ,'meters_per_degree_lon':ESCALA_X,'meters_per_degree_lat':ESCALA_Z},
      'bounds':list(limite.bounds),'spawn':inicio,'cells':sellos,'atlas':atlas_sello,'places':destacados,
      'counts':{'buildings':huellas,'roads':vias,'known_building_heights':alturas_reales,'estimated_building_heights':huellas-alturas_reales,'cells':len(celdas),'places':len(lugares)}}
    (salida/'pavlodar'/'manifest.json').write_text(json.dumps(manifiesto,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    js='// Lo genera source/pavlodar/compilar.py. Datos OSM, ODbL 1.0.\n'
    js+='export const PAVLODAR='+json.dumps({k:v for k,v in manifiesto.items() if k not in ('cells','places')},ensure_ascii=False,separators=(',',':'))+'\n'
    js+='export const CELDAS='+json.dumps(sellos,separators=(',',':'))+'\n'
    js+='export const PARADAS='+json.dumps(destacados,ensure_ascii=False,separators=(',',':'))+'\n'
    (salida/'pavlodarDatos.js').write_text(js,encoding='utf-8')
    print(json.dumps(manifiesto['counts'],ensure_ascii=False,indent=2))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input',type=Path,required=True)
    parser.add_argument('--dist',type=Path,default=RAIZ/'dist')
    parser.add_argument('--enrich',type=Path)
    args=parser.parse_args();compilar(args.input,args.dist,args.enrich)
