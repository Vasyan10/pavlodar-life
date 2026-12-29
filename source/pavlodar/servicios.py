"""Accesos jugables junto a lugares de Pavlodar y frentes del motor original."""
import json
import math
from shapely.geometry import Point, Polygon, LineString
from shapely.strtree import STRtree

def compilar_servicios(salida,caminos,edificios,limite,lugares,celdas,calzadas):
    indice=STRtree(edificios)
    usados=[]
    def libre(p):
        return limite.contains(p) and calzadas.distance(p)>.75 and not any(edificios[i].distance(p)<1 for i in indice.query(p.buffer(2))) and all(p.distance(q)>4 for q in usados)
    def acceso(lugar,desplazamiento=0):
        nombre,_,x,z,*_=lugar;objetivo=Point(x,z)
        for linea,mitad,calle in sorted(caminos,key=lambda c:c[0].distance(objetivo))[:35]:
            if linea.length<15:continue
            s=linea.project(objetivo)+desplazamiento
            for delta in (0,8,-8,18,-18,35,-35,60,-60,90,-90):
                t=max(4,min(linea.length-4,s+delta));q=linea.interpolate(t)
                a=linea.interpolate(t-1);b=linea.interpolate(t+1)
                dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz)
                if l<.01:continue
                dx/=l;dz/=l
                for lado in (1,-1):
                    p=Point(q.x+lado*dz*(mitad+1.6),q.y-lado*dx*(mitad+1.6))
                    if not libre(p):continue
                    usados.append(p)
                    return {'nombre':nombre,'calle':calle,'x':round(p.x,2),'z':round(p.y,2),'a':math.atan2(dx,-dz),
                            'via':[round(q.x,2),round(q.y,2),math.atan2(dx,-dz)]}
        raise ValueError('Sin acceso: '+nombre)
    centro=Point(40000,40000)
    ordenados=sorted(lugares,key=lambda q:centro.distance(Point(q[2],q[3])))
    def elegir(texto,alternativa):
        return next((q for q in ordenados if texto.casefold() in q[0].casefold()),ordenados[alternativa])
    destinos={}
    for clave,texto,n in [('parque93','Влюбл',0),('virrey','Гагарина',1),('torre90','ЦУМ',2),('calle100','библиотека им',3),('unilago','Новый ЦУМ',4),('terrazas','Discovery',5),('alameda','набереж',6),('museo','художественный музей',7),('oficina93','Казахтелеком',8),('sigma','театр драмы',9)]:
        destinos[clave]=acceso(elegir(texto,n))
    misiones=[acceso(q,(i%3-1)*12) for i,q in enumerate(ordenados[:10])]
    # El primer encargo aparece cerca de la aparición, sin encerrar al jugador.
    misiones[0]=acceso(['Павлодар','',39966,40078],15)
    comercios=[acceso(q) for q in ordenados[15:36]]
    casas=[acceso(q) for q in ordenados[40:43]]
    hospitales=[]
    for q in ordenados:
        if any(p in q[0].lower() for p in ('больниц','поликлиник','госпитал')):
            hospitales.append(acceso(q))
            if len(hospitales)==8:break
    for q in hospitales:
        q['x'],q['z']=q['via'][:2]
    servicios={'destinos':destinos,'misiones':misiones,'armerias':comercios[:9],'talleres':comercios[9:18],'ropa':comercios[18:21],'casas':casas,'hospitales':hospitales}
    (salida/'pavlodarServicios.js').write_text('// Generado por source/pavlodar/servicios.py. Accesos libres, no centros de edificios.\nexport const SERVICIOS='+json.dumps(servicios,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    # Rótulos y escaparates del juego, sobre huellas reales; sin duplicar un frente.
    asignados=set();rotulos=0
    for nombre,_,x,z,*_ in ordenados:
        if len(nombre)>70:continue
        punto=Point(x,z)
        candidatos=indice.query(punto.buffer(22))
        if not len(candidatos):continue
        k=min(candidatos,key=lambda i:edificios[i].distance(punto));forma=edificios[k]
        if forma.area<35:continue
        c=forma.representative_point();tile=f'{math.floor((c.x+128)/256)}_{math.floor((c.y+243)/256)}'
        for predio in celdas[tile][1]:
            id_,pisos,perfil,ring,frentes=predio
            if id_ in asignados or not frentes or Polygon(ring).distance(forma.representative_point())>.1:continue
            j=max(frentes,key=lambda j:math.dist(ring[j],ring[(j+1)%len(ring)]))
            (a,b),(e,f)=ring[j],ring[(j+1)%len(ring)];l=math.hypot(e-a,f-b)
            if l<4:continue
            # El local mira hacia la normal exterior, como los de Bogotá.
            angulo=math.atan2(f-b,e-a)
            celdas[tile][6].append([round((a+e)/2,2),round((b+f)/2,2),angulo,min(10,l*.8),'tienda',nombre])
            if perfil in (0,1) and pisos<=3:predio[2]=3
            asignados.add(id_);rotulos+=1;break
    print(f'Accesos: {len(usados)}; fachadas con rótulo: {rotulos}',flush=True)
