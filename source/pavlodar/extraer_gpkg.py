"""Recorta el asentamiento Pavlodar del GeoPackage de Geofabrik, no su distrito."""
from pathlib import Path
import argparse
import datetime
import gzip
import json
import sqlite3
import struct
from shapely import from_wkb, to_wkb, make_valid
from shapely.geometry import mapping, MultiPolygon, MultiLineString

def leer_geometria(blob):
    codigo=(blob[3]>>1)&7
    n={0:0,1:4,2:6,3:6,4:8}[codigo]
    return from_wkb(blob[8+8*n:])

def escribir_geometria(g):
    x0,y0,x1,y1=g.bounds
    return b'GP'+bytes([0,3])+struct.pack('<i4d',100000,x0,x1,y0,y1)+to_wkb(g)

def componentes(g,tipo):
    if g.is_empty:return []
    if g.geom_type==tipo:return [g]
    return [p for q in getattr(g,'geoms',[]) for p in componentes(q,tipo)]

def extraer(origen,destino,datos_json,frontera_json,alturas=None):
    src=sqlite3.connect(origen.resolve().as_uri()+'?mode=ro',uri=True)
    src.row_factory=sqlite3.Row
    limite=src.execute("SELECT * FROM gis_osm_places_a_free WHERE name='Павлодар' AND fclass='city'").fetchone()
    assert limite is not None,'Falta el polígono de la ciudad de Pavlodar'
    ciudad=make_valid(leer_geometria(limite['geom']))
    x0,y0,x1,y1=ciudad.bounds
    def cerca(blob):
        if not blob:return False
        n=(blob[3]>>1)&7
        if n:
            a,b,c,d=struct.unpack(('<' if blob[3]&1 else '>')+'4d',blob[8:40])
            return a<=x1 and b>=x0 and c<=y1 and d>=y0
        g=leer_geometria(blob)
        return x0<=g.x<=x1 and y0<=g.y<=y1
    src.create_function('cerca_pavlodar',1,cerca,deterministic=True)
    destino.parent.mkdir(parents=True,exist_ok=True)
    assert not destino.exists(),'La salida ya existe: conservar el archivo anterior o elegir otra ruta'
    dst=sqlite3.connect(destino)
    dst.execute('PRAGMA application_id=1196444487')
    dst.execute('PRAGMA user_version=10300')
    for tabla in ['gpkg_spatial_ref_sys','gpkg_contents','gpkg_geometry_columns']:
        sql=src.execute('SELECT sql FROM sqlite_master WHERE name=?',(tabla,)).fetchone()[0]
        dst.execute(sql)
    for r in src.execute('SELECT * FROM gpkg_spatial_ref_sys'):
        dst.execute('INSERT INTO gpkg_spatial_ref_sys VALUES ('+','.join('?' for _ in r)+')',tuple(r))
    niveles={}
    if alturas:
        with gzip.open(alturas,'rt',encoding='utf-8') as f:osm=json.load(f)
        niveles={str(e['id']):{k:v for k,v in e.get('tags',{}).items() if k in ('height','building:levels','name:ru','addr:street','addr:housenumber')} for e in osm['elements'] if 'building' in e.get('tags',{})}
    elementos=[];lugares=[];estadisticas={}
    tablas=['gis_osm_buildings_a_free','gis_osm_roads_free','gis_osm_water_a_free','gis_osm_waterways_free','gis_osm_landuse_a_free','gis_osm_places_free','gis_osm_pois_free','gis_osm_pois_a_free','gis_osm_natural_a_free','gis_osm_transport_free','gis_osm_railways_free']
    for tabla in tablas:
        esquema=src.execute('SELECT sql FROM sqlite_master WHERE name=?',(tabla,)).fetchone()
        if not esquema:continue
        dst.execute(esquema[0])
        metageo=src.execute('SELECT * FROM gpkg_geometry_columns WHERE table_name=?',(tabla,)).fetchone()
        columnas=[r[1] for r in src.execute('PRAGMA table_info('+tabla+')')]
        n=0
        for fila in src.execute('SELECT * FROM '+tabla+' WHERE cerca_pavlodar(substr(geom,1,80))'):
            g=make_valid(leer_geometria(fila['geom']))
            if not g.intersects(ciudad):continue
            g=g.intersection(ciudad)
            if g.is_empty:continue
            tipo=metageo['geometry_type_name']
            if tipo=='MULTIPOLYGON':
                partes=componentes(g,'Polygon')
                if not partes:continue
                g=MultiPolygon(partes)
            if tipo=='LINESTRING' and g.geom_type!='LineString':
                partes=componentes(g,'LineString')
                if not partes:continue
                # Conservar todos los tramos en la fuente JSON del motor.
                g=max(partes,key=lambda p:p.length)
            valores=dict(fila);valores['geom']=escribir_geometria(g)
            dst.execute('INSERT INTO '+tabla+' VALUES ('+','.join('?' for _ in columnas)+')',[valores[k] for k in columnas]);n+=1
            id_=int(fila['osm_id']);nombre=fila['name'] or '';clase=fila['fclass']
            if tabla=='gis_osm_buildings_a_free':
                for parte in componentes(g,'Polygon'):
                    tags={'building':fila['type'] or 'yes',**niveles.get(str(id_),{})}
                    if nombre:tags['name']=nombre
                    elementos.append({'type':'way','id':id_,'tags':tags,'geometry':[{'lon':x,'lat':y} for x,y in parte.exterior.coords]})
            elif tabla=='gis_osm_roads_free':
                if clase in ('track_grade1','track_grade2','track_grade3','track_grade4','track_grade5'):clase='track'
                tags={'highway':clase,'name':nombre,'oneway':'yes' if fila['oneway']=='F' else '-1' if fila['oneway']=='T' else 'no'}
                elementos.append({'type':'way','id':id_,'tags':tags,'geometry':[{'lon':x,'lat':y} for x,y in g.coords]})
            elif tabla in ('gis_osm_water_a_free','gis_osm_landuse_a_free','gis_osm_natural_a_free'):
                for parte in componentes(g,'Polygon'):
                    tags={'natural':'water'} if tabla=='gis_osm_water_a_free' else {'leisure':'park'} if clase=='park' else {'landuse':clase}
                    if nombre:tags['name']=nombre
                    elementos.append({'type':'way','id':id_,'tags':tags,'geometry':[{'lon':x,'lat':y} for x,y in parte.exterior.coords]})
            if nombre and tabla in ('gis_osm_pois_free','gis_osm_pois_a_free','gis_osm_transport_free','gis_osm_places_free'):
                p=g.representative_point();lugares.append([nombre,p.x,p.y,clase])
        estadisticas[tabla]=n
        contenido=list(src.execute('SELECT * FROM gpkg_contents WHERE table_name=?',(tabla,)).fetchone())
        contenido[4]=datetime.datetime.now(datetime.timezone.utc).isoformat();contenido[5:9]=[x0,y0,x1,y1]
        dst.execute('INSERT INTO gpkg_contents VALUES ('+','.join('?' for _ in contenido)+')',contenido)
        dst.execute('INSERT INTO gpkg_geometry_columns VALUES ('+','.join('?' for _ in metageo)+')',tuple(metageo))
        dst.commit();print(tabla,n,flush=True)
    dst.execute('CREATE TABLE pavlodar_boundary (fid INTEGER PRIMARY KEY,geom MULTIPOLYGON,name TEXT,osm_id TEXT)')
    dst.execute('INSERT INTO pavlodar_boundary VALUES (1,?,?,?)',(escribir_geometria(ciudad),'Павлодар',limite['osm_id']))
    dst.execute("INSERT INTO gpkg_contents VALUES ('pavlodar_boundary','features','Pavlodar city boundary','OpenStreetMap / Geofabrik, ODbL 1.0',?,?,?,?,?,100000)",(datetime.datetime.now(datetime.timezone.utc).isoformat(),x0,y0,x1,y1))
    dst.execute("INSERT INTO gpkg_geometry_columns VALUES ('pavlodar_boundary','geom','MULTIPOLYGON',100000,0,0)")
    dst.commit();dst.close()
    frontera_json.write_text(json.dumps({'type':'Feature','properties':{'name':'Павлодар','osm_id':limite['osm_id'],'source':'User-provided Geofabrik GeoPackage','license':'ODbL-1.0'},'geometry':mapping(ciudad)},ensure_ascii=False),encoding='utf-8')
    datos={'elements':elementos,'places':lugares,'osm3s':{'timestamp_osm_base':'2026-12-28T21:21:02Z'},'boundary':mapping(ciudad),'source_file':origen.name,'counts':estadisticas}
    with gzip.open(datos_json,'wt',encoding='utf-8') as f:json.dump(datos,f,ensure_ascii=False,separators=(',',':'))
    print('City boundary OSM',limite['osm_id'],'| Extract MB',round(destino.stat().st_size/1024/1024,2),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
    p.add_argument('--json',type=Path,required=True);p.add_argument('--boundary',type=Path,required=True);p.add_argument('--heights',type=Path)
    a=p.parse_args();extraer(a.input,a.output,a.json,a.boundary,a.heights)
