"""Convierte OpenStreetMap a celdas del motor sin cambiar sus materiales."""
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import math
import re
import sqlite3
from collections import Counter, defaultdict
from shapely import from_wkb, make_valid
from shapely.geometry import Polygon, LineString, Point, box, shape, mapping
from shapely.ops import polygonize, unary_union, triangulate, transform
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree
from calles import Calles, es_kazajo

RAIZ=Path(__file__).resolve().parents[2]
LAT,LON=52.2845,76.9414
OX,OZ=40000,40000
ESCALA_X=111320*math.cos(math.radians(LAT))
ESCALA_Z=111320
BBOX=(52.16,76.80,52.43,77.22)

CLAVES_COMERCIALES=(
    'цум','новый цум','тц','трц','торговый центр','торговый дом',
    'артур','батыр молл','квазар','атриум','гринвич','байтерек',
    'мол','гипермаркет','супермаркет','small','magnum'
)
CLAVES_MALL_ALTO=('цум','новый цум','тц','трц','торговый центр','торговый дом')
TIPOS_BAJOS={'garage','garages','shed','roof','barn','carport','kiosk','cabin','greenhouse','ruins','static_caravan'}
TIPOS_INDUSTRIAL={'industrial','warehouse','hangar','manufacture','factory','service','transformer_tower','storage_tank'}
TIPOS_CASAS={'house','detached','semidetached_house','bungalow','terrace'}
TIPOS_RESIDENCIAL={'apartments','dormitory','residential'}
TIPOS_INSTITUCIONAL={'school','kindergarten','hospital','college','university'}
TIPOS_CIVICO={'civic','public','cathedral','church','mosque','museum','theatre','palace','train_station'}
TIPOS_COMERCIAL={'commercial','retail','supermarket'}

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

def _leer_wkb_gpkg(blob):
    codigo=(blob[3]>>1)&7
    n={0:0,1:4,2:6,3:6,4:8}[codigo]
    return from_wkb(blob[8+8*n:])

def cargar_desde_gpkg(ruta_gpkg):
    conn=sqlite3.connect(ruta_gpkg.resolve().as_uri()+'?mode=ro',uri=True)
    conn.row_factory=sqlite3.Row
    ciudad=make_valid(_leer_wkb_gpkg(conn.execute('SELECT geom FROM pavlodar_boundary').fetchone()['geom']))
    elementos=[];lugares=[];poi_malls=set()
    tablas=[
        'gis_osm_buildings_a_free','gis_osm_roads_free','gis_osm_water_a_free',
        'gis_osm_waterways_free','gis_osm_landuse_a_free','gis_osm_places_free',
        'gis_osm_pois_free','gis_osm_pois_a_free','gis_osm_natural_a_free',
        'gis_osm_transport_free','gis_osm_railways_free'
    ]
    for fila in conn.execute("SELECT osm_id, fclass FROM gis_osm_pois_a_free WHERE fclass IN ('mall','department_store','supermarket')"):
        poi_malls.add(int(fila['osm_id']))
    for tabla in tablas:
        for fila in conn.execute('SELECT * FROM '+tabla):
            g=make_valid(_leer_wkb_gpkg(fila['geom']))
            if g.is_empty:continue
            id_=int(fila['osm_id']);nombre=fila['name'] or '';clase=fila['fclass']
            if tabla=='gis_osm_buildings_a_free':
                for parte in partes(g,'Polygon'):
                    tags={'building':fila['type'] or 'yes'}
                    if nombre:tags['name']=nombre
                    if id_ in poi_malls:tags['_poi_mall']='1'
                    elementos.append({'type':'way','id':id_,'tags':tags,'geometry':[{'lon':x,'lat':y} for x,y in parte.exterior.coords]})
            elif tabla=='gis_osm_roads_free':
                # Geofabrik distingue los caminos según tracktype; en OSM todos son highway=track.
                if clase in ('track_grade1','track_grade2','track_grade3','track_grade4','track_grade5'):clase='track'
                tags={'highway':clase,'name':nombre,'oneway':'yes' if fila['oneway']=='F' else '-1' if fila['oneway']=='T' else 'no'}
                for parte in partes(g,'LineString'):
                    elementos.append({'type':'way','id':id_,'tags':tags,'geometry':[{'lon':x,'lat':y} for x,y in parte.coords]})
            elif tabla in ('gis_osm_water_a_free','gis_osm_landuse_a_free','gis_osm_natural_a_free'):
                for parte in partes(g,'Polygon'):
                    tags={'natural':'water'} if tabla=='gis_osm_water_a_free' else {'leisure':'park'} if clase=='park' else {'landuse':clase}
                    if nombre:tags['name']=nombre
                    elementos.append({'type':'way','id':id_,'tags':tags,'geometry':[{'lon':x,'lat':y} for x,y in parte.exterior.coords]})
            if nombre and tabla in ('gis_osm_pois_free','gis_osm_pois_a_free','gis_osm_transport_free','gis_osm_places_free'):
                p=g.representative_point();lugares.append([nombre,p.x,p.y,clase])
    conn.close()
    return {
        'elements':elementos,'places':lugares,
        'osm3s':{'timestamp_osm_base':'2026-12-28T21:21:02Z'},
        'boundary':mapping(ciudad),'source_file':ruta_gpkg.name
    }

def dimensiones_huella(forma):
    area=forma.area
    mrr=forma.minimum_rotated_rectangle
    if mrr.geom_type=='Polygon':
        coords=list(mrr.exterior.coords)
        s1=math.hypot(coords[1][0]-coords[0][0],coords[1][1]-coords[0][1])
        s2=math.hypot(coords[2][0]-coords[1][0],coords[2][1]-coords[1][1])
        ancho=min(s1,s2);largo=max(s1,s2)
    else:
        ancho=largo=math.sqrt(max(area,1.0))
    return area,ancho,largo,largo/max(ancho,0.5)

def estimar_plantas(btype,area,ancho,aspecto,es_comercial,es_mall_alto,h):
    if btype in TIPOS_BAJOS:
        return 1
    if btype in TIPOS_INDUSTRIAL:
        return 2 if 600<=area<2500 else 1
    if btype in TIPOS_CASAS:
        return 1 if area<170 else 2 if area<380 else 3
    if btype in TIPOS_RESIDENCIAL:
        if area<350:return 2
        if area<650:return 4
        if area>=1500 and ancho<=20 and h%3==0:return 9
        return 5
    if btype=='kindergarten':
        return 2
    if btype in TIPOS_INSTITUCIONAL or btype in TIPOS_CIVICO:
        return 2 if area<450 else 3 if area<2200 else 4
    if btype=='office':
        return 2 if area<300 else 3 if area<1000 else 5
    if es_comercial or btype in TIPOS_COMERCIAL:
        if area<260:return 1
        if area<1200:return 2
        if area<2800:return 3
        return 4 if es_mall_alto else 2
    # Edificios genéricos (building=yes) sin etiqueta de niveles:
    # distinguir bloques residenciales estrechos de naves o almacenes anchos.
    if area<135:return 1
    if area<250:return 2 if area>=175 else 1
    if area<500:return 3 if area>=370 and ancho<=20 else 2
    if area<2500:
        if ancho<=22 and aspecto>=1.7:
            return 3 if area<750 else 4 if area<1050 else 5
        return 2 if area<1400 else 3 if area<2000 else 2
    return 2 if area<6000 else 1

def elegir_perfil(btype,plantas,area,ancho,es_comercial,h):
    if es_comercial or btype in TIPOS_COMERCIAL:
        return 3
    if btype in TIPOS_INDUSTRIAL or btype in ('garage','garages'):
        return 6
    if btype=='office':
        return 2
    if btype in TIPOS_INSTITUCIONAL:
        return 4
    if btype in TIPOS_CIVICO:
        return 7
    if btype in TIPOS_BAJOS:
        return 6 if area>=80 else 0
    if plantas>=4 and area>=600 and ancho>18 and btype=='yes' and h%5==0:
        return 2
    if plantas>=3:
        return 0 if plantas<=4 and h%7==0 else 1
    if area<240:
        # Casas particulares: mezcla determinista de cubierta inclinada (perfil 5) y baja (perfil 0).
        return 5 if (h%20)<13 else 0
    if area<1200:
        r=h%20
        if r<10:return 0
        if r<15:return 3
        if r<18 and area<400:return 5
        return 4
    if area<2500:
        return 3 if h%2==0 else 6
    return 6

def categoria_hito(btype,nombre_lower,es_comercial):
    if es_comercial or btype in TIPOS_COMERCIAL:
        if any(k in nombre_lower for k in ('супермаркет','гипермаркет','small','magnum')):
            return 'supermarket'
        return 'mall'
    if btype in ('school','college','university','kindergarten') or any(k in nombre_lower for k in ('школ','лицей','гимназ','университет','колледж','детский сад')):
        return 'education'
    if btype=='hospital' or any(k in nombre_lower for k in ('больниц','поликлиник','госпитал','клиник')):
        return 'healthcare'
    if btype in TIPOS_CIVICO or any(k in nombre_lower for k in ('театр','музей','дворец','библиотек','мечет','собор','вокзал','акимат')):
        return 'civic'
    return 'landmark'

MAPA=RAIZ/'map-source'
OSM_EDIFICIOS=MAPA/'pavlodar_osm_tags.json.gz'
OSM_DIRECCIONES=MAPA/'pavlodar_osm_addr_nodes.json.gz'
OSM_CALLES=MAPA/'pavlodar_osm_road_names.json.gz'
BASE_MAIN=MAPA/'pavlodar_base_main.json'
OSM_GEOMETRIA=MAPA/'pavlodar_osm_road_geometry.json'
OSM_CARRILES=MAPA/'pavlodar_osm_road_lanes.json'

def orientado(parte,origen):
    # Comprueba que el recorte conserva el sentido de la línea original.
    l=parte.length
    p=parte.interpolate(l*.25);q=parte.interpolate(l*.5);r=parte.interpolate(l*.75)
    a,b,c=origen.project(p),origen.project(q),origen.project(r)
    # En anillos, dos puntos cercanos pueden cruzar el inicio/fin.
    voto=0
    for u,v,pu,pv in ((a,b,p,q),(b,c,q,r)):
        delta=v-u
        if origen.is_closed and abs(delta)>origen.length/2:
            delta+= -origen.length if delta>0 else origen.length
        voto+=1 if delta>0 else -1 if delta<0 else 0
    return voto>=0

def cortar_via(puntos,cajas):
    """Reparte un trazado entre celdas que se solapan sin romper la red.

    Todos los cortes se insertan como vértices del trazado completo, una sola vez y ya
    redondeados: las celdas vecinas comparten así los mismos nodos en la zona de solape.
    puntos: vértices en metros. cajas: [(clave,x0,z0,x1,z1)]. Devuelve [(clave,camino)].
    """
    def tramo_en_caja(a,b,caja):
        t0,t1=0.,1.
        for p,q,lo,hi in ((a[0],b[0],caja[1],caja[3]),(a[1],b[1],caja[2],caja[4])):
            d=q-p
            if abs(d)<1e-12:
                if p<lo or p>hi:return None
                continue
            u,v=(lo-p)/d,(hi-p)/d
            if u>v:u,v=v,u
            t0=max(t0,u);t1=min(t1,v)
        return (t0,t1) if t1-t0>1e-12 else None
    nudos=[];intervalos={c[0]:[] for c in cajas}
    for i,(a,b) in enumerate(zip(puntos,puntos[1:])):
        l=math.dist(a,b)
        if l<1e-9:continue
        # Un corte pegado a un vértice usa ese vértice: transito.js une nodos cada 0,1 m.
        margen=.3/l
        def ajustar(t):return 0. if t<margen and t<=.5 else 1. if t>1-margen else t
        cortes={0.,1.}
        for caja in cajas:
            r=tramo_en_caja(a,b,caja)
            if not r:continue
            r=(ajustar(r[0]),ajustar(r[1]))
            if r[1]>r[0]:cortes.update(r);intervalos[caja[0]].append((i,)+r)
        cortes=sorted(cortes);unidos=[cortes[0]]
        for t in cortes[1:-1]:
            if (t-unidos[-1])*l>=.3:unidos.append(t)
        unidos.append(1.)
        for t,u in zip(unidos,unidos[1:]):nudos.append((i,t,u))
    def punto(i,t):
        a,b=puntos[i],puntos[i+1]
        return [round(a[0]+(b[0]-a[0])*t,2),round(a[1]+(b[1]-a[1])*t,2)] if 0<t<1 else [round(v,2) for v in (b if t else a)]
    salida=[]
    for clave,partes_ in intervalos.items():
        dentro=defaultdict(list)
        for i,t,u in partes_:dentro[i].append((t,u))
        camino=[]
        def cerrar():
            if len(camino)>1 and sum(math.dist(p,q) for p,q in zip(camino,camino[1:]))>=.15:salida.append((clave,list(camino)))
            camino.clear()
        for i,t,u in nudos:
            m=(t+u)/2
            if any(p<=m<=q for p,q in dentro[i]):
                if not camino:camino.append(punto(i,t))
                camino.append(punto(i,u))
            else:cerrar()
        cerrar()
    return salida

def nombre_kazajo(t):
    if t.get('name:kk'):return t['name:kk'].strip()
    # El nombre principal de OSM también documenta el kazajo si la misma vía tiene name:ru distinto.
    n=(t.get('_nombre_osm') or '').strip()
    ru=(t.get('name:ru') or '').strip()
    if n and ru and n!=ru and t.get('name','').strip() in ('',n) and es_kazajo(n):return n
    return ''

def compilar(archivo,salida,enriquecer=None,nodos_dir=None):
    base=None
    if archivo.suffix.lower()=='.gpkg':
        datos=cargar_desde_gpkg(archivo)
        enriquecer=enriquecer or OSM_EDIFICIOS
        nodos_dir=nodos_dir or OSM_DIRECCIONES
        base=json.loads(BASE_MAIN.read_text(encoding='utf-8'))
        with gzip.open(OSM_CALLES,'rt',encoding='utf-8') as f:calles_osm=json.load(f)
        traducciones={e['id']:e.get('tags',{}) for e in calles_osm['elements'] if e['type']=='way'}
        for e in datos['elements']:
            t=e['tags']
            if 'highway' in t and e['id'] in traducciones:
                o=traducciones[e['id']]
                for k in ('name:ru','name:kk','alt_name'):
                    if o.get(k):t[k]=o[k]
                if o.get('name'):t['_nombre_osm']=o['name']
        # GeoPackage оставил от некоторых проездов только кольцо, потеряв начало линии до улицы.
        if OSM_GEOMETRIA.exists():
            complemento_vias=json.loads(OSM_GEOMETRIA.read_text(encoding='utf-8'))
            completas={e['id']:e for e in complemento_vias['elements']}
            carriles_enlaces=complemento_vias.get('link_lanes',{})
            for e in datos['elements']:
                t=e['tags']
                if 'highway' not in t:continue
                if str(e['id']) in carriles_enlaces and t['highway'].endswith('_link'):
                    t['lanes']=carriles_enlaces[str(e['id'])]
                if e['id'] in completas:
                    e['_geometria_anterior']=e['geometry']
                    e['geometry']=completas[e['id']]['geometry']
        # В GeoPackage нет столбца lanes: берём число полос из сохранённых тегов OSM.
        if OSM_CARRILES.exists():
            carriles_osm={e['id']:e['tags']['lanes'] for e in json.loads(OSM_CARRILES.read_text(encoding='utf-8'))['elements'] if e.get('tags',{}).get('lanes')}
            for e in datos['elements']:
                t=e['tags']
                if 'highway' in t and e['id'] in carriles_osm:t['lanes']=carriles_osm[e['id']]
        conservados={}
        for m in base.get('place_names',[]):
            for id_ in m['osm_ids']:conservados[(id_,m['from'])]=m['to']
        for e in datos['elements']:
            t=e['tags']
            k=(e['id'],t.get('name'))
            if 'building' not in t and 'highway' not in t and k in conservados:
                t['name:ru']=conservados[k]
    else:
        with gzip.open(archivo,'rt',encoding='utf-8') as f:datos=json.load(f)
    elementos=datos['elements']
    if enriquecer:
        with gzip.open(enriquecer,'rt',encoding='utf-8') as f:complemento=json.load(f)
        etiquetas={e['id']:e.get('tags',{}) for e in complemento['elements'] if e['type'] in ('way','relation')}
        for e in elementos:
            if e['type']=='way' and 'building' in e.get('tags',{}) and e['id'] in etiquetas:
                extra={k:v for k,v in etiquetas[e['id']].items() if k in ('height','building:levels','name','name:ru','addr:street','addr:housenumber','building','shop','amenity')}
                e['tags'].update(extra)
    nodos_direccion=[]
    if nodos_dir:
        with gzip.open(nodos_dir,'rt',encoding='utf-8') as f:nd=json.load(f)
        for e in nd.get('elements',[]):
            if e.get('type')!='node':continue
            t=e.get('tags',{})
            hn=(t.get('addr:housenumber') or '').strip()
            if not hn:continue
            px,pz=proyectar(e['lon'],e['lat'])
            nodos_direccion.append((Point(px,pz),(t.get('addr:street') or '').strip(),hn,(t.get('name:ru') or t.get('name') or '').strip()))
    indice_nodos=STRtree([p for p,_,_,_ in nodos_direccion]) if nodos_direccion else None

    a,b=proyectar(BBOX[1],BBOX[0]),proyectar(BBOX[3],BBOX[2])
    limite=transform(lambda x,y,z=None:proyectar(x,y),shape(datos['boundary'])) if datos.get('boundary') else box(min(a[0],b[0]),min(a[1],b[1]),max(a[0],b[0]),max(a[1],b[1]))
    celdas=defaultdict(lambda:[[],[],[],[],[],[],[],[],[]])
    vias_atlas,zonas_atlas,lugares=[],[],[]
    for nombre,lon,lat,clase in datos.get('places',[]):
        x,z=proyectar(lon,lat)
        if limite.covers(Point(x,z)):lugares.append([nombre,'Павлодар',round(x,2),round(z,2),0,.09])
    alturas_reales=0;huellas=0;vias=0;ids=set();poligonos=[];caminos=[]
    dir_reales=0;dir_calle_derivada=0;dir_solo_calle=0;dir_sin_datos=0
    hitos=[]
    anchuras={'motorway':7,'trunk':7,'primary':7,'secondary':7,'tertiary':3.5,'residential':3.5,'unclassified':3.5,'living_street':3.5,'service':3.5,'track':3.5,
                'motorway_link':3.5,'trunk_link':3.5,'primary_link':3.5,'secondary_link':3.5,'tertiary_link':3.5}
    # Anchura de las calles del centro por identificador OSM (map-source/pavlodar_center_width.csv).
    ancho_centro={}
    tabla_centro=MAPA/'pavlodar_center_width.csv'
    if tabla_centro.exists():
        import csv
        with tabla_centro.open(encoding='utf-8',newline='') as f:
            for fila in csv.DictReader(f):
                ancho_centro[int(fila['osm_way_id'])]=int(fila['lanes'])
    def ficha_via(t,id_via=None):
        via=t.get('highway');unica=t.get('oneway') in ('yes','1','true','-1')
        # El antiguo Кутузова es ahora el проспект Нурсултана Назарбаева (Нұрсұлтан Назарбаев даңғылы).
        kutuzov=bool(re.search('кутуз|kutuz|назарбаев|nazarbaye?v', ' '.join(t.get(k,'') or '' for k in ('name','old_name','name:ru','name:kk','_nombre_osm')),re.I))
        carriles=3 if kutuzov and unica else 6 if kutuzov else (2 if numero(t.get('lanes'),0)>=2 or via in ('motorway','trunk','primary','secondary') else 1) if unica else 4 if numero(t.get('lanes'),0)>=4 or via in ('motorway','trunk','primary','secondary') else 2
        if via.endswith('_link'):
            # Съезды не получают ширину всей главной улицы из-за общего названия.
            indicados=int(numero(t.get('lanes'),0))
            carriles=indicados if indicados>0 else 2
        # La tabla sólo ensancha respecto a la regla general; Назарбаева no cambia.
        if id_via in ancho_centro and not kutuzov and ancho_centro[id_via]>carriles:
            carriles=ancho_centro[id_via]
        return carriles*1.76,unica,carriles
    # La unión completa evita bordillos transversales en cruces y costuras de celdas.
    superficies=[];ejes=[];ejes_nom=[];nombres_ejes=[]
    # Фасады и адреса зданий сохраняют привязку к прежней сети: добавляются только дороги.
    ejes_edificios=[]
    def anterior(e):
        t=e.get('tags',{})
        return not (t.get('highway') or '').endswith('_link')
    for e in elementos:
        t=e.get('tags',{});g=e.get('geometry',[])
        if e['type']=='way' and t.get('highway') in anchuras and len(g)>1:
            linea=LineString([proyectar(p['lon'],p['lat']) for p in g]).intersection(limite)
            mitad,_,_=ficha_via(t,e['id'])
            nom_via=(t.get('name:ru') or t.get('name') or '').strip()
            for tramo in partes(linea,'LineString'):
                if e['id']==58096371 and tramo.bounds[3]>39938.9 and tramo.bounds[1]<40412.1:
                    # Проезжая часть участка Кривенко–Естая шире: полуширина 9,68 м.
                    x0,za,x1,zb=tramo.bounds;caja=box(x0-50,39938.96,x1+50,40412.01)
                    for t in partes(tramo.intersection(caja),'LineString'):superficies.append(t.buffer(9.68,cap_style=2,join_style=2))
                    for t in partes(tramo.difference(caja),'LineString'):superficies.append(t.buffer(mitad,cap_style=2,join_style=2))
                else:superficies.append(tramo.buffer(mitad,cap_style=2,join_style=2))
                ejes.append(tramo)
            if anterior(e):
                previa=LineString([proyectar(p['lon'],p['lat']) for p in e.get('_geometria_anterior',g)]).intersection(limite)
                for tramo in partes(previa,'LineString'):
                    ejes_edificios.append(tramo)
                    if nom_via and nom_via not in ('Проезд','Дорога'):
                        ejes_nom.append(tramo);nombres_ejes.append(nom_via)
    calzadas=unary_union(superficies);reserva_calzadas=calzadas.buffer(.12);indice_vias=STRtree(ejes_edificios)
    vias_idiomas=[]
    if base is not None:
        for e in elementos:
            t=e.get('tags',{});g=e.get('geometry',[])
            if e['type']!='way' or t.get('highway') not in anchuras or len(g)<2 or not anterior(e):continue
            g=e.get('_geometria_anterior',g)
            nom=(t.get('name:ru') or t.get('name') or '').strip()
            if not nom or nom in ('Проезд','Дорога'):continue
            linea=LineString([proyectar(p['lon'],p['lat']) for p in g]).intersection(limite)
            alias=list(dict.fromkeys(v.strip() for v in (t.get('name'),t.get('_nombre_osm'),t.get('name:ru'),t.get('name:kk'),t.get('alt_name')) if v and v.strip()))
            for tramo in partes(linea,'LineString'):
                vias_idiomas.append({'linea':tramo,'nombre':nom,'aliases':alias,'ru':(t.get('name:ru') or '').strip(),'kk':nombre_kazajo(t)})
    normalizador=Calles(vias_idiomas) if base is not None else None
    estad_calles=defaultdict(Counter)
    kazajo_por_calle=defaultdict(Counter)
    kazajo_sin=Counter()
    indice_vias_nom=STRtree(ejes_nom) if ejes_nom else None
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
        nombre=(t.get('name:ru') or t.get('name') or '').strip()
        if 'building' in t and len(puntos)>=4:
            try:formas=partes(make_valid(Polygon(puntos).intersection(limite)),'Polygon')
            except ValueError:continue
            for forma in formas:
                if forma.area<4:continue
                centro=forma.representative_point();i,j=celda(centro.x,centro.y)
                id_=2000000000+e['id']%100000000
                while id_ in ids:id_+=1
                ids.add(id_)
                btype=(t.get('building') or 'yes').strip()
                area,ancho,largo,aspecto=dimensiones_huella(forma)
                h=(id_*2654435761)&0xFFFFFFFF
                nombre_lower=nombre.lower()
                es_comercial=bool(t.get('_poi_mall')) or t.get('shop') in ('mall','department_store','supermarket') or any(k in nombre_lower for k in CLAVES_COMERCIALES)
                es_mall_alto=bool(t.get('_poi_mall')) or any(k in nombre_lower for k in CLAVES_MALL_ALTO)
                real='building:levels' in t or 'height' in t
                plantas=numero(t.get('building:levels'),numero(t.get('height'),0)/3.12)
                if plantas<=0:
                    real=False
                    plantas=estimar_plantas(btype,area,ancho,aspecto,es_comercial,es_mall_alto,h)
                plantas=max(1,min(40,round(plantas)))
                perfil=elegir_perfil(btype,plantas,area,ancho,es_comercial,h)
                ring=anillo(forma);frentes=[]
                for k,(x,z) in enumerate(ring):
                    X,Z=ring[(k+1)%len(ring)];l=math.hypot(X-x,Z-z)
                    if l<2.1:continue
                    medio=Point((x+X)/2,(z+Z)/2);via_cerca=ejes_edificios[indice_vias.nearest(medio)]
                    q=via_cerca.interpolate(via_cerca.project(medio))
                    if medio.distance(q)<65 and (q.x-medio.x)*(Z-z)-(q.y-medio.y)*(X-x)>l:
                        frentes.append(k)
                calle=(t.get('addr:street') or '').strip()
                numero_casa=(t.get('addr:housenumber') or '').strip()
                derivado=0
                if not numero_casa and indice_nodos is not None:
                    for ni in indice_nodos.query(forma.buffer(5)):
                        np,nc,nhn,nnom=nodos_direccion[ni]
                        if forma.covers(np) or forma.distance(np)<=3:
                            numero_casa=nhn
                            if nc and not calle:calle=nc
                            if nnom and not nombre:nombre=nnom;nombre_lower=nombre.lower()
                            break
                if numero_casa and not calle and indice_vias_nom is not None:
                    vi=indice_vias_nom.nearest(centro)
                    if ejes_nom[vi].distance(forma)<95:
                        calle=nombres_ejes[vi];derivado=1
                calle_kk=None
                if normalizador is not None and calle:
                    nueva,calle_kk,coincide=normalizador.resolver(calle,forma)
                    estado='renamed' if nueva!=calle else 'matched' if coincide else 'unmatched'
                    estad_calles[calle][(estado,nueva)]+=1
                    calle=nueva
                    if calle_kk:kazajo_por_calle[calle][calle_kk]+=1
                    else:kazajo_sin[calle]+=1
                if numero_casa and calle:
                    if derivado:dir_calle_derivada+=1
                    else:dir_reales+=1
                elif calle:
                    dir_solo_calle+=1
                else:
                    dir_sin_datos+=1
                # Ficha compacta opcional como 6.º elemento de la huella: [calle, numero, nombre?, flags?]
                predio=[id_,plantas,perfil,ring,frentes]
                if calle or numero_casa or nombre:
                    ficha=[calle,numero_casa]
                    if nombre or derivado:
                        ficha.append(nombre)
                    if derivado:
                        ficha.append(1)
                    if calle_kk:
                        while len(ficha)<4:ficha.append('' if len(ficha)==2 else 0)
                        ficha.append(calle_kk)
                    predio.append(ficha)
                celdas[f'{i}_{j}'][1].append(predio)
                poligonos.append(forma);huellas+=1;alturas_reales+=int(real)
                if nombre and (btype not in ('yes','house','garage') or plantas>4 or es_comercial):
                    lugares.append([nombre,calle,round(centro.x,2),round(centro.y,2),0,.09])
                if nombre and (es_comercial or btype in TIPOS_INSTITUCIONAL or btype in TIPOS_CIVICO or area>=1000):
                    hitos.append({
                        'id':id_,'nombre':nombre,'categoria':categoria_hito(btype,nombre_lower,es_comercial),
                        'calle':calle,'numero':numero_casa,'x':round(centro.x,2),'z':round(centro.y,2),
                        'plantas':plantas,'plantasEstimadas':not real
                    })
        via=t.get('highway')
        if via in anchuras:
            linea=LineString(puntos).intersection(limite)
            mitad,unica,carriles=ficha_via(t,e['id'])
            origen=LineString(list(reversed(puntos)) if t.get('oneway')=='-1' else puntos)
            if t.get('oneway')=='-1':linea=origen.intersection(limite)
            clase_via=via[:-5] if via.endswith('_link') else via
            tipo=3 if clase_via in ('motorway','trunk','primary') else 2 if clase_via in ('secondary','tertiary') else 1
            nombre_via=nombre or ('Проезд' if via=='service' else 'Дорога')
            for tramo in partes(linea,'LineString'):
                if tramo.length<.1:continue
                if unica and not orientado(tramo,origen):
                    tramo=LineString(list(tramo.coords)[::-1])
                vias+=1;caminos.append((tramo,mitad,nombre_via))
                # Atlas: [tipo, nombre, trazado, sentido?]. 1 = sentido único según el trazado.
                entrada=[tipo,nombre_via,[[round(x,2),round(z,2)] for x,z in tramo.coords]]
                if unica:entrada.append(1)
                vias_atlas.append(entrada)
                margen=mitad+3
                cajas=[(f'{i}_{j}',i*256-128-margen,j*256-243-margen,i*256+128+margen,j*256+13+margen) for i,j,_ in casillas(tramo,margen)]
                for clave,camino in cortar_via(list(tramo.coords),cajas):
                    # Сатпаева от Кривенко до Естая (z 39939–40412): 6 полос при полуширине 9,68 м.
                    # Точки служб рядом отодвинуты на тротуар до 11,28 м от оси.
                    if e['id']==58096371 and camino and all(39938.9<=q[1]<=40412.1 for q in camino):
                        celdas[clave][0].append([968,tipo,nombre_via,camino,int(unica),None,0,6]);continue
                    celdas[clave][0].append([round(mitad*100),tipo,nombre_via,camino,int(unica),None,0,carriles])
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
    hitos.sort(key=lambda q:(0 if q['categoria'] in ('mall','supermarket') else 1, math.hypot(q['x']-OX,q['z']-OZ)))
    compilar_servicios(salida,caminos,poligonos,limite,lugares,celdas,calzadas,hitos,base['services'] if base else None)
    # Árboles decorativos en zonas verdes, nunca sobre la red vial ni las huellas.
    import random
    rng=random.Random(20261230)
    for id_,d in celdas.items():
        ocupacion=unary_union([Polygon(p[3]) for p in d[1]]+[LineString(v[3]).buffer(v[0]/100+2) for v in d[0]])
        for tipo,ring,*_ in d[2]:
            if tipo not in (1,2):continue
            poly=Polygon(ring)
            if poly.area<90:continue
            x0,z0,x1,z1=poly.bounds
            for _ in range(min(30,int(poly.area/160))):
                p=Point(rng.uniform(x0,x1),rng.uniform(z0,z1))
                if poly.contains(p) and ocupacion.distance(p)>2.8:
                    d[3].append([round(p.x,2),round(p.y,2),round(rng.uniform(6,13),1),rng.randint(0,5)])
    # Aparición en la acera más cercana al centro real, nunca en un edificio ni en la calzada.
    unidos=unary_union(poligonos)
    objetivo=Point(OX,OZ);inicio=None
    for linea,mitad,_ in sorted(caminos,key=lambda c:c[0].distance(objetivo))[:20]:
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
    # Северо-западный край парковки перед City Centre, на пешеходной площадке.
    inicio=[39942.7, 40036.7, 2.8596881075, 0.09]
    # Наземные пешеходные переходы OSM по всему городу: слой d[7] = [x, z, угол оси дороги в радианах, полуширина в метрах].
    # Та же логика, что в source/pavlodar/cruces.py (узлы highway=crossing и линии footway=crossing).
    источник_переходов=MAPA/'pavlodar_osm_crossings.json.gz'
    if источник_переходов.exists():
        from cruces import заполнить
        print('Пешеходные переходы: '+json.dumps(заполнить(celdas,источник_переходов,limite),ensure_ascii=False))
    from dorogi import aplicar as закрыть_разрывы
    print('Разрывы перекрёстков: '+json.dumps(закрыть_разрывы(celdas),ensure_ascii=False))
    from doma_doroga import aplicar as убрать_дома_с_дороги
    print('Дома на дороге: '+json.dumps(убрать_дома_с_дороги(celdas),ensure_ascii=False))
    sellos={}
    for id_,d in celdas.items():
        d.append({'source':'OSM','id':id_})
        sellos[id_]=escribir_bin(salida/'pavlodar'/f'{id_}.bin',d)
    atlas_sello=escribir_bin(salida/'pavlodar'/'atlas.bin',[vias_atlas,zonas_atlas,lugares])
    calles=defaultdict(list)
    for tipo,nombre,path,*_ in vias_atlas:
        if len(path)>1 and nombre not in ('Проезд','Дорога'):calles[nombre].append(path)
    destacados=sorted(lugares,key=lambda q:math.hypot(q[2]-inicio[0],q[3]-inicio[1]))[:200]
    if base is not None:
        # PARADAS se consulta por índice: conservar el contenido y el orden de main.
        # Son ubicaciones de los propios lugares, que pueden estar dentro de su edificio.
        destacados=[list(q) for q in base['stops']]
    frontera=[{'outer':anillo(p),'holes':[[[round(x,2),round(z,2)] for x,z in list(h.coords)[:-1]] for h in p.interiors]} for p in partes(limite,'Polygon')]
    manifiesto={'source':'User-provided Geofabrik GeoPackage / OpenStreetMap contributors','license':'ODbL-1.0','osm_timestamp':datos.get('osm3s',{}).get('timestamp_osm_base'),'boundary':frontera,
      'projection':{'origin_lat':LAT,'origin_lon':LON,'offset_x':OX,'offset_z':OZ,'meters_per_degree_lon':ESCALA_X,'meters_per_degree_lat':ESCALA_Z},
      'bounds':list(limite.bounds),'spawn':inicio,'cells':sellos,'atlas':atlas_sello,'places':destacados,'landmarks':hitos,
      'counts':{'buildings':huellas,'roads':vias,'known_building_heights':alturas_reales,'estimated_building_heights':huellas-alturas_reales,
        'addresses_real':dir_reales,'addresses_derived_street':dir_calle_derivada,'addresses_street_only':dir_solo_calle,'addresses_missing':dir_sin_datos,
        'landmarks':len(hitos),'cells':len(celdas),'places':len(lugares)}}
    (salida/'pavlodar'/'manifest.json').write_text(json.dumps(manifiesto,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    js='// Lo genera source/pavlodar/compilar.py. Datos OSM, ODbL 1.0.\n'
    js+='export const PAVLODAR='+json.dumps({k:v for k,v in manifiesto.items() if k not in ('cells','places','landmarks')},ensure_ascii=False,separators=(',',':'))+'\n'
    js+='export const CELDAS='+json.dumps(sellos,separators=(',',':'))+'\n'
    js+='export const PARADAS='+json.dumps(destacados,ensure_ascii=False,separators=(',',':'))+'\n'
    js+='export const HITOS='+json.dumps(hitos,ensure_ascii=False,separators=(',',':'))+'\n'
    (salida/'pavlodarDatos.js').write_text(js,encoding='utf-8')
    if base is not None:
        resumen=Counter()
        for original,cambios in estad_calles.items():
            for (estado,_),n in cambios.items():resumen[estado]+=n
        print('Nombres de calles: '+json.dumps(dict(resumen),ensure_ascii=False))
        print('Direcciones con nombre kazajo: '+str(sum(sum(c.values()) for c in kazajo_por_calle.values())))
    print(json.dumps(manifiesto['counts'],ensure_ascii=False,indent=2))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input',type=Path,required=True)
    parser.add_argument('--dist',type=Path,default=RAIZ/'dist')
    parser.add_argument('--enrich',type=Path,help='Etiquetas OSM de edificios (por defecto map-source/pavlodar_osm_tags.json.gz para .gpkg)')
    parser.add_argument('--addr-nodes',type=Path,help='Nodos OSM de direcciones (por defecto map-source/pavlodar_osm_addr_nodes.json.gz para .gpkg)')
    args=parser.parse_args();compilar(args.input,args.dist,args.enrich,args.addr_nodes)
